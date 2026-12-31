import { describe, expect, it } from "vitest";
import {
  IDLE_MS,
  TOPE_REAUTENTICACION_MS,
  claveActividad,
  debeRegistrarActividad,
  estadoBloqueo,
  mensajeErrorDesbloqueo,
  tieneContrasena,
  validarContrasenaNueva,
} from "../bloqueoSesion";

const AHORA = Date.UTC(2026, 11, 30, 12, 0, 0);
const seg = (ms: number) => Math.floor(ms / 1000);

describe("estadoBloqueo: inactividad de 30 minutos", () => {
  it("queda abierto con actividad reciente", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA - 5 * 60 * 1000,
        authTimeSeg: seg(AHORA - 60 * 60 * 1000),
      }),
    ).toBe("abierto");
  });

  it("se bloquea exactamente al cumplir 30 minutos sin actividad", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA - IDLE_MS,
        authTimeSeg: seg(AHORA - 60 * 60 * 1000),
      }),
    ).toBe("bloqueado_inactividad");
  });

  it("no se bloquea a los 29 minutos", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA - (IDLE_MS - 1000),
        authTimeSeg: seg(AHORA - 60 * 60 * 1000),
      }),
    ).toBe("abierto");
  });

  it("una actividad guardada con fecha futura se descarta y no alarga la sesión", () => {
    // Editar el dato local a una fecha futura no debe dejar la sesión abierta:
    // se ignora y se usa auth_time (hace 1 h), así que queda bloqueada.
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA + 10 * 60 * 60 * 1000,
        authTimeSeg: seg(AHORA - 60 * 60 * 1000),
      }),
    ).toBe("bloqueado_inactividad");
  });

  it("una fecha futura pequeña (desfase de reloj) sí se acepta", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA + 2 * 60 * 1000,
        authTimeSeg: seg(AHORA - 60 * 60 * 1000),
      }),
    ).toBe("abierto");
  });

  it("sin actividad guardada usa auth_time como punto de partida", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: null,
        authTimeSeg: seg(AHORA - 2 * 60 * 1000),
      }),
    ).toBe("abierto");
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: undefined,
        authTimeSeg: seg(AHORA - 45 * 60 * 1000),
      }),
    ).toBe("bloqueado_inactividad");
  });
});

describe("estadoBloqueo: tope de 12 horas desde la reautenticación", () => {
  it("se bloquea aunque haya actividad constante", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA,
        authTimeSeg: seg(AHORA - TOPE_REAUTENTICACION_MS),
      }),
    ).toBe("bloqueado_tope");
  });

  it("abierto a 11 horas 59 minutos", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA,
        authTimeSeg: seg(AHORA - (TOPE_REAUTENTICACION_MS - 60 * 1000)),
      }),
    ).toBe("abierto");
  });

  it("falta de auth_time bloquea (fallo seguro)", () => {
    expect(
      estadoBloqueo({ ahoraMs: AHORA, ultimaActividadMs: AHORA, authTimeSeg: null }),
    ).toBe("bloqueado_tope");
    expect(
      estadoBloqueo({ ahoraMs: AHORA, ultimaActividadMs: AHORA, authTimeSeg: 0 }),
    ).toBe("bloqueado_tope");
    expect(
      estadoBloqueo({ ahoraMs: AHORA, ultimaActividadMs: AHORA, authTimeSeg: Number.NaN }),
    ).toBe("bloqueado_tope");
  });

  it("reautenticar cuenta como actividad: no vuelve a bloquear al instante", () => {
    // Última actividad de hace 2 h, pero reautenticó hace 1 min.
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA - 2 * 60 * 60 * 1000,
        authTimeSeg: seg(AHORA - 60 * 1000),
      }),
    ).toBe("abierto");
  });

  it("reautenticar (auth_time nuevo) reinicia el conteo de 12 horas", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA,
        authTimeSeg: seg(AHORA - 60 * 1000),
      }),
    ).toBe("abierto");
  });

  it("la actividad no extiende el tope de 12 horas", () => {
    expect(
      estadoBloqueo({
        ahoraMs: AHORA,
        ultimaActividadMs: AHORA,
        authTimeSeg: seg(AHORA - TOPE_REAUTENTICACION_MS - 1000),
      }),
    ).toBe("bloqueado_tope");
  });
});

describe("debeRegistrarActividad", () => {
  it("registra la primera vez y cuando pasa el intervalo", () => {
    expect(debeRegistrarActividad(null, AHORA)).toBe(true);
    expect(debeRegistrarActividad(AHORA - 31 * 1000, AHORA)).toBe(true);
  });

  it("no escribe en cada movimiento", () => {
    expect(debeRegistrarActividad(AHORA - 5 * 1000, AHORA)).toBe(false);
  });
});

describe("claveActividad", () => {
  it("separa cada cuenta del mismo equipo", () => {
    expect(claveActividad("uid-a")).not.toBe(claveActividad("uid-b"));
    expect(claveActividad("uid-a")).toContain("uid-a");
  });
});

describe("tieneContrasena", () => {
  it("solo true si la cuenta tiene el proveedor de contraseña", () => {
    expect(tieneContrasena(["google.com"])).toBe(false);
    expect(tieneContrasena(["google.com", "password"])).toBe(true);
    expect(tieneContrasena([])).toBe(false);
  });
});

describe("validarContrasenaNueva", () => {
  const correo = "persona@empresa.cl";

  it("acepta una contraseña fuerte", () => {
    expect(validarContrasenaNueva("Tabla-Rio-2026!", correo)).toBeNull();
  });

  it("exige 12 caracteres, mayúscula, minúscula, número y símbolo", () => {
    expect(validarContrasenaNueva("Corta-1!", correo)).not.toBeNull();
    expect(validarContrasenaNueva("todo-minuscula-2026!", correo)).not.toBeNull();
    expect(validarContrasenaNueva("TODO-MAYUSCULA-2026!", correo)).not.toBeNull();
    expect(validarContrasenaNueva("Sin-Numeros-Aqui!", correo)).not.toBeNull();
    expect(validarContrasenaNueva("SinSimbolo2026Ab", correo)).not.toBeNull();
  });

  it("rechaza contener la parte inicial del correo", () => {
    expect(validarContrasenaNueva("Persona-Segura-2026!", correo)).not.toBeNull();
  });
});

describe("mensajeErrorDesbloqueo", () => {
  it("explica el error sin desbloquear nunca", () => {
    expect(mensajeErrorDesbloqueo("auth/wrong-password")).toContain("no es correcta");
    expect(mensajeErrorDesbloqueo("auth/network-request-failed")).toContain("seguirá bloqueada");
    expect(mensajeErrorDesbloqueo("auth/too-many-requests")).toContain("Demasiados");
    expect(mensajeErrorDesbloqueo(undefined)).toContain("No se pudo");
  });
});
