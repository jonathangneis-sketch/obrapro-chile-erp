/**
 * Regresiones de estado inicial de las memorias de ingeniería.
 *
 * Una obra nueva no debe nacer con tramos, cámaras, consumos ni ubicaciones
 * inventadas: la memoria se llena con lo que declara el proyectista.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const leer = (ruta: string) =>
  readFileSync(new URL(ruta, import.meta.url), "utf8");

describe("estado inicial de las memorias", () => {
  it("gas parte sin tramos ni comuna inventada", () => {
    const fuente = leer("../components/engineering/gas/MemoriaGas.tsx");
    const inicio = fuente.indexOf("function construirEstadoInicial");
    const bloque = fuente.slice(inicio, inicio + 500);

    expect(bloque).toContain("tramos: []");
    expect(bloque).toContain('comuna: ""');
    expect(bloque).not.toContain("Cocina 4 Platos");
    expect(bloque).not.toContain('comuna: "Santiago"');
  });

  it("sanitario parte sin redes, cámaras ni consumo inventado", () => {
    const fuente = leer(
      "../components/engineering/sanitario/MemoriaSanitaria.tsx",
    );
    const inicio = fuente.indexOf("function construirEstadoInicial");
    const bloque = fuente.slice(inicio, inicio + 600);

    expect(bloque).toContain("AGUA_FRIA: []");
    expect(bloque).toContain("sewerCamaras: []");
    expect(bloque).toContain("sewerTramos: []");
    expect(bloque).toContain("personas: 0");
    expect(bloque).toContain("dotacion: 0");
    expect(bloque).toContain("sewerCotaInicial: 0");
    expect(bloque).not.toContain("Vivienda Unifamiliar");
    // La captura usa cámaras: el conteo de tramos se deriva de pares consecutivos.
    expect(fuente).toContain("Math.max(0, (sewerCamaras?.length || 0) - 1)");
  });

  it("las herramientas embebidas usan el modo flujo (sin encabezado de página duplicado)", () => {
    expect(
      leer("../components/engineering/gas/flujo/PasoRedGas.tsx"),
    ).toContain('vista="flujo"');
    expect(
      leer("../components/engineering/sanitario/flujo/PasoAguaSanitario.tsx"),
    ).toContain('vista="flujo"');
    expect(
      leer(
        "../components/engineering/sanitario/flujo/PasoAlcantarilladoSanitario.tsx",
      ),
    ).toContain('vista="flujo"');
  });

  it("el paso de cálculo sanitario no inventa clase, personas ni dotación", () => {
    const fuente = leer(
      "../components/engineering/sanitario/flujo/PasoCalculoSanitario.tsx",
    );

    expect(fuente).toContain("claseRIDAA = null");
    expect(fuente).toContain("dotacion = 0");
    expect(fuente).toContain("personas = 0");
    expect(fuente).toContain('{claseRIDAA ? `Clase ${claseRIDAA}` : "—"}');
  });
});
