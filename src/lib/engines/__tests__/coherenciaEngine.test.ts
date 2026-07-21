/**
 * Tests del Motor de Coherencia Constructiva — ObraPro Chile
 * Reglas CUB / APU / PRE / XRE contra estados sintéticos de herramientas.
 */

import { describe, it, expect } from "vitest";
import {
  evaluarCoherencia,
  normalizarUnidad,
  type EntradaCoherencia,
} from "../coherenciaEngine";
import { CubicacionEngine } from "../cubicacion";
import type { APUDetallado } from "../apuEngine";

// ── Fixtures ──────────────────────────────────────────────────────────────────

const filaLosa = {
  id: "f1",
  params: { tipo: "losa_hormigon" as const, largo: 5, ancho: 4, alto: 0.15 },
  capitulo: "1. Obra Gruesa",
};

function apuValida(): APUDetallado {
  return {
    id: "a1",
    codigo: "1.1",
    descripcion: "Hormigón losa",
    unidad: "m3",
    cantidad: 3,
    materiales: [
      {
        id: "m1",
        descripcion: "H25",
        unidad: "m3",
        precioComercial: 95000,
        consumo: 1.05,
      },
    ],
    manoObra: [
      {
        id: "mo1",
        cargo: "oficial",
        sueldoDiarioCLP: 45000,
        rendimientoHD: 0.5,
      },
    ],
    herramientas: [],
  };
}

// ── Reporte limpio ────────────────────────────────────────────────────────────

describe("Coherencia — proyecto sano", () => {
  it("sin estados no hay hallazgos y es coherente", () => {
    const r = evaluarCoherencia({});
    expect(r.coherente).toBe(true);
    expect(r.hallazgos).toHaveLength(0);
  });

  it("cadena consistente no genera errores", () => {
    const cub = CubicacionEngine.calcular(filaLosa.params);
    const entrada: EntradaCoherencia = {
      cubicaciones: { filas: [filaLosa] },
      apu: { partidas: [apuValida()], leyesPct: 0.65 },
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "it_f1",
                codigo: "1.1",
                descripcion: "Losa",
                unidad: "m³",
                cantidad: cub.cantidadTotal,
                precioUnitario: 185000,
                totalNeto: cub.cantidadTotal * 185000,
              },
            ],
          },
        ],
      },
    };
    const r = evaluarCoherencia(entrada);
    expect(r.errores).toBe(0);
    expect(r.coherente).toBe(true);
  });
});

// ── Reglas individuales ───────────────────────────────────────────────────────

describe("APU-01 — leyes sociales", () => {
  it("error si está fuera de rango absoluto", () => {
    const r = evaluarCoherencia({ apu: { partidas: [], leyesPct: 0.1 } });
    expect(
      r.hallazgos.some((h) => h.regla === "APU-01" && h.severidad === "error"),
    ).toBe(true);
  });

  it("advertencia si es académico (< 60%)", () => {
    const r = evaluarCoherencia({ apu: { partidas: [], leyesPct: 0.45 } });
    const h = r.hallazgos.find((x) => x.regla === "APU-01");
    expect(h?.severidad).toBe("advertencia");
  });
});

describe("APU-02 — partida sin respaldo", () => {
  it("detecta partida APU sin insumos", () => {
    const vacia: APUDetallado = {
      id: "a2",
      codigo: "1.2",
      descripcion: "Sin análisis",
      unidad: "m2",
      cantidad: 10,
      materiales: [],
      manoObra: [],
      herramientas: [],
    };
    const r = evaluarCoherencia({ apu: { partidas: [vacia], leyesPct: 0.65 } });
    expect(r.hallazgos.some((h) => h.regla === "APU-02")).toBe(true);
  });
});

