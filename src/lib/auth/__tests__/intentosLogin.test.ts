import { describe, expect, it } from "vitest";
import {
  ESTADO_INTENTOS_VACIO,
  LOCKOUT_MS,
  MAX_INTENTOS,
  guardarEstadoIntentos,
  leerEstadoIntentos,
  registrarIntentoFallido,
  segundosRestantes,
} from "@/lib/auth/intentosLogin";

function almacenFalso(inicial: Record<string, string> = {}) {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (k: string) => datos[k] ?? null,
    setItem: (k: string, v: string) => {
      datos[k] = v;
    },
  };
}

describe("intentos de login", () => {
  it("sin almacén devuelve el estado vacío y no falla", () => {
    expect(leerEstadoIntentos(null)).toEqual(ESTADO_INTENTOS_VACIO);
    expect(() =>
      guardarEstadoIntentos({ intentos: 3, bloqueadoHasta: 0 }, null),
    ).not.toThrow();
  });

  it("lee un estado guardado", () => {
    const almacen = almacenFalso({
      obrapro_login_attempts: JSON.stringify({
        intentos: 2,
        bloqueadoHasta: 123,
      }),
    });
    expect(leerEstadoIntentos(almacen)).toEqual({
      intentos: 2,
      bloqueadoHasta: 123,
    });
  });

  it("un JSON corrupto no rompe el login", () => {
    const almacen = almacenFalso({ obrapro_login_attempts: "{no-json" });
    expect(leerEstadoIntentos(almacen)).toEqual(ESTADO_INTENTOS_VACIO);
  });

  it("bloquea al llegar al máximo y deja de bloquear al vencer", () => {
    const ahora = 1_000_000;
    let estado = { ...ESTADO_INTENTOS_VACIO };
    for (let i = 0; i < MAX_INTENTOS - 1; i++) {
      estado = registrarIntentoFallido(estado, ahora);
      expect(estado.bloqueadoHasta).toBe(0);
    }
    estado = registrarIntentoFallido(estado, ahora);
    expect(estado.intentos).toBe(MAX_INTENTOS);
    expect(estado.bloqueadoHasta).toBe(ahora + LOCKOUT_MS);
    expect(segundosRestantes(estado, ahora)).toBe(LOCKOUT_MS / 1000);
    expect(segundosRestantes(estado, ahora + LOCKOUT_MS)).toBe(0);
  });

  it("guarda el estado en el almacén", () => {
    const almacen = almacenFalso();
    guardarEstadoIntentos({ intentos: 1, bloqueadoHasta: 0 }, almacen);
    expect(almacen.datos.obrapro_login_attempts).toBe(
      JSON.stringify({ intentos: 1, bloqueadoHasta: 0 }),
    );
  });
});
