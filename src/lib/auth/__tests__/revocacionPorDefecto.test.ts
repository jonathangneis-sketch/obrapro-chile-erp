/** Las rutas y acciones que usan Admin SDK no aceptan sesiones revocadas. */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyIdToken } = vi.hoisted(() => ({ verifyIdToken: vi.fn() }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminAuth: () => ({ verifyIdToken }) }));

import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { limpiarCacheRevocacion, verificarTokenConRevocacion } from "@/lib/auth/verificacionRevocada";

const conCredenciales = () => {
  vi.stubEnv("FIREBASE_PRIVATE_KEY", "clave-de-prueba");
  vi.stubEnv("FIREBASE_CLIENT_EMAIL", "admin@prueba.test");
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("FIREBASE_PRIVATE_KEY", "");
  vi.stubEnv("FIREBASE_ADMIN_SDK_KEY", "");
  limpiarCacheRevocacion();
});

describe("verificarIdToken", () => {
  it("con credenciales consulta la revocación", async () => {
    conCredenciales();
    verifyIdToken.mockImplementation(async (_t: string, revisar?: boolean) => {
      if (revisar) throw new Error("auth/id-token-revoked");
      return { uid: "u1" };
    });
    await expect(verificarIdToken("t")).rejects.toThrow("revoked");
  });

  it("sin credenciales verifica solo el token, como antes", async () => {
    verifyIdToken.mockResolvedValue({ uid: "u1" });
    await verificarIdToken("t");
    expect(verifyIdToken.mock.calls).toEqual([["t"]]);
  });

  it("un ingreso nuevo no avala en la caché al token anterior a la revocación", async () => {
    verifyIdToken.mockImplementation(async (t: string, revisar?: boolean) => {
      if (revisar && t === "viejo") throw new Error("auth/id-token-revoked");
      return { uid: "u1", auth_time: t === "viejo" ? 100 : 200 };
    });
    await verificarTokenConRevocacion("nuevo");
    await expect(verificarTokenConRevocacion("viejo")).rejects.toThrow("revoked");
  });
});

describe("ninguna ruta ni acción verifica sin revocación", () => {
  const archivos = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? e.name === "__tests__" ? [] : archivos(join(dir, e.name))
        : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
    );

  it("toda llamada directa a verifyIdToken pasa checkRevoked = true", () => {
    const sueltas = archivos("src/app")
      // El cierre de sesión acepta a propósito un token ya revocado.
      .filter((f) => !f.replace(/\\/g, "/").endsWith("api/auth/session/route.ts"))
      .flatMap((f) =>
        [...readFileSync(f, "utf8").matchAll(/\.verifyIdToken\(([\s\S]*?)\);/g)]
          .filter((m) => !/,\s*true\s*,?\s*$/.test(m[1]))
          .map(() => f),
      );
    expect(sueltas).toEqual([]);
  });
});