describe("PRE — presupuesto", () => {
  it("PRE-01: cantidad o precio en cero es error", () => {
    const r = evaluarCoherencia({
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "p1",
                codigo: "1.1",
                descripcion: "X",
                unidad: "m2",
                cantidad: 0,
                precioUnitario: 1000,
              },
            ],
          },
        ],
      },
    });
    expect(
      r.hallazgos.some((h) => h.regla === "PRE-01" && h.severidad === "error"),
    ).toBe(true);
  });

  it("PRE-03: código de otro capítulo genera advertencia", () => {
    const r = evaluarCoherencia({
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "p2",
                codigo: "3.1",
                descripcion: "Instalación en capítulo equivocado",
                unidad: "un",
                cantidad: 1,
                precioUnitario: 5000,
                totalNeto: 5000,
              },
            ],
          },
        ],
      },
    });
    expect(r.hallazgos.some((h) => h.regla === "PRE-03")).toBe(true);
  });

  it("PRE-04: total neto desincronizado es error", () => {
    const r = evaluarCoherencia({
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "p3",
                codigo: "1.1",
                descripcion: "Deriva",
                unidad: "m2",
                cantidad: 10,
                precioUnitario: 1000,
                totalNeto: 99999,
              },
            ],
          },
        ],
      },
    });
    expect(
      r.hallazgos.some((h) => h.regla === "PRE-04" && h.severidad === "error"),
    ).toBe(true);
  });

  it("PRE-02: unidades equivalentes (m² ≡ m2) NO generan hallazgo", () => {
    const r = evaluarCoherencia({
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "p4",
                codigo: "1.1",
                descripcion: "Notación",
                unidad: "m²",
                cantidad: 2,
                precioUnitario: 100,
                totalNeto: 200,
              },
            ],
          },
        ],
      },
    });
    expect(r.hallazgos.some((h) => h.regla === "PRE-02")).toBe(false);
  });
});

describe("XRE-01 — desincronización cubicación → presupuesto", () => {
  it("detecta cantidad distinta a la cubicación vigente", () => {
    const r = evaluarCoherencia({
      cubicaciones: { filas: [filaLosa] },
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "it_f1",
                codigo: "1.1",
                descripcion: "Losa desactualizada",
                unidad: "m³",
                cantidad: 99, // la cubicación vigente da ~3.15 m³
                precioUnitario: 185000,
                totalNeto: 99 * 185000,
              },
            ],
          },
        ],
      },
    });
    expect(
      r.hallazgos.some((h) => h.regla === "XRE-01" && h.severidad === "error"),
    ).toBe(true);
  });

  it("detecta partida cuya fila de origen ya no existe", () => {
    const r = evaluarCoherencia({
      cubicaciones: { filas: [] },
      presupuesto: {
        capitulos: [
          {
            id: "1",
            nombre: "Obra Gruesa",
            partidas: [
              {
                id: "it_huerfana",
                codigo: "1.1",
                descripcion: "Huérfana",
                unidad: "m³",
                cantidad: 1,
                precioUnitario: 1000,
                totalNeto: 1000,
              },
            ],
          },
        ],
      },
    });
    const h = r.hallazgos.find((x) => x.regla === "XRE-01");
    expect(h?.severidad).toBe("advertencia");
  });
});

describe("ECO — coherencia económica con config vigente", () => {
  const config = {
    version: 2,
    ambito: "proyecto" as const,
    proyectoId: "p1",
    leyesSocialesPct: 0.65,
    gastosGenerales: { pct: 12, base: "CD" as const },
    imprevistos: { pct: 3, base: "CD" as const },
    utilidad: { pct: 8, base: "CD" as const },
    ivaPct: 19,
    vigenciaDesde: "2026-01-01T00:00:00.000Z",
    actualizadoPor: "test",
    razon: "test",
  };

  it("ECO-01: cierre divergente del presupuesto genera advertencia", () => {
    const r = evaluarCoherencia({
      configEconomica: config,
      presupuesto: {
        capitulos: [],
        cierre: { gastosGeneralesPct: 10, utilidadPct: 10, imprevistosPct: 3 },
      },
    });
    expect(r.hallazgos.some((h) => h.regla === "ECO-01")).toBe(true);
  });

  it("ECO-02: leyes sociales del APU distintas de la config genera advertencia", () => {
    const r = evaluarCoherencia({
      configEconomica: config,
      apu: { partidas: [], leyesPct: 0.75 },
    });
    expect(r.hallazgos.some((h) => h.regla === "ECO-02")).toBe(true);
  });

  it("alineado con la config no genera hallazgos ECO", () => {
    const r = evaluarCoherencia({
      configEconomica: config,
      apu: { partidas: [], leyesPct: 0.65 },
      presupuesto: {
        capitulos: [],
        cierre: { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 },
      },
    });
    expect(r.hallazgos.filter((h) => h.regla.startsWith("ECO")).length).toBe(0);
  });
});

describe("normalizarUnidad", () => {
  it("equivalencias de notación", () => {
    expect(normalizarUnidad("m²")).toBe("m2");
    expect(normalizarUnidad("m³")).toBe("m3");
    expect(normalizarUnidad("ml")).toBe("m");
  });
});
