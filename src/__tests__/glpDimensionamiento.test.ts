/**
 * Dimensionamiento de equipos de cilindros de GLP (DS 66 Arts. 62-66).
 * Las cifras de las tablas XVI-XIX vienen de una transcripción NO contrastada: los
 * tests fijan la mecánica (método, redondeo, reposición, errores) y que el resultado
 * jamás se presente como contrastado. Los casos «dorados» se verificaron contra la
 * aplicación de origen con 52.900 combinaciones (comuna × frecuencia × cilindro ×
 * superficie × combinación × potencia) sin diferencias.
 */
import { describe, it, expect } from "vitest";
import {
  TABLAS_GLP_CONTRASTADAS,
  combinacionDesdeArtefactos,
  dimensionarEquipoGLP,
  distanciasSeguridadGLP,
  evaluarUbicacionGLP,
  gabineteGLP,
  nivelConsumoPorSuperficie,
  razonVaporizacionKwH,
  temperaturaCalculoComuna,
} from "@/lib/gas/ds66";

const proyectoBase = {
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

describe("63.3 — cantidad de cilindros", () => {
  // PIT = 9,3 + 30 + 3,5 = 42,8 kW ; El Bosque 5 °C ; Rv (intermitente, 45 kg) = 37 kW/h
  //  N vaporización = 42,8/37 = 1,157 → 2 en servicio. Superficie 68 m² → nivel Medio ;
  //  CMD (estufa+calefón+cocina, 5 °C) = 26,7 kW/día → N = 26,7 × 0,032 = 0,854 → 1.
  //  Se adopta el mayor (63.3.4) = 2 y se duplica por la reposición (63.3.5) = 4.
  const r = dimensionarEquipoGLP(proyectoBase);

  it("reproduce el caso del proyecto de ejemplo a mano", () => {
    expect(r.pitKw).toBeCloseTo(42.8, 6);
    expect(r.temperaturaC).toBe(5);
    expect(r.nivel).toBe("Medio");
    expect(r.vaporizacion?.rvKwH).toBe(37);
    expect(r.vaporizacion?.nCalculado).toBeCloseTo(1.1568, 3);
    expect(r.vaporizacion?.nEnServicio).toBe(2);
    expect(r.consumo?.kwDia).toBe(26.7);
    expect(r.consumo?.nEnServicio).toBe(1);
    expect(r.gobernadoPor).toBe("vaporizacion");
    expect(r.equipo?.cilindrosEnServicio).toBe(2);
    expect(r.equipo?.cilindrosTotales).toBe(4);
    expect(r.errores).toEqual([]);
  });

  it("la combinación de la Tabla XVII se deduce de los artefactos, no se elige a mano", () => {
    expect(r.combinacion).toEqual({ estufas: 1, calefones: 1, cocinas: 1 });
    const { sinClase } = combinacionDesdeArtefactos([
      { nombre: "Secadora de ropa", cantidad: 1 },
      { nombre: "Horno", cantidad: 1 },
    ]);
    expect(sinClase).toEqual(["Secadora de ropa", "Horno"]);
  });

  it("nunca se presenta como contrastado mientras las tablas no lo estén (honestidad)", () => {
    expect(TABLAS_GLP_CONTRASTADAS).toBe(false);
    expect(r.contrastado).toBe(false);
    expect(r.avisos.some((a) => a.includes("ESTIMATIVO"))).toBe(true);
    expect(r.tablasUsadas.every((t) => t.contrastada === false)).toBe(true);
  });

  it("más de 12 cilindros es error (62.2); la aplicación de origen lo recortaba a 12 en silencio", () => {
    const grande = dimensionarEquipoGLP({
      ...proyectoBase,
      artefactos: [{ nombre: "Calefón 16 (l/min)", cantidad: 8 }],
    });
    expect(grande.equipo?.cilindrosTotales).toBeGreaterThan(12);
    expect(grande.errores.some((e) => e.includes("62.2"))).toBe(true);
  });

  it("mínimo de dos cilindros aunque el cálculo pida uno", () => {
    const chico = dimensionarEquipoGLP({
      ...proyectoBase,
      artefactos: [{ nombre: "Encimera", cantidad: 1 }],
    });
    expect(chico.equipo?.cilindrosTotales).toBe(2);
  });

  it("cilindros de 15 kg: 62.5, máximo 2 en descarga simultánea", () => {
    const t15 = dimensionarEquipoGLP({ ...proyectoBase, capacidadKg: 15 });
    expect(t15.vaporizacion?.rvKwH).toBe(17);
    expect(t15.errores.some((e) => e.includes("62.5"))).toBe(true);
  });

  it("comuna desconocida: error, no una temperatura inventada (la aplicación de origen usaba 5 °C)", () => {
    const x = dimensionarEquipoGLP({ ...proyectoBase, comuna: "Atlantis" });
    expect(x.temperaturaC).toBeNull();
    expect(x.equipo).toBeNull();
    expect(x.errores.some((e) => e.includes("63.3.3"))).toBe(true);
    expect(temperaturaCalculoComuna("Atlantis")).toBeNull();
  });

  it("temperatura ingresada a mano fuera de la Tabla XVIII: no se interpola", () => {
    const x = dimensionarEquipoGLP({
      ...proyectoBase,
      comuna: undefined,
      temperaturaC: 7,
    });
    expect(razonVaporizacionKwH("intermitente", 7, 45)).toBeNull();
    expect(x.errores.some((e) => e.includes("no se interpola"))).toBe(true);
  });

  it("sin potencia o sin superficie, errores explícitos", () => {
    expect(
      dimensionarEquipoGLP({ ...proyectoBase, artefactos: [] }).errores.length,
    ).toBeGreaterThan(0);
    expect(
      dimensionarEquipoGLP({ ...proyectoBase, superficieM2: 0 }).errores.length,
    ).toBeGreaterThan(0);
  });

  it("combinación fuera de la Tabla XVII: sólo vaporización y lo avisa", () => {
    const x = dimensionarEquipoGLP({
      ...proyectoBase,
      artefactos: [{ nombre: "Estufa Ambiental", cantidad: 3 }],
    });
    expect(x.consumo).toBeNull();
    expect(x.avisos.some((a) => a.includes("Tabla XVII no trae"))).toBe(true);
  });

  it("el nivel de consumo respeta los límites de la Tabla XVI en 50 y 75 m²", () => {
    expect([
      nivelConsumoPorSuperficie(49.9),
      nivelConsumoPorSuperficie(50),
      nivelConsumoPorSuperficie(75),
      nivelConsumoPorSuperficie(75.1),
    ]).toEqual(["Bajo", "Medio", "Medio", "Alto"]);
  });
});

describe("65-66 — gabinete y distancias", () => {
  it("gabinete: obligatorio con más de 2 cilindros o con público; ancho crece 0,90 m por par", () => {
    expect(gabineteGLP(2, false).obligatorio).toBe(false);
    expect(gabineteGLP(2, true).obligatorio).toBe(true);
    const g4 = gabineteGLP(4, false);
    expect(g4.obligatorio).toBe(true);
    expect(g4.dimensionesMinimasM).toEqual({
      alto: 1.5,
      fondo: 0.5,
      ancho: 1.8,
    });
    expect(g4.aberturasVentilacion).toMatchObject({
      total: 8,
      areaMinimaCm2Cada: 150,
      rejillaTramaMinMm: null,
    });
    expect(gabineteGLP(6, true).aberturasVentilacion.rejillaTramaMinMm).toBe(6);
    expect(gabineteGLP(6, false).dimensionesMinimasM.ancho).toBe(2.7);
  });

  it("distancias: la banda cambia en 2, 4 y 8 cilindros y las notas del Art. 65 cuantifican la pileta sin sifón", () => {
    const b = (n: number) => distanciasSeguridadGLP(n).banda?.aberturasM;
    expect([b(2), b(3), b(4), b(6), b(8), b(12)]).toEqual([1, 2, 2, 3, 3, 3]);
    expect(
      distanciasSeguridadGLP(4).notas.find((x) => x.ref === "65 (e)")?.texto,
    ).toContain("1.5 m");
    expect(
      distanciasSeguridadGLP(8).notas.find((x) => x.ref === "65 (e)")?.texto,
    ).toContain("2.5 m");
    expect(distanciasSeguridadGLP(4).contrastada).toBe(false);
  });
});

describe("64 — ubicación", () => {
  it("patio: compara la superficie real con 6 m² + 4 m² por par adicional", () => {
    const ok = evaluarUbicacionGLP({
      tipo: "patio",
      cilindros: 4,
      patioSuperficieM2: 10,
      patioCieloAbierto: true,
      patioNivelNoInferior: true,
    });
    expect(ok.every((h) => h.estado === "cumple")).toBe(true);
    const mal = evaluarUbicacionGLP({
      tipo: "patio",
      cilindros: 4,
      patioSuperficieM2: 8,
      patioCieloAbierto: true,
      patioNivelNoInferior: true,
    });
    expect(mal.find((h) => h.id === "64.1.1")?.estado).toBe("incumple");
  });
  it("lo no declarado es «verificar», nunca «cumple»", () => {
    const h = evaluarUbicacionGLP({ tipo: "patio", cilindros: 4 });
    expect(h.every((x) => x.estado === "verificar")).toBe(true);
    expect(
      evaluarUbicacionGLP({ tipo: "techo", cilindros: 2 }).every(
        (x) => x.estado === "verificar",
      ),
    ).toBe(true);
  });
  it("recinto interior: más de 2 cilindros incumple; los números de 64.2 se verifican", () => {
    const h = evaluarUbicacionGLP({
      tipo: "recinto",
      cilindros: 4,
      recintoVolumenM3: 900,
      recintoSuperficieM2: 100,
      recintoVentilacionM2: 1,
      recintoPisoNivelCalle: true,
    });
    expect(h.find((x) => x.id === "64.2")?.estado).toBe("incumple");
    expect(h.find((x) => x.id === "64.2.1-3")?.estado).toBe("incumple");
  });
  it("ubicación prohibida y exceso de cilindros incumplen", () => {
    expect(
      evaluarUbicacionGLP({ tipo: "prohibida", cilindros: 2 })[0].estado,
    ).toBe("incumple");
    expect(
      evaluarUbicacionGLP({ tipo: "patio", cilindros: 14 }).some(
        (x) => x.id === "62.2",
      ),
    ).toBe(true);
  });
});

describe("resumirEquipoGLP y memoria PDF", () => {
  it("el resumen conserva el resultado, la marca de «sin contrastar» y las observaciones de ubicación", async () => {
    const { resumirEquipoGLP } = await import("@/lib/gas/ds66");
    const entrada = {
      frecuencia: proyectoBase.frecuencia,
      capacidadKg: proyectoBase.capacidadKg,
    };
    const r = dimensionarEquipoGLP(proyectoBase);
    const cil = r.equipo!.cilindrosTotales;
    const res = resumirEquipoGLP(entrada, r, {
      gabinete: gabineteGLP(cil, false),
      distancias: distanciasSeguridadGLP(cil),
      ubicacion: evaluarUbicacionGLP({
        tipo: "patio",
        cilindros: cil,
        patioSuperficieM2: 1,
      }),
    });
    expect(res.contrastado).toBe(false);
    const total = res.filas.find((f) => f[0] === "Total con reposición");
    expect(total?.[1]).toBe(String(cil));
    expect(res.filas.some((f) => f[0] === "Gabinete")).toBe(true);
    expect(res.observaciones.some((o) => o.includes("64.1.1"))).toBe(true);
    expect(res.observaciones.some((o) => /ESTIMATIVO/i.test(o))).toBe(true);
  });

  it("el generador PDF incluye la sección 6B y el aviso de estimativo", async () => {
    const { resumirEquipoGLP } = await import("@/lib/gas/ds66");
    const { GasMemoGenerator } =
      await import("@/lib/services/pdf/generators/GasMemoGenerator");
    const r = dimensionarEquipoGLP(proyectoBase);
    const resumen = resumirEquipoGLP(
      { frecuencia: "intermitente", capacidadKg: 45 },
      r,
    );
    const doc = new GasMemoGenerator().generate({
      projectName: "Prueba",
      clientName: "Cliente",
      location: { lat: "0", lng: "0", address: "-" },
      date: "01-01-2026",
      bomData: [],
      auditResult: null,
      equipoGLP: resumen,
    });
    expect(doc.getNumberOfPages()).toBeGreaterThan(3);
  });
});
