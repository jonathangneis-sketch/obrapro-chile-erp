import { describe, it, expect } from "vitest";
import {
  contarDias,
  fechaFinLegal,
  validarAusencia,
  resumenAusenciasPeriodo,
  diasRemunerablesConAusencias,
  ausenciasQueSeCruzan,
  type AusenciaRRHH,
} from "../ausencias";

const FERIADOS = ["2026-10-12", "2026-10-31", "2026-11-01"];

function ausencia(p: Partial<AusenciaRRHH>): AusenciaRRHH {
  return {
    organizationId: "org",
    trabajadorId: "t1",
    tipo: "licencia_medica",
    fechaInicio: "2026-10-01",
    fechaFin: "2026-10-01",
    dias: 1,
    estado: "registrada",
    ...p,
  };
}

describe("contarDias", () => {
  it("cuenta días corridos inclusive", () => {
    expect(contarDias("2026-10-01", "2026-10-10", "corridos")).toBe(10);
  });
  it("cuenta días hábiles sin fines de semana ni feriados", () => {
    // 09-oct (vie) al 14-oct (mié): vie 9, [sáb, dom], lun 12 feriado, mar 13, mié 14
    expect(contarDias("2026-10-09", "2026-10-14", "habiles", FERIADOS)).toBe(3);
  });
  it("devuelve 0 con fechas invertidas o inválidas", () => {
    expect(contarDias("2026-10-10", "2026-10-01", "corridos")).toBe(0);
    expect(contarDias("x", "2026-10-01", "corridos")).toBe(0);
  });
});

describe("fechaFinLegal", () => {
  it("Art. 66 hijo: 10 días corridos", () => {
    expect(fechaFinLegal("permiso_fallecimiento_hijo", "2026-10-05")).toBe("2026-10-14");
  });
  it("Art. 66 padre o madre: 4 días hábiles, saltando fin de semana y feriado", () => {
    // jue 08, vie 09, [sáb, dom, lun 12 feriado], mar 13, mié 14 → 4.° hábil = mié 14
    expect(fechaFinLegal("permiso_fallecimiento_padre_madre", "2026-10-08", FERIADOS)).toBe("2026-10-14");
  });
  it("Art. 207 bis matrimonio: 5 días hábiles", () => {
    expect(fechaFinLegal("permiso_matrimonio", "2026-10-05", FERIADOS)).toBe("2026-10-09");
  });
  it("si el inicio es inhábil, el conteo parte el siguiente hábil", () => {
    // sáb 10 → lun 12 feriado → mar 13 es el 1.°; 4.° hábil = vie 16
    expect(fechaFinLegal("permiso_fallecimiento_hermano", "2026-10-10", FERIADOS)).toBe("2026-10-16");
  });
  it("los permisos sin días legales no sugieren fecha", () => {
    expect(fechaFinLegal("permiso_sin_goce", "2026-10-05")).toBeNull();
    expect(fechaFinLegal("licencia_medica", "2026-10-05")).toBeNull();
  });
});

describe("validarAusencia", () => {
  it("rechaza término anterior al inicio", () => {
    const v = validarAusencia({ tipo: "permiso_sin_goce", fechaInicio: "2026-10-10", fechaFin: "2026-10-01" });
    expect(v.errores.length).toBe(1);
  });
  it("advierte la licencia sin folio ni tipo", () => {
    const v = validarAusencia({ tipo: "licencia_medica", fechaInicio: "2026-10-01", fechaFin: "2026-10-05" });
    expect(v.errores).toEqual([]);
    expect(v.advertencias.length).toBe(2);
  });
  it("rechaza un tipo de licencia inexistente", () => {
    const v = validarAusencia({ tipo: "licencia_medica", fechaInicio: "2026-10-01", fechaFin: "2026-10-05", folioLicencia: "1", tipoLicencia: "9" });
    expect(v.errores).toContain("Tipo de licencia no válido.");
  });
  it("exceder los días legales es advertencia, no error (la ley fija un mínimo)", () => {
    const v = validarAusencia({ tipo: "permiso_matrimonio", fechaInicio: "2026-10-05", fechaFin: "2026-10-16" }, FERIADOS);
    expect(v.errores).toEqual([]);
    expect(v.advertencias[0]).toMatch(/207 bis/);
  });
});

