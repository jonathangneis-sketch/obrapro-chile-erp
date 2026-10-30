/**
 * Propuesta inicial de circuitos y «completar faltantes» del flujo eléctrico.
 *
 * ESTIMATIVO. Son reglas de partida del producto (densidades de carga y largos
 * típicos por superficie), no exigencias normativas: el profesional las
 * confirma o corrige con el plano. Toda fila que sale de aquí queda marcada
 * `propuesta`, y mientras haya filas sin confirmar el flujo lo muestra como
 * pendiente. La verificación contra los pliegos RIC la hace el motor, no esta
 * función. Función pura: no lee fecha ni azar.
 */

import {
  CircuitType,
  createEmptyRow,
  type CircuitRow,
} from "@/hooks/useElectricalState";

export interface ContextoPropuesta {
  superficieM2: number | null;
  pisos: number | null;
}

/** Superficie de respaldo cuando el proyecto aún no la declara. */
export const SUPERFICIE_RESPALDO_M2 = 80;

const num = (v: unknown): number => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

const aCien = (w: number): number => Math.round(w / 100) * 100;

function parametros(ctx: ContextoPropuesta) {
  const sup = ctx.superficieM2 && ctx.superficieM2 > 0 ? ctx.superficieM2 : SUPERFICIE_RESPALDO_M2;
  const pisos = ctx.pisos && ctx.pisos > 0 ? ctx.pisos : 1;
  const largoBase = Math.max(12, Math.round(Math.sqrt(sup) * 2.2));
  return { sup, pisos, largoBase };
}

interface Estimacion {
  totalW: number;
  largoM: number;
  centros: number;
}

function estimar(
  tipo: CircuitType,
  ubicacion: string,
  ctx: ContextoPropuesta,
): Estimacion {
  const { sup, pisos, largoBase } = parametros(ctx);
  if (tipo === CircuitType.Iluminacion) {
    return {
      totalW: aCien(Math.max(600, sup * 11)),
      largoM: largoBase + pisos * 4,
      centros: Math.max(4, Math.ceil(sup / 12)),
    };
  }
  if (tipo === CircuitType.EnchufesNormales) {
    return {
      totalW: aCien(Math.max(1500, sup * 16)),
      largoM: largoBase + 2,
      centros: Math.max(6, Math.ceil(sup / 8)),
    };
  }
  if (tipo === CircuitType.Climatizacion) {
    return {
      totalW: 2500,
      largoM: Math.max(10, Math.round(largoBase * 0.5)),
      centros: 2,
    };
  }
  const cocina = /cocina|lavadero|calef[oó]n|horno/i.test(ubicacion);
  return {
    totalW: cocina ? 3500 : 2000,
    largoM: cocina
      ? Math.max(8, Math.round(largoBase * 0.45))
      : Math.max(8, Math.round(largoBase * 0.4)),
    centros: cocina ? 4 : 1,
  };
}

function fila(
  tipo: CircuitType,
  ubicacion: string,
  est: Estimacion,
): CircuitRow {
  const base = createEmptyRow(tipo);
  const porCentro = est.centros > 0 ? Math.round(est.totalW / est.centros) : est.totalW;
  return {
    ...base,
    ubicacion,
    quantity: String(est.centros),
    powerW: String(porCentro),
    lengthM: String(est.largoM),
    centrosPort: tipo === CircuitType.Iluminacion ? String(est.centros) : "",
    centrosEnch:
      tipo === CircuitType.EnchufesNormales ||
      (tipo === CircuitType.CircuitoEspecial && est.centros > 0)
        ? String(est.centros)
        : "",
    centrosOtros: tipo === CircuitType.Climatizacion ? String(est.centros) : "",
    propuesta: true,
  };
}

