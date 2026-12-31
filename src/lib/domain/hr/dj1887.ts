/**
 * OBRAPRO CHILE — Declaración Jurada 1887 (rentas del art. 42 N°1 LIR): cálculo
 * anual por trabajador, a partir de las liquidaciones emitidas.
 *
 * Fuente: Instructivo SII del F1887, suplemento 2026
 * (https://www.sii.cl/declaraciones_juradas/suplemento/2026/instrucciones_f1887.pdf),
 * leído el 25-11-2026 con extracción automática de texto. ESTADO: SIN CONTRASTAR
 * por una persona contra el PDF oficial.
 *
 * Qué hace y qué NO hace (honestidad del producto):
 *  · SÍ agrega por trabajador las cifras del cuadro «montos anuales sin
 *    actualizar»: renta neta pagada, IUSC retenido, renta no gravada, y el monto
 *    mensual por período con su sigla.
 *  · NO genera el archivo de importación del SII: el instructivo no trae el
 *    formato (columnas, largos, separador). `filasParaRevisionCsv` es un CSV de
 *    REVISIÓN para que contabilidad cuadre las cifras, no el archivo oficial.
 *  · NO actualiza montos por IPC: los factores de actualización no vienen en el
 *    instructivo. Si no se entregan, `actualizado` queda en false y las cifras
 *    «actualizadas» son iguales a las nominales.
 *  · NO modela renta exenta, rebaja por zonas extremas (DL 889), el 3% del
 *    préstamo solidario ni rentas accesorias devengadas pagadas de enero a
 *    abril: salen en 0 y `advertencias` lo dice por trabajador.
 *  · NO decide la sigla del período (A, B, C, P, G, F): usa «C» (no agrícola,
 *    jornada completa) salvo que el llamador indique otra.
 *
 * Definiciones del instructivo que se respetan:
 *  · Renta total neta = rentas menos cotizaciones previsionales y de salud
 *    obligatorias (AFP, salud, seguro de cesantía del trabajador).
 *  · IUSC retenido = suma de las retenciones mensuales (`impuestoUnico`).
 *  · Renta no gravada = lo no imponible que no tributa (colación, movilización,
 *    viáticos), según los ejemplos del instructivo.
 *  · Informar solo liquidaciones EMITIDAS o PAGADAS: un borrador puede cambiar.
 */
import { neutralizarFormula } from "@/lib/export/celdaSegura";
import type { LiquidacionSueldo } from "./remuneracionesTypes";

export type SiglaPeriodo = "A" | "B" | "C" | "P" | "G" | "F";

export interface OpcionesDj1887 {
  /** Año calendario de las rentas pagadas, p. ej. 2026. */
  anio: number;
  /**
   * Factor de actualización por mes (1–12). Lo publica el SII; no está en el
   * instructivo. Sin él, las cifras actualizadas son iguales a las nominales.
   */
  factoresActualizacion?: Readonly<Record<number, number>>;
  /** Sigla por trabajador y mes si no es «C» (p. ej. finiquitado → «F»). Clave `${rut}|${mes}`. */
  siglaPorTrabajadorMes?: Readonly<Record<string, SiglaPeriodo>>;
  /** Horas semanales pactadas a diciembre por RUT; 99 = gerente/administrador/sin horas determinables. */
  horasSemanalesPorRut?: Readonly<Record<string, number>>;
}

export interface MesDj1887 {
  mes: number;
  sigla: SiglaPeriodo;
  /** Renta neta del mes sin actualizar (más rebaja de zona extrema, hoy 0). */
  montoIngresoMensual: number;
}

export interface FilaDj1887 {
  rut: string;
  nombre: string;
  rentaNetaSinActualizar: number;
  rentaNetaActualizada: number;
  iuscRetenidoSinActualizar: number;
  iuscRetenidoActualizado: number;
  rentaNoGravadaSinActualizar: number;
  rentaNoGravadaActualizada: number;
  rentaExenta: number;
  rebajaZonaExtrema: number;
  prestamoTresPorCiento: number;
  /** Remuneraciones imponibles previsionales del año (referencia, sin actualizar). */
  imponibleAnualSinActualizar: number;
  horasSemanalesDiciembre: number | null;
  meses: MesDj1887[];
  advertencias: string[];
}

