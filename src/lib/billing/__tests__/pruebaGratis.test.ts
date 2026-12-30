import { describe, expect, it } from "vitest";
import {
  DIAS_PRUEBA_GRATIS_MAXIMO,
  DIAS_PRUEBA_GRATIS_OMISION,
  diasPruebaGratis,
  suscripcionDePrueba,
  textoDiasPrueba,
} from "../pruebaGratis";
import { estaAlDia, resolverVigencia, tramoDeAviso } from "../vigencia";
import { esBajaDePlan } from "../bajaDePlan";
import { OFERTA_PLANES_VIGENTE, limitesDeSuscripcion } from "@/types/billing";

const AHORA = new Date("2026-12-30T12:00:00.000Z");
const enDias = (n: number) => new Date(AHORA.getTime() + n * 86_400_000).toISOString();

describe("diasPruebaGratis", () => {
  it("14 días por omisión, configurable, 0 la apaga y con tope", () => {
    expect(DIAS_PRUEBA_GRATIS_OMISION).toBe(14);
    expect(diasPruebaGratis(undefined)).toBe(14);
    expect(diasPruebaGratis("")).toBe(14);
    expect(diasPruebaGratis("30")).toBe(30);
    expect(diasPruebaGratis("0")).toBe(0);
    expect(diasPruebaGratis("999")).toBe(DIAS_PRUEBA_GRATIS_MAXIMO);
    expect(diasPruebaGratis("-3")).toBe(14);
    expect(diasPruebaGratis("siete")).toBe(14);
    expect(diasPruebaGratis("7.5")).toBe(14);
  });
});

describe("suscripcionDePrueba", () => {
  it("empresa nueva: Constructora en prueba, con la oferta vigente (no queda como Pro antiguo ilimitado)", () => {
    const s = suscripcionDePrueba("empresa_u1_1", "empresa", AHORA, 14);
    expect(s).toMatchObject({
      orgId: "empresa_u1_1",
      plan: "pro",
      estado: "trialing",
      ofertaPlanes: OFERTA_PLANES_VIGENTE,
      venceEn: enDias(14),
    });
    // Con la oferta vigente el tope de obras es el de Constructora, no ilimitado.
    expect(Number.isFinite(limitesDeSuscripcion("pro", s?.ofertaPlanes).maxProyectos)).toBe(true);
  });

  it("cuenta personal o prueba apagada: nada", () => {
    expect(suscripcionDePrueba("org_u1", "personal", AHORA, 14)).toBeNull();
    expect(suscripcionDePrueba("empresa_u1_1", "empresa", AHORA, 0)).toBeNull();
  });
});

describe("resolverVigencia con prueba gratis", () => {
  const prueba = (venceEn: string | undefined) => ({ plan: "pro", estado: "trialing", venceEn });

  it("durante la prueba rige el plan de la prueba y se cuentan los días", () => {
    const v = resolverVigencia(prueba(enDias(5)), AHORA);
    expect(v).toMatchObject({ planEfectivo: "pro", planContratado: "pro", fase: "prueba", diasParaVencer: 5 });
  });

  it("terminada la prueba: gratuito, sin gracia", () => {
    const v = resolverVigencia(prueba(enDias(-1)), AHORA);
    expect(v).toMatchObject({ planEfectivo: "free", fase: "prueba_terminada" });
    expect(v.graciaHasta).toBeNull();
  });

  it("una prueba sin fecha válida no regala el plan", () => {
    expect(resolverVigencia(prueba(undefined), AHORA).planEfectivo).toBe("free");
    expect(resolverVigencia(prueba("no-es-fecha"), AHORA).planEfectivo).toBe("free");
  });

  it("la prueba no cuenta como pagada: no extiende renovaciones ni manda recordatorios de pago", () => {
    expect(estaAlDia(prueba(enDias(5)), AHORA)).toBe(false);
    expect(tramoDeAviso(prueba(enDias(1)), AHORA)).toBeNull();
  });

  it("contratar un plan más barato durante la prueba no pide confirmación de baja", () => {
    expect(esBajaDePlan("pro", "prueba", "estudio")).toBe(false);
  });

  it("los clientes que pagan no cambian", () => {
    expect(resolverVigencia({ plan: "pro", estado: "active", venceEn: enDias(10) }, AHORA).fase).toBe("vigente");
  });
});

describe("textoDiasPrueba", () => {
  it("dice cuántos días quedan en palabras simples", () => {
    expect(textoDiasPrueba(5)).toBe("Te quedan 5 días de prueba gratis.");
    expect(textoDiasPrueba(1)).toBe("Te queda 1 día de prueba gratis.");
    expect(textoDiasPrueba(0)).toBe("Tu prueba gratis termina hoy.");
    expect(textoDiasPrueba(null)).toBe("Estás en tu prueba gratis.");
  });
});
