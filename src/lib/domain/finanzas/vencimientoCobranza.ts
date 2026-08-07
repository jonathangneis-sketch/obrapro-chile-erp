/**
 * Vencimiento y mora de cuentas por cobrar — Ley 21.131 (pago a 30 días)
 *
 * ── Por qué existe (07-ago-2026) ──────────────────────────────────────────────
 * La CChC identifica los atrasos e incumplimientos de pago a constructoras como
 * uno de los principales riesgos del sector, y las cifras acompañan: más de 240
 * constructoras quebraron en Chile desde 2021. Una constructora rara vez muere
 * por falta de obras — muere porque le pagan tarde.
 *
 * Por eso el número "cuánto me deben y hace cuántos días" no es un KPI
 * decorativo: es el indicador del que depende sobrevivir. Y tiene que ser
 * exacto, porque sobre él se decide si se sigue comprando material o se frena.
 *
 * ── El bug que corrige ────────────────────────────────────────────────────────
 * `finanzas/cxc/page.tsx` calculaba las vencidas así:
 *     pendientes.filter((f) => f.fecha && new Date(f.fecha) < new Date())
 * tratando `fecha` como fecha de vencimiento para TODAS las filas. Pero esa
 * columna se llena distinto según el origen:
 *   - Facturas   → `f.fechaVencimiento`  (correcto, es un vencimiento)
 *   - EDP de obra → `data.fechaEmisionCxC` (¡es la fecha de EMISIÓN!)
 * Resultado: toda cuenta por cobrar originada en un Estado de Pago aparecía
 * como vencida al día siguiente de crearse. El KPI "Vencidas" quedaba inflado
 * y, por tanto, inservible — que es peor que no tenerlo, porque se deja de
 * mirar.
 *
 * ── Marco legal ───────────────────────────────────────────────────────────────
 * Ley 21.131 establece el pago a 30 días; Ley 21.217 restringe además pactar
 * plazos mayores entre grandes compradores y proveedores menores. El plazo
 * corre desde la recepción de la factura, siempre que exista recepción
 * conforme, y desde el primer día de mora se devengan intereses.
 */

/** Plazo legal supletorio de pago en días corridos (Ley 21.131). */
export const PLAZO_LEGAL_PAGO_DIAS = 30;

export type SeveridadCobranza = "vigente" | "por_vencer" | "vencida" | "critica";

export interface EstadoCobranza {
  /** Fecha límite de pago en ISO (yyyy-mm-dd). */
  fechaVencimiento: string;
  /** Días transcurridos desde el vencimiento. 0 o negativo si aún no vence. */
  diasMora: number;
  /** Días que faltan para vencer. 0 o negativo si ya venció. */
  diasParaVencer: number;
  vencida: boolean;
  severidad: SeveridadCobranza;
}

