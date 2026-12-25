import { describe, expect, it } from "vitest";
import { PLANES } from "@/types/billing";
import { esBajaDePlan, mensajeBajaDePlan, rangoDePlan } from "../bajaDePlan";

describe("rangoDePlan", () => {
  it("ordena por precio del catálogo, no por nombre", () => {
    const precio = (id: string) => PLANES.find((p) => p.id === id)!.precioCLP;
    expect(rangoDePlan("pro") > rangoDePlan("estudio")).toBe(precio("pro") > precio("estudio"));
    expect(rangoDePlan("estudio")).toBeGreaterThan(rangoDePlan("free"));
  });
  it("Enterprise (a convenir) es el más alto y un plan desconocido el más bajo", () => {
    expect(rangoDePlan("enterprise")).toBeGreaterThan(rangoDePlan("pro"));
    expect(rangoDePlan("inventado")).toBeLessThan(rangoDePlan("free"));
  });
});

describe("esBajaDePlan", () => {
  it("Pro vigente -> Estudio es baja", () => {
    expect(esBajaDePlan("pro", "vigente", "estudio")).toBe(true);
    expect(esBajaDePlan("pro", "cancelada_vigente", "estudio")).toBe(true);
    expect(esBajaDePlan("enterprise", "vigente", "pro")).toBe(true);
  });
  it("mejorar o renovar el mismo plan no es baja", () => {
    expect(esBajaDePlan("estudio", "vigente", "pro")).toBe(false);
    expect(esBajaDePlan("pro", "vigente", "pro")).toBe(false);
  });
  it("en gracia, vencida, gratuita o sin datos no es baja", () => {
    expect(esBajaDePlan("pro", "en_gracia", "estudio")).toBe(false);
    expect(esBajaDePlan("pro", "vencida", "estudio")).toBe(false);
    expect(esBajaDePlan("free", "gratuito", "estudio")).toBe(false);
    expect(esBajaDePlan("pro", undefined, "estudio")).toBe(false);
    expect(esBajaDePlan("free", "vigente", "estudio")).toBe(false);
  });
});

describe("mensajeBajaDePlan", () => {
  it("incluye la fecha cuando se conoce", () => {
    expect(mensajeBajaDePlan("5 de enero de 2027")).toBe(
      "Tu plan actual sigue vigente hasta 5 de enero de 2027. Si cambias ahora, pierdes los módulos de tu plan actual de inmediato y no se devuelve lo ya pagado.",
    );
  });
  it("sin fecha no deja un hueco", () => {
    expect(mensajeBajaDePlan(null)).toContain("Tu plan actual sigue vigente. Si cambias ahora");
  });
});
