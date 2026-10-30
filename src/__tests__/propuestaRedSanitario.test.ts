import { describe, expect, it } from "vitest";
import { SANITARY_ARTIFACTS, type SanitarySegment } from "@/lib/engines/sanitary";
import {
  ARTEFACTOS_TIPICOS,
  completarFaltantesSanitario,
  confirmarPropuestaSanitario,
  contarPropuestosSanitario,
  proponerSegmentosFaltantes,
} from "@/lib/sanitario/propuestaRed";
import {
  estadoSanitarioInicial,
  normalizarEstadoSanitario,
  pendientesSanitario,
} from "@/lib/sanitario/flujo";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";

let c = 0;
const nuevoId = () => `s${++c}`;
const seg = (o: Partial<SanitarySegment> = {}): SanitarySegment => ({
  id: "x", tramo: "T-01", artefactoId: "wc", cantidad: 1, longitudCm: 200, material: "PVC", ...o,
});

describe("artefactos típicos", () => {
  it("todos los ids existen en el catálogo del motor", () => {
    for (const red of Object.values(ARTEFACTOS_TIPICOS))
      for (const lista of Object.values(red))
        for (const t of lista) expect(SANITARY_ARTIFACTS.some((a) => a.id === t.id), t.id).toBe(true);
  });

  it("agua caliente solo propone artefactos con gasto de agua caliente", () => {
    const r = proponerSegmentosFaltantes({
      plantillaId: "vivienda-unifamiliar", red: "AGUA_CALIENTE", existentes: [], catalogo: SANITARY_ARTIFACTS, nuevoId,
    });
    for (const s of r) {
      const art = SANITARY_ARTIFACTS.find((a) => a.id === s.artefactoId)!;
      expect(art.qiCaliente).toBeGreaterThan(0);
    }
    expect(r.map((s) => s.artefactoId)).toEqual(["lavamanos", "ducha", "lavaplatos"]);
  });
});

describe("proponerSegmentosFaltantes", () => {
  it("vivienda, agua fría: 5 artefactos marcados como propuesta", () => {
    const r = proponerSegmentosFaltantes({
      plantillaId: "vivienda-unifamiliar", red: "AGUA_FRIA", existentes: [], catalogo: SANITARY_ARTIFACTS, nuevoId,
    });
    expect(r.map((s) => s.artefactoId)).toEqual(["wc", "lavamanos", "ducha", "lavaplatos", "lavadora"]);
    expect(r.every((s) => s.propuesta === true && s.longitudCm === 200)).toBe(true);
    expect(new Set(r.map((s) => s.tramo)).size).toBe(5);
  });

  it("local comercial propone 2 WC y 2 lavamanos", () => {
    const r = proponerSegmentosFaltantes({
      plantillaId: "local-comercial", red: "AGUA_FRIA", existentes: [], catalogo: SANITARY_ARTIFACTS, nuevoId,
    });
    expect(r.map((s) => [s.artefactoId, s.cantidad])).toEqual([["wc", 2], ["lavamanos", 2]]);
  });

  it("no duplica artefactos existentes ni los modifica", () => {
    const e = seg({ artefactoId: "wc" });
    const r = proponerSegmentosFaltantes({
      plantillaId: "vivienda-unifamiliar", red: "AGUA_FRIA", existentes: [e], catalogo: SANITARY_ARTIFACTS, nuevoId,
    });
    expect(r.some((s) => s.artefactoId === "wc")).toBe(false);
    expect(r).toHaveLength(4);
    expect(e.propuesta).toBeUndefined();
  });

  it("edificio, recinto de salud, sin plantilla o desconocida: no inventa conjuntos", () => {
    for (const plantillaId of ["edificio-habitacional", "recinto-salud", null, undefined, "otra"]) {
      expect(
        proponerSegmentosFaltantes({ plantillaId, red: "AGUA_FRIA", existentes: [], catalogo: SANITARY_ARTIFACTS, nuevoId }),
      ).toEqual([]);
    }
  });
});

describe("completarFaltantesSanitario", () => {
  it("rellena vacíos, marca la propuesta y no pisa lo escrito", () => {
    const { segmentos, completados } = completarFaltantesSanitario([
      seg({ tramo: "", cantidad: 0, longitudCm: 0, material: "" }),
      seg({ id: "y", tramo: "Baño", cantidad: 3, longitudCm: 450, material: "PPR" }),
    ]);
    expect(segmentos[0]).toMatchObject({ tramo: "T-01", cantidad: 1, longitudCm: 200, material: "PVC", propuesta: true });
    expect(segmentos[1]).toEqual({ id: "y", tramo: "Baño", artefactoId: "wc", cantidad: 3, longitudCm: 450, material: "PPR" });
    expect(completados).toBe(4);
  });
});

describe("confirmar, contar y pendiente del flujo", () => {
  it("confirmar limpia la marca", () => {
    const f = [seg({ propuesta: true }), seg({ id: "z" })];
    expect(contarPropuestosSanitario(f)).toBe(1);
    expect(contarPropuestosSanitario(confirmarPropuestaSanitario(f))).toBe(0);
  });

  it("pendiente en el paso Agua solo con tramos propuestos", () => {
    const base = { ...estadoSanitarioInicial(), claseRIDAA: 1 as const, abastecimiento: "MATRIZ" as const, personas: 4, dotacion: 150, artefactosAguaCount: 3, tramosAlcantarilladoCount: 1 };
    const con = pendientesSanitario({ estado: { ...base, propuestosCount: 2 }, datos: DATOS_PROYECTO_VACIOS });
    expect(con.some((p) => p.pasoId === "agua" && /propuestos/.test(p.texto))).toBe(true);
    const sin = pendientesSanitario({ estado: base, datos: DATOS_PROYECTO_VACIOS });
    expect(sin.some((p) => /propuestos/.test(p.texto))).toBe(false);
    expect(normalizarEstadoSanitario({ propuestosCount: 3 }).propuestosCount).toBe(3);
    expect(normalizarEstadoSanitario({}).propuestosCount).toBeUndefined();
  });
});
