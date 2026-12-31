// @vitest-environment jsdom
/**
 * El service worker se registra con la versión publicada y sigue al servidor,
 * no a una pestaña que quedó vieja (`lib/pwa/registrarServiceWorker.ts`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const VIEJA = "aaaaaaa1111111";
const NUEVA = "bbbbbbb2222222";

type Registro = { active?: { scriptURL: string } | null; waiting?: null; installing?: null } | undefined;
let registro: Registro;
const register = vi.fn(async () => undefined);

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  registro = undefined;
  register.mockClear();
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { register, getRegistration: async () => registro },
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

async function cargar() {
  return import("@/lib/pwa/registrarServiceWorker");
}

describe("urlServiceWorker", () => {
  it("lleva el commit si tiene forma de commit; si no, la dirección de siempre", async () => {
    const { urlServiceWorker } = await cargar();
    expect(urlServiceWorker(NUEVA)).toBe(`/sw.js?v=${NUEVA}`);
    expect(urlServiceWorker(null)).toBe("/sw.js");
    expect(urlServiceWorker("../x&y=1")).toBe("/sw.js");
  });
});

describe("registrarServiceWorker", () => {
  it("sin uno previo: registra con la versión", async () => {
    const { registrarServiceWorker } = await cargar();
    await registrarServiceWorker(NUEVA);
    expect(register).toHaveBeenCalledWith(`/sw.js?v=${NUEVA}`, { scope: "/" });
  });

  it("con uno ya activo: no lo pisa (una pestaña vieja no baja la versión)", async () => {
    registro = { active: { scriptURL: `https://app.obrapro.cl/sw.js?v=${NUEVA}` } };
    const { registrarServiceWorker } = await cargar();
    await registrarServiceWorker(VIEJA);
    expect(register).not.toHaveBeenCalled();
  });

  it("fuera de producción no registra nada", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const { registrarServiceWorker } = await cargar();
    await registrarServiceWorker(NUEVA);
    expect(register).not.toHaveBeenCalled();
  });
});

describe("renovarServiceWorker", () => {
  it("si el activo es de otra versión, registra el de la publicada", async () => {
    registro = { active: { scriptURL: `https://app.obrapro.cl/sw.js?v=${VIEJA}` } };
    const { renovarServiceWorker } = await cargar();
    await renovarServiceWorker(NUEVA);
    expect(register).toHaveBeenCalledWith(`/sw.js?v=${NUEVA}`, { scope: "/" });
  });

  it("si el activo no tenía versión (instalaciones anteriores), también lo cambia", async () => {
    registro = { active: { scriptURL: "https://app.obrapro.cl/sw.js" } };
    const { renovarServiceWorker } = await cargar();
    await renovarServiceWorker(NUEVA);
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("si ya es la versión publicada, no hace nada", async () => {
    registro = { active: { scriptURL: `https://app.obrapro.cl/sw.js?v=${NUEVA}` } };
    const { renovarServiceWorker } = await cargar();
    await renovarServiceWorker(NUEVA);
    expect(register).not.toHaveBeenCalled();
  });

  it("con un valor que no es commit, no hace nada", async () => {
    const { renovarServiceWorker } = await cargar();
    await renovarServiceWorker("<script>");
    expect(register).not.toHaveBeenCalled();
  });
});
