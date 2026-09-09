import { describe, it, expect } from "vitest";
import { Timestamp } from "firebase/firestore";
import {
  alertasDeTrabajador,
  calcularVencimientosNomina,
  resumirVencimientos,
} from "@/lib/services/vencimientosRRHHService";
import type { Trabajador } from "@/types/rrhh";

// Fecha fija de referencia: el motor recibe `hoy` inyectado justamente para
// que los tests no dependan del reloj y no se pongan rojos con el paso del
// tiempo (un test que caduca solo es peor que no tener test).
const HOY = new Date(2026, 7, 13); // 13-ago-2026

function ts(y: number, m: number, d: number): Timestamp {
  return Timestamp.fromDate(new Date(y, m - 1, d));
}

function trabajador(over: Partial<Trabajador> = {}): Trabajador {
  return {
    id: "11111111-1",
    organizationId: "org1",
    rut: "11.111.111-1",
    nombres: "Juan",
    apellidos: "Pérez Soto",
    cargoId: "MAESTRO_PRIMERA",
    tipoContrato: "indefinido",
    fechaIngreso: ts(2026, 1, 1),
    sueldoBase: 800000,
    afp: "Habitat",
    prevision: "fonasa",
    mutual: "achs",
    estado: "activo",
    contratoFirmado: true,
    // Por defecto con el contrato ya escriturado y sin incumplimientos de
    // seguridad, para que cada test controle exactamente qué alerta espera.
    // Sin `documentos.contratoUrl`, el `fechaIngreso` de 2026-01-01
    // dispararía una alerta de escrituración vencida en TODOS los tests que
    // no prueban justamente eso.
    seguridad: { tieneODI: true, eppEntregado: true },
    documentos: { contratoUrl: "https://storage.example/contratos/11111111-1.pdf" },
    ...over,
  } as Trabajador;
}

