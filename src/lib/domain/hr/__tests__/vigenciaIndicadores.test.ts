/**
 * Tests — Registro de vigencia de los valores legales.
 *
 * El test importante es el primero: falla cuando algún valor legal quedó
 * vencido. Es el mecanismo que impide que se repita lo de la auditoría del
 * 2026-09-20, donde varios valores llevaban meses desactualizados sin que
 * nada avisara.
 */
import { describe, it, expect } from "vitest";
import {
  indicadoresPorRevisar,
  mensajeIndicadoresPorRevisar,
  REGISTRO_VIGENCIA_INDICADORES,
  REVISION,
  type IndicadorVigencia,
} from "../vigenciaIndicadores";

describe("vigencia de los valores legales", () => {
  it("ningún valor legal está vencido — si esto falla, hay que ir a la fuente oficial", () => {
    const vencidos = indicadoresPorRevisar(new Date());
    expect(mensajeIndicadoresPorRevisar(new Date())).toBe("");
    expect(vencidos).toEqual([]);
  });

  it("todo indicador declara fuente oficial y fecha de verificación", () => {
    for (const ind of REGISTRO_VIGENCIA_INDICADORES) {
      expect(ind.verificadoEl).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(ind.fuente).toMatch(/^https:\/\//);
      expect(ind.revisarCadaDias).toBeGreaterThan(0);
    }
  });

  it("no hay claves repetidas en el registro", () => {
    const claves = REGISTRO_VIGENCIA_INDICADORES.map((i) => i.clave);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it("marca por vencido un valor cuyo plazo de revisión ya pasó", () => {
    const registro: IndicadorVigencia[] = [
      {
        clave: "prueba",
        descripcion: "Valor de prueba",
        verificadoEl: "2026-01-01",
        fuente: "https://ejemplo.cl",
        revisarCadaDias: REVISION.MENSUAL,
      },
    ];
    const vencidos = indicadoresPorRevisar(new Date(Date.UTC(2026, 8, 20)), registro);
    expect(vencidos).toHaveLength(1);
    expect(vencidos[0].motivo).toBe("plazo_cumplido");
  });

  it("marca por vencido un valor que ya cambió por calendario legal, aunque el plazo no se cumpla", () => {
    const registro: IndicadorVigencia[] = [
      {
        clave: "prueba_calendario",
        descripcion: "Sube por ley en una fecha conocida",
        verificadoEl: "2026-09-19",
        fuente: "https://ejemplo.cl",
        revisarCadaDias: REVISION.ANUAL,
        cambiaPorCalendarioEl: "2026-09-20",
      },
    ];
    const vencidos = indicadoresPorRevisar(new Date(Date.UTC(2026, 8, 20)), registro);
    expect(vencidos).toHaveLength(1);
    expect(vencidos[0].motivo).toBe("cambio_por_calendario");
  });

  it("no marca nada cuando todo está dentro de plazo", () => {
    const registro: IndicadorVigencia[] = [
      {
        clave: "al_dia",
        descripcion: "Recién verificado",
        verificadoEl: "2026-09-19",
        fuente: "https://ejemplo.cl",
        revisarCadaDias: REVISION.MENSUAL,
      },
    ];
    expect(indicadoresPorRevisar(new Date(Date.UTC(2026, 8, 20)), registro)).toEqual([]);
  });

  it("el mensaje nombra el indicador y su fuente, para no tener que buscarla", () => {
    const registro: IndicadorVigencia[] = [
      {
        clave: "tasas_afp",
        descripcion: "Tasa total por AFP",
        verificadoEl: "2020-01-01",
        fuente: "https://www.previred.com/indicadores-previsionales/",
        revisarCadaDias: REVISION.MENSUAL,
      },
    ];
    const vencidos = indicadoresPorRevisar(new Date(Date.UTC(2026, 8, 20)), registro);
    expect(vencidos[0].clave).toBe("tasas_afp");
    expect(vencidos[0].fuente).toContain("previred.com");
  });
});
