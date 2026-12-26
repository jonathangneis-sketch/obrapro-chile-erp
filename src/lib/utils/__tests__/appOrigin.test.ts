import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));

import { origenPublicoApp, resolverAppOrigin } from "../appOrigin";

const REAL = "https://obrapro-chile.vercel.app";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("origenPublicoApp", () => {
  it("en producción ignora una variable puesta en localhost y usa el dominio real", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    expect(origenPublicoApp()).toBe(REAL);
  });

  it("en producción ignora una variable http:// (sin cifrado)", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://obrapro.example");
    expect(origenPublicoApp()).toBe(REAL);
  });

  it("en producción respeta un dominio propio con https y quita la barra final", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://obrapro.example/");
    expect(origenPublicoApp()).toBe("https://obrapro.example");
  });

  it("sin variable devuelve el dominio real y nunca una cadena vacía", () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    expect(origenPublicoApp()).not.toBe("");
    expect(origenPublicoApp()).toBe(REAL);
  });
});

describe("resolverAppOrigin con un request en producción", () => {
  it("un host localhost del request no se usa para armar enlaces", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    const req = { headers: { get: (n: string) => (n === "host" ? "localhost:3000" : null) } };
    expect(resolverAppOrigin(req)).toBe(REAL);
  });

  it("sin variable, en producción ignora Origin y Host que manda quien llama (no arma enlaces a otro dominio)", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    const req = {
      headers: {
        get: (n: string) => (n === "origin" ? "https://sitio-ajeno.example" : n === "host" ? "otro.example" : null),
      },
    };
    expect(resolverAppOrigin(req)).toBe(REAL);
  });

  it("fuera de producción sí usa el Host del request (desarrollo local)", () => {
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    const req = { headers: { get: (n: string) => (n === "host" ? "localhost:3000" : null) } };
    expect(resolverAppOrigin(req)).toBe("http://localhost:3000");
  });
});