describe("resumenAusenciasPeriodo", () => {
  it("una licencia de 10 días dentro del mes resta 10 días", () => {
    const r = resumenAusenciasPeriodo([ausencia({ fechaInicio: "2026-10-05", fechaFin: "2026-10-14" })], "t1", "2026-10");
    expect(r.diasLicencia).toBe(10);
    expect(r.diasNoRemunerados).toBe(10);
    expect(diasRemunerablesConAusencias(30, r)).toBe(20);
  });

  it("una licencia que cruza el cambio de mes cuenta solo los días del mes", () => {
    const a = [ausencia({ fechaInicio: "2026-09-25", fechaFin: "2026-10-04" })];
    expect(resumenAusenciasPeriodo(a, "t1", "2026-09").diasLicencia).toBe(6);
    expect(resumenAusenciasPeriodo(a, "t1", "2026-10").diasLicencia).toBe(4);
  });

  it("una licencia por el mes completo vale 30 aunque el mes tenga 31 o 28 días", () => {
    const oct = resumenAusenciasPeriodo([ausencia({ fechaInicio: "2026-10-01", fechaFin: "2026-10-31" })], "t1", "2026-10");
    expect(oct.diasLicencia).toBe(30);
    expect(diasRemunerablesConAusencias(30, oct)).toBe(0);
    const feb = resumenAusenciasPeriodo([ausencia({ fechaInicio: "2027-01-20", fechaFin: "2027-03-10" })], "t1", "2027-02");
    expect(feb.diasLicencia).toBe(30);
  });

  it("los permisos pagados no se descuentan; el sin goce sí", () => {
    const r = resumenAusenciasPeriodo(
      [
        ausencia({ tipo: "permiso_matrimonio", fechaInicio: "2026-10-05", fechaFin: "2026-10-09" }),
        ausencia({ tipo: "permiso_sin_goce", fechaInicio: "2026-10-20", fechaFin: "2026-10-22" }),
      ],
      "t1",
      "2026-10",
    );
    expect(r.diasPermisoPagado).toBe(5);
    expect(r.diasSinGoce).toBe(3);
    expect(r.diasNoRemunerados).toBe(3);
    expect(r.tramos.map((t) => t.tipo)).toEqual(["permiso_matrimonio", "permiso_sin_goce"]);
  });

  it("no cuenta dos veces un día cubierto por licencia y permiso sin goce", () => {
    const r = resumenAusenciasPeriodo(
      [
        ausencia({ fechaInicio: "2026-10-01", fechaFin: "2026-10-10" }),
        ausencia({ tipo: "permiso_sin_goce", fechaInicio: "2026-10-08", fechaFin: "2026-10-12" }),
      ],
      "t1",
      "2026-10",
    );
    expect(r.diasNoRemunerados).toBe(12);
  });

  it("ignora anuladas y ausencias de otros trabajadores", () => {
    const r = resumenAusenciasPeriodo(
      [
        ausencia({ estado: "anulada", fechaInicio: "2026-10-01", fechaFin: "2026-10-10" }),
        ausencia({ trabajadorId: "t2", fechaInicio: "2026-10-01", fechaFin: "2026-10-10" }),
      ],
      "t1",
      "2026-10",
    );
    expect(r.diasNoRemunerados).toBe(0);
    expect(r.tramos).toEqual([]);
  });

  it("descuenta sobre los días de contrato vigente (ingreso a mitad de mes)", () => {
    const r = resumenAusenciasPeriodo([ausencia({ fechaInicio: "2026-10-20", fechaFin: "2026-10-24" })], "t1", "2026-10");
    // Ingresó el 16-oct: 16 días vigentes, 5 de licencia → 11.
    expect(diasRemunerablesConAusencias(16, r)).toBe(11);
  });
});

describe("ausenciasQueSeCruzan", () => {
  it("detecta un permiso dentro de una licencia del mismo trabajador, no de otro ni anulada", () => {
    const existentes = [
      ausencia({ id: "a", fechaInicio: "2026-10-05", fechaFin: "2026-10-14" }),
      ausencia({ id: "b", trabajadorId: "t2", fechaInicio: "2026-10-05", fechaFin: "2026-10-14" }),
      ausencia({ id: "c", estado: "anulada", fechaInicio: "2026-10-08", fechaFin: "2026-10-09" }),
    ];
    expect(ausenciasQueSeCruzan(existentes, { trabajadorId: "t1", fechaInicio: "2026-10-08", fechaFin: "2026-10-13" }).map((a) => a.id)).toEqual(["a"]);
    expect(ausenciasQueSeCruzan(existentes, { trabajadorId: "t1", fechaInicio: "2026-10-15", fechaFin: "2026-10-16" })).toEqual([]);
  });
});
