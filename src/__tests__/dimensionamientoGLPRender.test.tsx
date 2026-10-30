/**
 * Render del panel de equipo GLP: debe mostrar el aviso «Estimativo» mientras las
 * tablas del DS 66 no estén contrastadas, y el total de cilindros del cálculo.
 */
import React from "react";
import { renderToString } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

vi.mock("@/hooks/useEstadoHerramienta", () => ({
  useEstadoHerramienta: (_id: string | null, _h: string, inicial: unknown) => ({
    estado: {
      ...(inicial as object),
      comuna: "El Bosque",
      superficieM2: "68",
      artefactos: [
        { nombre: "Cocina", cantidad: 1 },
        { nombre: "Calefón 13 (l/min)", cantidad: 1 },
      ],
    },
    setEstado: () => undefined,
    cargando: false,
    guardando: false,
    version: 0,
  }),
}));

import DimensionamientoGLP from "@/components/engineering/gas/DimensionamientoGLP";
import { dimensionarEquipoGLP } from "@/lib/gas/ds66";

describe("DimensionamientoGLP (render)", () => {
  it("muestra el aviso de tablas sin contrastar y la cifra calculada", () => {
    const html = renderToString(<DimensionamientoGLP projectId="p1" />);
    expect(html).toContain("Estimativo");
    expect(html).toContain("Total con reposición");
    const r = dimensionarEquipoGLP({
      comuna: "El Bosque",
      superficieM2: 68,
      frecuencia: "intermitente",
      capacidadKg: 45,
      artefactos: [
        { nombre: "Cocina", cantidad: 1 },
        { nombre: "Calefón 13 (l/min)", cantidad: 1 },
      ],
    });
    expect(html).toContain(
      `aria-label="Esquema del equipo: ${r.equipo!.cilindrosEnServicio} cilindros`,
    );
    // 0.C: los dos métodos lado a lado, cada uno con su marca, y la Tabla XIX.
    expect(html).toContain("Por vaporización");
    expect(html).toContain("Por consumo diario");
    expect(html).toContain("Domina · se adopta");
    expect(
      html.split("Tabla no contrastada con el Diario Oficial").length - 1,
    ).toBeGreaterThanOrEqual(3);
    expect(html).toContain("Tabla XIX · distancias mínimas");
    expect(html).toContain("Aplica");
    expect(html).toContain("Numeral DS 66: verificar");
    expect(html).not.toMatch(/\bcumple\b/i);
  });
});