/** Normaliza a medianoche para comparar por día, no por hora. */
function aDia(fecha: Date): Date {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

/**
 * Parsea una fecha respetando el huso horario LOCAL.
 *
 * ⚠ `new Date("2026-06-01")` es un caso especial de JavaScript: una cadena
 * ISO sin hora se interpreta como UTC, no como hora local. En Chile (UTC-3/-4)
 * eso equivale al 31-may a las 20:00, así que `getDate()` devuelve el día
 * ANTERIOR. En un cálculo de vencimientos y días de mora ese corrimiento de un
 * día es inaceptable: cambia si una factura está en mora y por cuánto.
 *
 * Por eso las cadenas `yyyy-mm-dd` se descomponen a mano y se construyen con
 * el constructor de componentes, que sí es local.
 */
function parsearFecha(valor: string | Date): Date | null {
  if (valor instanceof Date)
    return Number.isNaN(valor.getTime()) ? null : valor;
  if (!valor) return null;

  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (soloFecha) {
    const [, y, m, d] = soloFecha;
    return new Date(Number(y), Number(m) - 1, Number(d));
  }

  const parsed = new Date(valor);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Formatea como `yyyy-mm-dd` en hora local (no usar toISOString: es UTC). */
function aISOLocal(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function diasEntre(desde: Date, hasta: Date): number {
  const MS_DIA = 86_400_000;
  return Math.round((aDia(hasta).getTime() - aDia(desde).getTime()) / MS_DIA);
}

/**
 * Calcula la fecha de vencimiento a partir de la emisión y un plazo pactado.
 *
 * @param fechaEmision ISO o Date de emisión del documento.
 * @param plazoDias    Plazo pactado. Por defecto el legal de 30 días corridos.
 * @returns ISO (yyyy-mm-dd), o null si la fecha de emisión es inválida.
 */
export function calcularFechaVencimiento(
  fechaEmision: string | Date,
  plazoDias: number = PLAZO_LEGAL_PAGO_DIAS,
): string | null {
  const emision = parsearFecha(fechaEmision);
  if (!emision) return null;

  const vencimiento = new Date(emision);
  vencimiento.setDate(vencimiento.getDate() + plazoDias);
  return aISOLocal(vencimiento);
}

/**
 * Estado de cobranza de un documento a una fecha dada.
 *
 * Severidad:
 *   - `vigente`     → faltan más de 7 días
 *   - `por_vencer`  → vence dentro de 7 días
 *   - `vencida`     → en mora hasta 30 días
 *   - `critica`     → más de 30 días de mora (el doble del plazo legal)
 *
 * @param fechaVencimiento ISO o Date del vencimiento.
 * @param hoy              Fecha de referencia (inyectable para tests).
 */
export function calcularEstadoCobranza(
  fechaVencimiento: string | Date,
  hoy: Date = new Date(),
): EstadoCobranza | null {
  const vence = parsearFecha(fechaVencimiento);
  if (!vence) return null;

  const diasMora = diasEntre(vence, hoy);
  const vencida = diasMora > 0;

  let severidad: SeveridadCobranza;
  if (!vencida) severidad = diasMora >= -7 ? "por_vencer" : "vigente";
  else severidad = diasMora > PLAZO_LEGAL_PAGO_DIAS ? "critica" : "vencida";

  return {
    fechaVencimiento: aISOLocal(vence),
    diasMora: vencida ? diasMora : 0,
    diasParaVencer: vencida ? 0 : -diasMora,
    vencida,
    severidad,
  };
}

export interface FilaCobrable {
  monto: number;
  cobrado: boolean;
  /** Vencimiento explícito (facturas). Tiene prioridad si está presente. */
  fechaVencimiento?: string;
  /** Emisión (EDP). Se le suma el plazo cuando no hay vencimiento explícito. */
  fechaEmision?: string;
}

export interface ResumenCobranza {
  totalPorCobrar: number;
  cantidadPendiente: number;
  /** Documentos efectivamente en mora (no simplemente con fecha pasada). */
  cantidadVencida: number;
  /** Monto en mora — la cifra que define si la empresa puede seguir operando. */
  montoVencido: number;
  /** Mora del documento más atrasado, en días. */
  diasMoraMaximo: number;
}

/**
 * Resumen de cobranza sobre un conjunto de documentos.
 *
 * Resuelve el vencimiento por documento: usa `fechaVencimiento` cuando existe
 * y, si no, deriva emisión + plazo legal. Esa distinción es justamente la que
 * faltaba y producía el conteo inflado de vencidas.
 */
export function calcularResumenCobranza(
  filas: FilaCobrable[],
  hoy: Date = new Date(),
  plazoDias: number = PLAZO_LEGAL_PAGO_DIAS,
): ResumenCobranza {
  const pendientes = filas.filter((f) => !f.cobrado);

  let montoVencido = 0;
  let cantidadVencida = 0;
  let diasMoraMaximo = 0;

  for (const f of pendientes) {
    const vencimiento =
      f.fechaVencimiento ??
      (f.fechaEmision
        ? (calcularFechaVencimiento(f.fechaEmision, plazoDias) ?? undefined)
        : undefined);
    if (!vencimiento) continue;

    const estado = calcularEstadoCobranza(vencimiento, hoy);
    if (estado?.vencida) {
      cantidadVencida++;
      montoVencido += f.monto;
      if (estado.diasMora > diasMoraMaximo) diasMoraMaximo = estado.diasMora;
    }
  }

  return {
    totalPorCobrar: pendientes.reduce((s, f) => s + f.monto, 0),
    cantidadPendiente: pendientes.length,
    cantidadVencida,
    montoVencido,
    diasMoraMaximo,
  };
}
