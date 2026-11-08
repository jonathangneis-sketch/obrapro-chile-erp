/**
 * Admisibilidad y plan de trabajo de una postulación.
 *
 * Una oferta se pierde con más frecuencia por un documento faltante o vencido
 * que por precio. Este módulo convierte los requisitos de las bases en una
 * lista con estado, responsable y fecha, calcula qué falta y qué bloquea el
 * envío, y reparte el trabajo hacia atrás desde el cierre.
 *
 * No trae requisitos propios: salen del análisis de las bases o los escribe
 * el usuario.
 */

export type EstadoRequisito = "PENDIENTE" | "EN_CURSO" | "LISTO" | "NO_APLICA";
export type AreaRequisito = "ADMINISTRATIVA" | "TECNICA" | "ECONOMICA" | "LEGAL";

export interface Requisito {
  id: string;
  descripcion: string;
  area: AreaRequisito;
  /** Si falta, la oferta queda fuera. */
  excluyente: boolean;
  estado: EstadoRequisito;
  responsable?: string;
  /** Fecha (ISO, YYYY-MM-DD) en que el documento o cumplimiento deja de ser vigente. */
  venceEl?: string;
  /** Fecha comprometida para tenerlo listo (ISO, YYYY-MM-DD). */
  comprometidoPara?: string;
  /** Días de trabajo estimados. */
  esfuerzoDias?: number;
  /** Documento de la empresa (Empresa → Documentos) que respalda el requisito. */
  documentoEmpresaId?: string;
}

export type SituacionRequisito = "LISTO" | "NO_APLICA" | "VENCE_ANTES_DEL_CIERRE" | "ATRASADO" | "PENDIENTE";

export interface EvaluacionRequisito {
  requisito: Requisito;
  situacion: SituacionRequisito;
  /** Detalle legible. */
  detalle: string;
}

export interface Preparacion {
  items: EvaluacionRequisito[];
  total: number;
  listos: number;
  /** % de requisitos aplicables ya listos y vigentes al cierre. */
  avancePct: number;
  /** Excluyentes que no están listos o vencen antes del cierre. */
  bloqueantes: EvaluacionRequisito[];
  /** Puede enviarse sin dejar nada excluyente sin resolver. */
  puedeEnviar: boolean;
  diasParaCierre: number;
}

const DIA = 86_400_000;
const aMs = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).getTime();

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aMs(hasta) - aMs(desde)) / DIA);
}

export function evaluarPreparacion(requisitos: Requisito[], hoy: string, cierre: string): Preparacion {
  const items: EvaluacionRequisito[] = requisitos.map((r) => {
    if (r.estado === "NO_APLICA") return { requisito: r, situacion: "NO_APLICA", detalle: "No aplica." };
    if (r.venceEl && r.venceEl.slice(0, 10) < cierre.slice(0, 10))
      return {
        requisito: r,
        situacion: "VENCE_ANTES_DEL_CIERRE",
        detalle: `Vence el ${r.venceEl.slice(0, 10)}, antes del cierre (${cierre.slice(0, 10)}): hay que renovarlo.`,
      };
    if (r.estado === "LISTO") return { requisito: r, situacion: "LISTO", detalle: "Listo y vigente al cierre." };
    if (r.comprometidoPara && r.comprometidoPara.slice(0, 10) < hoy.slice(0, 10))
      return { requisito: r, situacion: "ATRASADO", detalle: `Comprometido para el ${r.comprometidoPara.slice(0, 10)} y sigue sin estar listo.` };
    return { requisito: r, situacion: "PENDIENTE", detalle: r.estado === "EN_CURSO" ? "En curso." : "Pendiente." };
  });
  const aplicables = items.filter((i) => i.situacion !== "NO_APLICA");
  const listos = aplicables.filter((i) => i.situacion === "LISTO").length;
  const bloqueantes = items.filter((i) => i.requisito.excluyente && i.situacion !== "LISTO" && i.situacion !== "NO_APLICA");
  return {
    items,
    total: aplicables.length,
    listos,
    avancePct: aplicables.length ? (listos / aplicables.length) * 100 : 100,
    bloqueantes,
    puedeEnviar: bloqueantes.length === 0,
    diasParaCierre: diasEntre(hoy, cierre),
  };
}

export interface TareaPlan {
  requisitoId: string;
  descripcion: string;
  responsable?: string;
  /** Último día para empezar sin atrasar el cierre. */
  empezarAntesDe: string;
  /** Día en que debe estar listo (un día antes del cierre, de margen para cargar). */
  terminarEl: string;
  esfuerzoDias: number;
  excluyente: boolean;
}

export interface PlanTrabajo {
  tareas: TareaPlan[];
  /** Requisitos que ya no caben antes del cierre con el esfuerzo estimado. */
  inalcanzables: TareaPlan[];
  /** Suma de días de trabajo pendientes por responsable. */
  cargaPorResponsable: Record<string, number>;
}

function sumarDias(iso: string, d: number): string {
  return new Date(aMs(iso) + d * DIA).toISOString().slice(0, 10);
}

/**
 * Reparte hacia atrás desde el cierre. Cada requisito pendiente debe estar
 * listo un día antes del cierre (margen para subirlo al portal); su inicio
 * máximo es esa fecha menos el esfuerzo. No sabe de días hábiles ni feriados:
 * son días corridos y la fecha de cierre es la de las bases.
 */
export function planDeTrabajo(requisitos: Requisito[], hoy: string, cierre: string, margenDias = 1): PlanTrabajo {
  const terminar = sumarDias(cierre.slice(0, 10), -margenDias);
  const pendientes = requisitos.filter((r) => r.estado === "PENDIENTE" || r.estado === "EN_CURSO");
  const tareas: TareaPlan[] = pendientes
    .map((r) => {
      const esf = Math.max(0, r.esfuerzoDias ?? 1);
      return {
        requisitoId: r.id, descripcion: r.descripcion, responsable: r.responsable,
        empezarAntesDe: sumarDias(terminar, -esf), terminarEl: terminar, esfuerzoDias: esf, excluyente: r.excluyente,
      };
    })
    .sort((a, b) => a.empezarAntesDe.localeCompare(b.empezarAntesDe) || Number(b.excluyente) - Number(a.excluyente));
  const inalcanzables = tareas.filter((t) => t.empezarAntesDe < hoy.slice(0, 10));
  const carga: Record<string, number> = {};
  for (const t of tareas) {
    const k = t.responsable ?? "Sin asignar";
    carga[k] = (carga[k] ?? 0) + t.esfuerzoDias;
  }
  return { tareas, inalcanzables, cargaPorResponsable: carga };
}
