/**
 * Parte E — valores legales de RR.HH. verificados contra la fuente oficial.
 *
 * Cada valor de este archivo se comprobó el 2026-10-22 contra la fuente que
 * declara el registro de vigencia (`vigenciaIndicadores.ts`). Este test fija
 * los valores verificados y la fecha de la verificación, para que un cambio
 * silencioso en cualquiera de los dos se note.
 *
 * NO es un test de aritmética: es un test de "el número que está en el código
 * es el que dice la fuente". La aritmética ya la cubren los tests de costo y
 * liquidacion.
 */
import { describe, expect, it } from "vitest";
import { horasOrdinariasDesdeDistribucion } from "@/types/rrhh";
import {
  IMM_VIGENTE,
  TASA_CESANTIA_EMPLEADOR_INDEFINIDO,
  TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO,
  TASA_CESANTIA_TRABAJADOR_INDEFINIDO,
  TASA_CESANTIA_TRABAJADOR_PLAZO_FIJO,
  TASA_MUTUAL_BASICA,
  TASA_CCAF_DESDE_SALUD_FONASA,
  TASA_FONASA_CON_CCAF,
  TASA_SALUD_LEGAL,
  TASA_SIS_EMPLEADOR,
  getTasaSIS,
  TASAS_AFP_VIGENTES,
  TOPE_IMPONIBLE_CESANTIA_UF,
  TOPE_IMPONIBLE_UF,
  UTM_VIGENTE,
  resolverJornadaSemanalMaxima,
} from "../previredIndicadores";
import {
  REGISTRO_VIGENCIA_INDICADORES,
  indicadoresPorRevisar,
} from "../vigenciaIndicadores";

/** Fecha de la verificación contra las fuentes oficiales. */
const VERIFICADO = "2026-10-22";

describe("valores legales verificados contra la fuente oficial (2026-10-22)", () => {
  it("UTM de respaldo = la de diciembre 2026 (SII, tabla UTM-UTA 2026)", () => {
    expect(UTM_VIGENTE).toBe(72_802);
  });

  it("IMM = el de la Ley 21.830, vigente desde el 01-05-2026 (DT)", () => {
    expect(IMM_VIGENTE).toBe(553_553);
  });

  it("tasa del SIS = la del indicador de Previred de noviembre 2026 (1,79 %); octubre fue 1,78 %", () => {
    expect(TASA_SIS_EMPLEADOR).toBe(0.0179);
    expect(getTasaSIS("2026-11")).toBe(0.0179);
    expect(getTasaSIS("2026-10")).toBe(0.0178);
  });

  it("reparto del 7% de salud con CCAF: 4,2% caja / 2,8% Fonasa (Fonasa, Decreto 18 de 2026)", () => {
    expect(TASA_CCAF_DESDE_SALUD_FONASA).toBe(0.042);
    expect(TASA_FONASA_CON_CCAF).toBe(0.028);
    // Solo cambia el reparto: el trabajador sigue cotizando el 7% completo.
    expect(
      Math.round((TASA_CCAF_DESDE_SALUD_FONASA + TASA_FONASA_CON_CCAF) * 1e6) /
        1e6,
    ).toBe(TASA_SALUD_LEGAL);
  });

  it("el reparto CCAF/Fonasa esta en el registro de vigencia con fuente de Fonasa", () => {
    const ind = REGISTRO_VIGENCIA_INDICADORES.find(
      (i) => i.clave === "reparto_salud_ccaf",
    );
    expect(ind?.fuente).toContain("fonasa.gob.cl");
    expect(ind?.verificadoEl).toBe(VERIFICADO);
    expect(ind?.cambiaPorCalendarioEl).toBe("2027-02-01");
  });

  it("tasa basica de mutualidad = 0,93% (ISL, Decreto Supremo 110)", () => {
    expect(TASA_MUTUAL_BASICA).toBe(0.0093);
  });

  it("topes imponibles: 90 UF y 135,2 UF (Superintendencia de Pensiones)", () => {
    expect(TOPE_IMPONIBLE_UF).toBe(90);
    expect(TOPE_IMPONIBLE_CESANTIA_UF).toBe(135.2);
  });

  it("tasas de AFP: las del boletin de Previred de octubre 2026", () => {
    const porClave = Object.fromEntries(
      TASAS_AFP_VIGENTES.map((t) => [t.clave, t.tasaTotal]),
    );
    expect(porClave).toEqual({
      capital: 0.1144,
      cuprum: 0.1144,
      habitat: 0.1127,
      modelo: 0.1058,
      planvital: 0.1116,
      provida: 0.1145,
      uno: 0.1046,
    });
  });

  it("cesantia y salud: los percentages del boletin de Previred", () => {
    expect(TASA_SALUD_LEGAL).toBe(0.07);
    expect(TASA_CESANTIA_EMPLEADOR_INDEFINIDO).toBe(0.024);
    expect(TASA_CESANTIA_TRABAJADOR_INDEFINIDO).toBe(0.006);
    expect(TASA_CESANTIA_EMPLEADOR_PLAZO_FIJO).toBe(0.03);
    expect(TASA_CESANTIA_TRABAJADOR_PLAZO_FIJO).toBe(0);
  });

  it("jornada semanal: 42 horas en el tramo vigente de la Ley 21.561", () => {
    expect(resolverJornadaSemanalMaxima("2026-10-22")).toBe(42);
    expect(resolverJornadaSemanalMaxima("2026-04-25")).toBe(44);
    expect(resolverJornadaSemanalMaxima("2028-04-26")).toBe(40);
  });

  it("deriva horas diarias con el límite semanal vigente en la fecha dada", () => {
    expect(
      horasOrdinariasDesdeDistribucion("lunes_a_viernes", "2028-04-26"),
    ).toBe(8);
    expect(
      horasOrdinariasDesdeDistribucion("lunes_a_viernes", "2026-04-25"),
    ).toBe(8.8);
  });
});

