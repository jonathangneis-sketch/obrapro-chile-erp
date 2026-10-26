import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  credentialFromError: vi.fn(),
  linkWithCredential: vi.fn(),
}));

vi.mock("firebase/auth", () => ({
  GoogleAuthProvider: { credentialFromError: mocks.credentialFromError },
  linkWithCredential: mocks.linkWithCredential,
}));

import {
  credencialGoogleDeError,
  vincularCredencialGoogle,
  type CredencialGooglePendiente,
} from "../google";

const user = { uid: "uid-1" } as never;
const credencial = { providerId: "google.com" } as never;
const pendiente: CredencialGooglePendiente = {
  credencial,
  email: "Persona@Empresa.cl",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("credencialGoogleDeError", () => {
  it("ignora errores que no son de cuentas duplicadas", () => {
    expect(
      credencialGoogleDeError({ code: "auth/popup-closed-by-user" }),
    ).toBeNull();
  });

  it("devuelve la credencial y el correo cuando el SDK los entrega", () => {
    mocks.credentialFromError.mockReturnValue(credencial);
    const resultado = credencialGoogleDeError({
      code: "auth/account-exists-with-different-credential",
      customData: { email: "persona@empresa.cl" },
    });
    expect(resultado).toEqual({
      credencial,
      email: "persona@empresa.cl",
    });
  });

  it("no inventa una credencial si el SDK no la entrega", () => {
    mocks.credentialFromError.mockReturnValue(null);
    expect(
      credencialGoogleDeError({
        code: "auth/account-exists-with-different-credential",
        customData: { email: "persona@empresa.cl" },
      }),
    ).toBeNull();
  });
});

describe("vincularCredencialGoogle", () => {
  it("no vincula si el correo de la credencial no coincide con la sesión", async () => {
    const resultado = await vincularCredencialGoogle(
      user,
      pendiente,
      "otra@empresa.cl",
    );
    expect(resultado).toEqual({ vinculado: false, pendiente: false });
    expect(mocks.linkWithCredential).not.toHaveBeenCalled();
  });

  it("vincula cuando el correo coincide, sin importar mayúsculas", async () => {
    mocks.linkWithCredential.mockResolvedValue({});
    const resultado = await vincularCredencialGoogle(
      user,
      pendiente,
      "persona@empresa.cl",
    );
    expect(resultado).toEqual({ vinculado: true, pendiente: true });
    expect(mocks.linkWithCredential).toHaveBeenCalledWith(user, credencial);
  });

  it("considera vinculado un proveedor que ya estaba asociado", async () => {
    mocks.linkWithCredential.mockRejectedValue({
      code: "auth/provider-already-linked",
    });
    const resultado = await vincularCredencialGoogle(
      user,
      pendiente,
      "persona@empresa.cl",
    );
    expect(resultado).toEqual({ vinculado: true, pendiente: true });
  });

  it("no rompe el ingreso si la vinculación falla", async () => {
    mocks.linkWithCredential.mockRejectedValue({
      code: "auth/network-request-failed",
    });
    const resultado = await vincularCredencialGoogle(
      user,
      pendiente,
      "persona@empresa.cl",
    );
    expect(resultado).toEqual({ vinculado: false, pendiente: true });
  });
});
