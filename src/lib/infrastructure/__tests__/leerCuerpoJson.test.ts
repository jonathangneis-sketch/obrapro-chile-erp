import { describe, expect, it } from "vitest";
import { leerCuerpoJson } from "../leerCuerpoJson";

const pedir = (body?: string) => new Request("http://x/api/prueba", { method: "POST", body });

describe("leerCuerpoJson", () => {
  it("devuelve el objeto cuando el cuerpo es JSON válido", async () => {
    expect(await leerCuerpoJson(pedir(JSON.stringify({ a: 1 })))).toEqual({ ok: true, cuerpo: { a: 1 } });
  });

  it("devuelve ok:false con un cuerpo que no es JSON", async () => {
    expect(await leerCuerpoJson(pedir("no-es-json"))).toEqual({ ok: false });
  });

  it("devuelve ok:false con un cuerpo vacío", async () => {
    expect(await leerCuerpoJson(pedir())).toEqual({ ok: false });
  });

  it("devuelve ok:false con JSON truncado", async () => {
    expect(await leerCuerpoJson(pedir('{"a":'))).toEqual({ ok: false });
  });

  it("entrega tal cual un JSON válido que no es objeto", async () => {
    expect(await leerCuerpoJson(pedir("null"))).toEqual({ ok: true, cuerpo: null });
    expect(await leerCuerpoJson(pedir("5"))).toEqual({ ok: true, cuerpo: 5 });
  });

  it("no lanza si el cuerpo ya fue consumido", async () => {
    const r = pedir("{}");
    await r.json();
    expect(await leerCuerpoJson(r)).toEqual({ ok: false });
  });
});
