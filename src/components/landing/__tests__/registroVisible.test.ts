import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planLimits } from "@/types/billing";

const leer = (p: string) => readFileSync(p, "utf8");
const REGISTRO = 'href="/login?tab=register"';

/** Quien llega por primera vez tiene que ver dónde registrarse sin bajar la página. */
describe("registro visible en la portada", () => {
  it("el botón principal del primer pantallazo crea una cuenta", () => {
    const hero = leer("src/components/ui/Hero.tsx");
    const i = hero.indexOf(REGISTRO);
    expect(i).toBeGreaterThan(0);
    expect(hero.slice(i, i + 80)).toContain("lp-btn--primary");
  });

  it("un enlace con aspecto de botón principal conserva su color de letra", () => {
    expect(leer("src/app/landing.css")).not.toMatch(/\.lp a\s*\{/);
  });

  it("también está en la barra y en el menú del celular", () => {
    expect(leer("src/components/landing/LandingNav.tsx").split(REGISTRO)).toHaveLength(3);
  });

  it("lo que promete la portada es lo que da el plan gratuito", () => {
    expect(leer("src/components/ui/Hero.tsx")).toContain("Plan gratuito con 1 proyecto");
    expect(planLimits("free").maxProyectos).toBe(1);
  });
});
