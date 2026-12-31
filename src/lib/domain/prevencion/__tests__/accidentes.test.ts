import { describe, expect, it } from "vitest";
import { accidentesVigentes, cambiarAccidente, debeAvisarAutoridad, nuevoAccidente, plazoDenuncia, textoPlazo, type AccidenteObra } from "../accidentes";

const HOY = "2026-12-31";
const AHORA = new Date("2026-12-31T15:00:00Z");
const base = { fecha: "2026-12-31", tipo: "leve", trayecto: false, diasPerdidos: 0, descripcion: "Corte en la mano", area: "Piso 2", conocidoEn: "2026-12-31T14:00:00Z" };
const crear = (c: Record<string, unknown> = {}): AccidenteObra => ({ ...nuevoAccidente({ ...base, ...c }, HOY, AHORA, "Ana"), id: "a1" });
const cambiar = (a: AccidenteObra, c: Record<string, unknown>) => ({ ...a, ...cambiarAccidente(a, c, HOY, AHORA, "Beto") });

describe("alta de un accidente", () => {
  it.each([
    [{ fecha: "2027-01-01" }, /futura/], [{ fecha: "31-12-2026" }, /fecha/], [{ tipo: "otro" }, /gravedad/], [{ diasPerdidos: -1 }, /enter/],
    [{ diasPerdidos: 1.5 }, /enter/], [{ diasPerdidos: undefined }, /enter/], [{ descripcion: "  " }, /qué pasó/], [{ conocidoEn: "" }, /se enteró/],
    [{ conocidoEn: "2026-12-31T16:00:00Z" }, /futuras/],
  ])("rechaza %o", (cambio, mensaje) => expect(() => crear(cambio)).toThrow(mensaje));

  it("ignora campos que no se piden: nadie llega ya resuelto o denunciado", () => {
    expect(crear({ resuelto: true, denuncia: { enviadaEn: "x" }, organizationId: "otra" })).toMatchObject({ resuelto: false, denuncia: null });
  });
});

describe("plazo de 24 horas", () => {
  const en = (iso: string) => Date.parse(iso);
  it("corre desde que la empresa se enteró, no desde el accidente", () => {
    const a = crear({ fecha: "2026-12-29" });
    expect(textoPlazo(a, en("2026-12-31T15:00:00Z"))).toBe("Quedan 23 h 0 min para la DIAT");
    expect(plazoDenuncia(a, en("2027-01-01T14:00:00Z")).estado).toBe("corriendo");
    expect(textoPlazo(a, en("2027-01-01T14:30:00Z"))).toBe("DIAT atrasada por 30 min");
  });
  it("la enfermedad profesional lleva DIEP", () => expect(textoPlazo(crear({ tipo: "enfermedad_profesional" }), en("2026-12-31T15:00:00Z"))).toContain("DIEP"));
  it("dice si se envió a tiempo o tarde, y no inventa cuando falta la hora", () => {
    const a = cambiar(crear(), { accion: "denunciar", enviadaEn: "2026-12-31T14:30:00Z", folio: "123" });
    expect(plazoDenuncia(a, 0)).toEqual({ estado: "enviada", aTiempo: true });
    expect(textoPlazo({ ...a, conocidoEn: "2026-12-29T00:00:00Z" }, 0)).toMatch(/fuera de las 24 horas/);
    expect(plazoDenuncia({ ...a, conocidoEn: null }, 0)).toEqual({ estado: "enviada", aTiempo: null });
    expect(plazoDenuncia({ conocidoEn: null, denuncia: null }, 0)).toEqual({ estado: "sin_dato" });
  });
});

describe("cambios: todo queda en el historial", () => {
  it("corregir guarda lo que decía antes y exige motivo", () => {
    const a = crear();
    const datos = { ...base, accion: "corregir", tipo: "grave", diasPerdidos: 12 };
    expect(() => cambiar(a, datos)).toThrow(/Explica/);
    const b = cambiar(a, { ...datos, motivo: "Licencia de la mutual" });
    expect(b).toMatchObject({ tipo: "grave", diasPerdidos: 12 });
    expect(b.historial).toHaveLength(2);
    expect(b.historial[1]).toMatchObject({ por: "Beto", detalle: "Licencia de la mutual (gravedad: leve > grave | días perdidos: 0 > 12)" });
    expect(() => cambiar(a, { ...base, accion: "corregir", motivo: "Nada que cambiar" })).toThrow(/No hay cambios/);
  });
  it("resolver exige decir qué se hizo; no se resuelve dos veces", () => {
    expect(() => cambiar(crear(), { accion: "resolver", medidas: "ok" })).toThrow(/qué se hizo/);
    const r = cambiar(crear(), { accion: "resolver", medidas: "Se cambió la protección" });
    expect(() => cambiar(r, { accion: "resolver", medidas: "Se cambió la protección" })).toThrow(/ya está resuelto/);
  });
  it("anular exige motivo, congela el registro y lo saca de los indicadores", () => {
    expect(() => cambiar(crear(), { accion: "anular", motivo: "" })).toThrow(/Explica/);
    const x = cambiar(crear(), { accion: "anular", motivo: "Se registró dos veces" });
    expect(accidentesVigentes([x, crear()])).toHaveLength(1);
    for (const accion of ["corregir", "resolver", "denunciar", "avisar", "anular"]) expect(() => cambiar(x, { ...base, accion, motivo: "Otro motivo largo" })).toThrow(/anulado/);
  });
  it("no existe eliminar", () => expect(() => cambiar(crear(), { accion: "eliminar" })).toThrow(/no válida/));
});

it("el aviso a la autoridad es para graves y fatales que no son de trayecto", () => {
  expect(debeAvisarAutoridad(crear({ tipo: "fatal" }))).toBe(true);
  expect(debeAvisarAutoridad(crear({ tipo: "grave", trayecto: true }))).toBe(false);
  expect(debeAvisarAutoridad(crear())).toBe(false);
  expect(() => cambiar(crear(), { accion: "avisar", en: "2026-12-31T14:30:00Z", detalle: "Llamada a la central" })).toThrow(/graves o fatales/);
});
