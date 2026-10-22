/**
 * Tests — Planilla Eléctrica SEC (Fase 1: Fundamentos)
 *
 * Cubre: catálogo de licencias SEC (lookup + sugerencia por potencia) y las
 * mutaciones puras de `usePlanillaElectricaStore` (agregar/editar/quitar
 * tableros, circuitos, alimentadores, tierra, cargas especiales). No
 * ejercita `cargar`/`crearNueva`/`guardar` — esas llaman a Firestore vía
 * `PlanillaElectricaRepository` y quedan fuera del alcance de un test
 * unitario puro (se validarían con el emulador, igual criterio que
 * `firestore.rules.test.ts`).
 */

import { describe, it, expect, beforeEach } from "vitest";
import {
  SEC_LICENSE_CATALOG,
  getLicenseMeta,
  sugerirLicenciaNueva,
} from "../lib/domain/electric/secLicenseTypes";
import { crearHeaderVacio, crearTierraVacia } from "../lib/domain/electric/secPlanillaTypes";
import { usePlanillaElectricaStore } from "../hooks/usePlanillaElectricaStore";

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

// ── usePlanillaElectricaStore — mutaciones puras ───────────────────────────

function seedPlanilla() {
  usePlanillaElectricaStore.setState({
    planilla: {
      id: "planilla_test",
      proyectoId: "proy1",
      organizationId: "org1",
      header: crearHeaderVacio(),
      licenseType: "TE1",
      version: 1,
      tableros: [],
      alimentadores: [],
      tierra: crearTierraVacia(),
      cargasEspeciales: [],
      documentos: [],
      createdAt: "2026-08-05T00:00:00.000Z",
      updatedAt: "2026-08-05T00:00:00.000Z",
      createdBy: "user1",
      estado: "borrador",
    },
    cargando: false,
    guardando: false,
    error: null,
  });
}

describe("usePlanillaElectricaStore", () => {
  beforeEach(() => {
    seedPlanilla();
  });

  it("setHeader hace merge parcial sin pisar el resto del header", () => {
    usePlanillaElectricaStore.getState().setHeader({ nombreTitular: "Juan Pérez" });
    const { planilla } = usePlanillaElectricaStore.getState();
    expect(planilla?.header.nombreTitular).toBe("Juan Pérez");
    expect(planilla?.header.tipoEmpalme).toBe("monofasico"); // valor por defecto intacto
  });

  it("setLicenseType cambia el tipo de licencia", () => {
    usePlanillaElectricaStore.getState().setLicenseType("TE2");
    expect(usePlanillaElectricaStore.getState().planilla?.licenseType).toBe("TE2");
  });

  it("addTablero agrega un tablero con auditResult en null (sin motor todavía)", () => {
    usePlanillaElectricaStore.getState().addTablero();
    const { planilla } = usePlanillaElectricaStore.getState();
    expect(planilla?.tableros).toHaveLength(1);
    expect(planilla?.tableros[0].auditResult).toBeNull();
    expect(planilla?.tableros[0].circuitos).toEqual([]);
  });

  it("addCircuito agrega un circuito al tablero correcto, no a otros", () => {
    const s = usePlanillaElectricaStore.getState();
    s.addTablero();
    s.addTablero();
    const [t1, t2] = usePlanillaElectricaStore.getState().planilla!.tableros;

    usePlanillaElectricaStore.getState().addCircuito(t1.id);

    const after = usePlanillaElectricaStore.getState().planilla!;
    expect(after.tableros.find((t) => t.id === t1.id)?.circuitos).toHaveLength(1);
    expect(after.tableros.find((t) => t.id === t2.id)?.circuitos).toHaveLength(0);
  });

  it("updateCircuito y removeCircuito operan solo sobre el circuito indicado (_lid)", () => {
    const s = usePlanillaElectricaStore.getState();
    s.addTablero();
    const tablero = usePlanillaElectricaStore.getState().planilla!.tableros[0];
    s.addCircuito(tablero.id);
    s.addCircuito(tablero.id);
    const [c1, c2] = usePlanillaElectricaStore.getState().planilla!.tableros[0].circuitos;

    usePlanillaElectricaStore.getState().updateCircuito(tablero.id, c1._lid, {
      nombre: "C-1 Alumbrado",
      potenciaWatts: 800,
    });

    let circuitos = usePlanillaElectricaStore.getState().planilla!.tableros[0].circuitos;
    expect(circuitos.find((c) => c._lid === c1._lid)?.nombre).toBe("C-1 Alumbrado");
    expect(circuitos.find((c) => c._lid === c2._lid)?.nombre).toBe("Circuito Nuevo");

    usePlanillaElectricaStore.getState().removeCircuito(tablero.id, c1._lid);
    circuitos = usePlanillaElectricaStore.getState().planilla!.tableros[0].circuitos;
    expect(circuitos).toHaveLength(1);
    expect(circuitos[0]._lid).toBe(c2._lid);
  });

  it("removeTablero elimina el tablero (y sus circuitos) por completo", () => {
    const s = usePlanillaElectricaStore.getState();
    s.addTablero();
    const tablero = usePlanillaElectricaStore.getState().planilla!.tableros[0];
    s.addCircuito(tablero.id);

    usePlanillaElectricaStore.getState().removeTablero(tablero.id);
    expect(usePlanillaElectricaStore.getState().planilla!.tableros).toHaveLength(0);
  });

  it("addAlimentador / updateAlimentador / removeAlimentador", () => {
    const s = usePlanillaElectricaStore.getState();
    s.addAlimentador();
    const alim = usePlanillaElectricaStore.getState().planilla!.alimentadores[0];

    usePlanillaElectricaStore.getState().updateAlimentador(alim.id, { longitudM: 25 });
    expect(
      usePlanillaElectricaStore.getState().planilla!.alimentadores[0].longitudM,
    ).toBe(25);

    usePlanillaElectricaStore.getState().removeAlimentador(alim.id);
    expect(usePlanillaElectricaStore.getState().planilla!.alimentadores).toHaveLength(0);
  });

  it("setTierra hace merge parcial sobre el sistema de tierras", () => {
    usePlanillaElectricaStore.getState().setTierra({ tipoElectrodo: "malla", numeroElectrodos: 4 });
    const tierra = usePlanillaElectricaStore.getState().planilla!.tierra;
    expect(tierra.tipoElectrodo).toBe("malla");
    expect(tierra.numeroElectrodos).toBe(4);
    expect(tierra.resistenciaDisenioOhm).toBe(20); // resto intacto
  });

  it("addCargaEspecial / removeCargaEspecial", () => {
    usePlanillaElectricaStore.getState().addCargaEspecial({
      tipo: "FV_SOLAR",
      potenciaKw: 5,
      tension: 220,
      fases: 1,
    });
    const carga = usePlanillaElectricaStore.getState().planilla!.cargasEspeciales[0];
    expect(carga.tipo).toBe("FV_SOLAR");
    expect(carga.id).toBeTruthy();

    usePlanillaElectricaStore.getState().removeCargaEspecial(carga.id);
    expect(usePlanillaElectricaStore.getState().planilla!.cargasEspeciales).toHaveLength(0);
  });

  it("las mutaciones son no-op seguro si no hay planilla cargada", () => {
    usePlanillaElectricaStore.setState({ planilla: null });
    expect(() => usePlanillaElectricaStore.getState().addTablero()).not.toThrow();
    expect(usePlanillaElectricaStore.getState().planilla).toBeNull();
  });
});
