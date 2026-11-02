import { describe, expect, it } from "vitest";
import {
  calcularRetencionDatos,
  listarRegistrosFueraDePlazo,
  type RegistroPersonalCustodia,
} from "../retencionDatos";

describe("Dominio de Retención de Datos y Privacidad (Ley 21.719)", () => {
  it("mantiene en custodia obligatoria documentos laborales con menos de 5 años", () => {
    const res = calcularRetencionDatos(
      "documento_laboral",
      "2023-05-10",
      "2026-11-01",
    );
    expect(res.enCustodiaObligatoria).toBe(true);
    expect(res.accionRecomendada).toBe("conservar");
    expect(res.permiteBorradoFisico).toBe(false);
    expect(res.fechaLimiteCustodia).toBe("2028-05-10");
  });

  it("recomienda anonimizar y bloquear documentos laborales vencidos para preservar integridad", () => {
    const res = calcularRetencionDatos(
      "documento_laboral",
      "2020-01-15",
      "2026-11-01",
    );
    expect(res.enCustodiaObligatoria).toBe(false);
    expect(res.accionRecomendada).toBe("anonimizar_y_bloquear");
    expect(res.permiteBorradoFisico).toBe(false);
    expect(res.advertenciaIntegridad).toContain("anonimiza");
  });

  it("aplica plazo de 6 años para documentos tributarios (Arts. 200 y 201 Código Tributario)", () => {
    const vigente = calcularRetencionDatos(
      "documento_tributario",
      "2021-03-01",
      "2026-11-01",
    );
    expect(vigente.enCustodiaObligatoria).toBe(true);
    expect(vigente.aniosCustodiaExigida).toBe(6);
    expect(vigente.fechaLimiteCustodia).toBe("2027-03-01");

    const vencido = calcularRetencionDatos(
      "documento_tributario",
      "2019-10-01",
      "2026-11-01",
    );
    expect(vencido.enCustodiaObligatoria).toBe(false);
    expect(vencido.accionRecomendada).toBe("anonimizar_y_bloquear");
  });

  it("permite purgar registros sin deber de integridad histórica tras su período (e.g. logs)", () => {
    const log = calcularRetencionDatos(
      "log_auditoria",
      "2024-01-01",
      "2026-11-01",
    );
    expect(log.enCustodiaObligatoria).toBe(false);
    expect(log.accionRecomendada).toBe("purgar");
    expect(log.permiteBorradoFisico).toBe(true);
  });

  it("listarRegistrosFueraDePlazo filtra exactamente los registros cuya custodia legal ha expirado", () => {
    const lote: RegistroPersonalCustodia[] = [
      { id: "1", tipoDato: "documento_laboral", fechaEvento: "2018-01-01" }, // vencido (> 5 años)
      { id: "2", tipoDato: "documento_laboral", fechaEvento: "2024-06-01" }, // vigente (< 5 años)
      { id: "3", tipoDato: "log_auditoria", fechaEvento: "2023-01-01" }, // vencido (> 2 años)
      { id: "4", tipoDato: "documento_tributario", fechaEvento: "2022-01-01" }, // vigente (< 6 años)
    ];

    const fueraDePlazo = listarRegistrosFueraDePlazo(lote, "2026-11-01");
    expect(fueraDePlazo.length).toBe(2);
    expect(fueraDePlazo.map((f) => f.registro.id)).toEqual(["1", "3"]);
  });
});

