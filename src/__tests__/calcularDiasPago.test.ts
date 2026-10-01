import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { calcularDiasPago } from "@/lib/stores/useLicitacionesStore";

describe("calcularDiasPago", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 1, 12, 0, 0)); // 1-oct-2026, hora local
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("dentro de 30 días: sin mora ni intereses", () => {
    const r = calcularDiasPago("2026-09-10", 1_000_000);
    expect(r.dias).toBe(21);
    expect(r.estado).toBe("en_plazo");
    expect(r.intereses).toBe(0);
  });

  it("vencida: interés simple sobre el monto (no suma una UF fija)", () => {
    // 2-sep -> 1-oct = 29 días; 1-ago -> 1-oct = 61 días => 31 días de mora
    const r = calcularDiasPago("2026-08-01", 1_000_000);
    expect(r.dias).toBe(61);
    expect(r.estado).toBe("vencida");
    // 1.000.000 * (0,018 / 30) * 31 = 18.600
    expect(r.intereses).toBe(18_600);
  });

  it("sin monto no inventa intereses", () => {
    expect(calcularDiasPago("2026-08-01").intereses).toBe(0);
  });

  it("fecha inválida: 0 días, sin mora", () => {
    const r = calcularDiasPago("no-es-fecha", 500_000);
    expect(r.dias).toBe(0);
    expect(r.intereses).toBe(0);
  });
});
