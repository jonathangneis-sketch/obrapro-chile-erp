/**
 * Checklist de seguridad al inicio de la jornada.
 *
 * Qué es: una lista corta que el jefe de obra o el prevencionista recorre antes
 * de partir el día. Registra qué se verificó y qué no cumple. NO bloquea nada
 * (no impide cargar el parte diario ni la asistencia): avisa, deja la traza y
 * exige anotar la acción correctiva de lo que no cumple.
 *
 * Qué NO es: no reemplaza la matriz de peligros y riesgos de la obra, el
 * programa de trabajo seguro ni a la persona experta en prevención. Es una
 * lista de verificación de referencia; el marco vigente de gestión preventiva
 * es el D.S. N° 44 (2024; vigente desde 2025), que reemplazó a los D.S. 40 y 54.
 * No se cita articulado puntual: cada obra debe cotejar los ítems con su propia
 * matriz y con el prevencionista ("verificar").
 *
 * Función PURA: sin I/O.
 */

export type RespuestaChecklist = "cumple" | "no_cumple" | "no_aplica";

export interface ItemChecklistSeguridad {
  id: string;
  texto: string;
}

/** Ítems de referencia (genéricos de obra). Se ajustan por obra con el prevencionista. */
export const ITEMS_CHECKLIST_SEGURIDAD: readonly ItemChecklistSeguridad[] = [
  { id: "charla", texto: "Charla de inicio de jornada realizada y asistentes registrados" },
  { id: "epp", texto: "Todo el personal usa su EPP básico (casco, calzado, ropa de trabajo)" },
  { id: "altura", texto: "Trabajos en altura con sistema de protección contra caídas" },
  { id: "andamios", texto: "Andamios y escaleras en buen estado, estables y revisados" },
  { id: "excavaciones", texto: "Excavaciones y zanjas protegidas y señalizadas" },
  { id: "electrico", texto: "Instalación eléctrica provisoria protegida (tableros, cables, tierra)" },
  { id: "maquinaria", texto: "Maquinaria y equipos con operador autorizado y en condiciones" },
  { id: "senalizacion", texto: "Zonas de riesgo señalizadas y accesos despejados" },
  { id: "orden", texto: "Orden y aseo: vías de circulación y evacuación libres" },
  { id: "emergencia", texto: "Extintor y botiquín disponibles, en su lugar y vigentes" },
] as const;

export const LARGO_MIN_ACCION = 5;

export interface RespuestaItem {
  respuesta?: RespuestaChecklist;
  /** Acción correctiva o detalle. Se pide cuando el ítem no cumple. */
  accion?: string;
}

export type RespuestasChecklist = Record<string, RespuestaItem>;

export interface ResultadoChecklist {
  total: number;
  cumplen: number;
  noCumplen: { id: string; texto: string; accion: string }[];
  /** No cumple y sin acción anotada. */
  sinAccion: string[];
  /** Ítems sin responder. */
  sinResponder: string[];
  noAplican: number;
  completo: boolean;
  /** Hay al menos un ítem que no cumple. */
  hayAlerta: boolean;
  resumen: string;
}

/**
 * Evento que deja un ítem que no cumple. No envía nada: queda persistido en el
 * documento del checklist para que el panel de notificaciones —cuando exista—
 * pueda leerlo sin recalcular ni interpretar el formulario.
 */
export interface EventoChecklistSeguridad {
  tipo: "sso_checklist_no_cumple";
  itemId: string;
  texto: string;
  accion: string;
  fecha: string;
  responsableUid: string;
  responsableNombre: string;
  leido: boolean;
}

export function construirEventosChecklist(
  resultado: ResultadoChecklist,
  contexto: {
    fecha: string;
    responsableUid: string;
    responsableNombre: string;
  },
): EventoChecklistSeguridad[] {
  return resultado.noCumplen.map((item) => ({
    tipo: "sso_checklist_no_cumple",
    itemId: item.id,
    texto: item.texto.slice(0, 300),
    accion: item.accion.slice(0, 300),
    fecha: contexto.fecha,
    responsableUid: contexto.responsableUid,
    responsableNombre: contexto.responsableNombre.slice(0, 120),
    leido: false,
  }));
}

export function evaluarChecklistSeguridad(
  respuestas: RespuestasChecklist,
  items: readonly ItemChecklistSeguridad[] = ITEMS_CHECKLIST_SEGURIDAD,
): ResultadoChecklist {
  const noCumplen: ResultadoChecklist["noCumplen"] = [];
  const sinAccion: string[] = [];
  const sinResponder: string[] = [];
  let cumplen = 0;
  let noAplican = 0;

  for (const it of items) {
    const r = respuestas[it.id];
    if (!r?.respuesta) {
      sinResponder.push(it.texto);
      continue;
    }
    if (r.respuesta === "cumple") cumplen++;
    else if (r.respuesta === "no_aplica") noAplican++;
    else {
      const accion = (r.accion ?? "").trim();
      noCumplen.push({ id: it.id, texto: it.texto, accion });
      if (accion.length < LARGO_MIN_ACCION) sinAccion.push(it.texto);
    }
  }

  const completo = sinResponder.length === 0;
  const hayAlerta = noCumplen.length > 0;
  const resumen = hayAlerta
    ? `${noCumplen.length} ítem(s) no cumple(n)${sinAccion.length ? `; ${sinAccion.length} sin acción correctiva` : ""}`
    : completo
      ? "Sin observaciones"
      : `${sinResponder.length} ítem(s) sin revisar`;

  return {
    total: items.length,
    cumplen,
    noCumplen,
    sinAccion,
    sinResponder,
    noAplican,
    completo,
    hayAlerta,
    resumen,
  };
}

/** Deja solo ids conocidos y textos acotados antes de persistir. */
export function sanearRespuestas(
  respuestas: RespuestasChecklist,
  items: readonly ItemChecklistSeguridad[] = ITEMS_CHECKLIST_SEGURIDAD,
): RespuestasChecklist {
  const out: RespuestasChecklist = {};
  for (const it of items) {
    const r = respuestas[it.id];
    if (!r?.respuesta) continue;
    if (!["cumple", "no_cumple", "no_aplica"].includes(r.respuesta)) continue;
    out[it.id] = {
      respuesta: r.respuesta,
      ...(r.respuesta === "no_cumple" && r.accion?.trim() ? { accion: r.accion.trim().slice(0, 300) } : {}),
    };
  }
  return out;
}
