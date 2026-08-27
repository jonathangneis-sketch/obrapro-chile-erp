import { describe, it, expect } from "vitest";
import {
  periodoARangoMs,
  resolverContratoVigentePorPeriodo,
  type ContratoParaSeleccion,
} from "../contratoVigente";

const ms = (iso: string) => new Date(iso).getTime();

describe("periodoARangoMs", () => {
  it("cubre el mes completo en UTC (primer ms al último ms)", () => {
    const rango = periodoARangoMs("2026-06");
    expect(rango).not.toBeNull();
    expect(new Date(rango!.desde).toISOString()).toBe("2026-06-01T00:00:00.000Z");
    expect(new Date(rango!.hasta).toISOString()).toBe("2026-06-30T23:59:59.999Z");
  });

  it("formato inválido devuelve null", () => {
    expect(periodoARangoMs("2026/06")).toBeNull();
    expect(periodoARangoMs("")).toBeNull();
  });
});

describe("resolverContratoVigentePorPeriodo", () => {
  it("lista vacía devuelve undefined", () => {
    expect(resolverContratoVigentePorPeriodo([], "2026-06")).toBeUndefined();
  });

  it("elige el contrato cuyo rango cubre el período, aunque hoy ya esté terminado", () => {
    const contratoAntiguo: ContratoParaSeleccion & { id: string } = {
      id: "c1",
      estadoContrato: "terminado",
      fechaInicioMs: ms("2025-01-01"),
      fechaTerminoMs: ms("2026-05-31"),
    };
    const contratoNuevo: ContratoParaSeleccion & { id: string } = {
      id: "c2",
      estadoContrato: "vigente",
      fechaInicioMs: ms("2026-06-01"),
    };
    // Generando Previred de un período ANTERIOR a la renovación: debe
    // elegir el contrato antiguo, no el "vigente" hoy.
    expect(resolverContratoVigentePorPeriodo([contratoAntiguo, contratoNuevo], "2026-03")?.id).toBe(
      "c1",
    );
    expect(resolverContratoVigentePorPeriodo([contratoAntiguo, contratoNuevo], "2026-07")?.id).toBe(
      "c2",
    );
  });

  it("un contrato sin fecha de término se considera vigente hacia adelante indefinidamente", () => {
    const contrato: ContratoParaSeleccion & { id: string } = {
      id: "c1",
      estadoContrato: "vigente",
      fechaInicioMs: ms("2024-01-01"),
    };
    expect(resolverContratoVigentePorPeriodo([contrato], "2030-01")?.id).toBe("c1");
  });

  it("un contrato que empieza DESPUÉS del período no lo cubre", () => {
    const contrato: ContratoParaSeleccion & { id: string } = {
      id: "c1",
      estadoContrato: "vigente",
      fechaInicioMs: ms("2026-08-01"),
    };
    // No hay match por fecha (el único contrato empieza después) → cae al
    // fallback (pool completo), que en este caso solo tiene esa opción.
    expect(resolverContratoVigentePorPeriodo([contrato], "2026-01")?.id).toBe("c1");
  });

  it("sin match por fecha, cae al criterio 'vigente + más reciente' entre TODOS los contratos", () => {
    const terminado: ContratoParaSeleccion & { id: string } = {
      id: "terminado",
      estadoContrato: "terminado",
      fechaInicioMs: ms("2020-01-01"),
      fechaTerminoMs: ms("2020-12-31"),
    };
    const vigente: ContratoParaSeleccion & { id: string } = {
      id: "vigente",
      estadoContrato: "vigente",
      fechaInicioMs: ms("2021-01-01"),
    };
    // Período muy anterior a ambos contratos: ninguno lo cubre por fecha →
    // fallback prefiere el marcado "vigente".
    expect(resolverContratoVigentePorPeriodo([terminado, vigente], "1999-01")?.id).toBe("vigente");
  });

  it("entre dos candidatos del período con el mismo estado, prefiere el de inicio más reciente", () => {
    const c1: ContratoParaSeleccion & { id: string } = {
      id: "c1",
      estadoContrato: "vigente",
      fechaInicioMs: ms("2026-01-01"),
    };
    const c2: ContratoParaSeleccion & { id: string } = {
      id: "c2",
      estadoContrato: "vigente",
      fechaInicioMs: ms("2026-05-01"),
    };
    expect(resolverContratoVigentePorPeriodo([c1, c2], "2026-06")?.id).toBe("c2");
  });
});
