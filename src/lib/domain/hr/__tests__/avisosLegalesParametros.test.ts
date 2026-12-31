/**
 * Enero 2027: ingreso mínimo y UTM. Nada de arrastrar en silencio el valor
 * viejo: el sistema debe AVISAR (bandera visible) y no inventar cifras.
 */
import { describe, it, expect } from "vitest";
import {
  REAJUSTES_IMM_PENDIENTES,
  avisosParametrosLegales,
  estadoIMMPeriodo,
  resolverIMMPeriodo,
} from "../parametrosLiquidacion";
import { calcularLiquidacionCompleta } from "../liquidacionEngine";
import {
  UTM_POR_PERIODO,
  UTM_VIGENTE,
  getTasaAFP,
  resolverUTMRespaldo,
} from "../previredIndicadores";

describe("ingreso mínimo pendiente de decreto (Ley 21.830)", () => {
  it("el reajuste de enero 2027 está registrado con fecha límite 15-ene-2027", () => {
    expect(REAJUSTES_IMM_PENDIENTES[0]).toMatchObject({ desde: "2027-01", cargarAntes: "2027-01-15" });
  });

  it("hasta diciembre 2026 está cargado y no hay aviso", () => {
    expect(estadoIMMPeriodo("2026-12").estado).toBe("cargado");
    expect(estadoIMMPeriodo("2026-05").estado).toBe("cargado");
    expect(estadoIMMPeriodo("2026-12").aviso).toBeUndefined();
  });

  it("enero 2027 y posteriores: pendiente_decreto, usando el último monto conocido (no inventa)", () => {
    const e = estadoIMMPeriodo("2027-01");
    expect(e.estado).toBe("pendiente_decreto");
    expect(e.monto).toBe(resolverIMMPeriodo("2026-12"));
    expect(e.aviso).toContain("enero de 2027 aún no publicado");
    expect(e.aviso).toContain("15-01-2027");
    expect(e.aviso).toContain("$553.553");
    expect(estadoIMMPeriodo("2027-08").estado).toBe("pendiente_decreto");
  });

  it("una versión viva EXACTA del período lo da por cargado", () => {
    expect(estadoIMMPeriodo("2027-01", true).estado).toBe("cargado");
  });

  it("períodos mal formados o vacíos no generan avisos falsos", () => {
    expect(estadoIMMPeriodo(undefined).estado).toBe("cargado");
    expect(estadoIMMPeriodo("2027-1").estado).toBe("cargado");
    expect(avisosParametrosLegales({ periodo: undefined })).toEqual([]);
    expect(avisosParametrosLegales({ periodo: "enero" })).toEqual([]);
  });
});

describe("avisosParametrosLegales", () => {
  it("diciembre 2026 con parámetros exactos: sin avisos", () => {
    expect(
      avisosParametrosLegales({ periodo: "2026-12", vivos: { estado: "exacto", periodoFuente: "2026-12" } }),
    ).toEqual([]);
  });

  it("enero 2027 sin parámetros del mes: bloqueante de IMM + advertencia de arrastre", () => {
    const av = avisosParametrosLegales({
      periodo: "2027-01",
      vivos: { estado: "arrastrado", periodoFuente: "2026-12" },
    });
    const codigos = av.map((a) => a.codigo);
    expect(codigos).toContain("imm_pendiente_decreto");
    expect(codigos).toContain("parametros_arrastrados");
    expect(av.find((a) => a.codigo === "imm_pendiente_decreto")?.severidad).toBe("bloqueante");
    expect(av.find((a) => a.codigo === "parametros_arrastrados")?.texto).toContain("2026-12");
  });

  it("enero 2027 con parámetros exactos cargados: ya no avisa del IMM", () => {
    const av = avisosParametrosLegales({
      periodo: "2027-01",
      vivos: { estado: "exacto", periodoFuente: "2027-01" },
    });
    expect(av).toEqual([]);
  });

  it("sin versión viva: aviso informativo de valores fijos", () => {
    const av = avisosParametrosLegales({ periodo: "2026-12", vivos: null });
    expect(av.map((a) => a.codigo)).toEqual(["parametros_sin_dato"]);
    expect(av[0].severidad).toBe("info");
  });
});

describe("UTM de respaldo por período (SII)", () => {
  it("el valor vigente es el de diciembre 2026", () => {
    expect(UTM_VIGENTE).toBe(72_802);
    expect(UTM_POR_PERIODO.find((u) => u.desdePeriodo === "2026-12")?.valor).toBe(72_802);
  });

  it("enero 2027 ya tiene el valor oficial publicado por el SII ($73.239)", () => {
    expect(resolverUTMRespaldo("2027-01")).toEqual({ valor: 73_239, exacto: true, periodoFuente: "2027-01" });
  });

  it("febrero 2027 no está publicada: arrastra enero y lo dice (exacto=false)", () => {
    expect(resolverUTMRespaldo("2027-02")).toEqual({ valor: 73_239, exacto: false, periodoFuente: "2027-01" });
    expect(resolverUTMRespaldo("2028-06").exacto).toBe(false);
  });

  it("antes de la primera fila usa la primera y marca arrastrada", () => {
    const r = resolverUTMRespaldo("2025-12");
    expect(r.exacto).toBe(false);
    expect(r.periodoFuente).toBe("2026-01");
  });
});

describe("la liquidación avisa cuando usa una UTM de respaldo arrastrada", () => {
  const base = {
    sueldoBase: 1_500_000,
    diasTrabajados: 30,
    horasExtras: 0,
    tasaAFP: getTasaAFP("Habitat")!,
    tipoContrato: "indefinido" as const,
    valorUF: 40_000,
    jornadaSemanalHoras: 42,
  };

  it("sin UTM explícita en febrero 2027: usa la de enero y avisa", () => {
    const r = calcularLiquidacionCompleta({ ...base, periodo: "2027-02" });
    expect(r.avisosLegales.map((a) => a.codigo)).toContain("utm_arrastrada");
  });

  it("enero 2027 con UTM oficial exacta: no avisa de UTM", () => {
    const r = calcularLiquidacionCompleta({ ...base, periodo: "2027-01" });
    expect(r.avisosLegales.map((a) => a.codigo)).not.toContain("utm_arrastrada");
  });

  it("con UTM explícita (valor vivo) no hay aviso de UTM", () => {
    const r = calcularLiquidacionCompleta({ ...base, periodo: "2027-02", utmVigente: 73_500 });
    expect(r.avisosLegales.map((a) => a.codigo)).not.toContain("utm_arrastrada");
  });
});

describe("aviso de SIS no confirmado (después de ene-2027)", () => {
  it("hasta enero 2027 no hay aviso de SIS", () => {
    for (const periodo of ["2026-11", "2026-12", "2027-01"]) {
      const av = avisosParametrosLegales({ periodo, vivos: { estado: "exacto", periodoFuente: periodo } });
      expect(av.map((a) => a.codigo), periodo).not.toContain("sis_sin_verificar");
    }
  });

  it("desde febrero 2027 avisa, con el valor usado y hasta cuándo está confirmado", () => {
    const av = avisosParametrosLegales({ periodo: "2027-02", vivos: { estado: "exacto", periodoFuente: "2027-02" } });
    const sis = av.find((a) => a.codigo === "sis_sin_verificar");
    expect(sis?.severidad).toBe("advertencia");
    expect(sis?.texto).toContain("1,79 %");
    expect(sis?.texto).toContain("2027-01");
  });
});
