/**
 * Charlas de seguridad y AST (análisis seguro de trabajo) de una obra.
 *
 * Es un registro interno: guarda lo que declara quien lo llena. La asistencia NO
 * es una firma. Peligros y controles los escribe el usuario (o los trae de su
 * propia matriz IPER); aquí no se proponen textos ni se afirma cumplimiento.
 *
 * Funciones PURAS: sin I/O.
 */

/** Trabajador de la dotación: solo id y nombre, ningún otro dato personal. */
export interface PersonaDotacion {
  id: string;
  nombre: string;
}

/** Persona externa o de subcontrato, escrita a mano. */
export interface PersonaExterna {
  nombre: string;
  empresa: string;
}

export interface DatosCharla {
  fecha: string; // YYYY-MM-DD
  hora: string; // HH:mm
  tema: string;
  relator: string;
  duracionMin: number;
  contenido: string;
  partidaId: string | null;
  partidaNombre: string | null;
  asistentes: PersonaDotacion[];
  externos: PersonaExterna[];
  /** Dotación activa de la obra al registrar; null si no se pudo consultar. */
  dotacionTotal: number | null;
}

export interface CharlaSeguridad extends DatosCharla {
  id: string;
  proyectoId: string;
  organizationId: string;
  creadoPor: string;
  creadoEn: string;
  actualizadoEn: string;
  /** Solo en pantalla: el registro aún no llega al servidor. */
  pendiente?: boolean;
}

export interface PasoAst {
  paso: string;
  peligro: string;
  control: string;
}

export type EstadoAst = "borrador" | "cerrado";

export interface DatosAst {
  fecha: string;
  partidaId: string | null;
  partidaNombre: string | null;
  tarea: string;
  responsable: string;
  participantes: PersonaDotacion[];
  externos: PersonaExterna[];
  pasos: PasoAst[];
}

export interface Ast extends DatosAst {
  id: string;
  proyectoId: string;
  organizationId: string;
  estado: EstadoAst;
  cerradoPor: string | null;
  cerradoPorNombre: string | null;
  cerradoEn: string | null;
  creadoPor: string;
  creadoEn: string;
  actualizadoEn: string;
  pendiente?: boolean;
}

export const AST_VACIO: Omit<DatosAst, "fecha"> = {
  partidaId: null,
  partidaNombre: null,
  tarea: "",
  responsable: "",
  participantes: [],
  externos: [],
  pasos: [{ paso: "", peligro: "", control: "" }],
};

function esFecha(v: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.toISOString().slice(0, 10) === v;
}

const pasoVacio = (p: PasoAst) => !p.paso.trim() && !p.peligro.trim() && !p.control.trim();

function limpiarExternos(lista: readonly PersonaExterna[]): PersonaExterna[] {
  return lista
    .map((e) => ({ nombre: e.nombre.trim().slice(0, 120), empresa: e.empresa.trim().slice(0, 120) }))
    .filter((e) => e.nombre || e.empresa);
}

/**
 * Las fichas importadas por planilla usan el RUT como id. Estos registros los lee
 * toda la obra, así que ese id se cambia por el nombre («Ana Soto (2)» si se repite).
 */
export function personasSinRut(lista: readonly PersonaDotacion[]): PersonaDotacion[] {
  const usados = new Map<string, number>();
  return lista.map((p) => {
    if (!/^[\d.]{7,10}-?[\dkK]$/.test(p.id.trim())) return p;
    const base = p.nombre.trim() || "Sin nombre";
    const n = (usados.get(base) ?? 0) + 1;
    usados.set(base, n);
    const nombre = n > 1 ? `${base} (${n})` : base;
    return { id: `nombre:${nombre}`, nombre };
  });
}

/** Copia solo id y nombre: si la ficha trae más datos, no se guardan. */
function limpiarDotacion(lista: readonly PersonaDotacion[]): PersonaDotacion[] {
  const vistos = new Set<string>();
  return personasSinRut(lista)
    .filter((p) => p.id && !vistos.has(p.id) && Boolean(vistos.add(p.id)))
    .map((p) => ({ id: p.id, nombre: p.nombre.trim().slice(0, 200) }));
}

export function limpiarCharla(d: DatosCharla): DatosCharla {
  return {
    fecha: d.fecha,
    hora: d.hora,
    tema: d.tema.trim().slice(0, 200),
    relator: d.relator.trim().slice(0, 120),
    duracionMin: d.duracionMin,
    contenido: d.contenido.trim().slice(0, 2000),
    partidaId: d.partidaId,
    partidaNombre: d.partidaNombre,
    asistentes: limpiarDotacion(d.asistentes),
    externos: limpiarExternos(d.externos),
    dotacionTotal: d.dotacionTotal,
  };
}

export function limpiarAst(d: DatosAst): DatosAst {
  return {
    fecha: d.fecha,
    partidaId: d.partidaId,
    partidaNombre: d.partidaNombre,
    tarea: d.tarea.trim().slice(0, 300),
    responsable: d.responsable.trim().slice(0, 120),
    participantes: limpiarDotacion(d.participantes),
    externos: limpiarExternos(d.externos),
    pasos: d.pasos
      .filter((p) => !pasoVacio(p))
      .map((p) => ({
        paso: p.paso.trim().slice(0, 500),
        peligro: p.peligro.trim().slice(0, 500),
        control: p.control.trim().slice(0, 1000),
      })),
  };
}

