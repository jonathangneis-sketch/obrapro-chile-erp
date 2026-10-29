import { describe, it, expect } from "vitest";
import {
  PASOS_GAS,
  estadoGasInicial,
  normalizarEstadoGas,
  pendientesGas,
} from "@/lib/gas/flujo";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";
import {
  estadoDePasos,
  estadoEspecialidad,
} from "@/lib/ingenieria/flujo/flujo";

const DATOS_COMPLETOS = {
  ...DATOS_PROYECTO_VACIOS,
  propietario: "Constructora del Sur SpA",
  direccion: "Av. Providencia 1234",
  comuna: "Providencia",
  profesionales: [
    {
      nombre: "Juan Pérez",
      rut: "12.345.678-5",
      titulo: "Instalador Gas",
      licenciaClase: "A" as const,
      registro: "12345",
    },
  ],
};

describe("Ingeniería de Gas — Flujo guiado DS N°66/2007 SEC", () => {
  it("tiene seis pasos en el orden del patrón normativo", () => {
    expect(PASOS_GAS.map((p) => p.id)).toEqual([
      "tipo",
      "datos",
      "red",
      "calculo",
      "revision",
      "documentos",
    ]);
  });

  it("un proyecto vacío acumula pendientes en los pasos que los resuelven", () => {
    const pend = pendientesGas({
      estado: estadoGasInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    const porPaso = new Set(pend.map((p) => p.pasoId));
    expect(porPaso).toEqual(new Set(["tipo", "datos", "red"]));
  });

  it("un proyecto completo no tiene pendientes", () => {
    const estado = {
      ...estadoGasInicial(),
      tipoGas: "GLP" as const,
      etapaPresion: "BajaPresion" as const,
      tipoGLP: "cilindros_45kg" as const,
      artefactosCount: 2,
      tramosCount: 3,
    };
    const pend = pendientesGas({
      estado,
      datos: DATOS_COMPLETOS,
    });
    expect(pend).toEqual([]);
  });

  it("normalizarEstadoGas tolera datos corruptos o vacíos", () => {
    const norm = normalizarEstadoGas(null);
    expect(norm).toEqual(estadoGasInicial());

    const corrupto = normalizarEstadoGas({
      tipoGas: "GAS_INVENTADO",
      etapaPresion: 9999,
      artefactosCount: -5,
      tramosCount: "muchos",
    });
    expect(corrupto.tipoGas).toBe("");
    expect(corrupto.etapaPresion).toBe("");
    expect(corrupto.artefactosCount).toBe(0);
    expect(corrupto.tramosCount).toBe(0);
  });

  it("un paso visitado queda bloqueado si pasos requeridos anteriores siguen incompletos", () => {
    const pend = pendientesGas({
      estado: estadoGasInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    // Usuario visitó directamente 'calculo' y 'revision' sin completar 'tipo', 'datos' ni 'red'
    const estados = estadoDePasos(PASOS_GAS, pend, ["calculo", "revision"]);
    expect(estados["calculo"]).toBe("bloqueado");
    expect(estados["revision"]).toBe("bloqueado");
  });

  it("estado vacío sin visitas está sin-iniciar, y con visitas pasa a en-progreso", () => {
    const pend = pendientesGas({
      estado: estadoGasInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    expect(
      estadoEspecialidad({
        visitados: [],
        pendientes: pend,
      }),
    ).toBe("sin-iniciar");

    expect(
      estadoEspecialidad({
        visitados: ["tipo"],
        pendientes: pend,
      }),
    ).toBe("en-progreso");
  });
});
