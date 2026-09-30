/**
 * Tests unitarios — Motor CEV (Calificación Energética de Viviendas)
 * Organismo: MINVU · Resolución Exenta N°1636 / N°1802
 * Normativa base: OGUC Art. 4.1.10 / NCh 853:2007
 *
 * Este motor genera un documento/calificación regulatoria oficial, por lo que
 * los umbrales de letra (RANGOS_CEV → getRangosCEV()) y los límites U_max por
 * zona (OGUC 4.1.10, ya cubiertos en thermal.test.ts) deben quedar fijados
 * por tests de regresión estrictos.
 *
 * Verifica:
 *   - Vivienda bien aislada en la zona climática más favorable (A) → letra alta
 *   - Vivienda mal aislada en la zona climática más exigente (H) → letra baja
 *   - ICE = (demanda_real / demanda_referencia) × 100, y su mapeo a letra
 *     según los rangos reales expuestos por getRangosCEV()
 *   - Flag cumpleOGUC: se marca no conforme apenas un elemento supera su
 *     U_max de zona (OGUC 4.1.10), y se listan las observaciones
 *   - Límite exacto de un tramo de letra (comportamiento "<=" de RANGOS_CEV)
 */

import { describe, it, expect } from "vitest";
import {
  calcularCEV,
  getRangosCEV,
  labelTipologia,
  GRADOS_DIA_18,
  DEMANDA_REFERENCIA_KWH_M2,
  CIUDADES_POR_ZONA,
  type InputCEV,
  type LetraCEV,
} from "../lib/engines/cev";

// ── Escala de letras leída de getRangosCEV() (no se asume de memoria) ────────
const RANGOS = getRangosCEV();
const LETRAS_EN_ORDEN = RANGOS.map((r) => r.letra);

describe("Motor CEV — Escala de calificación (getRangosCEV)", () => {
  it("define 9 tramos ordenados ascendentemente por 'max', de A++ a G", () => {
    expect(RANGOS.length).toBe(9);
    expect(LETRAS_EN_ORDEN).toEqual([
      "A++",
      "A+",
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G",
    ]);
    // Estrictamente creciente
    for (let i = 1; i < RANGOS.length; i++) {
      expect(RANGOS[i].max).toBeGreaterThan(RANGOS[i - 1].max);
    }
    // El último tramo (G) debe ser el "catch-all"
    expect(RANGOS[RANGOS.length - 1].max).toBe(Infinity);
  });
});

