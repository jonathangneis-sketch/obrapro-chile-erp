/**
 * Reporte del domingo: si la IA se agota, falla o no está configurada, el
 * reporte se genera igual con la plantilla y las cifras reales, y lo dice
 * («Resumen automático no disponible esta semana»). Ni Gemini, ni Resend ni
 * Firestore reales: cliente LLM inyectado, correo y repositorio en memoria.
 */
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setClienteParaTests, type ClienteLLM } from "@/lib/ai/asistentes/gemini";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import {
  aplicarConfig,
  armarCifras,
  fmt,
  fmtSpi,
  type CorreoReporte,
  type PuertoIA,
} from "@/lib/domain/asistentes/reporteSemanal";
import { entradaCompleta } from "@/lib/domain/asistentes/reporteSemanal/__tests__/fixtures";
import { construirHtmlReporte, construirTextoReporte } from "@/lib/services/email/reporteSemanal";
import { crearCorreo, crearReportesMemoria, fuentesDe } from "./reporteSemanalDobles";
import {
  DURACION_MAX_OBRA_MS,
  TIMEOUT_IA_LLAMADA_MS,
  TOPE_IA_TOTAL_MS,
  ejecutarCronReporteSemanal,
  generarReporteSemanal,
  presupuestoInicioObrasMs,
  redactarResumen,
  resumenAutomaticoNoDisponible,
  type DependenciasReporte,
  type PuertoObrasCron,
} from "../reporteSemanalService";

const AVISO = "Resumen automático no disponible esta semana";
const DOMINGO_VERANO = new Date("2026-10-18T22:00:00Z"); // 19:00 en Chile, W42

const CIFRAS = armarCifras({ ...entradaCompleta(), generadoEn: DOMINGO_VERANO });
const REAL = fmt(CIFRAS.indicadores.realAcumulado!);
const PROG = fmt(CIFRAS.indicadores.programadoAcumulado!);
const SPI = fmtSpi(CIFRAS.indicadores.spiAcumulado!);

const SALIDA_OK = {
  resumen: `La obra lleva ${REAL} % de avance real frente a ${PROG} % programado, con un SPI acumulado de ${SPI}. Hay partidas atrasadas que conviene mirar primero.`,
  puntosAtencion: ["Revisar las partidas atrasadas."],
};

/** Cliente que responde bien. */
const llmOk: ClienteLLM = { generar: async () => ({ texto: JSON.stringify(SALIDA_OK) }) };
/** Cliente que nunca responde (proveedor colgado). */
const llmColgado: ClienteLLM = { generar: () => new Promise(() => {}) };

function crearIA() {
  const llamadas = { consumir: 0, devolver: 0 };
  const ia: PuertoIA = {
    async consumir() {
      llamadas.consumir++;
      return { mes: "2026-10" };
    },
    async devolver() {
      llamadas.devolver++;
    },
  };
  return { ia, llamadas };
}

function crearDeps() {
  const mem = crearReportesMemoria();
  const c = crearCorreo();
  const deps: DependenciasReporte = {
    fuentes: { leer: async () => fuentesDe() },
    reportes: mem.repo,
    correo: c.correo,
    appOrigin: "https://app.test",
    nombreOrganizacion: async () => "Constructora Demo SpA",
    sha256: (t) => createHash("sha256").update(t).digest("hex"),
    retryIA: { retries: 0, baseDelayMs: 1, maxDelayMs: 1 },
  };
  return { deps, mem, enviados: c.enviados };
}

const ENV = { ...process.env };
beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  setClienteParaTests(null);
  process.env = { ...ENV };
  vi.restoreAllMocks();
});

