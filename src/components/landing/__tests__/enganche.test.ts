import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planLimits } from "@/types/billing";
import { FAQS } from "../faqData";

const leer = (p: string) => readFileSync(p, "utf8");

/** Rediseño del 30-dic-2026: la portada lleva al registro y no promete más de lo que da el plan. */
describe("portada pensada para el registro", () => {
  it("la calculadora y el por qué cambiar están en la página, antes de los precios", () => {
    const pagina = leer("src/app/page-client.tsx");
    const pos = (s: string) => pagina.indexOf(s);
    expect(pos("<UnSoloSistema />")).toBeGreaterThan(pos("<Hero />"));
    expect(pos("<CalculadoraEdp />")).toBeGreaterThan(0);
    expect(pos("<CalculadoraEdp />")).toBeLessThan(pos("<Pricing />"));
    expect(pos("<BarraRegistroCelular />")).toBeGreaterThan(0);
  });

  it("el botón secundario del primer pantallazo lleva a la calculadora, que existe", () => {
    expect(leer("src/components/ui/Hero.tsx")).toContain('href="#calculadora"');
    expect(leer("src/components/landing/CalculadoraEdp.tsx")).toContain('id="calculadora"');
  });

  it("la calculadora usa el cálculo del EDP real, no uno propio", () => {
    expect(leer("src/lib/domain/finanzas/estimarEdp.ts")).toContain("calcularMontosEdp(");
  });

  it("lo que dice la pregunta de usuarios coincide con los planes", () => {
    const usuarios = FAQS.find((f) => f.q.includes("usuario"));
    expect(usuarios).toBeDefined();
    expect(usuarios?.a).toContain("hasta 3");
    expect(planLimits("free").maxUsuarios).toBe(1);
    expect(planLimits("estudio").maxUsuarios).toBe(3);
    expect(planLimits("pro").maxUsuarios).toBe(Infinity);
  });

  it("la prueba gratis de la portada usa el mismo valor que el alta de empresas", () => {
    expect(leer("src/app/page-client.tsx")).toContain("diasPruebaGratis()");
    expect(leer("src/components/ui/Hero.tsx")).toContain("días del plan Constructora");
    expect(leer("src/app/api/org/crear/route.ts")).toContain("suscripcionDePrueba(");
    expect(leer("src/lib/billing/pruebaGratis.ts")).toMatch(/dias: number = diasPruebaGratis\(\)/);
  });

  it("la barra del celular respeta el borde seguro y no tapa la pantalla completa", () => {
    const barra = leer("src/components/landing/BarraRegistroCelular.tsx");
    expect(barra).toContain("safe-area-inset-bottom");
    expect(barra).not.toMatch(/\bfixed inset-0\b/);
  });
});
