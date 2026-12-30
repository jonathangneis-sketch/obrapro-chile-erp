import { describe, expect, it } from "vitest";
import { limitesDeSuscripcion, OFERTA_PLANES_VIGENTE, planLimits } from "@/types/billing";

describe("limitesDeSuscripcion", () => {
  it("Constructora contratada con la oferta vigente: 5 obras activas", () => {
    expect(limitesDeSuscripcion("pro", OFERTA_PLANES_VIGENTE).maxProyectos).toBe(5);
  });

  it("Pro contratado antes (sin oferta): conserva proyectos ilimitados", () => {
    expect(limitesDeSuscripcion("pro").maxProyectos).toBe(Infinity);
    expect(limitesDeSuscripcion("pro", null).maxProyectos).toBe(Infinity);
  });

  it("los demás planes no cambian", () => {
    for (const plan of ["free", "estudio", "enterprise"] as const) {
      expect(limitesDeSuscripcion(plan)).toEqual(planLimits(plan));
    }
  });

  it("Constructora no tiene tope de usuarios internos", () => {
    expect(planLimits("pro").maxUsuarios).toBe(Infinity);
  });
});