describe("redactarResumen: la IA nunca impide el reporte", () => {
  it("la IA responde: texto del asistente, sin aviso de resumen no disponible", async () => {
    setClienteParaTests(llmOk);
    const { ia, llamadas } = crearIA();
    const r = await redactarResumen(CIFRAS, ia, { retries: 0 });
    expect(r.resumen).toMatchObject({ origen: "ia", iaNoUsada: null });
    expect(resumenAutomaticoNoDisponible(r.resumen)).toBe(false);
    expect(llamadas).toEqual({ consumir: 1, devolver: 0 });
  });

  it("la IA se agota (proveedor colgado): a los 25 s cae a la plantilla con las cifras reales y devuelve la cuota", async () => {
    vi.useFakeTimers();
    setClienteParaTests(llmColgado);
    const { ia, llamadas } = crearIA();
    const pendiente = redactarResumen(CIFRAS, ia, { retries: 0 });
    await vi.advanceTimersByTimeAsync(TIMEOUT_IA_LLAMADA_MS);
    const r = await pendiente;
    expect(r.resumen).toMatchObject({ origen: "plantilla", iaNoUsada: { motivo: "ia_no_disponible" } });
    expect(r.resumen.texto).toContain(`${REAL} %`);
    expect(r.modelo).toBeNull();
    expect(resumenAutomaticoNoDisponible(r.resumen)).toBe(true);
    expect(llamadas.devolver).toBe(1);
    // El detalle interno queda en el log del servidor, sin datos de la obra.
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("ia_timeout: timeout 25000 ms"));
  });

  it("la IA responde con ia_timeout (mock que rechaza): plantilla, sin lanzar", async () => {
    setClienteParaTests({
      generar: async () => {
        throw new ErrorAsistente("ia_timeout", "El asistente tardó demasiado en responder.", { detalleInterno: "timeout 25000 ms" });
      },
    });
    const { ia, llamadas } = crearIA();
    const r = await redactarResumen(CIFRAS, ia, { retries: 0 });
    expect(r.resumen).toMatchObject({ origen: "plantilla", iaNoUsada: { motivo: "ia_no_disponible" } });
    expect(llamadas.devolver).toBe(1);
  });

  it("intentos lentos que sumarían más que el tope: se corta a los 40 s totales (cabe en el maxDuration de 60 s)", async () => {
    vi.useFakeTimers();
    // Cada llamada tarda 22 s (< 25 s) y devuelve JSON inválido: la validación
    // pide un 2.º intento (44 s en total) y ninguno agota el tiempo por llamada.
    let llamadasLLM = 0;
    setClienteParaTests({
      generar: () =>
        new Promise((resolve) => {
          llamadasLLM++;
          setTimeout(() => resolve({ texto: "no es json" }), 22_000);
        }),
    });
    const { ia, llamadas } = crearIA();
    const pendiente = redactarResumen(CIFRAS, ia, { retries: 0 });
    let terminado = false;
    void pendiente.then(() => (terminado = true));
    await vi.advanceTimersByTimeAsync(TOPE_IA_TOTAL_MS - 1);
    expect(terminado).toBe(false);
    expect(llamadasLLM).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    const r = await pendiente;
    expect(r.resumen).toMatchObject({ origen: "plantilla", iaNoUsada: { motivo: "ia_no_disponible" } });
    expect(llamadas.devolver).toBe(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("tope total de IA 40000 ms"));
  });

  it("IA no configurada (sin GEMINI_API_KEY): plantilla, cuota devuelta y sin excepción", async () => {
    delete process.env.GEMINI_API_KEY;
    setClienteParaTests(null);
    const { ia, llamadas } = crearIA();
    const r = await redactarResumen(CIFRAS, ia, { retries: 0 });
    expect(r.resumen).toMatchObject({ origen: "plantilla", iaNoUsada: { motivo: "ia_no_disponible" } });
    expect(r.resumen.texto).toContain(`${REAL} %`);
    expect(resumenAutomaticoNoDisponible(r.resumen)).toBe(true);
    expect(llamadas.devolver).toBe(1);
  });

  it("sin IA solicitada o sin plan con IA no se anuncia «resumen no disponible» (nunca se esperó)", async () => {
    const sinIa = await redactarResumen(CIFRAS, null);
    expect(resumenAutomaticoNoDisponible(sinIa.resumen)).toBe(false);
    const sinPlan = await redactarResumen(CIFRAS, {
      consumir: async () => {
        throw new ErrorAsistente("plan_sin_ia", "x");
      },
      devolver: async () => {},
    });
    expect(sinPlan.resumen.iaNoUsada?.motivo).toBe("plan_sin_ia");
    expect(resumenAutomaticoNoDisponible(sinPlan.resumen)).toBe(false);
  });

  it("un texto de plantilla ya editado por una persona no se rotula como automático", async () => {
    vi.useFakeTimers();
    setClienteParaTests(llmColgado);
    const pendiente = redactarResumen(CIFRAS, crearIA().ia, { retries: 0 });
    await vi.advanceTimersByTimeAsync(TIMEOUT_IA_LLAMADA_MS);
    const { resumen } = await pendiente;
    expect(resumenAutomaticoNoDisponible({ ...resumen, editado: true })).toBe(false);
  });
});