/** Circuitos de partida de una vivienda según su superficie (RIC 10, a confirmar). */
export function proponerCircuitos(ctx: ContextoPropuesta): CircuitRow[] {
  const { sup } = parametros(ctx);
  const filas: CircuitRow[] = [
    fila(CircuitType.Iluminacion, "Alumbrado general", estimar(CircuitType.Iluminacion, "", ctx)),
    fila(CircuitType.EnchufesNormales, "Enchufes generales", estimar(CircuitType.EnchufesNormales, "", ctx)),
    fila(
      CircuitType.CircuitoEspecial,
      "Cocina / lavadero",
      estimar(CircuitType.CircuitoEspecial, "Cocina / lavadero", ctx),
    ),
  ];
  if (sup >= 60) {
    filas.push(
      fila(CircuitType.CircuitoEspecial, "Lavadora", {
        totalW: 2000,
        largoM: Math.max(6, Math.round(parametros(ctx).largoBase * 0.35)),
        centros: 1,
      }),
    );
  }
  if (sup >= 100) {
    filas.push(
      fila(CircuitType.Climatizacion, "Climatización", estimar(CircuitType.Climatizacion, "", ctx)),
    );
  }
  return filas;
}

/** Caso de ejemplo de la planilla del dueño: habitacional 5,5 kW, 4 circuitos (plano tipo SEC). */
export function casoEjemploHabitacional(): CircuitRow[] {
  const f = (
    tipo: CircuitType,
    ubicacion: string,
    totalW: number,
    largoM: number,
    centros: number,
  ): CircuitRow => fila(tipo, ubicacion, { totalW, largoM, centros });
  return [
    f(CircuitType.Iluminacion, "Alumbrado", 800, 18, 8),
    f(CircuitType.EnchufesNormales, "Enchufes", 1750, 16, 7),
    f(CircuitType.CircuitoEspecial, "Enchufes cocina", 1500, 10, 2),
    f(CircuitType.CircuitoEspecial, "Bomba de agua", 1500, 14, 1),
  ];
}

const COCINA = /cocina|lavadero|lavadora|calef[oó]n|horno/i;

export interface ResultadoCompletar {
  filas: CircuitRow[];
  /** Cantidad de campos que se rellenaron (incluye el circuito de cocina agregado). */
  completados: number;
}

/**
 * Rellena potencia, largo, cantidad de centros y ubicación que estén vacíos, y
 * en vivienda agrega el circuito exclusivo de cocina/lavadero si falta. No pisa
 * ningún valor ya escrito.
 */
export function completarFaltantes(
  filas: readonly CircuitRow[],
  ctx: ContextoPropuesta,
  opciones: { exigeCocina: boolean },
): ResultadoCompletar {
  let completados = 0;
  const salida = filas.map((r) => {
    const ubic = r.ubicacion ?? "";
    const est = estimar(r.type, ubic, ctx);
    const siguiente: CircuitRow = { ...r };
    let toco = false;
    if (num(r.quantity) < 1) {
      siguiente.quantity = String(est.centros);
      toco = true;
      completados++;
    }
    if (num(r.powerW) <= 0) {
      const centros = num(siguiente.quantity) || 1;
      siguiente.powerW = String(Math.round(est.totalW / centros));
      toco = true;
      completados++;
    }
    if (num(r.lengthM) <= 0) {
      siguiente.lengthM = String(est.largoM);
      toco = true;
      completados++;
    }
    if (!ubic.trim()) {
      siguiente.ubicacion =
        r.type === CircuitType.CircuitoEspecial ? "Cocina / lavadero" : "Toda la vivienda";
      toco = true;
      completados++;
    }
    if (toco) siguiente.propuesta = true;
    return siguiente;
  });

  const hayCocina = salida.some(
    (r) => r.type === CircuitType.CircuitoEspecial && COCINA.test(r.ubicacion ?? ""),
  );
  if (opciones.exigeCocina && !hayCocina) {
    salida.push(
      fila(
        CircuitType.CircuitoEspecial,
        "Cocina / lavadero",
        estimar(CircuitType.CircuitoEspecial, "Cocina / lavadero", ctx),
      ),
    );
    completados++;
  }
  return { filas: salida, completados };
}

/** Quita la marca de propuesta: el profesional confirmó los valores. */
export function confirmarPropuesta(filas: readonly CircuitRow[]): CircuitRow[] {
  return filas.map((r) => {
    if (!r.propuesta) return r;
    const { propuesta: _omitida, ...resto } = r;
    void _omitida;
    return resto;
  });
}

export function contarPropuestos(filas: readonly CircuitRow[]): number {
  return filas.filter((r) => r.propuesta === true).length;
}