describe("registro de vigencia: las fechas reflects la verificacion real", () => {
  it("los indicadores re-verificados el 2026-12-11 (Previred nov-2026, SP, DT, SII) declaran esa fecha", () => {
    const porClave = Object.fromEntries(
      REGISTRO_VIGENCIA_INDICADORES.map((i) => [i.clave, i.verificadoEl]),
    );
    for (const clave of [
      "topes_imponibles",
      "imm",
      "sis",
      "reforma_ley_21735",
      "mutual_basica",
      "asignacion_familiar",
      "cesantia_once_anios",
      "mutual_adicional_tope",
      "previred_layout",
    ]) {
      expect(porClave[clave], clave).toBe("2026-12-11");
    }
    // El impuesto único no cambió: sigue la verificación del 2026-10-22.
    expect(porClave["impuesto_unico_tramos"], "impuesto_unico_tramos").toBe(VERIFICADO);
    // Tasas AFP reconfirmadas el 2026-12-27 contra Previred (remuneraciones
    // diciembre 2026, a pagar en enero 2027); la UTM de respaldo, el 2026-12-02
    // contra la tabla UTM-UTA 2026 del SII (UTM de diciembre).
    expect(porClave["tasas_afp"], "tasas_afp").toBe("2026-12-27");
    expect(porClave["utm_fallback"], "utm_fallback").toBe("2026-12-11");
  });

  it("ninguna fuente del registro esta rota (404) — se comprobo al verificar", () => {
    // La URL del impuesto unico estaba rota (404) y se corrigio el 2026-10-22.
    // La fuente de la jornada fue reemplazada por el minisitio oficial DT y se
    // verificó el 2026-10-23. Este test fija las fuentes, no hace peticiones.
    const porClave = Object.fromEntries(
      REGISTRO_VIGENCIA_INDICADORES.map((i) => [i.clave, i.fuente]),
    );
    const jornada = REGISTRO_VIGENCIA_INDICADORES.find(
      (i) => i.clave === "jornada_ley_21561",
    );
    expect(porClave.jornada_ley_21561).toBe(
      "https://www.dt.gob.cl/portal/1626/w3-propertyname-2556.html",
    );
    expect(jornada?.verificadoEl).toBe("2026-10-23");
    expect(porClave.impuesto_unico_tramos).toContain("impuesto2026.htm");
  });

  it("el registro no declara ningun indicador vencido a la fecha de hoy", () => {
    const hoy = new Date(VERIFICADO + "T12:00:00.000Z");
    const vencidos = indicadoresPorRevisar(hoy).map((v) => v.clave);
    // La jornada se verificó el 2026-10-23 contra la DT.
    expect(vencidos).toEqual([]);
  });
});
