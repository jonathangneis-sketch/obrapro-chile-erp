import { describe, expect, it } from "vitest";
import { debeSincronizarSesion, enviarSesionUnaVez, huellaToken, VENTANA_SYNC_MS } from "../marcaSesionServidor";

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

describe("enviarSesionUnaVez", () => {
  it("dos pedidos simultáneos con el mismo token hacen un solo envío", async () => {
    let envios = 0;
    let terminar: (ok: boolean) => void = () => {};
    const enviar = () => {
      envios += 1;
      return new Promise<boolean>((r) => (terminar = r));
    };
    const a = enviarSesionUnaVez("t1", enviar);
    const b = enviarSesionUnaVez("t1", enviar);
    terminar(true);
    expect(await Promise.all([a, b])).toEqual([true, true]);
    expect(envios).toBe(1);
  });
  it("terminado el envío (o fallado) se puede volver a enviar; otro token va aparte", async () => {
    let envios = 0;
    const enviar = async () => (envios += 1) > 1;
    expect(await enviarSesionUnaVez("t2", enviar)).toBe(false);
    expect(await enviarSesionUnaVez("t2", enviar)).toBe(true);
    await expect(enviarSesionUnaVez("t3", () => Promise.reject(new Error("red")))).rejects.toThrow("red");
    expect(await enviarSesionUnaVez("t3", enviar)).toBe(true);
    await Promise.all([enviarSesionUnaVez("x", enviar), enviarSesionUnaVez("y", enviar)]);
    expect(envios).toBe(5);
  });
});