/** Primer problema de la charla, o null si se puede guardar. */
export function validarCharla(d: DatosCharla, hoyISO: string): string | null {
  if (!esFecha(d.fecha)) return "Indica la fecha de la charla.";
  if (d.fecha > hoyISO) return "La charla no puede tener una fecha futura.";
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.hora)) return "Indica la hora de la charla.";
  if (!d.tema.trim()) return "Escribe el tema de la charla.";
  if (!d.relator.trim()) return "Indica quién dio la charla.";
  if (!Number.isInteger(d.duracionMin) || d.duracionMin <= 0 || d.duracionMin > 1440)
    return "Indica la duración en minutos.";
  if (limpiarExternos(d.externos).some((e) => !e.nombre)) return "Falta el nombre de un asistente externo.";
  if (d.asistentes.length + limpiarExternos(d.externos).length === 0) return "Marca al menos un asistente.";
  return null;
}

/** Un borrador puede quedar a medias; para cerrar se exige completo. */
export function validarAst(d: DatosAst, cerrar: boolean): string | null {
  if (!esFecha(d.fecha)) return "Indica la fecha del AST.";
  if (!d.tarea.trim()) return "Escribe la tarea a realizar.";
  if (limpiarExternos(d.externos).some((e) => !e.nombre)) return "Falta el nombre de un participante externo.";
  if (!cerrar) return null;
  if (!d.responsable.trim()) return "Indica el responsable antes de cerrar.";
  if (d.participantes.length + limpiarExternos(d.externos).length === 0)
    return "Marca al menos un participante antes de cerrar.";
  const pasos = d.pasos.filter((p) => !pasoVacio(p));
  if (pasos.length === 0) return "Agrega al menos un paso antes de cerrar.";
  if (pasos.some((p) => !p.paso.trim() || !p.peligro.trim() || !p.control.trim()))
    return "Completa paso, peligro y control en cada fila antes de cerrar.";
  return null;
}

/** Cuántos de la dotación faltaron; null si no se conoce la dotación de ese día. */
export function faltaronDeDotacion(
  c: Pick<DatosCharla, "asistentes" | "dotacionTotal">,
): number | null {
  return c.dotacionTotal === null ? null : Math.max(0, c.dotacionTotal - c.asistentes.length);
}

/** Pasa a paso de AST un riesgo que el usuario ya escribió en la matriz IPER. */
export function pasoDesdeIper(i: {
  tarea: string;
  peligro: string;
  riesgo: string;
  medidasControl: string;
}): PasoAst {
  return {
    paso: i.tarea.trim(),
    peligro: [i.peligro, i.riesgo].map((t) => t.trim()).filter(Boolean).join(" · "),
    control: i.medidasControl.trim(),
  };
}

/** Agrega un paso sin duplicarlo y sin dejar delante la fila vacía inicial. */
export function agregarPaso(pasos: readonly PasoAst[], nuevo: PasoAst): PasoAst[] {
  const escritos = pasos.filter((p) => !pasoVacio(p));
  const repetido = escritos.some(
    (p) => p.paso === nuevo.paso && p.peligro === nuevo.peligro && p.control === nuevo.control,
  );
  return repetido ? [...pasos] : [...escritos, nuevo];
}

/**
 * Copia un AST a otro día como borrador. NO copia participantes: quién estuvo
 * es un hecho de cada día y se vuelve a marcar.
 */
export function copiarAst(ast: DatosAst, fechaISO: string): DatosAst {
  return {
    fecha: fechaISO,
    partidaId: ast.partidaId,
    partidaNombre: ast.partidaNombre,
    tarea: ast.tarea,
    responsable: ast.responsable,
    participantes: [],
    externos: [],
    pasos: ast.pasos.map((p) => ({ ...p })),
  };
}

/** Lo más reciente primero. */
export function ordenarPorFecha<T extends { fecha: string; creadoEn: string }>(lista: readonly T[]): T[] {
  return [...lista].sort(
    (a, b) => b.fecha.localeCompare(a.fecha) || b.creadoEn.localeCompare(a.creadoEn),
  );
}

/** «12 de la dotación y 1 externo». */
export function contarAsistentes(c: Pick<DatosCharla, "asistentes" | "externos">): string {
  const n = c.externos.length;
  return `${c.asistentes.length} de la dotación y ${n} ${n === 1 ? "externo" : "externos"}`;
}

/** Textos para el parte diario a partir de las charlas registradas ese día. */
export function textoCharlasParaParte(
  charlas: readonly Pick<
    CharlaSeguridad,
    "hora" | "tema" | "relator" | "duracionMin" | "asistentes" | "externos"
  >[],
): { charla: string; asistentes: string } {
  const orden = [...charlas].sort((a, b) => a.hora.localeCompare(b.hora));
  return {
    charla: orden
      .map((c) => `${c.hora} ${c.tema} (relator: ${c.relator}, ${c.duracionMin} min)`)
      .join("; ")
      .slice(0, 5000),
    asistentes: orden
      .map(contarAsistentes)
      .join("; ")
      .slice(0, 5000),
  };
}

export interface ResumenPrevencion {
  charlaHoy: boolean;
  astAbiertos: number;
}

/** Resumen de prevención de la obra: ¿hubo charla hoy? ¿cuántos AST siguen sin cerrar? */
export function resumenPrevencion(
  charlas: readonly Pick<CharlaSeguridad, "fecha">[],
  ast: readonly Pick<Ast, "estado">[],
  hoyISO: string,
): ResumenPrevencion {
  return {
    charlaHoy: charlas.some((c) => c.fecha === hoyISO),
    astAbiertos: ast.filter((a) => a.estado !== "cerrado").length,
  };
}
