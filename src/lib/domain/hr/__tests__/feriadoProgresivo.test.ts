import { describe, it, expect } from "vitest";
import {
  aniosCumplidos,
  diasProgresivosPorAnio,
  diasFeriadoProgresivoGanados,
  saldoFeriado,
  esSolicitudDeFeriado,
} from "../feriadoLegal";

const d = (iso: string) => new Date(`${iso}T12:00:00`);

describe("feriado progresivo (Art. 68)", () => {
  it("un día adicional por cada 3 años nuevos sobre los 10", () => {
    expect(diasProgresivosPorAnio(10)).toBe(0);
    expect(diasProgresivosPorAnio(12)).toBe(0);
    expect(diasProgresivosPorAnio(13)).toBe(1);
    expect(diasProgresivosPorAnio(15)).toBe(1);
    expect(diasProgresivosPorAnio(16)).toBe(2);
    expect(diasProgresivosPorAnio(22)).toBe(4);
  });

  it("cuenta años cumplidos respetando el aniversario", () => {
    expect(aniosCumplidos(d("2020-10-14"), d("2026-10-13"))).toBe(5);
    expect(aniosCumplidos(d("2020-10-13"), d("2026-10-13"))).toBe(6);
  });

  it("sin años previos, recién al cumplir 13 años con la empresa gana el primer día", () => {
    expect(diasFeriadoProgresivoGanados(d("2013-01-01"), d("2025-12-31"))).toBe(0);
    expect(diasFeriadoProgresivoGanados(d("2013-01-01"), d("2026-01-02"))).toBe(1);
  });

  it("con 10 años previos acreditados, gana un día al cumplir 3 con la empresa", () => {
    expect(diasFeriadoProgresivoGanados(d("2023-01-01"), d("2026-01-02"), 10)).toBe(1);
    // Año 4 y 5: siguen siendo 13-15 años totales → 1 día cada año.
    expect(diasFeriadoProgresivoGanados(d("2021-01-01"), d("2026-01-02"), 10)).toBe(3);
  });

  it("los años previos se topan en 10 (4 propios + 40 previos = 14 años)", () => {
    expect(diasFeriadoProgresivoGanados(d("2022-01-01"), d("2026-01-02"), 40)).toBe(
      diasFeriadoProgresivoGanados(d("2022-01-01"), d("2026-01-02"), 10),
    );
  });

  it("el saldo suma los días progresivos al feriado básico", () => {
    const base = saldoFeriado({ fechaIngreso: d("2021-01-01"), fechaCorte: d("2026-01-02"), diasUsados: 60 });
    const con = saldoFeriado({ fechaIngreso: d("2021-01-01"), fechaCorte: d("2026-01-02"), diasUsados: 60, aniosTrabajoPrevios: 10 });
    expect(con.devengados - base.devengados).toBe(3);
  });
});

describe("esSolicitudDeFeriado", () => {
  it("solo las vacaciones (o las antiguas sin tipo) descuentan saldo", () => {
    expect(esSolicitudDeFeriado(undefined)).toBe(true);
    expect(esSolicitudDeFeriado("Vacaciones")).toBe(true);
    expect(esSolicitudDeFeriado("permiso_sin_goce")).toBe(false);
    expect(esSolicitudDeFeriado("licencia")).toBe(false);
  });
});