export interface ResultadoDj1887 {
  anio: number;
  /** false si no se entregaron factores de actualización. */
  actualizado: boolean;
  filas: FilaDj1887[];
  totales: {
    casos: number;
    rentaNetaSinActualizar: number;
    rentaNetaActualizada: number;
    iuscRetenidoSinActualizar: number;
    iuscRetenidoActualizado: number;
    rentaNoGravadaSinActualizar: number;
    rentaNoGravadaActualizada: number;
  };
  /** Liquidaciones que no se consideraron y por qué (borradores, otro año). */
  omitidas: { id: string; motivo: string }[];
}

const redondear = (n: number): number => Math.round(n);

function mesDe(periodo: string, anio: number): number | null {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo ?? "");
  if (!m || Number(m[1]) !== anio) return null;
  const mes = Number(m[2]);
  return mes >= 1 && mes <= 12 ? mes : null;
}

export function calcularDj1887(
  liquidaciones: readonly LiquidacionSueldo[],
  opciones: OpcionesDj1887,
): ResultadoDj1887 {
  const { anio, factoresActualizacion, siglaPorTrabajadorMes, horasSemanalesPorRut } = opciones;
  const actualizado = !!factoresActualizacion && Object.keys(factoresActualizacion).length > 0;
  const factor = (mes: number): number => factoresActualizacion?.[mes] ?? 1;

  const omitidas: { id: string; motivo: string }[] = [];
  const porRut = new Map<string, FilaDj1887>();

  for (const liq of liquidaciones) {
    if (liq.estado !== "emitida" && liq.estado !== "pagada") {
      omitidas.push({ id: liq.id, motivo: "No está emitida ni pagada (borrador)." });
      continue;
    }
    const mes = mesDe(liq.periodo, anio);
    if (mes === null) {
      omitidas.push({ id: liq.id, motivo: `El periodo ${liq.periodo || "(vacío)"} no corresponde al año ${anio}.` });
      continue;
    }

    const rut = liq.trabajadorRut;
    let fila = porRut.get(rut);
    if (!fila) {
      fila = {
        rut,
        nombre: liq.trabajadorNombre,
        rentaNetaSinActualizar: 0,
        rentaNetaActualizada: 0,
        iuscRetenidoSinActualizar: 0,
        iuscRetenidoActualizado: 0,
        rentaNoGravadaSinActualizar: 0,
        rentaNoGravadaActualizada: 0,
        rentaExenta: 0,
        rebajaZonaExtrema: 0,
        prestamoTresPorCiento: 0,
        imponibleAnualSinActualizar: 0,
        horasSemanalesDiciembre: horasSemanalesPorRut?.[rut] ?? null,
        meses: [],
        advertencias: [],
      };
      porRut.set(rut, fila);
    }

    const cotizaciones =
      (liq.descuentoAFP?.monto ?? 0) +
      (liq.descuentoSalud?.monto ?? 0) +
      (liq.descuentoSeguroCesantia ?? 0);
    const rentaNeta = Math.max(0, liq.totalImponible - cotizaciones);
    const iusc = liq.impuestoUnico ?? 0;
    const noGravada = liq.totalNoImponible ?? 0;
    const f = factor(mes);

    fila.rentaNetaSinActualizar += rentaNeta;
    fila.rentaNetaActualizada += rentaNeta * f;
    fila.iuscRetenidoSinActualizar += iusc;
    fila.iuscRetenidoActualizado += iusc * f;
    fila.rentaNoGravadaSinActualizar += noGravada;
    fila.rentaNoGravadaActualizada += noGravada * f;
    fila.imponibleAnualSinActualizar += liq.totalImponible;

    const existente = fila.meses.find((x) => x.mes === mes);
    if (existente) {
      existente.montoIngresoMensual += rentaNeta;
      fila.advertencias.push(`Hay más de una liquidación para el mes ${mes}; se sumaron.`);
    } else {
      fila.meses.push({
        mes,
        sigla: siglaPorTrabajadorMes?.[`${rut}|${mes}`] ?? "C",
        montoIngresoMensual: rentaNeta,
      });
    }
  }

  const filas = [...porRut.values()].sort((a, b) => a.rut.localeCompare(b.rut));
  for (const fila of filas) {
    fila.meses.sort((a, b) => a.mes - b.mes);
    for (const k of [
      "rentaNetaSinActualizar",
      "rentaNetaActualizada",
      "iuscRetenidoSinActualizar",
      "iuscRetenidoActualizado",
      "rentaNoGravadaSinActualizar",
      "rentaNoGravadaActualizada",
      "imponibleAnualSinActualizar",
    ] as const) {
      fila[k] = redondear(fila[k]);
    }
    fila.meses.forEach((m) => (m.montoIngresoMensual = redondear(m.montoIngresoMensual)));
    if (fila.horasSemanalesDiciembre === null) {
      fila.advertencias.push("Falta el dato de horas semanales pactadas a diciembre (99 si es gerente o administrador).");
    }
    if (!actualizado) {
      fila.advertencias.push("Sin factores de actualización: los montos actualizados son iguales a los nominales.");
    }
    fila.advertencias.push(
      "No se modelan renta exenta, rebaja por zonas extremas (DL 889), el 3% del préstamo solidario ni rentas accesorias pagadas de enero a abril: salen en 0.",
    );
    fila.advertencias = [...new Set(fila.advertencias)];
  }

  const suma = (k: keyof FilaDj1887): number => filas.reduce((s, f) => s + (f[k] as number), 0);
  return {
    anio,
    actualizado,
    filas,
    omitidas,
    totales: {
      casos: filas.length,
      rentaNetaSinActualizar: suma("rentaNetaSinActualizar"),
      rentaNetaActualizada: suma("rentaNetaActualizada"),
      iuscRetenidoSinActualizar: suma("iuscRetenidoSinActualizar"),
      iuscRetenidoActualizado: suma("iuscRetenidoActualizado"),
      rentaNoGravadaSinActualizar: suma("rentaNoGravadaSinActualizar"),
      rentaNoGravadaActualizada: suma("rentaNoGravadaActualizada"),
    },
  };
}

