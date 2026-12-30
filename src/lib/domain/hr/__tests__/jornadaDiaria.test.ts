import { describe, it, expect } from "vitest";
import {
  horasOrdinariasDeReferencia,
  horasOrdinariasDelDia,
  resumirJornadaDia,
  resolverHoraMarcaje,
  MAX_ANTIGUEDAD_OFFLINE_MS,
} from "../jornadaDiaria";

const H = 3_600_000;
const base = Date.UTC(2026, 9, 7, 11, 0); // 08:00 Chile (UTC-3)

describe("horasOrdinariasDelDia", () => {
  it("lunes a sábado con 42 h → 7 h; lunes a viernes → 8,4 h", () => {
    expect(horasOrdinariasDelDia({ distribucionDias: 6 }, "2026-10-07")).toBe(7);
    expect(horasOrdinariasDelDia({ distribucionJornada: "lunes_a_viernes" }, "2026-10-07")).toBe(8.4);
  });
  it("sin distribución asume 6 días", () => {
    expect(horasOrdinariasDelDia({}, "2026-10-07")).toBe(7);
  });
  it("sigue el calendario de la Ley 21.561 (44 h antes del 26-04-2026)", () => {
    expect(horasOrdinariasDelDia({ distribucionDias: 5 }, "2026-04-20")).toBe(8.8);
    expect(horasOrdinariasDelDia({ distribucionDias: 5 }, "2028-05-02")).toBe(8);
  });
  it("respeta la jornada parcial pactada y deja exenta sin límite", () => {
    expect(horasOrdinariasDelDia({ horasSemanalesPactadas: 30, distribucionDias: 5 }, "2026-10-07")).toBe(6);
    expect(horasOrdinariasDelDia({ jornada: "exenta" }, "2026-10-07")).toBeNull();
  });

  // 2027-01-14 jueves, 2027-01-16 sábado, 2027-01-17 domingo, 2026-09-18 feriado (viernes).
  it("día hábil normal sin cambios", () => {
    expect(horasOrdinariasDelDia({ distribucionDias: 5 }, "2027-01-14")).toBe(8.4);
    expect(horasOrdinariasDelDia({ distribucionDias: 6 }, "2027-01-14")).toBe(7);
  });
  it("sábado en distribución de 5 días no tiene jornada ordinaria", () => {
    expect(horasOrdinariasDelDia({ distribucionDias: 5 }, "2027-01-16")).toBe(0);
    expect(horasOrdinariasDelDia({ distribucionJornada: "lunes_a_viernes" }, "2027-01-16")).toBe(0);
    // Con 6 días el sábado sigue siendo ordinario.
    expect(horasOrdinariasDelDia({ distribucionDias: 6 }, "2027-01-16")).toBe(7);
  });
  it("domingo no tiene jornada ordinaria, aun con 6 días", () => {
    expect(horasOrdinariasDelDia({ distribucionDias: 6 }, "2027-01-17")).toBe(0);
    expect(horasOrdinariasDelDia({}, "2027-01-17")).toBe(0);
  });
  it("feriado nacional no tiene jornada ordinaria", () => {
    expect(horasOrdinariasDelDia({ distribucionDias: 6 }, "2026-09-18")).toBe(0);
    expect(horasOrdinariasDelDia({ distribucionDias: 5 }, "2026-09-18")).toBe(0);
  });
  it("turnos y exenta no se ven afectados por el día de la semana", () => {
    expect(horasOrdinariasDelDia({ distribucionJornada: "turnos" }, "2027-01-17")).toBe(7);
    expect(horasOrdinariasDelDia({ jornada: "exenta" }, "2027-01-17")).toBeNull();
  });
  it("la referencia no mira el día de la semana", () => {
    expect(horasOrdinariasDeReferencia({ distribucionDias: 5 }, "2027-01-16")).toBe(8.4);
    expect(horasOrdinariasDeReferencia({ jornada: "exenta" }, "2027-01-16")).toBeNull();
  });
  it("sábado 08:00-14:00 en jornada de 5 días y 42 h → 6 h extra", () => {
    const sabado = Date.UTC(2027, 0, 16, 11, 0); // 08:00 Chile (UTC-3, horario de verano)
    const r = resumirJornadaDia(
      [
        { tipo: "entrada", timestamp: sabado },
        { tipo: "salida", timestamp: sabado + 6 * H },
      ],
      horasOrdinariasDelDia({ distribucionDias: 5 }, "2027-01-16"),
    );
    expect(r.horasOrdinarias).toBe(0);
    expect(r.horasExtra).toBe(6);
    expect(r.estadoJornada).toBe("completa");
  });
});

