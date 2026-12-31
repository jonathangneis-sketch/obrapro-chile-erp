/**
 * Paso de diciembre 2026 a enero 2027. Montos calculados a mano con las cifras
 * oficiales leídas el 2026-12-30 (UTM y tabla del impuesto: SII; UF: SII; topes:
 * Superintendencia de Pensiones; ingreso mínimo: Ley 21.830).
 */
import { describe, expect, it } from "vitest";
import { calcularLeyesSocialesLegales } from "@/lib/domain/economia/leyesSocialesTrazables";
import { calcularLiquidacionCompleta } from "../liquidacionEngine";
import { avisosParametrosLegales, estadoIMMPeriodo, resolverIMMPeriodo } from "../parametrosLiquidacion";
import { parametrosParaLiquidacion, type ParametrosPreviredPeriodo } from "../parametrosPrevired";
import {
  UTM_POR_PERIODO,
  calcularImpuestoUnico,
  getTasaAFP,
  resolverTopesPrevisionales,
  resolverUTMRespaldo,
  topesPendientesDePublicar,
} from "../previredIndicadores";

const version = (periodo: string, rentaMinima: number, topeAfpUF = 90, topeCesantiaUF = 135.2): ParametrosPreviredPeriodo => ({
  periodo,
  rentaMinima,
  topeAfpUF,
  topeAfpPesos: 0,
  topeIpsUF: 60,
  topeCesantiaUF,
  tasasAfp: [],
  fuente: "previred",
  leidoEl: "2026-12-30",
});

const liquidar = (periodo: string, valorUF: number) =>
  calcularLiquidacionCompleta({
    sueldoBase: 1_500_000,
    diasTrabajados: 30,
    horasExtras: 0,
    tasaAFP: getTasaAFP("Habitat"),
    tipoContrato: "indefinido",
    fechaIngresoISO: "2024-03-01",
    valorUF,
    periodo,
    immMensual: resolverIMMPeriodo(periodo),
  });

describe("la misma liquidación en diciembre y en enero", () => {
  // Gratificación: 553.553 × 4,75 / 12 = 219.115. Imponible 1.719.115.
  // AFP 11,27 % = 193.744; salud 7 % = 120.338; cesantía 0,6 % = 10.315.
  // Tributable 1.394.718 → tramo 4 %: 55.788,72 − 0,54 UTM.
  it("diciembre 2026 no cambia: UTM 72.802, impuesto $16.476, líquido $1.378.242", () => {
    const r = liquidar("2026-12", 41_678.5);
    expect(r.gratificacionLegal).toBe(219_115);
    expect(r.baseTributable).toBe(1_394_718);
    expect(r.impuestoUnico).toBe(16_476);
    expect(r.alcanceLiquido).toBe(1_378_242);
    expect(r.avisosLegales).toEqual([]);
  });

  it("enero 2027: UTM 73.239, impuesto $16.240, líquido $1.378.478", () => {
    const r = liquidar("2027-01", 41_686.55);
    expect(r.impuestoUnico).toBe(16_240);
    expect(r.alcanceLiquido).toBe(1_378_478);
    expect(r.avisosLegales).toEqual([]);
  });

  it("los cortes del impuesto calzan con la tabla mensual del SII de enero 2027", () => {
    expect(calcularImpuestoUnico(988_726, 73_239)).toBe(0); // exento hasta $988.726,50
    // $3.000.000 → 8 % − $127.435,86 = 112.564,14
    expect(calcularImpuestoUnico(3_000_000, 73_239)).toBe(112_564);
    // $25.000.000 → 40 % − $2.843.137,98 = 7.156.862,02
    expect(calcularImpuestoUnico(25_000_000, 73_239)).toBe(7_156_862);
  });
});

describe("UTM por período", () => {
  it("trae los doce meses de 2026 y enero 2027 del SII", () => {
    expect(UTM_POR_PERIODO).toHaveLength(13);
    expect(resolverUTMRespaldo("2026-10")).toEqual({ valor: 72_151, exacto: true, periodoFuente: "2026-10" });
    expect(resolverUTMRespaldo("2026-03").valor).toBe(69_889);
  });
});

