/**
 * OBRAPRO CHILE — Dominio de Trazabilidad de Precios Unitarios y Adicionales
 *
 * Modelo de datos canónico y funciones puras para auditoría append-only
 * de cambios en precios unitarios y adicionales de obra pactados con el mandante.
 *
 * Reglas de negocio:
 * 1. Cada cambio de precio queda registrado de forma inmutable (append-only) con
 *    su motivo y usuario responsable.
 * 2. El presupuesto vigente se calcula determinísticamente aplicando el historial
 *    sobre las partidas base.
 * 3. Los adicionales pactados solo computan al monto final de la obra cuando su
 *    estado es 'aprobado'.
 */

export interface HistorialPrecioItem {
  id?: string;
  partidaId: string;
  precioAnterior: number;
  precioNuevo: number;
  fecha: string; // ISO 8601 o YYYY-MM-DDTHH:mm:ss.sssZ
  usuarioId: string;
  motivo: string;
  respaldoUrl?: string;
}

export type EstadoAdicional = "solicitado" | "aprobado" | "rechazado";

/** Estados válidos en tiempo de ejecución (el tipo desaparece al compilar). */
export const ESTADOS_ADICIONAL: readonly EstadoAdicional[] = ["solicitado", "aprobado", "rechazado"];

export interface AdicionalObra {
  id?: string;
  numero: number;
  descripcion: string;
  montoNeto: number;
  fechaPactada: string; // ISO 8601 o YYYY-MM-DD
  estado: EstadoAdicional;
  actaPdfUrl?: string;
  aprobadoPor?: string;
}

export interface PartidaPresupuestoBase {
  id: string;
  codigo: string;
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  unidad?: string;
}

export interface ResumenPresupuestoVigente {
  partidas: (PartidaPresupuestoBase & { totalPartida: number; precioModificado: boolean })[];
  totalVigente: number;
  partidasModificadas: number;
}

export interface ResumenAdicionalesObra {
  totalBaseVigente: number;
  totalAdicionalesAprobados: number;
  totalFinalConAdicionales: number;
  adicionalesAprobadosCount: number;
  adicionalesPendientesCount: number;
  adicionalesRechazadosCount: number;
}

/**
 * Valida un registro de cambio de precio unitario.
 */
export function validarCambioPrecio(item: Omit<HistorialPrecioItem, "id">): {
  valido: boolean;
  error?: string;
} {
  if (!item.partidaId?.trim()) {
    return { valido: false, error: "El ID de la partida es requerido." };
  }
  if (!item.usuarioId?.trim()) {
    return { valido: false, error: "El usuario responsable es requerido." };
  }
  if (!item.motivo || item.motivo.trim().length < 5) {
    return {
      valido: false,
      error: "El motivo del cambio de precio debe tener al menos 5 caracteres.",
    };
  }
  if (typeof item.precioNuevo !== "number" || isNaN(item.precioNuevo) || item.precioNuevo < 0) {
    return { valido: false, error: "El nuevo precio unitario debe ser un número mayor o igual a cero." };
  }
  if (item.precioAnterior === item.precioNuevo) {
    return { valido: false, error: "El nuevo precio debe ser distinto al precio anterior." };
  }
  if (!item.fecha || isNaN(Date.parse(item.fecha))) {
    return { valido: false, error: "La fecha del cambio debe ser una fecha válida." };
  }
  return { valido: true };
}

/**
 * Valida la creación de un adicional de obra.
 */
export function validarAdicional(adicional: Omit<AdicionalObra, "id">): {
  valido: boolean;
  error?: string;
} {
  if (typeof adicional.numero !== "number" || adicional.numero <= 0) {
    return { valido: false, error: "El número de adicional debe ser un entero positivo." };
  }
  if (!adicional.descripcion || adicional.descripcion.trim().length < 5) {
    return { valido: false, error: "La descripción del adicional debe tener al menos 5 caracteres." };
  }
  if (typeof adicional.montoNeto !== "number" || isNaN(adicional.montoNeto) || adicional.montoNeto <= 0) {
    return { valido: false, error: "El monto neto del adicional debe ser mayor a cero." };
  }
  if (!adicional.fechaPactada || isNaN(Date.parse(adicional.fechaPactada))) {
    return { valido: false, error: "La fecha pactada del adicional debe ser válida." };
  }
  if (!["solicitado", "aprobado", "rechazado"].includes(adicional.estado)) {
    return { valido: false, error: "El estado del adicional debe ser solicitado, aprobado o rechazado." };
  }
  return { valido: true };
}

/**
 * Aplica determinísticamente el historial de precios sobre las partidas base de un presupuesto.
 * Si una partida tiene múltiples cambios, aplica el más reciente según su fecha.
 */
export function calcularPresupuestoVigente(
  partidasBase: PartidaPresupuestoBase[],
  historial: HistorialPrecioItem[],
): ResumenPresupuestoVigente {
  // Mapear historial ordenado por fecha ascendente para que el último cambio prevalezca
  const historialOrdenado = [...historial].sort(
    (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime(),
  );

  const ultimosPrecios = new Map<string, number>();
  for (const h of historialOrdenado) {
    ultimosPrecios.set(h.partidaId, h.precioNuevo);
  }

  let totalVigente = 0;
  let partidasModificadas = 0;

  const partidas = partidasBase.map((base) => {
    const tieneCambio = ultimosPrecios.has(base.id);
    const precioUnitario = tieneCambio ? ultimosPrecios.get(base.id)! : base.precioUnitario;
    const totalPartida = Math.round(base.cantidad * precioUnitario);
    totalVigente += totalPartida;

    if (tieneCambio && precioUnitario !== base.precioUnitario) {
      partidasModificadas++;
    }

    return {
      ...base,
      precioUnitario,
      totalPartida,
      precioModificado: tieneCambio && precioUnitario !== base.precioUnitario,
    };
  });

  return {
    partidas,
    totalVigente,
    partidasModificadas,
  };
}

/**
 * Calcula el impacto financiero de los adicionales sobre el presupuesto vigente.
 * Solo suma al total final los adicionales en estado 'aprobado'.
 */
export function calcularTotalConAdicionales(
  totalPresupuestoVigente: number,
  adicionales: AdicionalObra[],
): ResumenAdicionalesObra {
  let totalAdicionalesAprobados = 0;
  let adicionalesAprobadosCount = 0;
  let adicionalesPendientesCount = 0;
  let adicionalesRechazadosCount = 0;

  for (const ad of adicionales) {
    if (ad.estado === "aprobado") {
      totalAdicionalesAprobados += Math.round(ad.montoNeto);
      adicionalesAprobadosCount++;
    } else if (ad.estado === "solicitado") {
      adicionalesPendientesCount++;
    } else if (ad.estado === "rechazado") {
      adicionalesRechazadosCount++;
    }
  }

  return {
    totalBaseVigente: totalPresupuestoVigente,
    totalAdicionalesAprobados,
    totalFinalConAdicionales: totalPresupuestoVigente + totalAdicionalesAprobados,
    adicionalesAprobadosCount,
    adicionalesPendientesCount,
    adicionalesRechazadosCount,
  };
}

