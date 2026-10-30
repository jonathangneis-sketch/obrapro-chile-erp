/**
 * Vista del dimensionamiento GLP para la interfaz: ordena lo que ya calculó
 * `dimensionarEquipoGLP` en filas listas para mostrar. No calcula nada nuevo
 * salvo la duplicación por reposición de cada método (63.3.5), para que los
 * dos métodos se lean lado a lado con el mismo criterio.
 *
 * Todas las tablas de GLP (XVI–XIX y f.7) son una transcripción NO
 * contrastada con el Diario Oficial del 19-07-2007: cada método lleva esa
 * marca y el resultado es «estimación de referencia», nunca «cumple».
 */

import {
  DISTANCIAS_SEGURIDAD_GLP,
  ESTADO_TABLAS_GLP,
  FACTOR_F7_CONSUMO_DIARIO,
  distanciasSeguridadGLP,
  type BandaDistanciasGLP,
  type ResultadoDimensionamientoGLP,
} from "@/lib/gas/ds66";

export const MARCA_TABLA_NO_CONTRASTADA =
  "Tabla no contrastada con el Diario Oficial";

export interface MetodoCilindrosVista {
  id: "vaporizacion" | "consumo";
  titulo: string;
  /** Numerales y fórmula del método. */
  referencia: string;
  /** Dato de tabla que entra al método (Rv o CMD), con su unidad. */
  dato: { etiqueta: string; valor: number; unidad: string; tabla: string };
  /** Expresión legible del cálculo, p. ej. «42,8 / 37». */
  expresion: string;
  nCalculado: number;
  nEnServicio: number;
  /** 63.3.5: en servicio × 2 (igual cantidad de reposición). */
  conReposicion: number;
  /** El método que da más cilindros es el que se adopta (63.3.4). */
  domina: boolean;
  contrastada: boolean;
  marca: string | null;
}

const coma = (n: number, d: number) => n.toFixed(d).replace(".", ",");

/** Los dos métodos de 63.3, con el que domina marcado. `null` si el método no se pudo calcular. */
export function metodosCilindrosGLP(r: ResultadoDimensionamientoGLP): {
  vaporizacion: MetodoCilindrosVista | null;
  consumo: MetodoCilindrosVista | null;
} {
  const contrastadaXVIII = ESTADO_TABLAS_GLP.XVIII.contrastada;
  const contrastadaXVII =
    ESTADO_TABLAS_GLP.XVII.contrastada && ESTADO_TABLAS_GLP.f7.contrastada;
  const vaporizacion: MetodoCilindrosVista | null = r.vaporizacion
    ? {
        id: "vaporizacion",
        titulo: "Por vaporización",
        referencia: "63.3.1 · f.6",
        dato: {
          etiqueta: "Razón de vaporización",
          valor: r.vaporizacion.rvKwH,
          unidad: "kW/h por cilindro",
          tabla: "Tabla XVIII",
        },
        expresion: `${coma(r.pitKw, 1)} / ${coma(r.vaporizacion.rvKwH, 0)}`,
        nCalculado: r.vaporizacion.nCalculado,
        nEnServicio: r.vaporizacion.nEnServicio,
        conReposicion: r.vaporizacion.nEnServicio * 2,
        domina: r.gobernadoPor === "vaporizacion",
        contrastada: contrastadaXVIII,
        marca: contrastadaXVIII ? null : MARCA_TABLA_NO_CONTRASTADA,
      }
    : null;
  const consumo: MetodoCilindrosVista | null = r.consumo
    ? {
        id: "consumo",
        titulo: "Por consumo diario",
        referencia: "63.3.2 · f.7",
        dato: {
          etiqueta: "Consumo diario",
          valor: r.consumo.kwDia,
          unidad: "kW/día",
          tabla: "Tabla XVII",
        },
        expresion: `${coma(r.consumo.kwDia, 1)} × ${coma(FACTOR_F7_CONSUMO_DIARIO, 3)}`,
        nCalculado: r.consumo.nCalculado,
        nEnServicio: r.consumo.nEnServicio,
        conReposicion: r.consumo.nEnServicio * 2,
        domina: r.gobernadoPor === "consumo",
        contrastada: contrastadaXVII,
        marca: contrastadaXVII ? null : MARCA_TABLA_NO_CONTRASTADA,
      }
    : null;
  return { vaporizacion, consumo };
}

export interface FilaTablaXIX extends BandaDistanciasGLP {
  rango: string;
  aplica: boolean;
}

/** Tabla XIX completa con la fila que corresponde al número de cilindros (la misma regla de `distanciasSeguridadGLP`). */
export function filasTablaXIX(cilindros: number): {
  filas: FilaTablaXIX[];
  contrastada: boolean;
} {
  const { banda, contrastada } = distanciasSeguridadGLP(cilindros);
  return {
    filas: DISTANCIAS_SEGURIDAD_GLP.map((b) => ({
      ...b,
      rango: `${b.cilindrosDesde}–${b.cilindrosHasta}`,
      aplica: b === banda,
    })),
    contrastada,
  };
}

/** «Verificar zona» cuando la comuna no está en la tabla de temperaturas (63.3.3). */
export function etiquetaTemperaturaGLP(
  r: ResultadoDimensionamientoGLP,
): string {
  return r.temperaturaC === null ? "Verificar zona" : `${r.temperaturaC} °C`;
}
