/**
 * Tests — Resumen de asistencia del día.
 *
 * El caso que más importa es el de la fecha: con `toISOString()` el panel se
 * vaciaba solo durante el turno de noche. Ese test es de regresión, no de
 * cobertura.
 */
import { describe, it, expect } from "vitest";
import {
  fechaHoyChile,
  horaChile,
  fechaDeMarcaje,
  resumirAsistenciaDelDia,
  type MarcajeParaResumen,
} from "../asistenciaHoy";

const marca = (
  trabajadorId: string,
  metodo: MarcajeParaResumen["metodo"] = "qr_scan",
  timestamp: unknown = new Date("2026-09-22T12:00:00Z"),
): MarcajeParaResumen => ({ trabajadorId, metodo, timestamp });

describe("fechaHoyChile", () => {
  it("de noche en Chile NO adelanta al día siguiente aunque el UTC ya cambió", () => {
    // 02:00 UTC del 23 son las 22:00 o 23:00 del 22 en Chile, según horario de
    // verano. En cualquiera de los dos casos, para el turno de noche sigue
    // siendo el día 22 — que es justo lo que `toISOString()` rompía.
    expect(fechaHoyChile(new Date("2026-09-23T02:00:00Z"))).toBe("2026-09-22");
  });

  it("al mediodía entrega el día corriente", () => {
    expect(fechaHoyChile(new Date("2026-09-22T15:00:00Z"))).toBe("2026-09-22");
  });

  it("entrega siempre el formato YYYY-MM-DD", () => {
    expect(fechaHoyChile(new Date("2026-01-05T09:00:00Z"))).toMatch(
      /^\d{4}-\d{2}-\d{2}$/,
    );
  });
});

describe("fechaDeMarcaje", () => {
  it("acepta un Timestamp de Firestore (objeto con toDate)", () => {
    const esperado = new Date("2026-09-22T12:34:00Z");
    expect(fechaDeMarcaje({ toDate: () => esperado })).toEqual(esperado);
  });

  it("acepta un Date directo", () => {
    const d = new Date("2026-09-22T08:00:00Z");
    expect(fechaDeMarcaje(d)).toEqual(d);
  });

  it("devuelve null si serverTimestamp() todavía no resolvió", () => {
    expect(fechaDeMarcaje(null)).toBeNull();
    expect(fechaDeMarcaje(undefined)).toBeNull();
  });

  it("devuelve null ante una fecha inválida en vez de propagar NaN", () => {
    expect(fechaDeMarcaje(new Date("no es fecha"))).toBeNull();
    expect(fechaDeMarcaje({ toDate: () => new Date("nada") })).toBeNull();
  });
});

describe("resumirAsistenciaDelDia", () => {
  it("cuenta trabajadores distintos como presentes, no marcas", () => {
    // Una persona que marca entrada, colación y salida es UNA presente.
    const r = resumirAsistenciaDelDia(
      [marca("t-1"), marca("t-1"), marca("t-1"), marca("t-2")],
      10,
    );
    expect(r.totalMarcas).toBe(4);
    expect(r.presentes).toBe(2);
    expect(r.sinMarca).toBe(8);
  });

  it("desglosa las marcas por método de registro", () => {
    const r = resumirAsistenciaDelDia(
      [
        marca("t-1", "qr_scan"),
        marca("t-2", "qr_scan"),
        marca("t-3", "capataz"),
        marca("t-4", "manual_supervisor"),
      ],
      4,
    );
    expect(r.marcasPorQR).toBe(2);
    expect(r.marcasPorCapataz).toBe(1);
    expect(r.marcasPorSupervisor).toBe(1);
    expect(r.marcasPorQR + r.marcasPorCapataz + r.marcasPorSupervisor).toBe(
      r.totalMarcas,
    );
  });

  it("nunca reporta un faltante negativo si marcó alguien fuera de dotación", () => {
    // Un trabajador dado de baja que igual alcanzó a marcar.
    const r = resumirAsistenciaDelDia([marca("t-1"), marca("t-2")], 1);
    expect(r.presentes).toBe(2);
    expect(r.sinMarca).toBe(0);
  });

  it("toma la primera y la última marca del día por hora, no por orden de llegada", () => {
    const temprano = new Date("2026-09-22T11:02:00Z");
    const tarde = new Date("2026-09-22T21:15:00Z");
    // Se entregan desordenadas a propósito: el repositorio las trae DESC.
    const r = resumirAsistenciaDelDia(
      [
        marca("t-2", "qr_scan", tarde),
        marca("t-1", "qr_scan", temprano),
        marca("t-3", "qr_scan", new Date("2026-09-22T14:00:00Z")),
      ],
      3,
    );
    expect(r.primeraMarca).toBe(horaChile(temprano));
    expect(r.ultimaMarca).toBe(horaChile(tarde));
  });

  it("una marca sin hora resuelta cuenta en los totales pero no rompe el rango", () => {
    const valida = new Date("2026-09-22T12:00:00Z");
    const r = resumirAsistenciaDelDia(
      [marca("t-1", "qr_scan", valida), marca("t-2", "qr_scan", null)],
      2,
    );
    expect(r.totalMarcas).toBe(2);
    expect(r.presentes).toBe(2);
    expect(r.primeraMarca).toBe(horaChile(valida));
    expect(r.ultimaMarca).toBe(horaChile(valida));
  });

  it("sin ninguna marca deja el rango horario en null, no en una hora inventada", () => {
    const r = resumirAsistenciaDelDia([], 12);
    expect(r.totalMarcas).toBe(0);
    expect(r.presentes).toBe(0);
    expect(r.sinMarca).toBe(12);
    expect(r.primeraMarca).toBeNull();
    expect(r.ultimaMarca).toBeNull();
  });

  it("tolera una dotación ausente o negativa sin ensuciar el resultado", () => {
    expect(resumirAsistenciaDelDia([], 0).sinMarca).toBe(0);
    expect(resumirAsistenciaDelDia([], -5).dotacionEsperada).toBe(0);
  });
});

describe("dotacionParaAsistencia", () => {
  it("deja solo activos y con licencia", async () => {
    const { dotacionParaAsistencia } = await import("../asistenciaHoy");
    const lista = ["activo", "licencia", "finiquitado", "inactivo", undefined].map((estado, i) => ({ id: String(i), estado }));
    expect(dotacionParaAsistencia(lista).map((t) => t.id)).toEqual(["0", "1"]);
  });
});
