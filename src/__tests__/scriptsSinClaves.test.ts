/** El repositorio es público: las cuentas de prueba toman su clave del entorno. */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { claveDeEntorno } from "../../scripts/_guardia";

afterEach(() => vi.unstubAllEnvs());

describe("claves de cuentas de prueba", () => {
  it("sin la variable de entorno falla diciendo cuál falta", () => {
    vi.stubEnv("TEST_ACCOUNTS_PASSWORD", "");
    expect(() => claveDeEntorno("TEST_ACCOUNTS_PASSWORD")).toThrow(/TEST_ACCOUNTS_PASSWORD/);
  });

  it("devuelve la clave definida en el entorno", () => {
    vi.stubEnv("DEMO_USER_PASSWORD", "valor-de-prueba");
    expect(claveDeEntorno("DEMO_USER_PASSWORD")).toBe("valor-de-prueba");
  });

  it.each(["seed_test_accounts.ts", "test_limits.ts", "create-auth-user.ts"])(
    "%s no trae una clave escrita",
    (archivo) => {
      const codigo = readFileSync(`scripts/${archivo}`, "utf8");
      expect(codigo).toContain("claveDeEntorno(");
      expect(codigo).not.toMatch(/password\w*["']?\s*[:=]\s*["'`]/i);
    },
  );
});
