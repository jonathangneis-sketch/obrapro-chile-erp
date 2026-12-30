/**
 * OBRAPRO CHILE — Creación de un Estado de Pago (EDP): reglas puras
 *
 * Fuente única de lo que antes vivía repartido entre `edpService.generarBorradorEDP`
 * (borrador desde el avance físico) y el modal de `EstadosPagoView` (monto
 * manual): bloqueo por EDP anterior sin aprobar, líneas de cobro del período,
 * respaldo de partes diarios, montos (siempre vía `calcularMontosEdp`) y
 * validación de la solicitud que llega desde el cliente.
 *
 * La usan la previsualización del navegador (`generarBorradorEDP`, solo
 * lectura) y la Server Action `crearEdpAction` (escritura, Admin SDK), así los
 * dos caminos dan el mismo total para los mismos datos.
 *
 * Sin Firebase ni React: se prueba sin infraestructura.
 */
import {
  calcularCierreFinanciero,
  valorizarAvance,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { sumarDiasISO } from "@/lib/utils/fechaChile";
import type { Partida } from "@/types/core";
import type { LineaEDP } from "@/types/edp";
import type { EstadoDePago } from "@/types/finanzas";
import { calcularMontosEdp } from "./calcularMontosEdp";
import { validarFechaDevolucion as esFechaCalendarioValida } from "./retencionesGarantia";

/** EDP listo para persistir (sin id ni marca de servidor). */
export type EdpNuevo = Omit<EstadoDePago, "id" | "_ts">;

// ── EDP anterior ────────────────────────────────────────────────────────────

/** Lo mínimo que se lee del EDP de mayor número para decidir el bloqueo y el corte. */
export interface EdpPrevioLectura {
  numeroEdp?: unknown;
  flujoEstado?: unknown;
  lineas?: unknown;
  fechaCorte?: unknown;
}

/**
 * ¿Hay que impedir un EDP nuevo porque el anterior sigue sin aprobar?
 * Devuelve el motivo (listo para mostrar) o null si se puede crear.
 *
 * Las cantidades se sellan como facturadas al APROBAR. Si el último EDP sigue
 * en borrador o enviado y cobra partidas (`lineas`), uno nuevo volvería a
 * cobrar el mismo avance. Un EDP manual pendiente (sin líneas) no bloquea.
 */
export function motivoBloqueoPorEdpAnterior(
  ultimo: EdpPrevioLectura | null | undefined,
): string | null {
  // Un EDP anulado no cobra nada: nunca bloquea al siguiente.
  if (!ultimo || ultimo.flujoEstado === "anulado") return null;
  const pendiente = ultimo.flujoEstado === "borrador" || ultimo.flujoEstado === "enviado";
  if (pendiente && Array.isArray(ultimo.lineas) && ultimo.lineas.length > 0) {
    return (
      `El estado de pago N° ${ultimo.numeroEdp} todavía no está aprobado por el mandante. ` +
      "Apruébalo, o usa «Anular» si se creó por error, antes de generar uno nuevo: si no, el mismo avance se cobraría dos veces."
    );
  }
  return null;
}

/**
 * Cuántos EDP (de mayor a menor número) se leen para encontrar el último
 * vigente. Los anulados se saltan; más de esta cantidad de anulados seguidos
 * no es un caso real.
 */
export const EDP_PREVIOS_A_LEER = 20;

/**
 * Último EDP vigente (no anulado) de una lista ordenada por `numeroEdp`
 * descendente, o null si no hay. Es el que decide el bloqueo y el corte del
 * período siguiente: un EDP anulado no cobró nada, así que su `fechaCorte` no
 * cierra ningún período. La NUMERACIÓN, en cambio, sigue contando los anulados
 * (sus números no se reutilizan).
 */
export function ultimoEdpVigente<T extends EdpPrevioLectura>(
  ordenadosDesc: readonly T[],
): T | null {
  return ordenadosDesc.find((e) => e.flujoEstado !== "anulado") ?? null;
}

/** `fechaCorte` (YYYY-MM-DD) del EDP anterior, o undefined si no hay o no es una fecha real. */
export function corteDelEdpAnterior(ultimo: EdpPrevioLectura | null | undefined): string | undefined {
  const corte = typeof ultimo?.fechaCorte === "string" ? ultimo.fechaCorte.slice(0, 10) : "";
  return esFechaCalendarioValida(corte) ? corte : undefined;
}

// ── Avance del período ──────────────────────────────────────────────────────

export interface AvanceDelPeriodo {
  lineas: LineaEDP[];
  /** Suma de las líneas (costo directo del período), antes de valorizar a precio. */
  montoTotalBruto: number;
  /** Cantidad × precio unitario de todo el presupuesto. */
  costoDirectoPresupuesto: number;
  /** Lo ejecutado acumulado (acotado a la cantidad presupuestada), a costo directo. */
  costoDirectoEjecutado: number;
  /**
   * Partidas ejecutadas por sobre la cantidad contratada. El exceso NO se
   * cobra: requiere un adicional aprobado (decisión del dueño, D07-03).
   */
  excesos: ExcesoContractual[];
}

export interface ExcesoContractual {
  partidaId: string;
  codigoPartida: string;
  descripcionPartida: string;
  /** Cantidad ejecutada acumulada por sobre la contratada. */
  cantidadExcedida: number;
  /** Monto a precio unitario que quedó sin cobrar. */
  montoSinCobrar: number;
}

/** Mensajes listos para mostrar, uno por partida excedida. */
export function advertenciasDeExceso(excesos: readonly ExcesoContractual[]): string[] {
  return excesos.map(
    (e) =>
      `La partida ${e.codigoPartida} (${e.descripcionPartida}) supera la cantidad contratada en ` +
      `${e.cantidadExcedida}: ese exceso ($${e.montoSinCobrar.toLocaleString("es-CL")}) no se cobra en este estado de pago. ` +
      "Tramita un adicional aprobado por el mandante para cobrarlo.",
  );
}

/**
 * Delta de cobro de cada partida: lo ejecutado menos lo ya facturado en EDP
 * aprobados. Cada línea se redondea al peso para que la suma cuadre con la
 * factura (que también lista las líneas redondeadas).
 */
export function calcularAvanceDelPeriodo(partidas: readonly Partida[]): AvanceDelPeriodo {
  const lineas: LineaEDP[] = [];
  let montoTotalBruto = 0;
  let costoDirectoPresupuesto = 0;
  let costoDirectoEjecutado = 0;
  const excesos: ExcesoContractual[] = [];

  for (const p of partidas) {
    costoDirectoPresupuesto += (Number(p.cantidad) || 0) * (Number(p.precioUnitario) || 0);

    const cantidadEjecutadaTotal = p.cantidadEjecutada || 0;
    costoDirectoEjecutado +=
      Math.min(cantidadEjecutadaTotal, Number(p.cantidad) || 0) * (Number(p.precioUnitario) || 0);
    const cantidadFacturadaHist = p.cantidadFacturada || 0;
    // Tope contractual: lo cobrable es el saldo por facturar del contrato; lo
    // que pasa de ahí se informa como exceso en vez de cobrarse en silencio.
    const cantidadContratada = Number(p.cantidad) || 0;
    const saldoContractual = Math.max(0, cantidadContratada - cantidadFacturadaHist);
    const cantidadEjecutadaPeriodoBruta = cantidadEjecutadaTotal - cantidadFacturadaHist;
    const cantidadExcedida = Math.max(0, cantidadEjecutadaPeriodoBruta - saldoContractual);
    const cantidadEjecutadaPeriodo = Math.min(cantidadEjecutadaPeriodoBruta, saldoContractual);
    if (cantidadExcedida > 0.0001) {
      excesos.push({
        partidaId: p.id,
        codigoPartida: p.codigo,
        descripcionPartida: p.descripcion,
        cantidadExcedida,
        montoSinCobrar: Math.round(cantidadExcedida * p.precioUnitario),
      });
    }

    // Tolerancia para flotantes
    if (cantidadEjecutadaPeriodo > 0.0001) {
      const montoCobrarPeriodo = Math.round(cantidadEjecutadaPeriodo * p.precioUnitario);
      montoTotalBruto += montoCobrarPeriodo;

      lineas.push({
        partidaId: p.id,
        codigoPartida: p.codigo,
        descripcionPartida: p.descripcion,
        unidad: (p.unidad as unknown as { codigo?: string })?.codigo || String(p.unidad),
        precioUnitario: p.precioUnitario,
        cantidadTotal: p.cantidad,
        cantidadEjecutadaAnterior: cantidadFacturadaHist,
        cantidadEjecutadaPeriodo,
        cantidadAcumulada: cantidadFacturadaHist + cantidadEjecutadaPeriodo,
        montoCobrarPeriodo,
        ...(cantidadExcedida > 0.0001 ? { cantidadExcedidaSinCobrar: cantidadExcedida } : {}),
      });
    }
  }

  return { lineas, montoTotalBruto, costoDirectoPresupuesto, costoDirectoEjecutado, excesos };
}

/** Parte diario tal como se lee de Firestore (`id` = fecha cuando el doc no la trae). */
export interface ParteDiarioLectura {
  id: string;
  fecha?: unknown;
  numero?: unknown;
  estado?: unknown;
  /** Avance cargado en el parte (`{ partidaId, cantidadHoy }[]`). */
  avance?: unknown;
}

/**
 * Fechas (YYYY-MM-DD, ascendentes) de los partes diarios del período que siguen
 * en BORRADOR (cualquier estado distinto de «cerrado») y ya traen avance.
 *
 * Por qué importa: el avance de un parte se suma a `cantidadEjecutada` de la
 * partida al GUARDARLO, no al cerrarlo; el EDP cobra `cantidadEjecutada`. Un
 * parte en borrador con avance ya está en el cobro aunque nadie lo haya revisado.
 * Un borrador sin avance (solo asistencia, clima) no cambia el cobro y se ignora.
 * Período: posterior al corte anterior (si hay) y hasta la fecha de corte.
 */
export function fechasPartesEnBorradorDelPeriodo(
  partes: readonly ParteDiarioLectura[],
  fechaCorte: string,
  ultimoCorte?: string,
): string[] {
  const fechas = new Set<string>();
  for (const p of partes) {
    if (p.estado === "cerrado") continue;
    const fecha = typeof p.fecha === "string" ? p.fecha : p.id;
    if (fecha > fechaCorte || (ultimoCorte && fecha <= ultimoCorte)) continue;
    const conAvance =
      Array.isArray(p.avance) &&
      p.avance.some((a) => Number((a as { cantidadHoy?: unknown } | null)?.cantidadHoy) > 0);
    if (conAvance) fechas.add(fecha);
  }
  return [...fechas].sort();
}

const fechaLegible = (iso: string) => iso.split("-").reverse().join("-");

/** Aviso en español simple con la cantidad y las fechas (máx. 5 a la vista). */
export function avisoPartesEnBorrador(fechas: readonly string[]): string {
  const visibles = fechas.slice(0, 5).map(fechaLegible);
  const resto = fechas.length - visibles.length;
  const lista = visibles.join(", ") + (resto > 0 ? ` y ${resto} más` : "");
  const n = fechas.length;
  return (
    `Hay ${n} ${n === 1 ? "parte diario" : "partes diarios"} del período sin cerrar (${lista}) ` +
    "con avance cargado. Ese avance ya se cobraría en este estado de pago aunque nadie lo haya revisado. " +
    "Ciérralos antes de emitirlo o confirma que quieres cobrarlo igual."
  );
}

/** El EDP se detuvo porque hay partes en borrador y falta la confirmación del usuario. */
export class PartesEnBorradorError extends Error {
  constructor(readonly fechas: readonly string[]) {
    super(avisoPartesEnBorrador(fechas));
    this.name = "PartesEnBorradorError";
  }
}

/**
 * Partes diarios CERRADOS que respaldan el avance del período: los posteriores
 * al corte anterior y hasta el corte actual. Los borradores nunca respaldan cobro.
 */
export function armarRespaldoPartes(
  partes: readonly ParteDiarioLectura[],
  fechaCorte: string,
  ultimoCorte?: string,
): NonNullable<EstadoDePago["respaldoPartesDiarios"]> {
  const referencias = partes
    .map((p) => ({
      fecha: typeof p.fecha === "string" ? p.fecha : p.id,
      numero: p.numero,
      estado: p.estado,
    }))
    .filter(
      (p): p is { fecha: string; numero: number; estado: string } =>
        p.estado === "cerrado" &&
        p.fecha <= fechaCorte &&
        (!ultimoCorte || p.fecha > ultimoCorte) &&
        Number.isInteger(p.numero),
    )
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(({ fecha, numero }) => ({ fecha, numero }));

  const desde = ultimoCorte ? sumarDiasISO(ultimoCorte, 1) : (referencias[0]?.fecha ?? fechaCorte);
  return { desde, hasta: fechaCorte, cantidad: referencias.length, referencias };
}

// ── Armado del EDP ──────────────────────────────────────────────────────────

export interface DatosEdpAvance {
  organizationId: string;
  projectId: string;
  numeroEdp: number;
  /** YYYY-MM-DD */
  fechaCorte: string;
  /** ISO con hora: el instante en que se emite el EDP. */
  fechaEmision: string;
  porcentajeRetencion: number;
  creadoPor: string;
  partidas: readonly Partida[];
  partesDiarios: readonly ParteDiarioLectura[];
  /** `fechaCorte` del EDP anterior (ver `corteDelEdpAnterior`). */
  ultimoCorte?: string;
  /**
   * Configuración económica vigente de la obra. Con ella el avance se cobra a
   * PRECIO (CD + indirectos + GG + imprevistos + utilidad). null: costo directo
   * y sin `valorizacion`.
   */
  config: ConfiguracionEconomica | null;
}

/**
 * EDP valorizado desde el avance físico: líneas por partida, respaldo de partes
 * diarios, valorización a precio y montos. Los montos salen SIEMPRE de los
 * datos de la obra; nada de lo que diga el cliente entra aquí.
 */
export function armarEdpDesdeAvance(d: DatosEdpAvance): EdpNuevo {
  const avance = calcularAvanceDelPeriodo(d.partidas);

  // Las líneas valen a costo directo (precio unitario del APU). El cobro al
  // mandante es a PRECIO: se agrega la parte proporcional del cierre.
  const valorizacion = d.config
    ? valorizarAvance(avance.montoTotalBruto, calcularCierreFinanciero(avance.costoDirectoPresupuesto, d.config))
    : undefined;
  const montoNeto = valorizacion?.neto ?? avance.montoTotalBruto;
  // IVA según la configuración de la obra (0 = exenta/no afecta, 19 = afecta),
  // igual que el cierre financiero; sin configuración se mantiene 19%.
  const afectaIva = d.config ? d.config.ivaPct > 0 : true;
  const montos = calcularMontosEdp(montoNeto, d.porcentajeRetencion, afectaIva);

  return {
    organizationId: d.organizationId,
    projectId: d.projectId,
    numeroEdp: d.numeroEdp,
    nombreCorto: `EDP N° ${d.numeroEdp}`,
    fechaCorte: d.fechaCorte,
    fechaEmision: d.fechaEmision,
    lineas: avance.lineas,
    respaldoPartesDiarios: armarRespaldoPartes(d.partesDiarios, d.fechaCorte, d.ultimoCorte),
    montoTotalBruto: avance.montoTotalBruto,
    ...(valorizacion ? { valorizacion } : {}),
    porcentajeAvanceAcumulado:
      avance.costoDirectoPresupuesto > 0
        ? Math.round((avance.costoDirectoEjecutado / avance.costoDirectoPresupuesto) * 1000) / 10
        : 0,
    montoNetoCobrado: montos.neto,
    montoIvaCobrado: montos.iva,
    montoTotalCobrado: montos.total,
    porcentajeRetencionGarantia: d.porcentajeRetencion,
    montoRetencionGarantia: montos.retencion,
    montoLiquidoAPagar: montos.liquido,
    facturado: false,
    estadoPago: "pendiente",
    flujoEstado: "borrador",
    creadoPor: d.creadoPor,
    origen: "avance",
  };
}

export interface DatosEdpManual {
  organizationId: string;
  projectId: string;
  numeroEdp: number;
  /** Vacío: se usa «EDP N° {numero}». */
  nombreCorto: string;
  fechaCorte: string;
  fechaEmision: string;
  porcentajeAvanceAcumulado: number;
  montoNetoCobrado: number;
  porcentajeRetencionGarantia: number;
  mandanteId: string;
  creadoPor: string;
}

/** EDP de monto manual (sin partidas): el neto es lo digitado, el resto se calcula. */
export function armarEdpManual(d: DatosEdpManual): EdpNuevo {
  const montos = calcularMontosEdp(d.montoNetoCobrado, d.porcentajeRetencionGarantia);
  return {
    organizationId: d.organizationId,
    projectId: d.projectId,
    numeroEdp: d.numeroEdp,
    nombreCorto: d.nombreCorto || `EDP N° ${d.numeroEdp}`,
    fechaCorte: d.fechaCorte,
    fechaEmision: d.fechaEmision,
    porcentajeAvanceAcumulado: d.porcentajeAvanceAcumulado,
    montoNetoCobrado: montos.neto,
    montoIvaCobrado: montos.iva,
    montoTotalCobrado: montos.total,
    porcentajeRetencionGarantia: d.porcentajeRetencionGarantia,
    montoRetencionGarantia: montos.retencion,
    montoLiquidoAPagar: montos.liquido,
    facturado: false,
    estadoPago: "pendiente",
    creadoPor: d.creadoPor,
    flujoEstado: "borrador",
    mandanteId: d.mandanteId,
    origen: "manual",
  };
}

// ── Solicitud del cliente ───────────────────────────────────────────────────

/**
 * Lo único que el cliente decide al crear un EDP. Montos de IVA, total,
 * retención y líquido, organización, autor, estado y líneas NO viajan: los
 * pone el servidor.
 */
export type EntradaCrearEdp =
  | {
      /** Valorizado desde el avance físico de las partidas. */
      origen: "avance";
      fechaCorte: string;
      porcentajeRetencionGarantia: number;
      /**
       * El usuario ya vio el aviso de partes diarios sin cerrar y quiere emitir
       * igual. Sin esto, el servidor se detiene si hay partes en borrador.
       */
      confirmarConBorradores?: boolean;
    }
  | {
      /** Monto neto digitado a mano, sin partidas. */
      origen: "manual";
      nombreCorto?: string;
      fechaCorte: string;
      fechaEmision: string;
      porcentajeAvanceAcumulado: number;
      montoNetoCobrado: number;
      porcentajeRetencionGarantia: number;
      mandanteId?: string;
    };

/** Solicitud ya validada y normalizada. */
export type SolicitudEdp =
  | { origen: "avance"; fechaCorte: string; porcentajeRetencionGarantia: number; confirmarConBorradores?: true }
  | {
      origen: "manual";
      nombreCorto: string;
      fechaCorte: string;
      fechaEmision: string;
      porcentajeAvanceAcumulado: number;
      montoNetoCobrado: number;
      porcentajeRetencionGarantia: number;
      mandanteId: string;
    };

/** Tope de cordura del neto de un EDP (CLP): evita valores absurdos, no limita obras reales. */
const MONTO_NETO_MAXIMO = 1_000_000_000_000;

function textoLimpio(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function fechaValida(v: unknown, mensaje: string): string {
  if (typeof v !== "string" || !esFechaCalendarioValida(v)) throw new Error(mensaje);
  return v;
}

function porcentajeValido(v: unknown, mensaje: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 100) throw new Error(mensaje);
  return v;
}

/**
 * Valida lo que llega del cliente y deja solo los campos conocidos (lista
 * blanca). Los mensajes están escritos para el usuario.
 */
export function validarSolicitudEdp(entrada: unknown): SolicitudEdp {
  if (typeof entrada !== "object" || entrada === null) {
    throw new Error("La solicitud del estado de pago no es válida.");
  }
  const e = entrada as Record<string, unknown>;
  if (e.origen !== "avance" && e.origen !== "manual") {
    throw new Error("Indica si el estado de pago se genera desde el avance o con un monto manual.");
  }

  const fechaCorte = fechaValida(e.fechaCorte, "Indica una fecha de corte válida.");
  const porcentajeRetencionGarantia = porcentajeValido(
    e.porcentajeRetencionGarantia,
    "La retención de garantía debe estar entre 0 y 100 %.",
  );
  if (e.origen === "avance") {
    return {
      origen: "avance",
      fechaCorte,
      porcentajeRetencionGarantia,
      ...(e.confirmarConBorradores === true ? { confirmarConBorradores: true as const } : {}),
    };
  }

  const fechaEmision = fechaValida(e.fechaEmision, "Indica una fecha de emisión válida.");
  const porcentajeAvanceAcumulado = porcentajeValido(
    e.porcentajeAvanceAcumulado,
    "El avance acumulado debe estar entre 0 y 100 %.",
  );
  const monto = e.montoNetoCobrado;
  if (typeof monto !== "number" || !Number.isFinite(monto) || monto <= 0) {
    throw new Error("El monto neto cobrado debe ser mayor que cero.");
  }
  if (monto > MONTO_NETO_MAXIMO) {
    throw new Error("El monto neto cobrado supera el máximo permitido.");
  }
  return {
    origen: "manual",
    nombreCorto: textoLimpio(e.nombreCorto, 120),
    fechaCorte,
    fechaEmision,
    porcentajeAvanceAcumulado,
    montoNetoCobrado: monto,
    porcentajeRetencionGarantia,
    mandanteId: textoLimpio(e.mandanteId, 120),
  };
}
