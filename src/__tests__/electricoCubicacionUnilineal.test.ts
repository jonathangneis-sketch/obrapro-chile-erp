/**
 * Cubicación de materiales (RIC N°18 6.2.5) y unilineal automático (RIC N°18
 * 6.3.15) sumados desde los circuitos reales que dimensiona el motor.
 *
 * Caso manual trazable de la maqueta del dueño: vivienda 72 m², monofásica
 * 220 V — alumbrado 800 W/18 m, enchufes 1750 W/16 m, enchufes cocina
 * 1500 W/10 m y bomba de agua 1500 W/14 m.
 */

import { describe, expect, it } from "vitest";
import { ElectricalEngine, type RICCircuitInput } from "@/lib/engines/electric";
import { cubicarTablero } from "@/lib/electrico/cubicacion";
import {
  cuadrosAnexo184,
  figuraDeCircuito,
} from "@/lib/electrico/cuadroAnexo184";
import {
  dibujarUnilineal,
  entradaUnilinealDesdeAuditoria,
} from "@/lib/electrico/unilineal";
import { estimarIccTablero } from "@/lib/electrico/iccTablero";

const circuito = (
  id: string,
  type: RICCircuitInput["type"],
  powerWatts: number,
  lengthMeters: number,
): RICCircuitInput => ({
  id,
  name: id,
  type,
  powerWatts,
  lengthMeters,
  cantidadCentros: 1,
  location: "INTERIOR",
  phases: 1,
});

const MAQUETA = [
  circuito("Alumbrado", "ALUMBRADO", 800, 18),
  circuito("Enchufes", "ENCHUFES", 1750, 16),
  circuito("Enchufes cocina", "ENCHUFES", 1500, 10),
  circuito("Bomba de agua", "INDUSTRIAL", 1500, 14),
];

describe("Caso maqueta — vivienda 72 m², 4 circuitos", () => {
  const audit = ElectricalEngine.auditTablero({
    id: "tda",
    name: "T.D.A.",
    phases: 1,
    circuits: MAQUETA,
  });

  it("cubicación suma los circuitos reales (RIC N°18 6.2.5)", () => {
    const cub = cubicarTablero(audit);
    // El motor elige 1×10 A en los cuatro (menor In ≥ Id con In ≤ Iz corregida).
    expect(cub.disyuntores).toEqual([
      expect.objectContaining({ polos: 1, amperes: 10, cantidad: 4 }),
    ]);
    const fn = (s: number) =>
      cub.conductores.find(
        (c) => c.funcion === "fase-neutro" && c.seccionMm2 === s,
      )?.metros;
    const pe = (s: number) =>
      cub.conductores.find(
        (c) => c.funcion === "proteccion" && c.seccionMm2 === s,
      )?.metros;
    // Fase + neutro: alumbrado 18·2 = 36 m de 1,5 mm²; resto (16+10+14)·2 = 80 m de 2,5 mm².
    expect(fn(1.5)).toBe(36);
    expect(fn(2.5)).toBe(80);
    // PE igual a la fase hasta 25 mm² (RIC N°06 Anexo 6.7): 18 m y 40 m.
    expect(pe(1.5)).toBe(18);
    expect(pe(2.5)).toBe(40);
    // Tabla 4.17, 3 conductores (F+N+PE): 1,5 → Ø16; 2,5 → Ø20.
    expect(cub.ductos).toEqual([
      expect.objectContaining({
        diametroMm: 16,
        metros: 18,
        estado: "calculado",
      }),
      expect.objectContaining({
        diametroMm: 20,
        metros: 40,
        estado: "calculado",
      }),
    ]);
    expect(cub.ductos[0].fuente).toContain("4.17");
    expect(cub.totales.conductorM).toBe(174);
    expect(cub.totales.ductoM).toBe(58);
    // 4 disyuntores + 2 diferenciales + 1 general.
    expect(cub.totales.protecciones).toBe(7);
    expect(cub.pendientes.some((p) => p.includes("Alimentador"))).toBe(true);
  });

  it("unilineal: SVG con general, diferenciales, los 4 circuitos y sin colores fijos", () => {
    const u = dibujarUnilineal(
      entradaUnilinealDesdeAuditoria(audit, {
        alimentadorSeccionMm2: 6,
        alimentadorLargoM: 8,
        icc: estimarIccTablero({
          iccEmpalmeKA: 6,
          alimentadorSeccionMm2: 6,
          alimentadorLargoM: 8,
          fases: audit.computedTablero.phases === 3 ? 3 : 1,
        }),
        esquemaTierra: "TN-S",
        resistenciaTierraOhm: 12.2,
        proteccionGeneral: { marca: "Marca G", modelo: "G-1", icuKA: "6" },
        protecciones: Object.fromEntries(
          audit.computedTablero.circuits.map((c) => [
            c.id,
            { marca: "Marca X", modelo: "X-1", icuKA: "6" },
          ]),
        ),
      }),
    );
    expect(u.svg.startsWith("<svg")).toBe(true);
    expect(u.svg).toContain("RIC N°18 6.3.15");
    expect(u.svg).toContain("General 2×");
    expect(u.svg).toContain("30 mA");
    expect(u.svg.match(/<circle/g)?.length).toBe(1 + 4); // medidor + 4 circuitos
    expect(u.svg).toContain("Bomba de agua");
    expect(u.svg).toContain("R 12,2 Ω");
    expect(u.svg).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    expect(u.pendientes).toEqual([]);
  });
});