describe("topes imponibles por período", () => {
  it("enero 2026 usó el tope provisorio; desde febrero, el definitivo", () => {
    expect(resolverTopesPrevisionales(null, "2026-01")).toEqual({ topeImponibleUF: 89.9, topeCesantiaUF: 135.1 });
    expect(resolverTopesPrevisionales(null, "2026-02")).toEqual({ topeImponibleUF: 90, topeCesantiaUF: 135.2 });
    expect(resolverTopesPrevisionales(null, "2026-12")).toEqual({ topeImponibleUF: 90, topeCesantiaUF: 135.2 });
  });

  it("los de 2027 no se inventan: usa los de 2026 y avisa", () => {
    expect(topesPendientesDePublicar("2026-12")).toBe(false);
    expect(topesPendientesDePublicar("2027-01")).toBe(true);
    expect(resolverTopesPrevisionales(null, "2027-01")).toEqual({ topeImponibleUF: 90, topeCesantiaUF: 135.2 });
    const aviso = avisosParametrosLegales({ periodo: "2027-01", vivos: null }).find((a) => a.codigo === "topes_pendientes");
    expect(aviso?.texto).toContain("2027 aún no publicados");
    expect(aviso?.texto).toContain("90,0 UF");
  });

  it("con la versión de enero de Previred ya no avisa de los topes", () => {
    const av = avisosParametrosLegales({ periodo: "2027-01", vivos: { estado: "exacto", periodoFuente: "2027-01", immMensual: 560_000 } });
    expect(av).toEqual([]);
  });
});

describe("un valor viejo no tapa a uno nuevo", () => {
  it("ingreso mínimo: la versión arrastrada de abril no pisa el de mayo ya cargado en el código", () => {
    // Mismo caso que enero 2027: decreto cargado, Previred aún en el mes anterior.
    expect(parametrosParaLiquidacion("2026-05", [version("2026-04", 539_000)])?.immMensual).toBe(553_553);
  });

  it("topes: la versión arrastrada de enero no pisa el definitivo de febrero", () => {
    const p = parametrosParaLiquidacion("2026-02", [version("2026-01", 539_000, 89.9, 135.1)]);
    expect(p).toMatchObject({ topeImponibleUF: 90, topeCesantiaUF: 135.2, estado: "arrastrado" });
  });

  it("la versión exacta del período sí manda", () => {
    const p = parametrosParaLiquidacion("2027-01", [version("2027-01", 560_000, 91, 137)]);
    expect(p).toMatchObject({ immMensual: 560_000, topeImponibleUF: 91, topeCesantiaUF: 137, estado: "exacto" });
  });

  it("si la página de enero todavía trae el monto de diciembre, el aviso sigue encendido", () => {
    expect(estadoIMMPeriodo("2027-01", true, 553_553).estado).toBe("pendiente_decreto");
    // 560.000 es un monto de prueba, no el oficial.
    expect(estadoIMMPeriodo("2027-01", true, 560_000)).toEqual({ estado: "cargado", monto: 560_000 });
  });

  it("febrero con la versión de enero ya reajustada: no pide el decreto que ya salió", () => {
    const av = avisosParametrosLegales({ periodo: "2027-02", vivos: { estado: "arrastrado", periodoFuente: "2027-01", immMensual: 560_000 } });
    const codigos = av.map((a) => a.codigo);
    expect(codigos).not.toContain("imm_pendiente_decreto");
    expect(codigos).toContain("parametros_arrastrados");
  });
});

describe("otros cálculos que dependen del período", () => {
  it("leyes sociales del APU: usan el ingreso mínimo del período pedido", () => {
    // Abril 2026: 539.000 × 4,75 / 12 = 213.354,17 sobre $1.000.000.
    const r = calcularLeyesSocialesLegales({ sueldoBase: 1_000_000, contrato: "obra", periodo: "2026-04" });
    expect(r?.lineas.find((l) => l.id === "gratificacion")?.pct).toBeCloseTo(0.21335417, 7);
  });
});