const escaparCsv = (v: string | number | null): string => {
  const s = v === null ? "" : String(neutralizarFormula(v));
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * CSV de REVISIÓN (no es el archivo de importación del SII, cuyo formato no está
 * en el instructivo). Una línea por trabajador, separador `;`.
 */
export function filasParaRevisionCsv(resultado: ResultadoDj1887): string {
  const cab = [
    "N°",
    "RUT",
    "Nombre",
    "Renta neta sin actualizar",
    "Renta neta actualizada",
    "IUSC retenido sin actualizar",
    "IUSC retenido actualizado",
    "Renta no gravada sin actualizar",
    "Renta no gravada actualizada",
    "Renta exenta",
    "Rebaja zona extrema",
    "3% préstamo",
    "Imponible anual sin actualizar",
    "Horas semanales a diciembre",
  ];
  const lineas = resultado.filas.map((f, i) =>
    [
      i + 1,
      f.rut,
      f.nombre,
      f.rentaNetaSinActualizar,
      f.rentaNetaActualizada,
      f.iuscRetenidoSinActualizar,
      f.iuscRetenidoActualizado,
      f.rentaNoGravadaSinActualizar,
      f.rentaNoGravadaActualizada,
      f.rentaExenta,
      f.rebajaZonaExtrema,
      f.prestamoTresPorCiento,
      f.imponibleAnualSinActualizar,
      f.horasSemanalesDiciembre,
    ]
      .map(escaparCsv)
      .join(";"),
  );
  return [cab.map(escaparCsv).join(";"), ...lineas].join("\n");
}