describe("resumirJornadaDia", () => {
  it("separa ordinarias y extra con el umbral del trabajador", () => {
    const r = resumirJornadaDia(
      [
        { tipo: "entrada", timestamp: base },
        { tipo: "inicio_colacion", timestamp: base + 4 * H },
        { tipo: "fin_colacion", timestamp: base + 5 * H },
        { tipo: "salida", timestamp: base + 10 * H },
      ],
      7,
    );
    expect(r.horasOrdinarias).toBe(7);
    expect(r.horasExtra).toBe(2);
    expect(r.estadoJornada).toBe("completa");
    expect(r.anomalias).toEqual([]);
  });
  it("marca horas extra sobre el tope diario y colación insuficiente", () => {
    const r = resumirJornadaDia(
      [
        { tipo: "entrada", timestamp: base },
        { tipo: "salida", timestamp: base + 11 * H },
      ],
      7,
    );
    expect(r.horasExtra).toBe(4);
    expect(r.anomalias).toContain("excede_tope_horas_extra");
    expect(r.anomalias).toContain("colacion_insuficiente");
  });
  it("jornada exenta: todo ordinario", () => {
    const r = resumirJornadaDia([{ tipo: "entrada", timestamp: base }, { tipo: "salida", timestamp: base + 10 * H }], null);
    expect(r.horasExtra).toBe(0);
    expect(r.horasOrdinarias).toBe(10);
  });
  it("sin salida queda parcial; salida antes de entrada es anomalía", () => {
    expect(resumirJornadaDia([{ tipo: "entrada", timestamp: base }], 7).estadoJornada).toBe("parcial");
    const r = resumirJornadaDia([{ tipo: "salida", timestamp: base }, { tipo: "entrada", timestamp: base + H }], 7);
    expect(r.anomalias).toContain("salida_antes_de_entrada");
    expect(r.horasOrdinarias).toBe(0);
  });
  it("señala marcajes sin conexión para revisión", () => {
    const r = resumirJornadaDia([{ tipo: "entrada", timestamp: base, metodo: "portal_offline" }], 7);
    expect(r.anomalias).toContain("marcaje_sin_conexion");
  });
});

describe("resolverHoraMarcaje", () => {
  const ahora = base + 6 * H;
  it("en línea usa el reloj del servidor", () => {
    expect(resolverHoraMarcaje({ ahoraMs: ahora })).toEqual({ ok: true, timestampMs: ahora, offline: false });
  });
  it("acepta un marcaje sin conexión reciente", () => {
    const r = resolverHoraMarcaje({ ahoraMs: ahora, timestampOfflineMs: base, ultimoMarcajeMs: base - 14 * H });
    expect(r).toEqual({ ok: true, timestampMs: base, offline: true });
  });
  it("rechaza horas futuras, demasiado antiguas o anteriores al último marcaje", () => {
    expect(resolverHoraMarcaje({ ahoraMs: ahora, timestampOfflineMs: ahora + 10 * 60_000 }).ok).toBe(false);
    expect(resolverHoraMarcaje({ ahoraMs: ahora, timestampOfflineMs: ahora - MAX_ANTIGUEDAD_OFFLINE_MS - 1 }).ok).toBe(false);
    expect(resolverHoraMarcaje({ ahoraMs: ahora, timestampOfflineMs: base, ultimoMarcajeMs: base + H }).ok).toBe(false);
  });
});
