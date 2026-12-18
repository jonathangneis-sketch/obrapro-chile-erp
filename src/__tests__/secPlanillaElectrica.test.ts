/**
 * Tests — Planilla Eléctrica SEC (Fase 1: Fundamentos)
 *
 * Cubre: catálogo de licencias SEC (lookup + sugerencia por potencia) y las
 * fábricas por defecto de la planilla. (El store `usePlanillaElectricaStore`
 * se eliminó en la limpieza de código muerto de dic-2026: nadie lo usaba.)
 */

import { describe, it, expect } from "vitest";
import {
  SEC_LICENSE_CATALOG,
  getLicenseMeta,
  sugerirLicenciaNueva,
} from "../lib/domain/electric/secLicenseTypes";
import { crearHeaderVacio, crearTierraVacia } from "../lib/domain/electric/secPlanillaTypes";

// ── Catálogo de licencias SEC ──────────────────────────────────────────────

describe("secLicenseTypes — SEC_LICENSE_CATALOG", () => {
  it("tiene una entrada por cada uno de los 11 tipos de licencia", () => {
    const codes = SEC_LICENSE_CATALOG.map((l) => l.code).sort();
    expect(codes).toEqual(
      ["TC1", "TC2", "TC3", "TE1", "TE2", "TE3", "TE4", "TE5", "TM1", "TM2", "TM3"].sort(),
    );
  });

  it("getLicenseMeta devuelve la metadata correcta", () => {
    const te1 = getLicenseMeta("TE1");
    expect(te1.category).toBe("nueva");
    expect(te1.requiereRevisionSEC).toBe(false);
    expect(te1.potenciaMaxKw).toBe(10);
  });

  it("getLicenseMeta lanza para un código inexistente", () => {
    // @ts-expect-error — código inválido a propósito
    expect(() => getLicenseMeta("TX9")).toThrow();
  });

  it("TE5 cita RIC N°15 (recarga de VE, versión 2024), RIC N°09 y RIC N°18 con su materia correcta", () => {
    const normativa = getLicenseMeta("TE5").normativa.join(" | ");
    expect(normativa).toMatch(/RIC N°15 \(infraestructura para la recarga/);
    expect(normativa).toMatch(/RIC N°09 \(autogeneración/);
    expect(normativa).toMatch(/RIC N°18 \(contenido del proyecto/);
    // citas erróneas del diseño original
    expect(normativa).not.toMatch(/RIC N°13/);
    expect(normativa).not.toMatch(/fotovoltaicas/);
  });

  it("TE5 no cita DS N°244/2021 como el reglamento de la instalación (corrección aplicada)", () => {
    const te5 = getLicenseMeta("TE5");
    // Debe seguir citándose para el aspecto Net Billing, pero no como único ni como "el" reglamento.
    const citaReglamento = te5.normativa.find((n) => n.startsWith("DS N°8/2019"));
    expect(citaReglamento).toBeDefined();
    expect(te5.normativaVerificada).toBe(false);
  });

  it("sugerirLicenciaNueva respeta el corte de 10kW", () => {
    expect(sugerirLicenciaNueva(5)).toBe("TE1");
    expect(sugerirLicenciaNueva(10)).toBe("TE1");
    expect(sugerirLicenciaNueva(10.01)).toBe("TE2");
    expect(sugerirLicenciaNueva(50)).toBe("TE2");
  });
});

// ── Fábricas de valores por defecto ────────────────────────────────────────

describe("secPlanillaTypes — fábricas por defecto", () => {
  it("crearHeaderVacio no deja campos numéricos en undefined", () => {
    const header = crearHeaderVacio();
    expect(header.numeroPisos).toBe(1);
    expect(header.superficieM2).toBe(0);
    expect(header.potenciaInstaladaKw).toBe(0);
  });

  it("crearTierraVacia usa 20Ω como objetivo por defecto (RIC N°6)", () => {
    const tierra = crearTierraVacia();
    expect(tierra.resistenciaDisenioOhm).toBe(20);
    expect(tierra.cumpleResistencia).toBe(false);
  });
});
