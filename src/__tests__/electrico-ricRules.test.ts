/**
 * Tests — Reglas RIC por destino + Checklist RIC 19 (Fase B)
 * Motor PURO: entorno node, sin React.
 */

import { describe, it, expect } from "vitest";
import { reglasPorDestino } from "../lib/electrico/ricRules";
import { construirChecklistRIC19 } from "../lib/electrico/ricChecklist";
import type {
  ResumenCumplimiento,
  ReglaActivada,
} from "../lib/electrico/types";

// ── reglasPorDestino ────────────────────────────────────────────────────────

describe("reglasPorDestino — activación por destino", () => {
  it("recinto_medico activa RIC 11 como regla dura", () => {
    const reglas = reglasPorDestino("recinto_medico");
    const ric11 = reglas.find((r) => r.pliego === "RIC11");
    expect(ric11).toBeDefined();
    expect(ric11?.esDura).toBe(true);
    expect(ric11?.cumple).toBeNull(); // requiere verificación manual
  });

  it("industrial activa RIC 12 (explosivo) como hipótesis, no dura", () => {
    const reglas = reglasPorDestino("industrial", { ambienteExplosivo: true });
    const ric12 = reglas.find((r) => r.pliego === "RIC12");
    expect(ric12).toBeDefined();
    expect(ric12?.trazabilidad).toBe("hipotesis");
    expect(ric12?.esDura).toBe(false);
  });

  it("no activa RIC 12 si el contexto descarta atmósfera explosiva", () => {
    const reglas = reglasPorDestino("industrial", { ambienteExplosivo: false });
    expect(reglas.some((r) => r.pliego === "RIC12")).toBe(false);
  });

  it("lugar_concurrencia activa RIC 11 (educacional/evacuación) dura", () => {
    const reglas = reglasPorDestino("lugar_concurrencia");
    expect(reglas.some((r) => r.pliego === "RIC11" && r.esDura)).toBe(true);
  });

  it("vivienda activa RIC 11 por baño/ducha (conservadora, no dura)", () => {
    const reglas = reglasPorDestino("vivienda");
    const bano = reglas.find((r) => r.descripcion.includes("bañera"));
    expect(bano).toBeDefined();
    expect(bano?.trazabilidad).toBe("conservadora");
    expect(bano?.esDura).toBe(false);
  });

  it("ninguna regla inventa número de artículo (codigo = pliego)", () => {
    const todas = (
      [
        "vivienda",
        "comercial",
        "oficinas",
        "industrial",
        "recinto_medico",
        "estacionamiento",
        "lugar_concurrencia",
      ] as const
    ).flatMap((d) => reglasPorDestino(d));
    for (const r of todas) {
      expect(["RIC11", "RIC12", "RIC13"]).toContain(r.codigo);
      expect(["verificada", "conservadora", "hipotesis"]).toContain(
        r.trazabilidad,
      );
    }
  });
});

// ── construirChecklistRIC19 ──────────────────────────────────────────────────

function resumenOk(
  over: Partial<ResumenCumplimiento> = {},
): ResumenCumplimiento {
  return {
    entradaValida: true,
    circuitos: [{ nombre: "C1", cumpleTerminal: true, cumpleAmpacidad: true }],
    caidaTotalMaxPct: 3.2,
    balanceCumple: true,
    reglasDestino: [],
    ...over,
  };
}

describe("construirChecklistRIC19 — bloqueo de exportación", () => {
  it("permite exportar cuando todo cumple y no hay reglas duras pendientes", () => {
    const ck = construirChecklistRIC19(resumenOk());
    expect(ck.completo).toBe(true);
    expect(ck.bloqueaExportacion).toBe(false);
  });

  it("bloquea si la entrada no es válida", () => {
    const ck = construirChecklistRIC19(resumenOk({ entradaValida: false }));
    expect(ck.bloqueaExportacion).toBe(true);
  });

  it("bloquea si un circuito excede ΔV terminal", () => {
    const ck = construirChecklistRIC19(
      resumenOk({
        circuitos: [
          { nombre: "C1", cumpleTerminal: false, cumpleAmpacidad: true },
        ],
      }),
    );
    expect(ck.bloqueaExportacion).toBe(true);
    expect(ck.items.find((i) => i.id === "dv-terminal")?.cumplido).toBe(false);
  });

  it("bloquea si ΔV total > 5%", () => {
    const ck = construirChecklistRIC19(resumenOk({ caidaTotalMaxPct: 6.1 }));
    expect(ck.bloqueaExportacion).toBe(true);
  });

  it("bloquea si desbalance de fases incumple", () => {
    const ck = construirChecklistRIC19(resumenOk({ balanceCumple: false }));
    expect(ck.bloqueaExportacion).toBe(true);
  });

  it("una regla DURA pendiente (cumple=null) bloquea hasta confirmación", () => {
    const reglaDura: ReglaActivada = {
      codigo: "RIC11",
      pliego: "RIC11",
      destino: "recinto_medico",
      descripcion: "Sala médica",
      exigencia: "RCD 30mA",
      trazabilidad: "conservadora",
      cumple: null,
      esDura: true,
    };
    const ck = construirChecklistRIC19(
      resumenOk({ reglasDestino: [reglaDura] }),
    );
    expect(ck.bloqueaExportacion).toBe(true);
  });

  it("una regla DURA confirmada (cumple=true) no bloquea", () => {
    const reglaDura: ReglaActivada = {
      codigo: "RIC11",
      pliego: "RIC11",
      destino: "recinto_medico",
      descripcion: "Sala médica",
      exigencia: "RCD 30mA",
      trazabilidad: "conservadora",
      cumple: true,
      esDura: true,
    };
    const ck = construirChecklistRIC19(
      resumenOk({ reglasDestino: [reglaDura] }),
    );
    expect(ck.bloqueaExportacion).toBe(false);
  });

  it("una regla NO dura pendiente NO bloquea (solo advierte)", () => {
    const reglaBlanda: ReglaActivada = {
      codigo: "RIC12",
      pliego: "RIC12",
      destino: "industrial",
      descripcion: "Posible Ex",
      exigencia: "Confirmar zonas",
      trazabilidad: "hipotesis",
      cumple: null,
      esDura: false,
    };
    const ck = construirChecklistRIC19(
      resumenOk({ reglasDestino: [reglaBlanda] }),
    );
    expect(ck.bloqueaExportacion).toBe(false);
    expect(ck.items.some((i) => i.severidad === "advertencia")).toBe(true);
  });
});
