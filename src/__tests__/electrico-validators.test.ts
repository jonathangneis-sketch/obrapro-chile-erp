/**
 * Tests — Validación dura de entrada del Sistema Eléctrico RIC (Fase A)
 * Motor PURO: corre en entorno node, sin React.
 *
 * Cubre las reglas de negocio: destino obligatorio, sin negativos/cero/no-finitos,
 * fp ∈ (0,1], enteros ≥ 1, al menos un circuito, fase en monofásico.
 */

import { describe, it, expect } from "vitest";
import {
  validarProyectoElectrico,
  validarCircuito,
  esPositivoFinito,
  esEnteroPositivo,
} from "../lib/electrico/validators";
import type {
  ProyectoElectricoInput,
  CircuitoInput,
} from "../lib/electrico/types";

// ── Fixtures ────────────────────────────────────────────────────────────────

function circuitoOk(over: Partial<CircuitoInput> = {}): CircuitoInput {
  return {
    id: "c1",
    nombre: "Alumbrado Estar",
    funcion: "alumbrado",
    conexion: "mono",
    fase: "L1",
    potenciaW: 480,
    cantidad: 1,
    longitudM: 18,
    fp: 0.95,
    ...over,
  };
}

function proyectoOk(
  over: Partial<ProyectoElectricoInput> = {},
): ProyectoElectricoInput {
  return {
    nombre: "Vivienda Test",
    destino: "vivienda",
    empalme: { tipo: "mono", tensionV: 220, potenciaInstaladaW: 4000 },
    ambiente: { temperaturaC: 30, agrupamiento: 3, metodo: "B2" },
    alimentador: { longitudM: 15, material: "Cu" },
    circuitos: [circuitoOk()],
    ...over,
  };
}

// ── Helpers numéricos ─────────────────────────────────────────────────────────

describe("Guards numéricos", () => {
  it("esPositivoFinito rechaza 0, negativos, NaN e Infinity", () => {
    expect(esPositivoFinito(5)).toBe(true);
    expect(esPositivoFinito(0)).toBe(false);
    expect(esPositivoFinito(-3)).toBe(false);
    expect(esPositivoFinito(NaN)).toBe(false);
    expect(esPositivoFinito(Infinity)).toBe(false);
    expect(esPositivoFinito("5" as unknown)).toBe(false);
  });

  it("esEnteroPositivo exige entero ≥ 1", () => {
    expect(esEnteroPositivo(1)).toBe(true);
    expect(esEnteroPositivo(0)).toBe(false);
    expect(esEnteroPositivo(2.5)).toBe(false);
    expect(esEnteroPositivo(-1)).toBe(false);
  });
});

// ── Camino feliz ───────────────────────────────────────────────────────────────

describe("validarProyectoElectrico — entrada válida", () => {
  it("acepta un proyecto correcto", () => {
    const r = validarProyectoElectrico(proyectoOk());
    expect(r.ok).toBe(true);
  });

  it("acepta trifásico 380V sin advertencia de tensión", () => {
    const r = validarProyectoElectrico(
      proyectoOk({
        empalme: { tipo: "tri", tensionV: 380, potenciaInstaladaW: 12000 },
        circuitos: [circuitoOk({ conexion: "tri", fase: undefined })],
      }),
    );
    expect(r.ok).toBe(true);
  });
});

// ── Destino obligatorio (regla central) ─────────────────────────────────────────

describe("Destino de instalación", () => {
  it("rechaza proyecto sin destino", () => {
    const input = proyectoOk();
    // @ts-expect-error — forzamos ausencia de destino
    delete input.destino;
    const r = validarProyectoElectrico(input);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.some((e) => e.codigo === "INPUT-DESTINO")).toBe(true);
    }
  });

  it("rechaza destino no válido", () => {
    const r = validarProyectoElectrico(
      proyectoOk({
        destino:
          "bodega_marciana" as unknown as ProyectoElectricoInput["destino"],
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errores.some((e) => e.codigo === "INPUT-DESTINO")).toBe(true);
    }
  });
});

// ── Valores absurdos ─────────────────────────────────────────────────────────

describe("Rechazo de valores negativos / cero / no-finitos", () => {
  it("rechaza potencia instalada ≤ 0", () => {
    const r = validarProyectoElectrico(
      proyectoOk({
        empalme: { tipo: "mono", tensionV: 220, potenciaInstaladaW: 0 },
      }),
    );
    expect(r.ok).toBe(false);
  });

  it("rechaza longitud de alimentador negativa", () => {
    const r = validarProyectoElectrico(
      proyectoOk({ alimentador: { longitudM: -5, material: "Cu" } }),
    );
    expect(r.ok).toBe(false);
  });

  it("rechaza fp fuera de (0,1]", () => {
    const r1 = validarProyectoElectrico(
      proyectoOk({ circuitos: [circuitoOk({ fp: 0 })] }),
    );
    const r2 = validarProyectoElectrico(
      proyectoOk({ circuitos: [circuitoOk({ fp: 1.4 })] }),
    );
    expect(r1.ok).toBe(false);
    expect(r2.ok).toBe(false);
  });

  it("rechaza potencia de circuito Infinity (bridge anti 0/∞)", () => {
    const r = validarProyectoElectrico(
      proyectoOk({ circuitos: [circuitoOk({ potenciaW: Infinity })] }),
    );
    expect(r.ok).toBe(false);
  });

  it("rechaza cantidad no entera", () => {
    const r = validarProyectoElectrico(
      proyectoOk({ circuitos: [circuitoOk({ cantidad: 2.5 })] }),
    );
    expect(r.ok).toBe(false);
  });

  it("rechaza temperatura fuera de rango físico", () => {
    const r = validarProyectoElectrico(
      proyectoOk({
        ambiente: { temperaturaC: 200, agrupamiento: 3, metodo: "B2" },
      }),
    );
    expect(r.ok).toBe(false);
  });
});

// ── Circuitos ──────────────────────────────────────────────────────────────────

describe("Reglas de circuitos", () => {
  it("rechaza lista de circuitos vacía", () => {
    const r = validarProyectoElectrico(proyectoOk({ circuitos: [] }));
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.errores.some((e) => e.codigo === "INPUT-CIRCUITOS")).toBe(true);
  });

  it("exige fase en circuito monofásico", () => {
    const errs = validarCircuito(
      circuitoOk({ conexion: "mono", fase: undefined }),
      0,
    );
    expect(errs.some((e) => e.codigo === "INPUT-FASE")).toBe(true);
  });

  it("no exige fase en trifásico", () => {
    const errs = validarCircuito(
      circuitoOk({ conexion: "tri", fase: undefined }),
      0,
    );
    expect(errs.some((e) => e.codigo === "INPUT-FASE")).toBe(false);
  });

  it("detecta IDs duplicados", () => {
    const r = validarProyectoElectrico(
      proyectoOk({
        circuitos: [circuitoOk({ id: "x" }), circuitoOk({ id: "x" })],
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.errores.some((e) => e.codigo === "INPUT-ID-DUP")).toBe(true);
  });
});
