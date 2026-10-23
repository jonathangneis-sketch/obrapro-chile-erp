import { describe, expect, it } from "vitest";
import { resolverTensionAdmisibleInforme } from "@/lib/domain/soil/estudioGeotecnico";

describe("fuente única de q admisible del informe geotécnico", () => {
  it("no habilita la zapata si solo existe una cifra sin trazabilidad del informe firmado", () => {
    expect(
      resolverTensionAdmisibleInforme({
        tensionAdmisibleKNm2: 150,
        referenciaInforme: "",
        fechaInforme: "",
        profesionalResponsable: "",
      }),
    ).toBeNull();
  });

  it("entrega el valor del informe solo si hay tensión, referencia, fecha e identificación del profesional", () => {
    expect(
      resolverTensionAdmisibleInforme({
        tensionAdmisibleKNm2: 150,
        referenciaInforme: "Informe geotécnico IG-24, pág. 18",
        fechaInforme: "2026-08-12",
        profesionalResponsable: "Ing. Civil Geotécnica, Registro 12345",
      }),
    ).toBe(150);
  });

  it("rechaza una fecha de informe imposible o una tensión no positiva", () => {
    expect(
      resolverTensionAdmisibleInforme({
        tensionAdmisibleKNm2: 150,
        referenciaInforme: "IG-24",
        fechaInforme: "2026-02-30",
        profesionalResponsable: "Profesional responsable",
      }),
    ).toBeNull();
    expect(
      resolverTensionAdmisibleInforme({
        tensionAdmisibleKNm2: 0,
        referenciaInforme: "IG-24",
        fechaInforme: "2026-08-12",
        profesionalResponsable: "Profesional responsable",
      }),
    ).toBeNull();
  });
});
