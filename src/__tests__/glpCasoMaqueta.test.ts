/**
 * Caso por defecto de la maqueta del dueño (gascalc.html), rastreado a mano.
 *
 * ESTIMACIÓN DE REFERENCIA, TABLAS NO CONTRASTADAS: las Tablas XVI, XVII,
 * XVIII y XIX, las temperaturas por comuna y la fórmula f.7 del DS 66 se
 * publicaron como imagen en el Diario Oficial del 19-07-2007 y la
 * transcripción del motor (`glpTablasTranscritas.ts`) no se ha contrastado.
 * Esta prueba fija la mecánica del cálculo, no la validez de las cifras.
 *
 *   El Bosque → 5 °C (tabla transcrita). 68 m² → nivel Medio (Tabla XVI: 50–75 m²).
 *   Cocina 9,3 + Calefón 13 L/min 30 + Estufa mural chica 3,5 = 42,8 kW (63.3.1).
 *   Intermitente, cilindro 45 kg.
 *   Vaporización (f.6, Tabla XVIII): Rv = 37 kW/h → 42,8 / 37 = 1,157 → 2 → ×2 = 4.
 *   Consumo diario (f.7, Tabla XVII): CMD 1 estufa + 1 calefón + 1 cocina = 26,7 kW/día
 *     → 26,7 × 0,032 = 0,854 → 1 → ×2 = 2.
 *   Se adopta el mayor (63.3.4) y se duplica (63.3.5): 4 cilindros; domina vaporización.
 *   Gabinete obligatorio: más de 2 cilindros (66.1).
 *   Tabla XIX, fila «2–4»: aberturas 2 m; conductores < 380 V 0,3 m y ≥ 380 V 2 m;
 *     cámaras/vías 1 m; chispas 2 m.
 */
import { describe, expect, it } from "vitest";
import {
  TABLAS_GLP_CONTRASTADAS,
  dimensionarEquipoGLP,
  distanciasSeguridadGLP,
  gabineteGLP,
  resumirEquipoGLP,
  temperaturaCalculoComuna,
} from "@/lib/gas/ds66";
import {
  MARCA_TABLA_NO_CONTRASTADA,
  etiquetaTemperaturaGLP,
  filasTablaXIX,
  metodosCilindrosGLP,
} from "@/lib/gas/glpVista";

const CASO_MAQUETA = {
  comuna: "El Bosque",
  superficieM2: 68,
  frecuencia: "intermitente" as const,
  capacidadKg: 45 as const,
  artefactos: [
    { nombre: "Cocina", cantidad: 1 },
    { nombre: "Calefón 13 (l/min)", cantidad: 1 },
    { nombre: "Estufa Mural chica", cantidad: 1 },
  ],
};

const textoDe = (x: unknown) => JSON.stringify(x);

