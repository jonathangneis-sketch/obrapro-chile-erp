import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useEstadoHerramienta", () => ({
  useEstadoHerramienta: (
    _id: string,
    _herramienta: string,
    inicial: object,
  ) => ({
    estado: {
      ...inicial,
      tensionAdmisibleKNm2: 150,
      referenciaInforme: "IG-24, pág. 18",
      fechaInforme: "2026-08-12",
      profesionalResponsable: "Ing. Civil Geotécnica, Registro 12345",
    },
    setEstado: () => undefined,
    cargando: false,
    guardando: false,
    version: 1,
  }),
}));

import SuelosEstudioPanel from "@/components/engineering/SuelosEstudioPanel";

describe("SuelosEstudioPanel", () => {
  it("muestra q adm del informe trazable como dato que alimenta la zapata", () => {
    const html = renderToStaticMarkup(<SuelosEstudioPanel projectId="p1" />);
    expect(html).toContain("150 kN/m²");
    expect(html).toContain("IG-24, pág. 18");
    expect(html).toContain("Registro 12345");
    expect(html).toContain("La zapata consume este mismo valor del proyecto");
  });
});
