import { describe, expect, it } from "vitest";
import { aIso, aMilis } from "../fechasApi";

describe("aIso", () => {
  it("convierte las formas de fecha que guarda Firestore a texto ISO", () => {
    const iso = "2026-10-14T15:30:00.000Z";
    expect(aIso({ toDate: () => new Date(iso) })).toBe(iso);
    expect(aIso({ _seconds: Date.parse(iso) / 1000, _nanoseconds: 0 })).toBe(iso);
    expect(aIso({ seconds: Date.parse(iso) / 1000, nanoseconds: 0 })).toBe(iso);
    expect(aIso(Date.parse(iso))).toBe(iso);
    expect(aIso(iso)).toBe(iso);
    expect(aIso(new Date(iso))).toBe(iso);
  });

  it("deja el día de calendario tal cual: no lo corre por la zona horaria", () => {
    expect(aIso("2026-03-01")).toBe("2026-03-01");
    expect(aIso(" 2026-03-01 ")).toBe("2026-03-01");
  });

  it("devuelve null cuando no hay una fecha válida, nunca un texto que dé «Invalid Date»", () => {
    for (const malo of [null, undefined, "", "no es fecha", {}, { _seconds: "x" }, NaN, new Date("x"), { toDate: () => { throw new Error("x"); } }]) {
      expect(aIso(malo)).toBeNull();
    }
  });
});

describe("aMilis", () => {
  it("ordena por instante y manda al final lo que no tiene fecha", () => {
    expect(aMilis("2026-10-14T00:00:00.000Z")).toBeGreaterThan(aMilis("2026-01-01T00:00:00.000Z"));
    expect(aMilis(null)).toBe(0);
  });
});