describe("GLP — caso por defecto de la maqueta (estimación de referencia)", () => {
  const r = dimensionarEquipoGLP(CASO_MAQUETA);

  it("datos de entrada: 5 °C, nivel Medio y 42,8 kW", () => {
    expect(temperaturaCalculoComuna("El Bosque")).toBe(5);
    expect(r.temperaturaC).toBe(5);
    expect(r.nivel).toBe("Medio");
    expect(r.pitKw).toBeCloseTo(9.3 + 30 + 3.5, 9);
    expect(r.combinacion).toEqual({ estufas: 1, calefones: 1, cocinas: 1 });
  });

  it("vaporización: 42,8 / 37 = 1,16 → 2 → ×2 = 4", () => {
    const { vaporizacion } = metodosCilindrosGLP(r);
    expect(vaporizacion?.dato.valor).toBe(37);
    expect(vaporizacion?.nCalculado).toBeCloseTo(42.8 / 37, 9);
    expect(vaporizacion?.nCalculado).toBeCloseTo(1.16, 2);
    expect(vaporizacion?.nEnServicio).toBe(2);
    expect(vaporizacion?.conReposicion).toBe(4);
    expect(vaporizacion?.expresion).toBe("42,8 / 37");
  });

  it("consumo diario: 26,7 × 0,032 = 0,85 → 1 → ×2 = 2", () => {
    const { consumo } = metodosCilindrosGLP(r);
    expect(consumo?.dato.valor).toBe(26.7);
    expect(consumo?.nCalculado).toBeCloseTo(26.7 * 0.032, 9);
    expect(consumo?.nCalculado).toBeCloseTo(0.85, 2);
    expect(consumo?.nEnServicio).toBe(1);
    expect(consumo?.conReposicion).toBe(2);
    expect(consumo?.expresion).toBe("26,7 × 0,032");
  });

  it("se adoptan 4 cilindros y domina la vaporización (63.3.4 y 63.3.5)", () => {
    const m = metodosCilindrosGLP(r);
    expect(r.equipo?.cilindrosEnServicio).toBe(2);
    expect(r.equipo?.cilindrosTotales).toBe(4);
    expect(r.gobernadoPor).toBe("vaporizacion");
    expect(m.vaporizacion?.domina).toBe(true);
    expect(m.consumo?.domina).toBe(false);
    expect(r.errores).toEqual([]);
  });

  it("gabinete obligatorio por tener más de 2 cilindros (66.1)", () => {
    const g = gabineteGLP(r.equipo!.cilindrosTotales, false);
    expect(g.obligatorio).toBe(true);
    expect(g.motivo).toContain("66.1");
  });

  it("Tabla XIX: aplica la fila 2–4 y sólo esa", () => {
    const { filas, contrastada } = filasTablaXIX(r.equipo!.cilindrosTotales);
    const aplicadas = filas.filter((f) => f.aplica);
    expect(aplicadas).toHaveLength(1);
    expect(aplicadas[0]).toMatchObject({
      rango: "2–4",
      aberturasM: 2,
      conductoresMenor380VM: 0.3,
      conductoresMayorIgual380VM: 2,
      camarasViasM: 1,
      chispasM: 2,
    });
    expect(contrastada).toBe(false);
    // Bordes de banda: 2 cae en «0–2», 5 en «4–8», 0 en ninguna.
    expect(filasTablaXIX(2).filas.find((f) => f.aplica)?.rango).toBe("0–2");
    expect(filasTablaXIX(5).filas.find((f) => f.aplica)?.rango).toBe("4–8");
    expect(filasTablaXIX(0).filas.some((f) => f.aplica)).toBe(false);
  });

  it("cada método lleva la marca de tabla no contrastada", () => {
    const m = metodosCilindrosGLP(r);
    expect(TABLAS_GLP_CONTRASTADAS).toBe(false);
    expect(m.vaporizacion?.marca).toBe(MARCA_TABLA_NO_CONTRASTADA);
    expect(m.consumo?.marca).toBe(MARCA_TABLA_NO_CONTRASTADA);
    expect(r.contrastado).toBe(false);
    expect(r.avisos.some((a) => a.includes("ESTIMATIVO"))).toBe(true);
  });

  it("el resultado nunca dice «cumple» mientras las tablas no estén contrastadas", () => {
    const cil = r.equipo!.cilindrosTotales;
    const resumen = resumirEquipoGLP(CASO_MAQUETA, r, {
      gabinete: gabineteGLP(cil, false),
      distancias: distanciasSeguridadGLP(cil),
    });
    expect(resumen.contrastado).toBe(false);
    const todo = textoDe({
      r,
      resumen,
      metodos: metodosCilindrosGLP(r),
      xix: filasTablaXIX(cil),
      notas: distanciasSeguridadGLP(cil).notas,
    });
    expect(todo).not.toMatch(/\bcumple\b/i);
    expect(
      resumen.filas.some(([, , ref]) => ref.includes("sin contrastar")),
    ).toBe(true);
  });
});

describe("GLP — comuna fuera de la tabla de temperaturas", () => {
  it("«verificar zona»: temperatura null, sin equipo y sin 5 °C supuesto", () => {
    const r = dimensionarEquipoGLP({
      ...CASO_MAQUETA,
      comuna: "Puerto Williams",
    });
    expect(temperaturaCalculoComuna("Puerto Williams")).toBeNull();
    expect(r.temperaturaC).toBeNull();
    expect(etiquetaTemperaturaGLP(r)).toBe("Verificar zona");
    expect(r.equipo).toBeNull();
    expect(r.vaporizacion).toBeNull();
    expect(r.consumo).toBeNull();
    expect(r.errores.some((e) => e.includes("63.3.3"))).toBe(true);
    const m = metodosCilindrosGLP(r);
    expect(m.vaporizacion).toBeNull();
    expect(m.consumo).toBeNull();
  });

  it("con la comuna en la tabla la etiqueta es la temperatura", () => {
    expect(etiquetaTemperaturaGLP(dimensionarEquipoGLP(CASO_MAQUETA))).toBe(
      "5 °C",
    );
  });
});
