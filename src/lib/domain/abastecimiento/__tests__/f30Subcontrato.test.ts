import { describe, expect, it } from "vitest";
import { f30SubcontratoAlDia } from "../f30Subcontrato";

const hoy = new Date(2027, 0, 15, 12);

describe("f30SubcontratoAlDia (Subcontratos y Reportes)", () => {
  it("F30 y F30-1 marcados y sin vencer: al día", () => {
    expect(f30SubcontratoAlDia({ tieneF30AlDia: true, tieneF30_1AlDia: true, vencimientoF30: "2027-02-28" }, hoy)).toBe(true);
    expect(f30SubcontratoAlDia({ tieneF30AlDia: true, tieneF30_1AlDia: true }, hoy)).toBe(true);
  });
  it("un F30 vencido por fecha ya no está al día aunque el casillero diga que sí", () => {
    expect(f30SubcontratoAlDia({ tieneF30AlDia: true, tieneF30_1AlDia: true, vencimientoF30: "2026-12-31" }, hoy)).toBe(false);
  });
  it("vence hoy: todavía al día", () => {
    expect(f30SubcontratoAlDia({ tieneF30AlDia: true, tieneF30_1AlDia: true, vencimientoF30: "2027-01-15" }, hoy)).toBe(true);
  });
  it("falta el F30-1: pendiente", () => {
    expect(f30SubcontratoAlDia({ tieneF30AlDia: true, tieneF30_1AlDia: false }, hoy)).toBe(false);
  });
});
