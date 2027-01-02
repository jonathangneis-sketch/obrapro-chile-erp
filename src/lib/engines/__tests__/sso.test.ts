import { describe, expect, it } from "vitest";
import {
  calcularTasasSUSESO,
  evaluarIPER,
  generarMatrizIPER,
  resumirAccidentes,
  type AccidenteRegistro,
} from "../sso";

describe("motor SSO: casos de cálculo manual", () => {
  it("calcula IF, IG e IIF por millón de horas con 2 accidentes, 10 días y 200.000 HH", () => {
    const resultado = calcularTasasSUSESO({
      accidentes: 2,
      diasPerdidos: 10,
      horasHombre: 200_000,
      trabajadoresPromedio: 100,
      periodoMeses: 2,
    });

    expect(resultado).toMatchObject({
      IF: 10,
      IG: 50,
      IIF: 0.5,
      TI: 2,
      accidentesPorMes: 1,
      resumen: {
        accidentes: 2,
        diasPerdidos: 10,
        horasHombre: 200_000,
        diasPerdidosPorAccidente: 5,
      },
    });
  });

  it("no calcula tasas SUSESO cuando las horas-hombre son cero", () => {
    const resultado = calcularTasasSUSESO({
      accidentes: 0,
      diasPerdidos: 0,
      horasHombre: 0,
    });

    expect(resultado.IF).toBe(0);
    expect(resultado.observaciones).toContain(
      "Horas-hombre debe ser mayor a 0 para calcular tasas.",
    );
  });

  it("multiplica probabilidad por consecuencia en la matriz IPER de referencia", () => {
    const resultado = evaluarIPER({ probabilidad: 3, consecuencia: 4 });

    expect(resultado.nivelRiesgo).toBe(12);
    expect(resultado.clasificacion).toBe("moderado");
  });

  it("genera las 25 combinaciones de la matriz IPER 5×5", () => {
    expect(generarMatrizIPER()).toHaveLength(25);
  });

  it("resume conteo y días por gravedad sin alterar los registros", () => {
    const accidentes: AccidenteRegistro[] = [
      {
        id: "A-1",
        fecha: "2026-01-01",
        tipo: "grave",
        diasPerdidos: 4,
        descripcion: "Caso de ejemplo",
        resuelto: false,
      },
      {
        id: "A-2",
        fecha: "2026-01-02",
        tipo: "fatal",
        diasPerdidos: 0,
        descripcion: "Caso de ejemplo",
        resuelto: false,
      },
    ];

    expect(resumirAccidentes(accidentes)).toEqual({
      total: 2,
      porGravedad: {
        leve: 0,
        grave: 1,
        fatal: 1,
        enfermedad_profesional: 0,
      },
      diasPerdidosTotal: 4,
      fatal: true,
      // Campo nuevo: los accidentes de trayecto se cuentan aparte (aquí no hay).
      trayecto: 0,
    });
  });

  it("los accidentes de trayecto quedan fuera del total, del desglose y de los días (DS 67)", () => {
    const r = resumirAccidentes([
      { id: "a", fecha: "2026-11-02", tipo: "leve", diasPerdidos: 3, descripcion: "x", resuelto: false },
      { id: "b", fecha: "2026-11-03", tipo: "grave", diasPerdidos: 20, descripcion: "x", resuelto: false, trayecto: true },
    ]);
    expect(r.total).toBe(1);
    expect(r.porGravedad.grave).toBe(0);
    expect(r.diasPerdidosTotal).toBe(3);
    expect(r.trayecto).toBe(1);
  });
});

describe("accidentesDelPeriodo", () => {
  it("deja solo los accidentes de los últimos N meses hasta hoy", async () => {
    const { accidentesDelPeriodo } = await import("../sso");
    const lista = [
      { id: "viejo", fecha: "2026-07-15" },
      { id: "borde", fecha: "2026-07-16" },
      { id: "reciente", fecha: "2027-01-10" },
      { id: "futuro", fecha: "2027-01-16" },
    ];
    expect(accidentesDelPeriodo(lista, 6, "2027-01-15").map((a) => a.id)).toEqual(["borde", "reciente"]);
    expect(accidentesDelPeriodo(lista, 12, "2027-01-15").map((a) => a.id)).toEqual(["viejo", "borde", "reciente"]);
  });
});

describe("seguimiento IPER (plazo, revisión, riesgo residual)", () => {
  it("marca vencido el ítem abierto con plazo pasado, no el cerrado", async () => {
    const { iperVencido, detalleSeguimientoIPER } = await import("../sso");
    expect(iperVencido({ plazo: "2027-01-10", estado: "pendiente" }, "2027-01-15")).toBe(true);
    expect(iperVencido({ plazo: "2027-01-10", estado: "cerrado" }, "2027-01-15")).toBe(false);
    expect(iperVencido({ plazo: "2027-01-15", estado: "en_proceso" }, "2027-01-15")).toBe(false);
    const fmt = (iso: string) => iso.split("-").reverse().join("-");
    expect(
      detalleSeguimientoIPER(
        { plazo: "2027-01-10", estado: "pendiente", fechaRevision: "2027-12-31", riesgoResidual: " Bajo " },
        "2027-01-15",
        fmt,
      ),
    ).toBe("Plazo 10-01-2027 (vencido) · Revisión 31-12-2027 · Residual: Bajo");
    expect(detalleSeguimientoIPER({ plazo: "", estado: "pendiente" }, "2027-01-15", fmt)).toBe("");
  });
});
