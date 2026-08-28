import { describe, it, expect } from "vitest";
import {
  motivoLiquidacionCerrada,
  puedeSobrescribirLiquidacion,
} from "../liquidacionCerrada";

describe("motivoLiquidacionCerrada", () => {
  it("deja sobrescribir un borrador limpio", () => {
    expect(motivoLiquidacionCerrada({ estado: "borrador" })).toBeNull();
    expect(puedeSobrescribirLiquidacion({ estado: "borrador" })).toBe(true);
  });

  it("deja pasar cuando no existe liquidación previa", () => {
    expect(motivoLiquidacionCerrada(null)).toBeNull();
    expect(motivoLiquidacionCerrada(undefined)).toBeNull();
  });

  it("BLOQUEA una liquidación firmada por el trabajador", () => {
    // El caso que motivó esta guarda: volver a pulsar "Cerrar Nómina" sobre
    // un mes ya cerrado reescribía el documento en estado borrador y borraba
    // `firmadaEn` y `firmaIp`. La firma electrónica se perdía sin aviso.
    const motivo = motivoLiquidacionCerrada({
      estado: "emitida",
      firmadaEn: "2026-08-05T14:20:00.000Z",
    });
    expect(motivo).toMatch(/firmó/i);
    expect(puedeSobrescribirLiquidacion({ firmadaEn: "2026-08-05T14:20:00.000Z" })).toBe(false);
  });

  it("nombra la firma primero aunque además esté pagada", () => {
    // La firma es el hecho más fuerte: es lo que el trabajador reconoció.
    expect(
      motivoLiquidacionCerrada({ estado: "pagada", firmadaEn: "2026-08-05T14:20:00.000Z" }),
    ).toMatch(/firmó/i);
  });

  it("BLOQUEA una liquidación pagada", () => {
    expect(motivoLiquidacionCerrada({ estado: "pagada" })).toMatch(/pagada/i);
  });

  it("BLOQUEA una liquidación emitida por estado", () => {
    expect(motivoLiquidacionCerrada({ estado: "emitida" })).toMatch(/emitida/i);
  });

  it("BLOQUEA una liquidación con emitidaEn aunque el estado diga borrador", () => {
    // Estado y marcas de tiempo pueden desincronizarse; se bloquea con
    // cualquiera de las dos evidencias, no solo con el estado.
    expect(
      motivoLiquidacionCerrada({ estado: "borrador", emitidaEn: "2026-08-01T10:00:00.000Z" }),
    ).toMatch(/emitida/i);
  });

  it("BLOQUEA una liquidación con contenidoHash sin emitidaEn", () => {
    // Liquidaciones emitidas antes de que `emitidaEn` se persistiera: el hash
    // del documento verificable basta como prueba de que ya se generó.
    expect(
      motivoLiquidacionCerrada({ estado: "borrador", contenidoHash: "a3f9c1" }),
    ).toMatch(/verificable/i);
  });

  it("no bloquea por campos vacíos o cadenas vacías", () => {
    expect(
      motivoLiquidacionCerrada({
        estado: "borrador",
        firmadaEn: undefined,
        emitidaEn: undefined,
        contenidoHash: undefined,
      }),
    ).toBeNull();
  });
});
