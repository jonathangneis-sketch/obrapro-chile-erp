import { describe, it, expect } from "vitest";
import {
  estaVencida,
  formatearNumeroNC,
  ordenarNC,
  resumirNC,
  validarNuevaNC,
  validarTransicionNC,
  type NoConformidad,
} from "../noConformidades";

const valida = {
  fechaDeteccion: "2026-11-10",
  descripcion: "Recubrimiento de armadura insuficiente en losa eje 3",
  origen: "inspeccion" as const,
  gravedad: "mayor" as const,
  responsable: "Jefe de obra",
  fechaCompromiso: "2026-11-20",
};

const nc = (over: Partial<NoConformidad> = {}): NoConformidad => ({
  id: "x",
  numero: "NC-001",
  proyectoId: "p1",
  estado: "Abierta",
  creadoPor: "u",
  creadoEn: "",
  actualizadoEn: "",
  ...valida,
  ...over,
});

describe("validarNuevaNC", () => {
  it("una NC completa es válida", () => {
    expect(validarNuevaNC(valida)).toEqual({});
  });
  it("exige descripción, origen, gravedad, responsable y fechas reales (sin valores por defecto)", () => {
    const e = validarNuevaNC({ descripcion: "corta" });
    expect(Object.keys(e).sort()).toEqual(
      ["descripcion", "fechaCompromiso", "fechaDeteccion", "gravedad", "origen", "responsable"].sort(),
    );
    expect(validarNuevaNC({ ...valida, fechaDeteccion: "2026-02-30" }).fechaDeteccion).toBeTruthy();
  });
  it("el compromiso no puede ser anterior a la detección", () => {
    expect(validarNuevaNC({ ...valida, fechaCompromiso: "2026-11-01" }).fechaCompromiso).toMatch(/anterior/);
  });
});

describe("validarTransicionNC", () => {
  it("a revisión exige acción correctiva, y causa raíz si es mayor", () => {
    expect(validarTransicionNC(nc(), "En revisión")).toMatch(/acción correctiva/);
    expect(validarTransicionNC(nc({ accionCorrectiva: "Demoler y rehacer" }), "En revisión")).toMatch(/causa raíz/);
    expect(validarTransicionNC(nc({ gravedad: "menor", accionCorrectiva: "Reparar" }), "En revisión")).toBeNull();
  });
  it("cerrar exige verificar la eficacia y solo desde revisión", () => {
    expect(validarTransicionNC(nc({ accionCorrectiva: "a", causaRaiz: "b" }), "Cerrada")).toMatch(/No se puede pasar/);
    expect(validarTransicionNC(nc({ estado: "En revisión" }), "Cerrada")).toMatch(/eficaz/);
    expect(validarTransicionNC(nc({ estado: "En revisión", verificacionEficacia: "Ensayo OK" }), "Cerrada")).toBeNull();
  });
  it("devolver a abierta exige explicar por qué; una cerrada no se reabre", () => {
    expect(validarTransicionNC(nc({ estado: "En revisión" }), "Abierta")).toMatch(/Explica/);
    expect(validarTransicionNC(nc({ estado: "En revisión" }), "Abierta", "Persisten fisuras")).toBeNull();
    expect(validarTransicionNC(nc({ estado: "Cerrada" }), "Abierta", "x")).toMatch(/registra una nueva/);
  });
});

describe("resumen, vencimiento y orden", () => {
  const hoy = "2026-11-21";
  const lista = [
    nc({ id: "a", numero: "NC-001", estado: "Cerrada", fechaCompromiso: "2026-11-01" }),
    nc({ id: "b", numero: "NC-002", estado: "Abierta", fechaCompromiso: "2026-11-30", gravedad: "menor" }),
    nc({ id: "c", numero: "NC-003", estado: "En revisión", fechaCompromiso: "2026-11-20" }),
  ];
  it("una cerrada nunca está vencida", () => {
    expect(estaVencida(lista[0], hoy)).toBe(false);
    expect(estaVencida(lista[2], hoy)).toBe(true);
  });
  it("resume por estado, vencidas y mayores abiertas", () => {
    expect(resumirNC(lista, hoy)).toEqual({ total: 3, abiertas: 1, enRevision: 1, cerradas: 1, vencidas: 1, mayoresAbiertas: 1 });
  });
  it("ordena vencidas primero, luego abiertas, cerradas al final", () => {
    expect(ordenarNC(lista, hoy).map((n) => n.id)).toEqual(["c", "b", "a"]);
  });
  it("numera NC-001 y crece sin cortar", () => {
    expect(formatearNumeroNC(7)).toBe("NC-007");
    expect(formatearNumeroNC(1234)).toBe("NC-1234");
  });
});

describe("ordenarNC con docs sin numero", () => {
  it("no revienta y los deja al final del grupo", () => {
    const l = [
      { id: "a", estado: "Abierta", fechaCompromiso: "2099-01-01" },
      { id: "b", estado: "Abierta", numero: "NC-002", fechaCompromiso: "2099-01-01" },
    ] as never[];
    expect(() => ordenarNC(l, "2026-11-18")).not.toThrow();
    expect(ordenarNC(l, "2026-11-18").map((n: { id: string }) => n.id)).toEqual(["b", "a"]);
  });
});
