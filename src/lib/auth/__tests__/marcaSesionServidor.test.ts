import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MARCA_SESION_SERVIDOR,
  debeBorrarSesionServidor,
  escribirMarcaSesion,
  leerMarcaSesion,
} from "../marcaSesionServidor";

function conAlmacenamiento(almacen: Map<string, string> | "bloqueado") {
  const localStorage =
    almacen === "bloqueado"
      ? {
          getItem: () => { throw new Error("bloqueado"); },
          setItem: () => { throw new Error("bloqueado"); },
          removeItem: () => { throw new Error("bloqueado"); },
        }
      : {
          getItem: (k: string) => almacen.get(k) ?? null,
          setItem: (k: string, v: string) => void almacen.set(k, v),
          removeItem: (k: string) => void almacen.delete(k),
        };
  vi.stubGlobal("window", { localStorage });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("marca de sesión en el servidor", () => {
  it("un visitante sin sesión no gasta el límite de /api/auth con un DELETE en cada página", () => {
    conAlmacenamiento(new Map());
    expect(debeBorrarSesionServidor({ forzar: false })).toBe(false);
  });

  it("después de crear la cookie, al salir sí se borra y la marca se limpia", () => {
    const almacen = new Map<string, string>();
    conAlmacenamiento(almacen);
    escribirMarcaSesion(true);
    expect(almacen.get(MARCA_SESION_SERVIDOR)).toBe("1");
    expect(debeBorrarSesionServidor({ forzar: false })).toBe(true);
    escribirMarcaSesion(false);
    expect(leerMarcaSesion()).toBe(false);
  });

  it("el cierre de sesión explícito siempre borra, haya marca o no", () => {
    conAlmacenamiento(new Map());
    expect(debeBorrarSesionServidor({ forzar: true })).toBe(true);
  });

  it("sin acceso al almacenamiento prefiere borrar de más (no deja una cookie viva)", () => {
    conAlmacenamiento("bloqueado");
    expect(leerMarcaSesion()).toBe(true);
    expect(() => escribirMarcaSesion(true)).not.toThrow();
  });
});
