import { describe, expect, it } from "vitest";
import { debeSincronizarSesion, huellaToken, VENTANA_SYNC_MS } from "../marcaSesionServidor";

describe("debeSincronizarSesion", () => {
  const ahora = 1_000_000_000;
  it("no reenvía el mismo token dentro de la ventana", () => {
    expect(debeSincronizarSesion("abc", "/dashboard/rrhh", ahora, `abc|${ahora - 60_000}`)).toBe(false);
  });
  it("reenvía si el token cambió", () => {
    expect(debeSincronizarSesion("xyz", "/dashboard", ahora, `abc|${ahora}`)).toBe(true);
  });
  it("reenvía pasada la ventana", () => {
    expect(debeSincronizarSesion("abc", "/dashboard", ahora, `abc|${ahora - VENTANA_SYNC_MS - 1}`)).toBe(true);
  });
  it("siempre reenvía en /login (el proxy mandó ahí porque faltó la cookie)", () => {
    expect(debeSincronizarSesion("abc", "/login", ahora, `abc|${ahora}`)).toBe(true);
  });
  it("reenvía sin marca previa o sin huella", () => {
    expect(debeSincronizarSesion("abc", "/dashboard", ahora, null)).toBe(true);
    expect(debeSincronizarSesion("", "/dashboard", ahora, `|${ahora}`)).toBe(true);
  });
});

describe("huellaToken", () => {
  it("es estable, corta y distinta por token", async () => {
    const a = await huellaToken("token-a");
    expect(a).toHaveLength(24);
    expect(await huellaToken("token-a")).toBe(a);
    expect(await huellaToken("token-b")).not.toBe(a);
  });
});
