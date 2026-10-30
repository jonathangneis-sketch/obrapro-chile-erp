/**
 * Lectura del estado guardado de la red de gas: formato actual, legado y
 * datos corruptos. El paso «Cálculo» y MemoriaGas leen por aquí.
 */
import { describe, expect, it } from "vitest";
import {
  calcularRedGasGuardada,
  datosRevisionGas,
  leerRedGasGuardada,
} from "@/lib/gas/estadoRedGas";

const fittings = {
  codos90: 0,
  codos45: 0,
  teesFlujoDirecto: 0,
  teesFlujoDerivado: 0,
  llavesPaso: 0,
};

describe("estado guardado de la red de gas", () => {
  it("sin datos o con datos corruptos: null, no una red inventada", () => {
    expect(leerRedGasGuardada(null)).toBeNull();
    expect(leerRedGasGuardada({ tramos: [] })).toBeNull();
    expect(leerRedGasGuardada("x")).toBeNull();
    expect(calcularRedGasGuardada(undefined)).toBeNull();
  });

  it("formato actual: conserva nodos y valida gas y método", () => {
    const red = leerRedGasGuardada({
      gasType: "XX",
      metodoFittings: "OTRO",
      tramos: [
        {
          id: "a",
          nombre: "1→2",
          desde: "1",
          hasta: "2",
          longitudFisicaM: 3,
          diametroInteriorMm: 13.84,
          material: "Cobre Tipo L",
          caudalM3h: 0.5,
          fittings,
        },
        null,
      ],
    });
    expect(red?.gasType).toBe("GLP");
    expect(red?.metodoFittings).toBe("TABLA_IX");
    expect(red?.comuna).toBe("Santiago");
    expect(red?.tramos).toHaveLength(1);
    expect(red?.tramos[0].desde).toBe("1");
  });

  it("formato legado { segments }: se migra sin nodos y se calcula en serie", () => {
    const raw = {
      gasType: "GN",
      segments: [
        {
          id: "s1",
          name: "A",
          lengthPhysicalMeters: 4,
          diameterMm: 20,
          flowRateM3h: 1,
        },
        {
          id: "s2",
          name: "B",
          lengthPhysicalMeters: 2,
          diameterMm: 20,
          flowRateM3h: 1,
        },
      ],
    };
    const red = leerRedGasGuardada(raw);
    expect(red?.tramos.map((t) => t.id)).toEqual(["s1", "s2"]);
    const r = calcularRedGasGuardada(raw);
    expect(r?.gasType).toBe("GN");
    expect(r?.modoAcumulacion).toBe("serie");
    expect(r?.warnings.some((w) => w.startsWith("VERIFICAR_TOPOLOGIA"))).toBe(
      true,
    );
  });
});

describe("datos de la Revisión DS 66 desde la red guardada", () => {
  const derivar = (t: { caudalM3h: number }[]) =>
    t.map((x) => ({ potenciaKw: x.caudalM3h * 10 }));

  it("sin red: todo en cero y hayRed=false (no inventa tramos)", () => {
    const d = datosRevisionGas(null, derivar);
    expect(d).toEqual({ tramos: [], gasType: null, potenciaTotalKw: 0, maxVelocidadMs: 0, hayRed: false });
  });

  it("con red: potencia = suma de artefactos y velocidad máx. del motor", () => {
    const raw = {
      gasType: "GN",
      tramos: [
        { id: "a", nombre: "1→2", desde: "1", hasta: "2", longitudFisicaM: 3, diametroInteriorMm: 13.84, material: "Cobre Tipo L", caudalM3h: 0.5, artefacto: "", fittings },
        { id: "b", nombre: "2→3", desde: "2", hasta: "3", longitudFisicaM: 2, diametroInteriorMm: 13.84, material: "Cobre Tipo L", caudalM3h: 0.25, artefacto: "", fittings },
      ],
    };
    const d = datosRevisionGas(raw, derivar);
    expect(d.hayRed).toBe(true);
    expect(d.gasType).toBe("GN");
    expect(d.tramos).toHaveLength(2);
    expect(d.potenciaTotalKw).toBeCloseTo(7.5, 10);
    // v = Q / A con Q=0,5 m³/h y D=13,84 mm: 0,5/3600 / (π·0,01384²/4) ≈ 0,923 m/s
    expect(d.maxVelocidadMs).toBeGreaterThan(0.5);
    expect(d.maxVelocidadMs).toBeLessThan(2);
  });
});
