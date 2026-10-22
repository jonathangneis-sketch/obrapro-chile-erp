/**
 * Parte A — las pestañas de verificación normativa guardan su estado por
 * proyecto.
 *
 * Fija dos cosas:
 *  1. `construirEstadoInicial()` devuelve el estado de partida correcto.
 *  2. Un estado guardado con la FORMA ANTERIOR (o incompleto) se migra sin
 *     reventar: los campos que falten se completan con el valor inicial.
 *
 * El segundo caso es el que duele: un documento guardado antes de que la
 * pestaña tuviera envoltura, o al que le falte un campo porque la normativa
 * cambió, no puede dejar la pantalla en blanco.
 */
import { describe, expect, it, vi } from "vitest";

// La pestaña importa el hook, que a su vez importa el SDK de Firebase. Se
// mockea para que importar el modulo no intente conectar con un proyecto real.
vi.mock("@/lib/firebase", () => ({
  auth: { currentUser: null },
  db: {},
  isFirebaseReady: false,
}));
vi.mock("@/lib/engines/CalculationEngine", () => ({
  CalculationEngine: {
    generateAuditLog: vi.fn().mockResolvedValue({ integrityHash: "hash" }),
  },
}));

import {
  construirEstadoInicial as construirRIC,
  normalizarEstado as normalizarRIC,
} from "@/components/engineering/electrico/VerificacionRIC";
import {
  construirEstadoInicial as construirCortoCircuito,
  normalizarEstado as normalizarCortoCircuito,
} from "@/components/engineering/electrico/CortocircuitoRIC";
import {
  construirEstadoInicial as construirRIDAA,
  normalizarEstado as normalizarRIDAA,
} from "@/components/engineering/sanitario/VerificacionRIDAA";
import {
  construirEstadoInicial as construirDS66,
  normalizarEstado as normalizarDS66,
} from "@/components/engineering/gas/VerificacionDS66";

describe("VerificacionRIC — estado inicial y migracion", () => {
  it("arranca con los valores de referencia del proyecto", () => {
    const e = construirRIC();
    expect(e.proyecto.tipo).toBe("VIVIENDA");
    expect(e.proyecto.esquemaTierra).toBe("TN-S");
    expect(e.proyecto.circuitos.length).toBeGreaterThan(0);
    expect(e.soloIncumplen).toBe(false);
  });

  it("un estado guardado con la forma anterior (ProyectoRIC suelto) se migra", () => {
    // Forma anterior: el documento guardaba el ProyectoRIC directamente, sin
    // la envoltura { proyecto, soloIncumplen }.
    const antiguo = {
      tipo: "EDIFICIO_COMERCIAL",
      nuevo: false,
      superficieM2: 450,
      potenciaInstaladaKw: 40,
      empalmeMT: true,
      esquemaTierra: "TT",
    };
    const e = normalizarRIC(antiguo);
    // Lo declarado se conserva...
    expect(e.proyecto.tipo).toBe("EDIFICIO_COMERCIAL");
    expect(e.proyecto.superficieM2).toBe(450);
    expect(e.proyecto.empalmeMT).toBe(true);
    // ...y lo que faltaba se completa con el valor inicial.
    expect(e.proyecto.circuitos.length).toBeGreaterThan(0);
    expect(e.soloIncumplen).toBe(false);
  });

  it("un estado vacio o corrupto no rompe: devuelve el inicial", () => {
    expect(normalizarRIC(null).proyecto.tipo).toBe("VIVIENDA");
    expect(normalizarRIC(undefined).proyecto.tipo).toBe("VIVIENDA");
    expect(normalizarRIC("no-es-objeto").proyecto.tipo).toBe("VIVIENDA");
    expect(normalizarRIC(42).proyecto.tipo).toBe("VIVIENDA");
  });
});

describe("CortocircuitoRIC — estado inicial y migracion", () => {
  it("arranca con la red BT y dos tramos de referencia", () => {
    const e = construirCortoCircuito();
    expect(e.fuenteTipo).toBe("RED_BT");
    expect(e.kva).toBe(630);
    expect(e.ucc).toBe(4);
    expect(e.iccRed).toBe(10);
    expect(e.tramos).toHaveLength(2);
  });

  it("migra un estado guardado al que le falta un campo", () => {
    const e = normalizarCortoCircuito({
      fuenteTipo: "TRANSFORMADOR",
      kva: 500,
    });
    expect(e.fuenteTipo).toBe("TRANSFORMADOR");
    expect(e.kva).toBe(500);
    expect(e.ucc).toBe(4); // viene del inicial
    expect(e.tramos).toHaveLength(2); // viene del inicial
  });

  it("un valor fuera de dominio se sustituye por el inicial", () => {
    const e = normalizarCortoCircuito({
      fuenteTipo: "INVENTADO",
      kva: "mucho",
    });
    expect(e.fuenteTipo).toBe("RED_BT");
    expect(e.kva).toBe(630);
  });
});

describe("VerificacionRIDAA — estado inicial y migracion", () => {
  it("arranca en clase 1, con.matrix y sin declaraciones", () => {
    const e = construirRIDAA();
    expect(e.clase).toBe(1);
    expect(e.pisos).toBe(1);
    expect(e.abastecimiento).toBe("MATRIZ");
    expect(e.hospitalario).toBe(false);
    expect(e.presionLlave).toBe("");
    expect(e.medidor).toBe("");
  });

  it("migra un estado guardado al que le falta un campo", () => {
    const e = normalizarRIDAA({ clase: 3, hospitalario: true });
    expect(e.clase).toBe(3);
    expect(e.hospitalario).toBe(true);
    expect(e.abastecimiento).toBe("MATRIZ");
    expect(e.estSup).toBe("");
  });
});

describe("VerificacionDS66 — estado inicial y migracion", () => {
  it("arranca con la etapa segunda y los valores de referencia", () => {
    const e = construirDS66();
    expect(e.etapa).toBe("SEGUNDA_O_UNICA");
    expect(e.presionServicio).toBe("2.7");
    expect(e.presionDirecta).toBe("5");
    expect(e.interior).toBe(true);
    expect(e.enterrada).toBe(false);
    expect(e.razonVap).toBe("");
  });

  it("migra un estado guardado al que le falta un campo", () => {
    const e = normalizarDS66({ etapa: "PRIMERA", h2s: "12" });
    expect(e.etapa).toBe("PRIMERA");
    expect(e.h2s).toBe("12");
    expect(e.presionServicio).toBe("2.7");
    expect(e.razonVap).toBe("");
  });

  it("una etapa invalida cae en la segunda etapa", () => {
    expect(normalizarDS66({ etapa: "TERCERA" }).etapa).toBe("SEGUNDA_O_UNICA");
  });
});
