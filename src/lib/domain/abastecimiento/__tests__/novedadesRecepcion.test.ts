import { describe, expect, it } from "vitest";
import {
  analizarNovedadesRecepcion,
  excedentesSinCompletar,
  folioGuiaValido,
  normalizarFolioGuia,
} from "../novedadesRecepcion";
import type { ItemOCRecepcionable } from "../recepcionOC";

const OC: ItemOCRecepcionable[] = [
  { id: "a", descripcion: "Cemento 25 kg", unidad: "saco", cantidad: 100, precioUnitario: 5_000 },
  { id: "b", descripcion: "Fierro 12 mm", unidad: "barra", cantidad: 50, precioUnitario: 9_000, cantidadRecibidaAcumulada: 20 },
];

describe("folio de la guía de despacho", () => {
  it("normaliza puntos y espacios, y exige un entero positivo", () => {
    expect(normalizarFolioGuia(" 12.345 ")).toBe("12345");
    expect(normalizarFolioGuia(678)).toBe("678");
    expect(normalizarFolioGuia(undefined)).toBe("");
    expect(folioGuiaValido("12345")).toBe(true);
    expect(folioGuiaValido("0")).toBe(false);
    expect(folioGuiaValido("12A")).toBe(false);
    expect(folioGuiaValido("12345678901")).toBe(false);
  });
});

describe("analizarNovedadesRecepcion", () => {
  it("sin novedades no exige folio", () => {
    expect(analizarNovedadesRecepcion(OC, [], "")).toEqual({ novedades: [], errores: [] });
  });

  it("un rechazo con motivo y folio queda registrado", () => {
    const r = analizarNovedadesRecepcion(
      OC,
      [{ itemOCId: "a", cantidadRechazada: 3, motivoRechazo: "dañado" }],
      "4512",
    );
    expect(r.errores).toEqual([]);
    expect(r.novedades).toEqual([
      { itemOCId: "a", descripcion: "Cemento 25 kg", unidad: "saco", tipo: "rechazo", cantidad: 3, detalle: "dañado" },
    ]);
  });

  it("un rechazo sin motivo válido se bloquea", () => {
    const r = analizarNovedadesRecepcion(OC, [{ itemOCId: "a", cantidadRechazada: 3, motivoRechazo: "porque sí" }], "4512");
    expect(r.errores.join(" ")).toMatch(/motivo del rechazo/);
    expect(r.novedades).toEqual([]);
  });

  it("un excedente exige justificación escrita", () => {
    const corta = analizarNovedadesRecepcion(OC, [{ itemOCId: "a", cantidadExcedente: 5, justificacionExcedente: "ok" }], "4512");
    expect(corta.errores.join(" ")).toMatch(/justificación/);
    const buena = analizarNovedadesRecepcion(
      OC,
      [{ itemOCId: "a", cantidadExcedente: 5, justificacionExcedente: "El proveedor envió un pallet completo" }],
      "4512",
    );
    expect(buena.errores).toEqual([]);
    expect(buena.novedades[0]).toMatchObject({ tipo: "excedente", cantidad: 5 });
  });

  it("con novedades el folio es obligatorio y debe ser número", () => {
    const sinFolio = analizarNovedadesRecepcion(OC, [{ itemOCId: "a", cantidadRechazada: 1, motivoRechazo: "vencido" }], "");
    expect(sinFolio.errores.join(" ")).toMatch(/folio de la guía/);
    const folioMalo = analizarNovedadesRecepcion(OC, [], "ABC");
    expect(folioMalo.errores.join(" ")).toMatch(/debe ser un número/);
  });

  it("rechaza ítems ajenos a la OC y cantidades inválidas", () => {
    expect(analizarNovedadesRecepcion(OC, [{ itemOCId: "zz", cantidadRechazada: 1, motivoRechazo: "dañado" }], "1").errores).toHaveLength(1);
    expect(analizarNovedadesRecepcion(OC, [{ itemOCId: "a", cantidadRechazada: -2, motivoRechazo: "dañado" }], "1").errores).toHaveLength(1);
    expect(analizarNovedadesRecepcion(OC, [{ itemOCId: "a", cantidadExcedente: Number.NaN }], "1").errores).toHaveLength(1);
  });

  it("cantidades en cero no generan novedad", () => {
    const r = analizarNovedadesRecepcion(OC, [{ itemOCId: "a", cantidadRechazada: 0, cantidadExcedente: 0 }], "");
    expect(r).toEqual({ novedades: [], errores: [] });
  });
});

describe("excedentesSinCompletar", () => {
  const exc = analizarNovedadesRecepcion(
    OC,
    [{ itemOCId: "b", cantidadExcedente: 2, justificacionExcedente: "Llegaron dos barras de más" }],
    "99",
  ).novedades;

  it("un excedente solo vale si se recibe todo lo pendiente (30 de 50, ya 20)", () => {
    expect(excedentesSinCompletar(OC, new Map([["b", 30]]), exc)).toEqual([]);
    expect(excedentesSinCompletar(OC, new Map([["b", 10]]), exc)).toEqual(["Fierro 12 mm"]);
    expect(excedentesSinCompletar(OC, new Map(), exc)).toEqual(["Fierro 12 mm"]);
  });
});
