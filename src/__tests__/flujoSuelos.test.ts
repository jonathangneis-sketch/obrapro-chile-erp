import { describe, expect, it } from "vitest";
import {
  PASOS_SUELOS,
  PLANTILLAS_SUELOS,
  estadoSuelosInicial,
  normalizarEstadoSuelos,
  pendientesSuelos,
  type EstadoFlujoSuelos,
} from "@/lib/suelos/flujo";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";

const DATOS = {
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

const con = (plantilla: string, cambios: Partial<EstadoFlujoSuelos> = {}) => {
  const base = estadoSuelosInicial();
  return { ...base, ...cambios, flujo: { ...base.flujo, plantilla } };
};

describe("Suelos — flujo guiado", () => {
  it("pasos en orden y «Ensayo» opcional", () => {
    expect(PASOS_SUELOS.map((p) => p.id)).toEqual([
      "tipo",
      "datos",
      "informe",
      "ensayo",
      "revision",
    ]);
    expect(PASOS_SUELOS.find((p) => p.id === "ensayo")?.opcional).toBe(true);
  });

  it("sin plantilla solo pide elegir tipo y completar datos", () => {
    const p = pendientesSuelos({ estado: estadoSuelosInicial(), datos: DATOS_PROYECTO_VACIOS });
    expect(p[0].pasoId).toBe("tipo");
    expect(p.some((x) => x.pasoId === "informe")).toBe(false);
  });

  it("fundaciones exige informe con σ admisible trazable, no ensayo", () => {
    const p = pendientesSuelos({ estado: con("fundaciones"), datos: DATOS });
    expect(p.map((x) => x.pasoId)).toContain("informe");
    expect(p.map((x) => x.pasoId)).not.toContain("ensayo");
  });

  it("movimiento de tierras exige ensayo confirmado, no informe", () => {
    const p = pendientesSuelos({ estado: con("movimiento-tierras"), datos: DATOS });
    expect(p.map((x) => x.pasoId)).toContain("ensayo");
    expect(p.map((x) => x.pasoId)).not.toContain("informe");
  });

  it("ninguna plantilla cierra sin que el profesional revise los límites", () => {
    for (const pl of PLANTILLAS_SUELOS) {
      const e = con(pl.id, {
        informeCompleto: true,
        ensayoConfirmado: true,
      });
      const p = pendientesSuelos({ estado: e, datos: DATOS });
      expect(p).toHaveLength(1);
      expect(p[0].pasoId).toBe("revision");
      const ok = pendientesSuelos({ estado: { ...e, revisado: true }, datos: DATOS });
      expect(ok).toEqual([]);
    }
  });

  it("normalizar acepta solo booleanos verdaderos y nunca confía en el formato", () => {
    expect(normalizarEstadoSuelos(null)).toEqual(estadoSuelosInicial());
    const e = normalizarEstadoSuelos({
      informeCompleto: "true",
      ensayoConfirmado: 1,
      revisado: true,
    });
    expect(e.informeCompleto).toBe(false);
    expect(e.ensayoConfirmado).toBe(false);
    expect(e.revisado).toBe(true);
  });
});