describe("reporte completo cuando la IA se agota", () => {
  it("cron: genera el borrador con cifras reales, cuenta «sinIA» y el correo automático lleva el aviso", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setClienteParaTests(llmColgado);
    const ctx = crearDeps();
    ctx.mem.setConfig(aplicarConfig(null, { envioHabilitado: true, envioAutomatico: true, destinatarios: ["a@obra.cl"] }, "admin", "2026-10-01T00:00:00Z"));
    const obras: PuertoObrasCron = {
      listar: async () => [{ organizationId: "org-1", proyectoId: "obra-1", plan: "pro" }],
      iaPara: () => crearIA().ia,
    };
    const pendiente = ejecutarCronReporteSemanal(ctx.deps, obras, { ahora: DOMINGO_VERANO });
    await vi.advanceTimersByTimeAsync(TIMEOUT_IA_LLAMADA_MS);
    const r = await pendiente;
    expect(r).toMatchObject({ ejecutado: true, generados: 1, conIA: 0, sinIA: 1, correosEnviados: 1, errores: [] });
    const doc = ctx.mem.docs.get("obra-1/2026-W42")!;
    expect(doc).toMatchObject({ estado: "borrador", resumen: { origen: "plantilla", iaNoUsada: { motivo: "ia_no_disponible" } } });
    expect(doc.cifras.indicadores.realAcumulado).toBe(CIFRAS.indicadores.realAcumulado);
    expect(ctx.enviados[0]).toMatchObject({ conIA: false, resumenAutomaticoNoDisponible: true });
  });

  it("manual: una IA caída no impide generar; con IA correcta no hay aviso", async () => {
    const base = { organizationId: "org-1", proyectoId: "obra-1", uid: "u1", origen: "manual" as const, ahora: DOMINGO_VERANO };
    setClienteParaTests({ generar: async () => { throw new Error("fetch failed"); } });
    const caida = crearDeps();
    const a = await generarReporteSemanal(caida.deps, { ...base, ia: crearIA().ia });
    expect(a.doc.resumen).toMatchObject({ origen: "plantilla", iaNoUsada: { motivo: "ia_no_disponible" } });
    expect(a.doc.cifras.proyecto.nombre).toBeTruthy();

    setClienteParaTests(llmOk);
    const bien = crearDeps();
    const b = await generarReporteSemanal(bien.deps, { ...base, ia: crearIA().ia });
    expect(b.doc.resumen.origen).toBe("ia");
  });
});

describe("correo con resumen automático no disponible", () => {
  const BASE: CorreoReporte = {
    destinatarios: ["jefe@obra.cl"],
    asunto: "Reporte semanal — Obra — Semana 42/2026",
    organizacionNombre: "Constructora Demo SpA",
    obraNombre: "Obra",
    semanaEtiqueta: "Semana 42/2026 · 12-10 al 18-10",
    texto: "El avance real acumulado es 38 % frente a 45 % programado.",
    puntosAtencion: [],
    cifras: [{ etiqueta: "Avance real acumulado", valor: "38 %" }],
    enlace: "https://app.test/dashboard/proyectos/obra-1/asistentes/reporte-semanal?semana=2026-W42",
    borradorSinRevisar: true,
    conIA: false,
  };

  it("lo dice en el HTML y en el texto plano, y sigue llevando las cifras", () => {
    const c = { ...BASE, resumenAutomaticoNoDisponible: true };
    expect(construirHtmlReporte(c)).toContain(AVISO);
    expect(construirTextoReporte(c)).toContain(AVISO);
    expect(construirHtmlReporte(c)).toContain("38 %");
  });

  it("sin la marca no aparece", () => {
    expect(construirHtmlReporte(BASE)).not.toContain(AVISO);
    expect(construirTextoReporte(BASE)).not.toContain(AVISO);
  });
});

describe("presupuesto de tiempo del cron", () => {
  it("el cron deja de empezar obras con tiempo para que la última (IA al tope + correo) termine antes del corte", () => {
    const presupuestoCron = 300 * 1000 - 30_000; // maxDuration 300 s menos margen de 30 s (route.ts)
    const inicio = presupuestoInicioObrasMs(presupuestoCron);
    expect(inicio + DURACION_MAX_OBRA_MS).toBeLessThanOrEqual(presupuestoCron);
    expect(inicio).toBe(200_000);
    expect(presupuestoInicioObrasMs(10_000)).toBe(0);
  });

  it("el tope total de IA deja al menos 15 s de los 60 s del maxDuration manual para armar y guardar", () => {
    expect(60_000 - TOPE_IA_TOTAL_MS).toBeGreaterThanOrEqual(15_000);
    expect(TIMEOUT_IA_LLAMADA_MS).toBeLessThan(TOPE_IA_TOTAL_MS);
  });
});
