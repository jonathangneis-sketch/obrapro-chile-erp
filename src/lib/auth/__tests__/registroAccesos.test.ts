/**
 * Registro de accesos al panel (Parte C, punto 8).
 *
 * Funciones puras: huella de dispositivo estable, detección de dispositivo
 * conocido y armado del aviso de correo.
 */
import { describe, expect, it } from "vitest";
import {
  MAX_UA,
  construirAcceso,
  esDispositivoConocido,
  huellaDeDispositivo,
  mensajeDispositivoNuevo,
  normalizarUserAgent,
} from "@/lib/auth/registroAccesos";

describe("huellaDeDispositivo", () => {
  it("es estable ante el mismo user-agent", () => {
    const ua = "Mozilla/5.0 (Windows NT 10.0) Chrome/120";
    expect(huellaDeDispositivo(ua)).toBe(huellaDeDispositivo(ua));
  });

  it("ignora mayúsculas y espacios de más", () => {
    expect(huellaDeDispositivo("Mozilla  Chrome")).toBe(
      huellaDeDispositivo("mozilla   chrome"),
    );
  });

  it("distingue dispositivos distintos", () => {
    expect(huellaDeDispositivo("Chrome en Windows")).not.toBe(
      huellaDeDispositivo("Safari en iOS"),
    );
  });

  it("no revienta con vacío ni null", () => {
    expect(huellaDeDispositivo("")).toBe("00000000");
    expect(huellaDeDispositivo(null)).toBe("00000000");
    expect(huellaDeDispositivo(undefined)).toBe("00000000");
  });

  it("NO depende de la IP: el mismo equipo en otra red es el mismo equipo", () => {
    // La huella solo mira el user-agent, así que es la misma aunque cambie la IP.
    const h1 = huellaDeDispositivo("Chrome/120");
    const h2 = huellaDeDispositivo("Chrome/120");
    expect(h1).toBe(h2);
  });
});

describe("normalizarUserAgent", () => {
  it("recorta al máximo y devuelve null si queda vacío", () => {
    const largo = "a".repeat(500);
    expect(normalizarUserAgent(largo)?.length).toBe(MAX_UA);
    expect(normalizarUserAgent("   ")).toBeNull();
    expect(normalizarUserAgent(null)).toBeNull();
    expect(normalizarUserAgent(undefined)).toBeNull();
  });
});

describe("esDispositivoConocido", () => {
  it("reconoce una huella ya vista", () => {
    expect(esDispositivoConocido("abc12345", ["abc12345", "def"])).toBe(true);
    expect(esDispositivoConocido("nuevo111", ["abc12345"])).toBe(false);
    expect(esDispositivoConocido("abc12345", [])).toBe(false);
  });
});

describe("construirAcceso", () => {
  const ahora = new Date("2026-10-21T15:00:00.000Z");

  it("arma la entrada y marca el dispositivo como nuevo la primera vez", () => {
    const a = construirAcceso({
      uid: "u1",
      email: "admin@empresa.cl",
      ip: "190.160.1.2",
      userAgent: "Chrome/120",
      proveedor: "password",
      huellasPrevias: [],
      ahora,
    });
    expect(a.uid).toBe("u1");
    expect(a.dispositivoConocido).toBe(false);
    expect(a.fecha).toBe(ahora.toISOString());
    expect(a.huellaDispositivo).toBe(huellaDeDispositivo("Chrome/120"));
  });

  it("marca el dispositivo como conocido si la huella ya estaba", () => {
    const huella = huellaDeDispositivo("Chrome/120");
    const a = construirAcceso({
      uid: "u1",
      email: "admin@empresa.cl",
      ip: null,
      userAgent: "Chrome/120",
      proveedor: null,
      huellasPrevias: [huella],
      ahora,
    });
    expect(a.dispositivoConocido).toBe(true);
  });

  it("acepta datos ausentes sin romperse", () => {
    const a = construirAcceso({
      uid: "u1",
      email: null,
      ip: null,
      userAgent: null,
      proveedor: null,
      huellasPrevias: [],
      ahora,
    });
    expect(a.email).toBeNull();
    expect(a.ip).toBeNull();
    expect(a.userAgent).toBeNull();
  });
});

describe("mensajeDispositivoNuevo", () => {
  it("incluye IP y advierte si no se reconoce el acceso", () => {
    const { asunto, cuerpo } = mensajeDispositivoNuevo({
      ip: "190.160.1.2",
      userAgent: "Chrome/120",
      fecha: "2026-10-21T15:00:00.000Z",
    });
    expect(asunto).toMatch(/inicio de sesión/i);
    expect(cuerpo).toContain("190.160.1.2");
    expect(cuerpo).toMatch(/cambia tu contraseña/i);
  });

  it("omite la IP cuando no está disponible", () => {
    const { cuerpo } = mensajeDispositivoNuevo({
      ip: null,
      userAgent: null,
      fecha: "2026-10-21T15:00:00.000Z",
    });
    expect(cuerpo).not.toContain("desde la IP");
  });
});
