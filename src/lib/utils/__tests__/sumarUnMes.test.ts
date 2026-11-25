import { describe, expect, it } from "vitest";
import { sumarUnMes } from "../sumarUnMes";

const iso = (d: Date) => d.toISOString().slice(0, 10);

describe("sumarUnMes", () => {
  it("suma un mes en un caso normal", () => {
    expect(iso(sumarUnMes(new Date("2026-11-25T12:00:00Z")))).toBe("2026-12-25");
  });
  it("31 de enero + 1 mes = fin de febrero, no 3 de marzo", () => {
    expect(iso(sumarUnMes(new Date("2026-01-31T12:00:00Z")))).toBe("2026-02-28");
  });
  it("respeta el año bisiesto", () => {
    expect(iso(sumarUnMes(new Date("2028-01-31T12:00:00Z")))).toBe("2028-02-29");
  });
  it("31 de diciembre + 1 mes cae a 31 de enero del año siguiente", () => {
    expect(iso(sumarUnMes(new Date("2026-12-31T12:00:00Z")))).toBe("2027-01-31");
  });
  it("30 de marzo + 1 mes = 30 de abril; 31 de marzo = 30 de abril", () => {
    expect(iso(sumarUnMes(new Date("2026-03-30T12:00:00Z")))).toBe("2026-04-30");
    expect(iso(sumarUnMes(new Date("2026-03-31T12:00:00Z")))).toBe("2026-04-30");
  });
  it("no modifica la fecha de entrada", () => {
    const d = new Date("2026-01-31T12:00:00Z");
    sumarUnMes(d);
    expect(iso(d)).toBe("2026-01-31");
  });
});