describe("Motor CEV — calcularCEV()", () => {
  // ──────────────────────────────────────────────────────────────────────────
  // Vivienda bien aislada en la zona más favorable (A: Arica/Iquique,
  // GD18=22, demanda de referencia=8 kWh/m²·año — la más baja de la tabla)
  // Todos los U muy por debajo de los límites OGUC 4.1.10 de zona A.
  // ──────────────────────────────────────────────────────────────────────────
  it("vivienda bien aislada en zona A (más favorable) obtiene letra alta (A++/A+/A)", () => {
    const input: InputCEV = {
      zona: "A",
      tipologia: "dpto_medio",
      superficieUtil: 50,
      orientacionPrincipal: "N",
      elementos: [
        { tipo: "techo", area: 50, U: 0.2 }, // << U_max A techo = 0.84
        { tipo: "muro", area: 60, U: 0.3 }, // << U_max A muro = 2.1
        { tipo: "ventana", area: 8, U: 1.5 }, // << U_max A ventana = 5.8
        { tipo: "puertaOpaca", area: 2, U: 1.0 }, // << U_max A puerta = 3.0
      ],
    };

    const r = calcularCEV(input);

    expect(["A++", "A+", "A"]).toContain(r.letra);
    expect(r.cumpleOGUC).toBe(true);
    expect(r.observaciones).toHaveLength(0);
    expect(r.demandaReferenciaKWhM2).toBe(DEMANDA_REFERENCIA_KWH_M2.A);
    // ICE bajo, coherente con la letra obtenida
    const tramo = RANGOS.find((rg) => r.ICE <= rg.max)!;
    expect(tramo.letra).toBe(r.letra);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Vivienda mal aislada en la zona más exigente por grados-día
  // (H: Osorno/Puerto Montt, GD18=4100 — la más alta de GRADOS_DIA_18,
  // demanda de referencia=278 kWh/m²·año) con U muy por sobre los límites
  // OGUC 4.1.10 de zona H en todos los elementos.
  // ──────────────────────────────────────────────────────────────────────────
  it("vivienda mal aislada en zona H (más exigente) obtiene letra baja (E/F/G)", () => {
    // Confirma que H es efectivamente la zona con más grados-día (más exigente)
    expect(GRADOS_DIA_18.H).toBe(
      Math.max(...Object.values(GRADOS_DIA_18)),
    );

    const input: InputCEV = {
      zona: "H",
      tipologia: "casa_1piso",
      superficieUtil: 80,
      orientacionPrincipal: "S", // orientación menos favorable (mínimas ganancias solares)
      elementos: [
        { tipo: "techo", area: 80, U: 3.0 }, // >> U_max H techo = 0.25
        { tipo: "muro", area: 100, U: 2.0 }, // >> U_max H muro = 0.3
        { tipo: "ventana", area: 15, U: 5.0 }, // >> U_max H ventana = 2.4
        { tipo: "puertaOpaca", area: 3, U: 3.0 }, // >> U_max H puerta = 1.7
        { tipo: "pisoVentilado", area: 80, U: 2.5 }, // >> U_max H piso vent. = 0.32
      ],
    };

    const r = calcularCEV(input);

    expect(["E", "F", "G"]).toContain(r.letra);
    expect(r.cumpleOGUC).toBe(false);
    expect(r.observaciones.length).toBeGreaterThan(0);
    expect(r.demandaReferenciaKWhM2).toBe(DEMANDA_REFERENCIA_KWH_M2.H);
    const tramo = RANGOS.find((rg) => r.ICE <= rg.max)!;
    expect(tramo.letra).toBe(r.letra);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // ICE = (demanda_real / demanda_referencia) × 100 — verificación aritmética
  // Zona D, factores neutros (tipología dpto_alto=1.0, orientación W=1.0,
  // achInfiltracion=0) para poder replicar el cálculo del motor sin depender
  // de constantes privadas (FACTOR_TIPOLOGIA / FACTOR_ORIENTACION).
  //   sumaUA = 100*0.5 + 100*0.5 = 100 W/K (sin infiltración)
  //   demandaBase = (100 × 1500 × 24) / (1000 × 100) = 36 kWh/m²·año
  //   ICE = (36 / 100) × 100 = 36 → tramo max:50 → letra "B"
  // ──────────────────────────────────────────────────────────────────────────
  it("ICE = (demanda/demandaReferencia)×100 y mapea al tramo correcto de getRangosCEV()", () => {
    const input: InputCEV = {
      zona: "D",
      tipologia: "dpto_alto",
      superficieUtil: 100,
      orientacionPrincipal: "W",
      achInfiltracion: 0,
      elementos: [
        { tipo: "techo", area: 100, U: 0.5 },
        { tipo: "muro", area: 100, U: 0.5 },
      ],
    };

    const r = calcularCEV(input);

    const demRef = DEMANDA_REFERENCIA_KWH_M2.D;
    const expectedICE = (r.demandaCalefaccionKWhM2 / demRef) * 100;

    expect(r.demandaReferenciaKWhM2).toBe(demRef);
    expect(r.demandaCalefaccionKWhM2).toBeCloseTo(36, 1);
    expect(r.ICE).toBeCloseTo(36, 1);
    expect(r.ICE).toBeCloseTo(expectedICE, 1);
    expect(r.letra).toBe("B" as LetraCEV);

    // La letra debe corresponder exactamente al tramo hallado en getRangosCEV()
    const tramo = RANGOS.find((rg) => r.ICE <= rg.max)!;
    expect(tramo.letra).toBe(r.letra);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Flag cumpleOGUC (OGUC Art. 4.1.10): se computa por elemento, comparando
  // el U de cada elemento contra U_max de su tipo en la zona. Un solo
  // elemento fuera de norma basta para marcar cumpleOGUC=false y agregar
  // una observación referenciando el artículo.
  // ──────────────────────────────────────────────────────────────────────────
  it("marca cumpleOGUC=false cuando un elemento excede el U_max de zona (OGUC 4.1.10)", () => {
    const input: InputCEV = {
      zona: "D", // U_max muro D = 0.6 W/m²K
      tipologia: "dpto_medio",
      superficieUtil: 60,
      elementos: [
        { tipo: "muro", area: 60, U: 0.6 }, // exactamente en el límite → cumple
        { tipo: "techo", area: 60, U: 0.9, descripcion: "Losa sin aislar" }, // > 0.38 → no cumple
      ],
    };

    const r = calcularCEV(input);

    expect(r.cumpleOGUC).toBe(false);
    expect(r.observaciones.some((o) => o.includes("OGUC Art.4.1.10"))).toBe(
      true,
    );
    expect(r.observaciones.some((o) => o.includes("TECHO"))).toBe(true);
    // El muro (en el límite, no lo excede) no debe generar observación
    expect(r.observaciones.some((o) => o.includes("MURO"))).toBe(false);
  });

  it("marca cumpleOGUC=true cuando todos los elementos están bajo el U_max de zona", () => {
    const input: InputCEV = {
      zona: "D",
      tipologia: "dpto_medio",
      superficieUtil: 60,
      elementos: [
        { tipo: "muro", area: 60, U: 0.5 }, // < 0.6
        { tipo: "techo", area: 60, U: 0.3 }, // < 0.38
      ],
    };

    const r = calcularCEV(input);

    expect(r.cumpleOGUC).toBe(true);
    expect(r.observaciones).toHaveLength(0);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Boundary: demanda ubicada exactamente en el límite superior de un tramo
  // (RANGOS_CEV usa "ICE <= max", por lo tanto el valor límite pertenece al
  // tramo inferior, no al siguiente). Se aísla el cálculo con factores
  // neutros (dpto_alto, orientación W, achInfiltracion=0) y superficieUtil=36
  // para que demandaBase == sumaUA exactamente (1500×24 == 1000×36 == 36000),
  // evitando errores de precisión de punto flotante en el límite.
  //   sumaUA = 100×1.0 = 100 W/K → demanda = 100 kWh/m²·año
  //   ICE = (100/100)×100 = 100.0 → exactamente el max del tramo "D"
  // ──────────────────────────────────────────────────────────────────────────
  it("un ICE exactamente en el límite superior de un tramo (100) queda en ese tramo (D), no en el siguiente (E)", () => {
    const input: InputCEV = {
      zona: "D",
      tipologia: "dpto_alto",
      superficieUtil: 36,
      orientacionPrincipal: "W",
      achInfiltracion: 0,
      elementos: [{ tipo: "muro", area: 100, U: 1.0 }],
    };

    const r = calcularCEV(input);

    expect(r.ICE).toBeCloseTo(100, 1);
    expect(r.letra).toBe("D" as LetraCEV);
  });

  it("un ICE apenas por sobre ese mismo límite (100.1) cae al tramo siguiente (E)", () => {
    const input: InputCEV = {
      zona: "D",
      tipologia: "dpto_alto",
      superficieUtil: 36,
      orientacionPrincipal: "W",
      achInfiltracion: 0,
      elementos: [{ tipo: "muro", area: 100.1, U: 1.0 }],
    };

    const r = calcularCEV(input);

    expect(r.ICE).toBeGreaterThan(100);
    expect(r.letra).toBe("E" as LetraCEV);
  });

  // ──────────────────────────────────────────────────────────────────────────
  // Casos borde / validación de entradas
  // ──────────────────────────────────────────────────────────────────────────
  it("agrega observación cuando superficieUtil es 0 y no divide por cero", () => {
    const input: InputCEV = {
      zona: "D",
      tipologia: "dpto_medio",
      superficieUtil: 0,
      elementos: [{ tipo: "muro", area: 10, U: 0.5 }],
    };

    const r = calcularCEV(input);

    expect(
      r.observaciones.some((o) => o.includes("Superficie útil debe ser mayor a 0")),
    ).toBe(true);
    expect(Number.isFinite(r.demandaCalefaccionKWhM2)).toBe(true);
    expect(Number.isFinite(r.ICE)).toBe(true);
    expect(r.perdidaPorM2).toBe(0); // superficieUtil <= 0 → guard explícito en el motor
  });

  it("agrega observación cuando no se ingresan elementos constructivos", () => {
    const input: InputCEV = {
      zona: "D",
      tipologia: "dpto_medio",
      superficieUtil: 50,
      elementos: [],
    };

    const r = calcularCEV(input);

    expect(
      r.observaciones.some((o) =>
        o.includes("Ingrese al menos un elemento constructivo"),
      ),
    ).toBe(true);
    expect(r.cumpleOGUC).toBe(true); // sin elementos, nada que incumpla
    // La demanda no queda en 0: el motor sigue sumando pérdidas por
    // infiltración (dependen del volumen/ACH, no de los elementos), aunque
    // no se haya ingresado ningún elemento constructivo.
    expect(r.demandaCalefaccionKWhM2).toBeGreaterThan(0);
    expect(r.detalle).toHaveLength(0);
  });
});

describe("Motor CEV — Helpers y constantes normativas", () => {
  it("labelTipologia() retorna una etiqueta legible para cada tipología", () => {
    expect(labelTipologia("casa_1piso")).toBe("Casa 1 piso");
    expect(labelTipologia("casa_2piso")).toBe("Casa 2 pisos");
    expect(labelTipologia("dpto_bajo")).toBe("Depto. piso bajo");
    expect(labelTipologia("dpto_medio")).toBe("Depto. piso medio");
    expect(labelTipologia("dpto_alto")).toBe("Depto. último piso");
  });

  it("CIUDADES_POR_ZONA cubre las 9 zonas climáticas A–I", () => {
    const zonas = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;
    for (const z of zonas) {
      expect(typeof CIUDADES_POR_ZONA[z]).toBe("string");
      expect(CIUDADES_POR_ZONA[z].length).toBeGreaterThan(0);
    }
  });

  it("DEMANDA_REFERENCIA_KWH_M2: zona A (norte extremo) exige menos que zona H (austral)", () => {
    expect(DEMANDA_REFERENCIA_KWH_M2.A).toBeLessThan(
      DEMANDA_REFERENCIA_KWH_M2.H,
    );
  });

  it("GRADOS_DIA_18: zona A (Arica/Iquique) tiene casi cero grados-día frente a zona H (Osorno/Pto. Montt)", () => {
    expect(GRADOS_DIA_18.A).toBeLessThan(100);
    expect(GRADOS_DIA_18.H).toBeGreaterThan(GRADOS_DIA_18.A);
  });
});
