/**
 * Humo de render (servidor, sin DOM) y reglas de identidad ObraPro: los
 * componentes dibujan con el snapshot real del motor, dicen los estados con
 * texto, muestran «Sin datos» en vez de ceros inventados, no usan colores
 * estáticos ni nombran herramientas de IA, y la confirmación de envío existe.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CONFIG_POR_DEFECTO,
  aplicarConfig,
  armarCifras,
  resumenPlantilla,
  type ReporteSemanalDoc,
} from "@/lib/domain/asistentes/reporteSemanal";
import { entradaCompleta } from "@/lib/domain/asistentes/reporteSemanal/__tests__/fixtures";
import type { ReporteConIntegridad, ResumenListaReporte } from "@/lib/services/asistentes/reporteSemanalService";

vi.mock("@/lib/firebase", () => ({ auth: { currentUser: null } }));

import { CurvaS } from "../CurvaS";
import { ListaSemanas } from "../ListaSemanas";
import { PanelConfiguracion } from "../PanelConfiguracion";
import { ResumenEditor } from "../ResumenEditor";
import { VistaReporte, type AccionesVista } from "../VistaReporte";

function reporte(extra: Partial<ReporteConIntegridad> = {}, entrada = entradaCompleta()): ReporteConIntegridad {
  const cifras = armarCifras(entrada);
  const r = resumenPlantilla(cifras);
  const doc: ReporteSemanalDoc = {
    clave: cifras.semana.clave,
    proyectoId: "obra-1",
    organizationId: "org-1",
    semana: cifras.semana,
    estado: "borrador",
    origen: "cron",
    version: 1,
    cifras,
    cifrasHash: "abcdef0123456789".repeat(4),
    resumen: { ...r, origen: "plantilla", editado: false, iaNoUsada: { motivo: "no_solicitada" } },
    trazabilidad: { modelo: null, versionPrompt: null, creadoPor: "cron", creadoEn: "2026-10-18T22:00:00.000Z", entradasHash: "x" },
    envios: [],
    creadoEn: "2026-10-18T22:00:00.000Z",
    actualizadoEn: "2026-10-18T22:00:00.000Z",
  };
  return { ...doc, integridadOk: true, ...extra };
}

const ACCIONES: AccionesVista = {
  guardarResumen: async () => true,
  cambiarEstado: async () => true,
  enviar: async () => true,
  descargarPdf: async () => {},
};

const html = (r: ReporteConIntegridad, config = CONFIG_POR_DEFECTO) =>
  renderToStaticMarkup(<VistaReporte reporte={r} config={config} ocupado={false} acciones={ACCIONES} />);

const CONFIG_ENVIO = aplicarConfig(null, { envioHabilitado: true, destinatarios: ["jefe@obra.cl"] }, "admin", "2026-10-01T00:00:00Z");

describe("VistaReporte", () => {
  it("muestra las cifras clave del snapshot ya formateadas (B2BKpi) y el resumen", () => {
    const h = html(reporte());
    for (const t of ["Avance real acumulado", "38 %", "45 %", "SPI acumulado", "0,84", "PPC de la semana", "75 %", "Semana 42/2026"]) expect(h).toContain(t);
    expect(h).toContain("El avance real acumulado es");
  });

  it("lista las partidas atrasadas con días y desvío, y los metrados", () => {
    const h = html(reporte());
    expect(h).toContain("Moldaje de muros");
    expect(h).toMatch(/Desvío 60(,0)? pts/);
    expect(h).toMatch(/4 días/);
    expect(h).toContain("Hormigón de fundaciones");
  });

  it("incidencias sin dato se muestran como «Sin datos», no como cero", () => {
    const h = html(reporte());
    // La fuente NCR del fixture no se pudo leer.
    expect(h).toContain("Sin datos");
  });

  it("sin Gantt, parte diario ni plan semanal: lo dice, no inventa curva ni cifras", () => {
    const e = { ...entradaCompleta(), tareas: null, curvaProgramada: [], partes: [], tarjetas: null, partidas: [], incidencias: { rdi: null, ncr: null, sso: null }, realCierreSemanaAnterior: null };
    const h = html(reporte({}, e));
    expect(h).toContain("No hay Carta Gantt con curva calculada");
    expect(h).toContain("Sin Carta Gantt");
    expect(h).toContain("Sin metrados");
    expect(h).toContain("Sin fotos");
    expect(h).toContain("Datos que faltaron");
    expect(h).toMatch(/Sin Carta Gantt|no tiene Carta Gantt/);
  });

  it("un borrador del cron avisa que nadie lo revisó; uno editado o manual no", () => {
    expect(html(reporte())).toContain("generó este reporte automáticamente");
    expect(html(reporte({ origen: "manual" }))).not.toContain("generó este reporte automáticamente");
  });

  it("alerta cuando las cifras no coinciden con su huella", () => {
    const h = html(reporte({ integridadOk: false }));
    expect(h).toContain("fueron alteradas fuera del sistema");
    expect(h).toContain('role="alert"');
  });

  it("acciones según el estado: borrador → Marcar revisado; revisado → Volver a borrador y Emitir", () => {
    const b = html(reporte());
    expect(b).toContain("Marcar revisado");
    expect(b).not.toContain("Emitir");
    expect(b).toContain("Descargar PDF");
    const r = html(reporte({ estado: "revisado" }));
    expect(r).toContain("Volver a borrador");
    expect(r).toContain("Emitir");
    expect(r).not.toContain("Marcar revisado");
  });

  it("«Enviar por correo» solo aparece si el envío está habilitado, y queda desactivado hasta revisar", () => {
    expect(html(reporte())).not.toContain("Enviar por correo");
    const borrador = html(reporte(), CONFIG_ENVIO);
    expect(borrador).toMatch(/<button[^>]*disabled=""[^>]*title="Marca el reporte como revisado[^>]*>[\s\S]*?Enviar por correo/);
    const revisado = html(reporte({ estado: "revisado" }), CONFIG_ENVIO);
    expect(revisado).toContain("Enviar por correo");
    expect(revisado).not.toMatch(/disabled=""[^>]*>(?:(?!<\/button>)[\s\S])*Enviar por correo/);
  });

  it("emitido: sin acciones de cambio y el texto no es editable", () => {
    const h = html(reporte({ estado: "emitido" }));
    expect(h).toContain("ya no se puede modificar");
    expect(h).not.toContain("Guardar cambios");
    expect(h).not.toContain("Marcar revisado");
  });

  it("el resumen del asistente lleva el aviso de IA; el texto automático explica por qué", () => {
    const ia = reporte();
    ia.resumen = { ...ia.resumen, origen: "ia", iaNoUsada: null };
    expect(html(ia)).toContain("Generado con ayuda de IA");
    const sinCuota = reporte();
    sinCuota.resumen = { ...sinCuota.resumen, iaNoUsada: { motivo: "cuota_agotada" } };
    expect(html(sinCuota)).toContain("se agotó la cuota mensual");
    const inventado = reporte();
    inventado.resumen = { ...inventado.resumen, iaNoUsada: { motivo: "numeros_no_verificados" } };
    expect(html(inventado)).toContain("cifras que el sistema no había calculado");
  });

  it("historial de envíos: marca los que no salieron", () => {
    const h = html(
      reporte({
        envios: [
          { enviadoEn: "2026-10-19T12:00:00.000Z", enviadoPor: "u", automatico: false, destinatarios: ["a@obra.cl"], ok: false, error: "No se pudo enviar el correo." },
          { enviadoEn: "2026-10-19T13:00:00.000Z", enviadoPor: "cron", automatico: true, destinatarios: ["a@obra.cl"], ok: true },
        ],
      }),
    );
    expect(h).toContain("No salió");
    expect(h).toContain("Enviado");
    expect(h).toContain("automático");
  });

  it("las fotos incrustadas no tienen enlace: lo explica en vez de mostrar botones rotos", () => {
    const e = entradaCompleta();
    e.partes = [{ fecha: "2026-10-13", avance: [], fotosUrls: ["data:image/jpeg;base64,AAAA", "https://s/x.jpg"] }];
    const h = html(reporte({}, e));
    expect(h).toContain("Hay enlace directo para 1");
    expect(h).toContain("Foto 1");
    expect(h).toContain('rel="noopener noreferrer"');
  });
});

describe("CurvaS", () => {
  it("incluye la tabla con los mismos datos y la leyenda; sin Gantt lo dice en la leyenda", () => {
    const c = reporte().cifras;
    const h = renderToStaticMarkup(<CurvaS curva={c.curva} finSemana={c.semana.fin} sinGantt={false} />);
    expect(h).toContain("Ver los datos de la curva");
    expect(h).toContain("Real acumulado");
    expect(h).toContain("38 %");
    const s = renderToStaticMarkup(<CurvaS curva={[]} finSemana={c.semana.fin} sinGantt />);
    expect(s).toContain("no hay Carta Gantt");
    expect(s).not.toContain("Ver los datos de la curva");
  });
});

describe("ListaSemanas", () => {
  const item = (clave: string, extra: Partial<ResumenListaReporte> = {}): ResumenListaReporte => ({
    clave,
    semana: reporte().semana,
    estado: "borrador",
    origen: "cron",
    version: 1,
    resumenOrigen: "plantilla",
    actualizadoEn: "x",
    indicadores: { realAcumulado: 38, programadoAcumulado: 45, spiAcumulado: 0.84, spiSemanal: null },
    ppc: 75,
    nuevoSinRevisar: true,
    ...extra,
  });

  it("cada semana es un botón con su estado en texto, marca «Nuevo» y la seleccionada lleva aria-current", () => {
    const h = renderToStaticMarkup(<ListaSemanas reportes={[item("2026-W42"), item("2026-W41", { nuevoSinRevisar: false, estado: "emitido", ppc: null })]} seleccionada="2026-W42" onElegir={() => {}} />);
    expect(h).toContain("Nuevo");
    expect(h).toContain("Borrador");
    expect(h).toContain("Emitido");
    expect(h).toContain('aria-current="true"');
    expect(h.match(/aria-current/g)).toHaveLength(1);
    expect(h).toContain("SPI 0,84");
    expect(h).toContain("PPC —");
    expect(h).toContain("min-h-14");
  });
});

describe("ResumenEditor y PanelConfiguracion", () => {
  it("el editor muestra contadores y el aviso de que editar un revisado lo devuelve a borrador", () => {
    const r = reporte({ estado: "revisado" });
    const h = renderToStaticMarkup(<ResumenEditor doc={r} ocupado={false} onGuardar={async () => true} />);
    expect(h).toContain("vuelve a borrador");
    expect(h).toContain("de 4000 caracteres");
    expect(h).toContain("Guardar cambios");
  });

  it("la configuración parte apagada, explica que no se envía nada solo y exige destinatarios", () => {
    const h = renderToStaticMarkup(<PanelConfiguracion datos={{ config: CONFIG_POR_DEFECTO, puedeEditar: true }} ocupado={false} onGuardar={async () => true} />);
    expect(h).toContain("Envío manual desactivado");
    expect(h).toContain("Envío automático desactivado");
    expect(h).toContain("no envía nada por su cuenta");
    expect(h).toContain("Guardar configuración");
    expect(h).not.toMatch(/checked=""/);
    expect(h).toMatch(/disabled=""[^>]*\/?>[\s\S]*?Enviar automáticamente/); // el automático está bloqueado hasta habilitar el envío
  });

  it("quien no administra solo lee: sin campos ni botón de guardar", () => {
    const h = renderToStaticMarkup(<PanelConfiguracion datos={{ config: { ...CONFIG_ENVIO }, puedeEditar: false }} ocupado={false} onGuardar={async () => true} />);
    expect(h).toContain("Solo quien administra la organización");
    expect(h).toContain("jefe@obra.cl");
    expect(h).not.toContain("<textarea");
    expect(h).not.toContain("Guardar configuración");
  });
});

describe("identidad ObraPro en el código fuente", () => {
  const dir = join(__dirname, "..");
  const archivos = readdirSync(dir).filter((f) => /\.(tsx?|css)$/.test(f));
  const fuente = archivos.map((f) => [f, readFileSync(join(dir, f), "utf8")] as const);

  it("sin colores estáticos de Tailwind, degradados, sombras ni esquinas redondeadas", () => {
    const prohibido = /\b(?:bg|text|border|fill|stroke|from|to|via)-(?:white|black|gray|slate|zinc|neutral|stone|red|blue|indigo|violet|purple|green|emerald|amber|orange|yellow|sky|cyan|teal)(?:-\d+)?\b|\bgradient\b|\bshadow(?:-|\b)|\brounded(?:-|\b)|#[0-9a-fA-F]{3,8}\b/;
    for (const [f, c] of fuente) {
      if (f === "ui.tsx" || /\.test\./.test(f)) {
        // ui.tsx también debe cumplirlo.
      }
      expect(c.match(prohibido)?.[0] ?? null, `${f}: color o estilo prohibido`).toBeNull();
    }
  });

  it("ningún texto menor a 9.5 px", () => {
    for (const [f, c] of fuente) {
      for (const m of c.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) expect(Number(m[1]), `${f}: ${m[0]}`).toBeGreaterThanOrEqual(9.5);
      for (const m of c.matchAll(/fontSize=\{(\d+(?:\.\d+)?)\}/g)) expect(Number(m[1]), `${f}: ${m[0]}`).toBeGreaterThanOrEqual(9.5);
    }
  });

  it("sin marcas de IA en lo que ve el usuario", () => {
    for (const [f, c] of fuente) expect(c, f).not.toMatch(/gemini|claude|gpt|openai|antigravity|copilot/i);
  });

  it("no hablan con Firestore: todo pasa por la API", () => {
    for (const [f, c] of fuente) expect(c, f).not.toMatch(/firebase\/firestore|firebase-admin|getFirestore/);
  });
});
