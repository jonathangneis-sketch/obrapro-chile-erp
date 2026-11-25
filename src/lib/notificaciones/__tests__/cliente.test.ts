import { afterEach, describe, expect, it, vi } from "vitest";
import { marcarLeidasEnServidor, pedirNotificaciones } from "../cliente";

afterEach(() => vi.unstubAllGlobals());

describe("cliente de notificaciones", () => {
  it("pide con el token en el encabezado y devuelve la lista", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ notificaciones: [{ id: "a" }] }), { status: 200 }));
    vi.stubGlobal("fetch", f);
    expect(await pedirNotificaciones("tok")).toEqual([{ id: "a" }]);
    expect((f.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({
      Authorization: "Bearer tok",
    });
  });

  it("ante error de red o respuesta no válida devuelve null (no rompe la campana)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    expect(await pedirNotificaciones("t")).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("red"); }));
    expect(await pedirNotificaciones("t")).toBeNull();
    expect(await marcarLeidasEnServidor("t", { todas: true })).toBe(false);
  });

  it("marca enviando el cuerpo por POST", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", f);
    expect(await marcarLeidasEnServidor("t", { ids: ["a"] })).toBe(true);
    const init = (f.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ ids: ["a"] }));
  });
});