describe("Cubicación y unilineal — bordes", () => {
  it("tramo de 25 m: ducto «verificar» por RIC N°04 7.16.1.13", () => {
    const a = ElectricalEngine.auditTablero({
      id: "t",
      name: "T",
      phases: 1,
      circuits: [circuito("Patio", "ENCHUFES", 1000, 25)],
    });
    const cub = cubicarTablero(a);
    expect(cub.ductos[0].estado).toBe("verificar");
    expect(cub.ductos[0].nota).toContain("7.16.1.13");
  });

  it("tablero vacío: sin partidas ni protección general", () => {
    const a = ElectricalEngine.auditTablero({
      id: "t",
      name: "T",
      phases: 1,
      circuits: [],
    });
    const cub = cubicarTablero(a);
    expect(cub.general).toBeNull();
    expect(cub.totales).toEqual({ conductorM: 0, ductoM: 0, protecciones: 0 });
    const u = dibujarUnilineal(entradaUnilinealDesdeAuditoria(a));
    expect(u.pendientes).toContain("Protección general");
  });

  it("unilineal escapa nombres y rotula lo no declarado como «verificar»", () => {
    const a = ElectricalEngine.auditTablero({
      id: "t",
      name: "T",
      phases: 1,
      circuits: [circuito("<b>Taller</b>", "FUERZA", 2000, 12)],
    });
    const u = dibujarUnilineal(entradaUnilinealDesdeAuditoria(a));
    expect(u.svg).not.toContain("<b>");
    expect(u.svg).toContain("&lt;b&gt;");
    expect(u.svg).toContain("R por verificar");
    expect(u.pendientes).toEqual(
      expect.arrayContaining([
        "Sección del alimentador",
        "Resistencia de puesta a tierra",
        "Esquema de conexión a tierra",
      ]),
    );
  });
});

describe("Cuadro de cargas Anexo 18.4 (RIC N°18) — caso maqueta", () => {
  const audit = ElectricalEngine.auditTablero({
    id: "tda",
    name: "T.D.A.",
    phases: 1,
    circuits: MAQUETA,
  });

  const figura = (f: "18.4.1" | "18.4.2" | "18.4.3") =>
    cuadrosAnexo184({ audit }).cuadros.find((c) => c.figura === f)!;

  it("separa por figura y numera 1..n en el orden del tablero", () => {
    // Sin datos de motor, la bomba no puede llenar las columnas MOTOR N°, In,
    // H.P. ni PARTIDA de la figura 18.4.2: se presenta en el cuadro 18.4.1.
    expect(
      figura("18.4.1").filas.map((f) => [f.numero, f.celdas.ubicacion]),
    ).toEqual([
      [1, "Alumbrado"],
      [2, "Enchufes"],
      [3, "Enchufes cocina"],
      [4, "Bomba de agua"],
    ]);
    expect(figura("18.4.2").filas).toEqual([]);
    expect(figura("18.4.3").filas).toEqual([]);
    expect(figura("18.4.1").filas[0].celdas).toMatchObject({
      potenciaW: "800",
      disy: "1×10 A",
      dif: "2×40 A 30 mA",
      cond: "1.5 H07Z1-K",
      ducto: "PVC 16",
    });
  });

  it("al declarar datos de motor, el circuito pasa al cuadro de fuerza", () => {
    const conMotor = ElectricalEngine.auditTablero({
      id: "tda",
      name: "T.D.A.",
      phases: 1,
      circuits: MAQUETA.map((c) =>
        c.id === "Bomba de agua"
          ? { ...c, motorHp: 2, motorIn: 7.5, partida: "Directa" as const }
          : c,
      ),
    });
    const fuerza = cuadrosAnexo184({ audit: conMotor }).cuadros.find(
      (c) => c.figura === "18.4.2",
    )!;
    expect(fuerza.filas.map((f) => f.celdas.ubicacion)).toEqual([
      "Bomba de agua",
    ]);
    expect(fuerza.filas[0].celdas).toMatchObject({
      hp: "2.0",
      inA: "7.5",
      directa: "X",
      indirecta: "",
    });
  });

  it("el cuadro 18.4.1 totaliza centros y potencia", () => {
    expect(figura("18.4.1").total).toMatchObject({ potenciaW: "5550" });
  });

  it("resumen 18.4.4: potencia total = instalada; exigible solo con más de un cuadro", () => {
    const { resumenCargas } = cuadrosAnexo184({ audit });
    expect(resumenCargas.potenciaTotalKw).toBeCloseTo(5.55, 6);
    expect(resumenCargas.exigible).toBe(false);
  });

  it("figuraDeCircuito: climatización → 18.4.3; fuerza e IRVE → 18.4.2", () => {
    expect(figuraDeCircuito({ type: "CLIMATIZACION" })).toBe("18.4.3");
    expect(figuraDeCircuito({ type: "IRVE" })).toBe("18.4.2");
    expect(figuraDeCircuito({ type: "EMERGENCIA" })).toBe("18.4.1");
    expect(figuraDeCircuito({ type: "INDUSTRIAL" })).toBe("18.4.1");
    expect(figuraDeCircuito({ type: "INDUSTRIAL", motorHp: 1 })).toBe("18.4.2");
  });
});
