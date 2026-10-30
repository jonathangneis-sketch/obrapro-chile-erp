import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useEstadoHerramienta", () => ({
  useEstadoHerramienta: (_id: string, _h: string, inicial: object) => ({
    estado: inicial,
    setEstado: () => undefined,
    cargando: false,
    guardando: false,
    version: 1,
  }),
}));
vi.mock("@/contexts/ProjectContext", () => ({
  useProject: () => ({ activeProject: null }),
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ sesion: null }),
}));
vi.mock("@/lib/repositories/IngenieriaRepository", () => ({
  IngenieriaRepository: {
    cargarCalculo: async () => null,
    guardarCalculo: async () => undefined,
  },
}));

import FlujoEstructural from "@/components/engineering/estructural/flujo/FlujoEstructural";
import FlujoSuelos from "@/components/engineering/suelos/flujo/FlujoSuelos";

describe("Flujos Estructural y Suelos (render de entrada)", () => {
  it("Estructural abre en el paso Tipo con pasos y pendientes", () => {
    const html = renderToStaticMarkup(<FlujoEstructural projectId="p1" />);
    expect(html).toContain("Ingeniería estructural");
    expect(html).toContain("Análisis sísmico");
    expect(html).toContain("Vivienda de albañilería");
    expect(html).toContain("Elige el sistema estructural");
  });

  it("Suelos abre en el paso Tipo y pide elegir para qué es el estudio", () => {
    const html = renderToStaticMarkup(<FlujoSuelos projectId="p1" />);
    expect(html).toContain("Mecánica de suelos");
    expect(html).toContain("Fundaciones superficiales");
    expect(html).toContain("Elige para qué se necesita el estudio de suelos");
  });
});