describe("vencimientosRRHHService", () => {
  it("no genera alertas para un trabajador al día", () => {
    expect(alertasDeTrabajador(trabajador(), HOY)).toHaveLength(0);
  });

  it("ignora a finiquitados e inactivos (no son accionables)", () => {
    const finiquitado = trabajador({
      estado: "finiquitado",
      seguridad: { tieneODI: false, eppEntregado: false },
    });
    expect(alertasDeTrabajador(finiquitado, HOY)).toHaveLength(0);
  });

  it("alerta un contrato a plazo fijo dentro de los 30 días (Art. 159 N°4)", () => {
    const t = trabajador({ tipoContrato: "plazo_fijo", fechaTermino: ts(2026, 8, 28) });
    const alertas = alertasDeTrabajador(t, HOY);
    expect(alertas).toHaveLength(1);
    expect(alertas[0].tipo).toBe("contrato_plazo_fijo");
    expect(alertas[0].diasRestantes).toBe(15);
    expect(alertas[0].nivel).toBe("urgente");
  });

  it("NO alerta un plazo fijo que vence más allá del umbral", () => {
    const t = trabajador({ tipoContrato: "plazo_fijo", fechaTermino: ts(2026, 12, 1) });
    expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
  });

  describe("segunda renovación de plazo fijo (Art. 159 N°4 CT)", () => {
    it("no alerta segunda renovación si no se pasa `contratosPrevios`", () => {
      const t = trabajador({ tipoContrato: "plazo_fijo", fechaTermino: ts(2026, 12, 1) });
      expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
    });

    it("alerta segunda renovación cuando contratosPrevios >= 2", () => {
      const t = trabajador({ tipoContrato: "plazo_fijo", fechaTermino: ts(2026, 12, 1) });
      const alertas = alertasDeTrabajador(t, HOY, 2);
      const renovacion = alertas.find((a) => a.detalle.includes("Segunda renovacion"));
      expect(renovacion).toBeDefined();
      expect(renovacion?.nivel).toBe("critico");
    });
  });

  it("marca como vencido lo que ya pasó, con días negativos", () => {
    const t = trabajador({ vencimientoVisa: ts(2026, 8, 3) });
    const alertas = alertasDeTrabajador(t, HOY);
    expect(alertas[0].tipo).toBe("visa");
    expect(alertas[0].nivel).toBe("vencido");
    expect(alertas[0].diasRestantes).toBe(-10);
  });

  it("alerta acreditaciones técnicas por vencer", () => {
    const t = trabajador({
      acreditaciones: [{ tipo: "Licencia clase D", numero: "123", vencimiento: ts(2026, 8, 18) }],
    });
    const alertas = alertasDeTrabajador(t, HOY);
    expect(alertas[0].tipo).toBe("acreditacion");
    expect(alertas[0].detalle).toContain("Licencia clase D");
    expect(alertas[0].nivel).toBe("critico");
  });

  it("usa el examen médico MÁS RECIENTE de cada tipo, no el más antiguo", () => {
    const t = trabajador({
      seguridad: {
        tieneODI: true,
        eppEntregado: true,
        examenMedico: [
          { tipo: "Altura física", fecha: ts(2024, 1, 1), resultado: "apto" },
          { tipo: "Altura física", fecha: ts(2026, 3, 1), resultado: "apto" },
        ],
      },
    });
    // El de 2024 vencería hace más de un año; el de 2026 vence en mar-2027,
    // fuera del umbral. Si el motor tomara el antiguo, aparecería una alerta.
    expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
  });

  it("reporta ODI y EPP faltantes como incumplimiento presente", () => {
    const t = trabajador({ seguridad: { tieneODI: false, eppEntregado: false } });
    const alertas = alertasDeTrabajador(t, HOY);
    const tipos = alertas.map((a) => a.tipo);
    expect(tipos).toContain("odi_pendiente");
    expect(tipos).toContain("epp_pendiente");
    expect(alertas.every((a) => a.nivel === "vencido")).toBe(true);
  });

  describe("escrituración del contrato (Art. 9 CT)", () => {
    it("un indefinido recién ingresado sin contrato adjunto alerta desde el día uno", () => {
      // HOY es 13-ago-2026. Ingresó hoy mismo: quedan los 15 días completos,
      // pero el trámite ya es urgente, no "para más adelante".
      const t = trabajador({
        fechaIngreso: ts(2026, 8, 13),
        documentos: undefined,
        urlContratoAdjunto: undefined,
      });
      const alertas = alertasDeTrabajador(t, HOY);
      expect(alertas).toHaveLength(1);
      expect(alertas[0].tipo).toBe("escrituracion_contrato");
      expect(alertas[0].diasRestantes).toBe(15);
      expect(alertas[0].nivel).toBe("urgente");
    });

    it("un contrato por faena tiene solo 5 días, no 15", () => {
      const t = trabajador({
        tipoContrato: "por_faena",
        fechaIngreso: ts(2026, 8, 13),
        documentos: undefined,
        urlContratoAdjunto: undefined,
      });
      const alertas = alertasDeTrabajador(t, HOY);
      expect(alertas.filter((a) => a.tipo === "escrituracion_contrato")[0]?.diasRestantes).toBe(5);
    });

    it("un plazo fijo de menos de 30 días también tiene 5 días (duración < 30 días)", () => {
      const t = trabajador({
        tipoContrato: "plazo_fijo",
        fechaIngreso: ts(2026, 8, 13),
        fechaTermino: ts(2026, 8, 30), // 17 días de duración
        documentos: undefined,
        urlContratoAdjunto: undefined,
      });
      const alertas = alertasDeTrabajador(t, HOY);
      expect(alertas.filter((a) => a.tipo === "escrituracion_contrato")[0]?.diasRestantes).toBe(5);
    });

    it("un plazo fijo de varios meses tiene 15 días, no 5 (no toda plazo fijo es corto)", () => {
      const t = trabajador({
        tipoContrato: "plazo_fijo",
        fechaIngreso: ts(2026, 8, 13),
        fechaTermino: ts(2027, 2, 13), // 6 meses de duración
        documentos: undefined,
        urlContratoAdjunto: undefined,
      });
      const alertas = alertasDeTrabajador(t, HOY);
      expect(alertas.filter((a) => a.tipo === "escrituracion_contrato")[0]?.diasRestantes).toBe(15);
    });

    it("pasado el plazo, queda vencido con días negativos y no se apaga con el tiempo", () => {
      // Ingresó hace mucho: el plazo de 15 días venció hace años y la
      // infracción sigue vigente — no hay corte a los 45 días.
      const t = trabajador({
        fechaIngreso: ts(2020, 1, 1),
        documentos: undefined,
        urlContratoAdjunto: undefined,
      });
      const alertas = alertasDeTrabajador(t, HOY);
      const esc = alertas.find((a) => a.tipo === "escrituracion_contrato");
      expect(esc?.nivel).toBe("vencido");
      expect(esc?.diasRestantes).toBeLessThan(-45);
    });

    it("con el contrato adjunto (documentos.contratoUrl) no hay nada que alertar", () => {
      const t = trabajador({
        fechaIngreso: ts(2026, 1, 1), // muy vencido si no tuviera contrato
        documentos: { contratoUrl: "https://storage.example/c.pdf" },
      });
      expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
    });

    it("con el campo legado urlContratoAdjunto tampoco alerta", () => {
      // El campo plano heredado que algunas fichas viejas usan en vez de
      // `documentos.contratoUrl` — ver ContratoFormModal y su historial.
      const t = trabajador({
        fechaIngreso: ts(2026, 1, 1),
        documentos: undefined,
        urlContratoAdjunto: "https://storage.example/legado.pdf",
      });
      expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
    });

    it("un trabajador finiquitado sin contrato adjunto no genera ruido retroactivo", () => {
      const t = trabajador({
        estado: "finiquitado",
        fechaIngreso: ts(2020, 1, 1),
        documentos: undefined,
        seguridad: { tieneODI: false, eppEntregado: false },
      });
      expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
    });
  });

  describe("feriado acumulado (Art. 70 CT)", () => {
    it("no alerta a quien recién ingresó (devengo bajo)", () => {
      const t = trabajador({ fechaIngreso: ts(2026, 6, 1) });
      const alertas = alertasDeTrabajador(t, HOY);
      expect(alertas.some((a) => a.tipo === "feriado_acumulado")).toBe(false);
    });

    it("alerta cuando el saldo disponible supera el tope de 2 períodos (30 días), sin usados", () => {
      // 6 años de antigüedad y ninguna vacación registrada como usada.
      const t = trabajador({ fechaIngreso: ts(2020, 8, 13) });
      const alertas = alertasDeTrabajador(t, HOY, 0, 0);
      const feriado = alertas.find((a) => a.tipo === "feriado_acumulado");
      expect(feriado).toBeDefined();
      expect(feriado?.nivel).toBe("urgente");
      expect(feriado?.accionSugerida).toContain("Art. 70");
    });

    it("NO alerta si el trabajador sí ha usado feriado y su saldo real está bajo el tope", () => {
      // Misma antigüedad de 6 años que el caso anterior (≈91 días devengados),
      // pero con suficientes días aprobados como para no exceder el tope legal.
      const t = trabajador({ fechaIngreso: ts(2020, 8, 13) });
      const alertas = alertasDeTrabajador(t, HOY, 0, 65); // 65 días ya tomados → 26 disponibles
      expect(alertas.some((a) => a.tipo === "feriado_acumulado")).toBe(false);
    });

    it("sin `diasFeriadoUsados` (parámetro omitido) se asume 0, no rompe la llamada", () => {
      const t = trabajador({ fechaIngreso: ts(2026, 6, 1) });
      expect(() => alertasDeTrabajador(t, HOY)).not.toThrow();
    });
  });

  describe("cotizaciones previsionales del mes (Art. 19 Ley 17.322)", () => {
    it("alerta entre el día 10 y el 12 del mes", () => {
      const hoy11 = new Date(2026, 7, 11); // 11-ago-2026
      const alertas = alertasDeTrabajador(trabajador(), hoy11);
      expect(alertas.some((a) => a.tipo === "cotizaciones_mes")).toBe(true);
    });

    it("no alerta el día 13 (ya es el día de pago) ni antes del día 10", () => {
      const hoy13 = new Date(2026, 7, 13);
      const hoy5 = new Date(2026, 7, 5);
      expect(alertasDeTrabajador(trabajador(), hoy13).some((a) => a.tipo === "cotizaciones_mes")).toBe(false);
      expect(alertasDeTrabajador(trabajador(), hoy5).some((a) => a.tipo === "cotizaciones_mes")).toBe(false);
    });

    it("se deduplica a nivel de nómina: una sola alerta por organización", () => {
      const hoy11 = new Date(2026, 7, 11);
      const nomina = [trabajador({ id: "a" }), trabajador({ id: "b" }), trabajador({ id: "c" })];
      const alertas = calcularVencimientosNomina(nomina, hoy11);
      expect(alertas.filter((a) => a.tipo === "cotizaciones_mes")).toHaveLength(1);
    });
  });

  it("ordena la nómina por urgencia: vencidos primero", () => {
    const nomina = [
      trabajador({ id: "a", vencimientoVisa: ts(2026, 9, 5) }), // proximo
      trabajador({ id: "b", vencimientoVisa: ts(2026, 8, 1) }), // vencido
      trabajador({ id: "c", vencimientoVisa: ts(2026, 8, 16) }), // critico
    ];
    const orden = calcularVencimientosNomina(nomina, HOY).map((a) => a.nivel);
    expect(orden).toEqual(["vencido", "critico", "proximo"]);
  });

  it("calcularVencimientosNomina propaga el mapa de días usados a cada trabajador", () => {
    const t = trabajador({ id: "x", fechaIngreso: ts(2020, 8, 13) });
    const usados = new Map([["x", 65]]);
    const alertas = calcularVencimientosNomina([t], HOY, usados);
    expect(alertas.some((a) => a.tipo === "feriado_acumulado")).toBe(false);
  });

  it("resume contando trabajadores afectados sin duplicar", () => {
    const t = trabajador({
      vencimientoVisa: ts(2026, 8, 1),
      seguridad: { tieneODI: false, eppEntregado: false },
    });
    const resumen = resumirVencimientos(calcularVencimientosNomina([t], HOY));
    expect(resumen.total).toBe(3); // visa + odi + epp
    expect(resumen.trabajadoresAfectados).toBe(1);
    expect(resumen.vencidos).toBe(3);
  });
});
