import { describe, it, expect } from "vitest";
import {
  PASOS_SANITARIO,
  estadoSanitarioInicial,
  normalizarEstadoSanitario,
  pendientesSanitario,
} from "@/lib/sanitario/flujo";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";
import {
  estadoDePasos,
  estadoEspecialidad,
} from "@/lib/ingenieria/flujo/flujo";

const DATOS_COMPLETOS = {
  ...DATOS_PROYECTO_VACIOS,
  propietario: "Inmobiliaria Costa Central",
  direccion: "Av. España 450",
  comuna: "Valparaíso",
  profesionales: [
    {
      nombre: "María Soto",
      rut: "12.345.678-5",
      titulo: "Ingeniera Civil",
      licenciaClase: null,
      registro: "IC-9876",
    },
  ],
};

describe("Ingeniería Sanitaria — Flujo guiado RIDAA DS MOP N°50", () => {
  it("tiene siete pasos en el orden del patrón normativo", () => {
    expect(PASOS_SANITARIO.map((p) => p.id)).toEqual([
      "tipo",
      "datos",
      "agua",
      "alcantarillado",
      "calculo",
      "revision",
      "documentos",
    ]);
  });

  it("un proyecto vacío acumula pendientes en tipo, datos, agua y alcantarillado", () => {
    const pend = pendientesSanitario({
      estado: estadoSanitarioInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    const porPaso = new Set(pend.map((p) => p.pasoId));
    expect(porPaso).toEqual(
      new Set(["tipo", "datos", "agua", "alcantarillado"]),
    );
  });

  it("un proyecto completo no tiene pendientes", () => {
    const estado = {
      ...estadoSanitarioInicial(),
      claseRIDAA: 1 as const,
      abastecimiento: "MATRIZ" as const,
      personas: 4,
      dotacion: 150,
      artefactosAguaCount: 3,
      tramosAlcantarilladoCount: 2,
    };
    const pend = pendientesSanitario({
      estado,
      datos: DATOS_COMPLETOS,
    });
    expect(pend).toEqual([]);
  });

  it("normalizarEstadoSanitario tolera datos corruptos", () => {
    const norm = normalizarEstadoSanitario(null);
    expect(norm).toEqual(estadoSanitarioInicial());

    const corrupto = normalizarEstadoSanitario({
      claseRIDAA: "CLASE_FANTASMA",
      abastecimiento: 1234,
      hospitalario: "quizas",
      personas: -10,
      dotacion: "mucha",
      artefactosAguaCount: -1,
      tramosAlcantarilladoCount: -4,
    });
    expect(corrupto.claseRIDAA).toBe(null);
    expect(corrupto.abastecimiento).toBe("");
    expect(corrupto.hospitalario).toBe(false);
    expect(corrupto.personas).toBe(0);
    expect(corrupto.dotacion).toBe(0);
    expect(corrupto.artefactosAguaCount).toBe(0);
    expect(corrupto.tramosAlcantarilladoCount).toBe(0);
  });

  it("pasos posteriores quedan bloqueados si los pasos requeridos están abiertos", () => {
    const pend = pendientesSanitario({
      estado: estadoSanitarioInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    const estados = estadoDePasos(PASOS_SANITARIO, pend, [
      "calculo",
      "revision",
    ]);
    expect(estados["calculo"]).toBe("bloqueado");
    expect(estados["revision"]).toBe("bloqueado");
  });

  it("estado vacío sin visitas está sin-iniciar", () => {
    const pend = pendientesSanitario({
      estado: estadoSanitarioInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    expect(
      estadoEspecialidad({
        visitados: [],
        pendientes: pend,
      }),
    ).toBe("sin-iniciar");
  });
});
