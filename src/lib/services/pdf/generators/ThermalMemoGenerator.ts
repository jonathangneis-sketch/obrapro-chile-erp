/**
 * OBRAPRO CHILE — Generador de Memoria Técnica Térmica (DDD v2).
 *
 * Unificado con TermicoMemoGenerator en @react-pdf/renderer.
 * Mantiene la compatibilidad total de tipos y fachada con vistas existentes.
 */
import type { ThermalNetworkResult } from "@/lib/domain/thermal/types";
import {
  TermicoMemoGenerator,
  type TermicoMemoResult,
  type UnifiedThermalMemoPayload,
} from "./TermicoMemoGenerator";

export interface ThermalMemoPayloadV2 extends UnifiedThermalMemoPayload {
  resultado: ThermalNetworkResult;
}

export type ThermalMemoResult = TermicoMemoResult;

export class ThermalMemoGenerator extends TermicoMemoGenerator {
  public override generate(data: ThermalMemoPayloadV2): ThermalMemoResult {
    return super.generate(data);
  }
}
