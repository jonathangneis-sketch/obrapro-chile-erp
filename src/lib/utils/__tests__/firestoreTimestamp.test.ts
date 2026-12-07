import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase/firestore";
import {
  timestampADate,
  timestampAhora,
  timestampDesdeFecha,
} from "../firestoreTimestamp";

describe("firestoreTimestamp", () => {
  it("timestampDesdeFecha crea un Timestamp equivalente a la Date recibida", () => {
    const fecha = new Date("2026-12-07T12:00:00Z");
    const ts = timestampDesdeFecha(fecha);
    expect(ts).toBeInstanceOf(Timestamp);
    expect(ts.toDate().toISOString()).toBe("2026-12-07T12:00:00.000Z");
  });

  it("timestampAhora devuelve una instancia válida de Timestamp", () => {
    const antes = Date.now() - 1000;
    const ts = timestampAhora();
    const despues = Date.now() + 1000;
    expect(ts).toBeInstanceOf(Timestamp);
    expect(ts.toMillis()).toBeGreaterThanOrEqual(antes);
    expect(ts.toMillis()).toBeLessThanOrEqual(despues);
  });

  it("timestampADate convierte Timestamp, TimestampLike, Date y valores vacíos", () => {
    const fecha = new Date("2026-05-10T15:30:00Z");
    expect(timestampADate(Timestamp.fromDate(fecha))?.toISOString()).toBe(
      "2026-05-10T15:30:00.000Z",
    );
    expect(timestampADate({ toDate: () => fecha })).toBe(fecha);
    expect(timestampADate(fecha)).toBe(fecha);
    expect(timestampADate(null)).toBeNull();
    expect(timestampADate(undefined)).toBeNull();
  });
});
