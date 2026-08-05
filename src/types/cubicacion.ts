import { BaseEntity } from "./core";
import type { TipoElement } from "@/lib/engines/cubicacion";

export type TipoCubicacion =
  | "VOLUMEN"
  | "AREA_DESCUENTOS"
  | "ENFIERRADURA"
  | "LONGITUD"
  | TipoElement;

export interface BaseCubicacion extends BaseEntity {
  proyectoId: string;
  partidaId: string;
  nombre: string; // e.g. "Eje A - Zapata 1"
  tipo: TipoCubicacion;
  cantidadFinal: number; // The computed result
  _ts?: unknown; // Firestore serverTimestamp
}

export interface CubicacionVolumen extends BaseCubicacion {
  tipo: "VOLUMEN";
  largo: number;
  ancho: number;
  alto: number;
  multiplicador: number; // For repeating elements
}

export interface Vano {
  nombre: string;
  largo: number;
  alto: number;
  multiplicador: number;
}

export interface CubicacionAreaDescuentos extends BaseCubicacion {
  tipo: "AREA_DESCUENTOS";
  largo: number;
  alto: number;
  multiplicador: number; // Use -1 to make the whole item a negative deduction
  vanos: Vano[];
}

// Diametros comerciales en Chile (NCh 204)
export type DiametroEnfierradura =
  | 6
  | 8
  | 10
  | 12
  | 16
  | 18
  | 22
  | 25
  | 28
  | 32
  | 36;

export interface CubicacionEnfierradura extends BaseCubicacion {
  tipo: "ENFIERRADURA";
  diametro: DiametroEnfierradura;
  longitudNominal: number; // length of one bar in meters
  cantidadBarras: number;
  traslapePorcentaje: number; // e.g. 10 for 10%
  perdidaPorcentaje: number; // e.g. 5 for 5%
  // The system embeds the nominal weights internally
}

export interface CubicacionLongitud extends BaseCubicacion {
  tipo: "LONGITUD";
  largo: number;
  multiplicador: number;
}

export type Cubicacion =
  | CubicacionVolumen
  | CubicacionAreaDescuentos
  | CubicacionEnfierradura
  | CubicacionLongitud;

export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
export type CubicacionInput = DistributiveOmit<
  Cubicacion,
  "id" | "organizationId" | "cantidadFinal" | "_ts"
>;
