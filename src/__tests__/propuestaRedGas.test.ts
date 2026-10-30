import { describe, expect, it } from "vitest";
import type { GasTramoDomainInput } from "@/lib/domain/gas/types";
import {
  ARTEFACTOS_POR_PLANTILLA,
  completarFaltantesGas,
  confirmarPropuestaGas,
  contarPropuestosGas,
  proponerTramosFaltantes,
  type ArtefactoCatalogo,
} from "@/lib/gas/propuestaRed";
import { PLANTILLAS_GAS } from "@/lib/gas/flujo";

const CATALOGO: ArtefactoCatalogo[] = [
  { id: "cocina_4", name: "Cocina 4 Platos", powerKw: 10, caudalGLP: 0.39, caudalGN: 1.05 },
  { id: "calefon_11", name: "Calefón 11L", powerKw: 20, caudalGLP: 0.78, caudalGN: 2.09 },
  { id: "calefactor", name: "Calefactor Ambiental", powerKw: 5, caudalGLP: 0.19, caudalGN: 0.52 },
  { id: "caldera_mural", name: "Caldera Mural 24kW", powerKw: 24, caudalGLP: 0.94, caudalGN: 2.51 },
];

let c = 0;
const nuevoId = () => `t${++c}`;

const tramo = (over: Partial<GasTramoDomainInput> = {}): GasTramoDomainInput => ({
  id: "x",
  nombre: "T",
  longitudFisicaM: 4,
  diametroInteriorMm: 13.84,
  material: "Cobre Tipo L",
  caudalM3h: 0.39,
  fittings: { codos90: 0, codos45: 0, teesFlujoDirecto: 0, teesFlujoDerivado: 0, llavesPaso: 0 },
  ...over,
});

describe("proponerTramosFaltantes", () => {
  it("cada plantilla apunta a artefactos que existen en el catálogo", () => {
    for (const p of PLANTILLAS_GAS) {
      const ids = ARTEFACTOS_POR_PLANTILLA[p.id];
      expect(ids, p.id).toBeDefined();
      for (const id of ids) expect(CATALOGO.some((a) => a.id === id), id).toBe(true);
    }
  });

  it("vivienda GN: un tramo por artefacto con el caudal GN del catálogo, desde el medidor", () => {
    const r = proponerTramosFaltantes({
      plantillaId: "gn-vivienda", gasType: "GN", existentes: [], catalogo: CATALOGO, nuevoId,
    });
    expect(r.map((t) => t.artefacto)).toEqual(["Cocina 4 Platos", "Calefón 11L", "Calefactor Ambiental"]);
    expect(r.map((t) => t.caudalM3h)).toEqual([1.05, 2.09, 0.52]);
    expect(r.every((t) => t.desde === "1" && t.propuesta === true)).toBe(true);
    expect(new Set(r.map((t) => t.hasta)).size).toBe(3);
  });

  it("GLP usa el caudal GLP", () => {
    const r = proponerTramosFaltantes({
      plantillaId: "glp-cilindros-vivienda", gasType: "GLP", existentes: [], catalogo: CATALOGO, nuevoId,
    });
    expect(r.map((t) => t.caudalM3h)).toEqual([0.39, 0.78]);
  });

  it("no duplica un artefacto que la red ya tiene y no toca los existentes", () => {
    const existente = tramo({ artefacto: "Cocina 4 Platos", desde: "1", hasta: "2" });
    const r = proponerTramosFaltantes({
      plantillaId: "glp-cilindros-vivienda", gasType: "GLP", existentes: [existente], catalogo: CATALOGO, nuevoId,
    });
    expect(r).toHaveLength(1);
    expect(r[0].artefacto).toBe("Calefón 11L");
    expect(r[0].hasta).toBe("3"); // sigue después del mayor nodo usado
    expect(existente.propuesta).toBeUndefined();
  });

  it("plantilla desconocida o sin elegir no propone nada", () => {
    for (const plantillaId of [null, undefined, "inexistente"]) {
      expect(
        proponerTramosFaltantes({ plantillaId, gasType: "GN", existentes: [], catalogo: CATALOGO, nuevoId }),
      ).toEqual([]);
    }
  });

  it("gas de ciudad calcula el caudal desde la potencia, sin NaN", () => {
    const r = proponerTramosFaltantes({
      plantillaId: "gn-comercio", gasType: "GC", existentes: [], catalogo: CATALOGO, nuevoId,
    });
    expect(Number.isFinite(r[0].caudalM3h)).toBe(true);
    expect(r[0].caudalM3h).toBeGreaterThan(0);
  });
});

describe("completarFaltantesGas", () => {
  it("rellena lo vacío, no pisa lo escrito y marca la propuesta", () => {
    const { tramos, completados } = completarFaltantesGas(
      [tramo({ longitudFisicaM: 0, diametroInteriorMm: 0, caudalM3h: 0, artefacto: "Cocina 4 Platos" })],
      "GLP", CATALOGO,
    );
    expect(tramos[0].longitudFisicaM).toBe(5);
    expect(tramos[0].diametroInteriorMm).toBe(13.84);
    expect(tramos[0].caudalM3h).toBe(0.39);
    expect(tramos[0].propuesta).toBe(true);
    expect(completados).toBeGreaterThanOrEqual(3);
  });

  it("un tramo completo queda idéntico", () => {
    const t = tramo({ desde: "1", hasta: "2" });
    const { tramos, completados } = completarFaltantesGas([t], "GN", CATALOGO);
    expect(tramos[0]).toEqual(t);
    expect(completados).toBe(0);
  });

  it("caudal vacío sin artefacto conocido no se inventa", () => {
    const { tramos } = completarFaltantesGas(
      [tramo({ caudalM3h: 0, artefacto: "Otro", desde: "1", hasta: "2" })], "GN", CATALOGO,
    );
    expect(tramos[0].caudalM3h).toBe(0);
  });
});

describe("confirmarPropuestaGas y contarPropuestosGas", () => {
  it("confirmar limpia la marca sin tocar valores", () => {
    const filas = [tramo({ propuesta: true }), tramo({ id: "y" })];
    expect(contarPropuestosGas(filas)).toBe(1);
    const ok = confirmarPropuestaGas(filas);
    expect(contarPropuestosGas(ok)).toBe(0);
    expect(ok[0].longitudFisicaM).toBe(4);
  });
});

import { estadoGasInicial, normalizarEstadoGas, pendientesGas } from "@/lib/gas/flujo";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";

describe("pendiente de propuesta en el flujo de Gas", () => {
  it("con tramos propuestos aparece un pendiente en el paso Red; sin ellos no", () => {
    const base = { ...estadoGasInicial(), tipoGas: "GN" as const, etapaPresion: "BajaPresion" as const, artefactosCount: 2, tramosCount: 2 };
    const con = pendientesGas({ estado: { ...base, propuestosCount: 2 }, datos: DATOS_PROYECTO_VACIOS });
    expect(con.some((p) => p.pasoId === "red" && /propuestos/.test(p.texto))).toBe(true);
    const sin = pendientesGas({ estado: base, datos: DATOS_PROYECTO_VACIOS });
    expect(sin.some((p) => /propuestos/.test(p.texto))).toBe(false);
  });

  it("el estado guardado sin el campo se normaliza sin propuestos", () => {
    expect(normalizarEstadoGas({}).propuestosCount).toBeUndefined();
    expect(normalizarEstadoGas({ propuestosCount: 3 }).propuestosCount).toBe(3);
    expect(normalizarEstadoGas({ propuestosCount: "x" }).propuestosCount).toBeUndefined();
  });
});
