import { describe, expect, it } from "vitest";
import { estadoCertificado, ordenarCertificados, validarCertificado, type CertificadoObra } from "../certificados";

const HOY = "2026-12-29";
const c = (x: Partial<CertificadoObra>) => ({ numero: "123", fechaEmision: "2026-01-10", ...x });

describe("estadoCertificado", () => {
  it.each([
    ["sin número", c({ numero: " " }), "pendiente"],
    ["sin emisión", c({ fechaEmision: undefined }), "pendiente"],
    ["sin vencimiento", c({}), "vigente"],
    ["vence en 31 días", c({ fechaVencimiento: "2027-01-29" }), "vigente"],
    ["vence en 30 días", c({ fechaVencimiento: "2027-01-28" }), "por_vencer"],
    ["vence hoy", c({ fechaVencimiento: HOY }), "por_vencer"],
    ["venció ayer", c({ fechaVencimiento: "2026-12-28" }), "vencido"],
  ])("%s", (_n, cert, esperado) => expect(estadoCertificado(cert, HOY)).toBe(esperado));
});

describe("validarCertificado", () => {
  it("exige tipo y especialidad; lo demás es opcional", () => {
    expect(Object.keys(validarCertificado({}, HOY))).toEqual(["tipo", "especialidad"]);
    expect(validarCertificado({ tipo: "TE1", especialidad: "Electricidad" }, HOY)).toEqual({});
  });
  it("rechaza emisión futura, fecha inexistente y vencimiento anterior a la emisión", () => {
    const b = { tipo: "TE1", especialidad: "Electricidad" };
    expect(validarCertificado({ ...b, fechaEmision: "2026-12-30" }, HOY).fechaEmision).toBeTruthy();
    expect(validarCertificado({ ...b, fechaEmision: "2026-02-31" }, HOY).fechaEmision).toBeTruthy();
    expect(
      validarCertificado({ ...b, fechaEmision: "2026-12-01", fechaVencimiento: "2026-11-01" }, HOY).fechaVencimiento,
    ).toBeTruthy();
  });
});

it("ordenarCertificados pone primero lo vencido", () => {
  const l = [c({ id: "v", tipo: "TE1", especialidad: "E" }), c({ id: "x", tipo: "TC6", especialidad: "G", fechaVencimiento: "2026-01-20" })];
  expect(ordenarCertificados(l as CertificadoObra[], HOY).map((x) => x.id)).toEqual(["x", "v"]);
});
