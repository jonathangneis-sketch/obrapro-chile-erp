/**
 * Revocación de sesiones con caché de 60 s (Parte C, punto 3).
 *
 * Fija el compromiso: la ventana de un token revocado que todavía pasa una ruta
 * sensible baja de 60 minutos a 60 segundos, sin pagar una consulta de red de
 * revocación en cada request.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyIdToken } = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken }),
}));

import {
  VENTANA_CACHE_REVOCACION_MS,
  enCacheRevocacion,
  limpiarCacheRevocacion,
  marcarCacheRevocacion,
  verificarTokenConRevocacion,
} from "@/lib/auth/verificacionRevocada";

beforeEach(() => {
  vi.clearAllMocks();
  limpiarCacheRevocacion();
});

describe("caché de revocación", () => {
  it("la ventana dura 60 segundos", () => {
    expect(VENTANA_CACHE_REVOCACION_MS).toBe(60_000);
  });

  it("no hay nada en caché al empezar", () => {
    expect(enCacheRevocacion("u1")).toBe(false);
  });

  it("recuerda el veredicto dentro de la ventana", () => {
    marcarCacheRevocacion("u1", 1_000);
    expect(enCacheRevocacion("u1", 1_000 + 59_000)).toBe(true);
  });

  it("olvida el veredicto pasada la ventana", () => {
    marcarCacheRevocacion("u1", 1_000);
    expect(enCacheRevocacion("u1", 1_000 + VENTANA_CACHE_REVOCACION_MS)).toBe(
      false,
    );
  });
});

describe("verificarTokenConRevocacion", () => {
  it("consulta la revocación la primera vez y la cachea", async () => {
    verifyIdToken.mockImplementation(
      async (_t: string, checkRevoked?: boolean) => ({
        uid: "u1",
        checkRevoked,
      }),
    );

    await verificarTokenConRevocacion("tok");
    // 1.ª verificación local (sin revocación) + 1.ª consulta de revocación.
    expect(verifyIdToken).toHaveBeenCalledTimes(2);

    // Segunda llamada dentro de la ventana: NO vuelve a consultar revocación.
    verifyIdToken.mockClear();
    await verificarTokenConRevocacion("tok");
    expect(verifyIdToken).toHaveBeenCalledTimes(1); // solo la verificación local
    expect(verifyIdToken).toHaveBeenCalledWith("tok", false);
  });

  it("nunca se salta la firma: un token inválido se rechaza igual", async () => {
    verifyIdToken.mockRejectedValue(new Error("firma inválida"));
    await expect(verificarTokenConRevocacion("basura")).rejects.toThrow(
      /firma inválida/,
    );
  });

  it("propaga el rechazo por revocación", async () => {
    verifyIdToken.mockImplementationOnce(async () => ({ uid: "u1" }));
    verifyIdToken.mockImplementationOnce(async () => {
      throw new Error("revocado");
    });
    await expect(verificarTokenConRevocacion("tok")).rejects.toThrow(
      /revocado/,
    );
    // Un uid revocado NO queda en caché: la próxima vez se vuelve a consultar.
    expect(enCacheRevocacion("u1")).toBe(false);
  });

  it("cada uid tiene su propio veredicto", async () => {
    marcarCacheRevocacion("u1");
    verifyIdToken.mockImplementation(
      async (_t: string, checkRevoked?: boolean) => ({
        uid: "u2",
        checkRevoked,
      }),
    );

    await verificarTokenConRevocacion("tok-u2");
    // u2 no estaba en caché, así que sí se consultó su revocación.
    expect(verifyIdToken).toHaveBeenCalledWith("tok-u2", true);
  });
});
