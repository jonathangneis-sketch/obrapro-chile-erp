// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { anotarEnvio, cerrarEnvio, revisarEnvios } from "../enviosPendientes";

const K = "prueba";
const ANTES = "2026-12-29T08:00:00.000Z";
const AHORA = Date.parse("2026-12-29T18:00:00.000Z");
const envio = (id: string, actualizadoEn = ANTES) => ({ id, actualizadoEn, etiqueta: `Guía ${id}` });
/** Como si la app se hubiera cerrado con el envío pendiente. */
const deOtraSesion = (...e: ReturnType<typeof envio>[]) => localStorage.setItem(K, JSON.stringify(e));

beforeEach(() => localStorage.clear());

describe("envíos de una sesión anterior", () => {
  it("avisa una sola vez lo que el servidor rechazó", () => {
    deOtraSesion(envio("a"));
    expect(revisarEnvios(K, [], AHORA)).toEqual([envio("a")]);
    expect(revisarEnvios(K, [], AHORA)).toEqual([]);
  });
  it("una corrección rechazada deja la versión anterior: también avisa", () => {
    deOtraSesion(envio("a"));
    expect(revisarEnvios(K, [{ id: "a", actualizadoEn: "2026-12-28T08:00:00.000Z" }], AHORA)).toHaveLength(1);
  });
  it("lo que llegó se olvida sin avisar", () => {
    deOtraSesion(envio("a"));
    expect(revisarEnvios(K, [{ id: "a", actualizadoEn: ANTES }], AHORA)).toEqual([]);
    expect(localStorage.getItem(K)).toBeNull();
  });
  it("lo que sigue en camino no es un rechazo", () => {
    deOtraSesion(envio("a"));
    expect(revisarEnvios(K, [{ id: "a", actualizadoEn: ANTES, pendienteDeEnviar: true }], AHORA)).toEqual([]);
    expect(localStorage.getItem(K)).not.toBeNull();
  });
});

describe("envíos de esta sesión", () => {
  it("no se juzgan por la lista: de ellos avisa su propia promesa", () => {
    anotarEnvio(K, envio("b"));
    expect(revisarEnvios(K, [], AHORA)).toEqual([]);
    cerrarEnvio(K, envio("b"));
    expect(localStorage.getItem(K)).toBeNull();
  });
});
