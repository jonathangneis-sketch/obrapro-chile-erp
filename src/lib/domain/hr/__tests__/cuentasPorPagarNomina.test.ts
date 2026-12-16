import { describe, expect, it } from "vitest";
import { diaDelMesSiguiente, idObligacionNomina, planificarObligacionesNomina } from "../cuentasPorPagarNomina";

const base = {
  liquidacionId: "liq-12345-abc",
  trabajadorNombre: "Ana Prueba",
  trabajadorRut: "11.111.111-1",
  periodo: "2026-11",
  liquido: 800_000,
  previredTrabajador: 176_000,
  previredEmpleador: 78_000,
  previredYaAgregado: false,
  hoyISO: "2026-12-01",
};

describe("planificarObligacionesNomina", () => {
  it("sueldo líquido vence el día 5 y Previred el 13 del mes siguiente", () => {
    const [sueldo, previred] = planificarObligacionesNomina(base);
    expect(sueldo).toMatchObject({ concepto: "sueldo_liquido", monto: 800_000, fechaVencimiento: "2026-12-05", origen: "nomina", estado: "Pendiente" });
    expect(previred).toMatchObject({ concepto: "previred_liquidacion", monto: 254_000, fechaVencimiento: "2026-12-13", entidad: "PREVIRED" });
  });

  it("diciembre vence en enero del año siguiente", () => {
    expect(diaDelMesSiguiente("2026-12", 5)).toBe("2027-01-05");
    expect(planificarObligacionesNomina({ ...base, periodo: "2026-12" })[0].fechaVencimiento).toBe("2027-01-05");
  });

  it("no duplica Previred si el archivo del período ya generó la deuda agregada", () => {
    expect(planificarObligacionesNomina({ ...base, previredYaAgregado: true })).toHaveLength(1);
  });

  it("sin cotizaciones no hay deuda de Previred; sin líquido no hay deuda de sueldo", () => {
    expect(planificarObligacionesNomina({ ...base, previredTrabajador: 0, previredEmpleador: 0 })).toHaveLength(1);
    expect(planificarObligacionesNomina({ ...base, liquido: 0 }).map((o) => o.concepto)).toEqual(["previred_liquidacion"]);
  });

  it("id determinístico por liquidación y concepto", () => {
    expect(idObligacionNomina("L1", "sueldo_liquido")).toBe("nomina_L1_sueldo_liquido");
  });
});
