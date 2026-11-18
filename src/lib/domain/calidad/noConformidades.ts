/**
 * No Conformidades (NC) de obra — control de calidad.
 *
 * Flujo estándar de tratamiento (ISO 9001, cláusula 10.2): se registra el
 * hallazgo, se analiza la causa, se define la acción correctiva con responsable
 * y fecha, y se cierra solo después de verificar que la acción fue eficaz.
 *
 *   Abierta ──(acción correctiva definida)──▶ En revisión ──(eficacia verificada)──▶ Cerrada
 *      ▲                                          │
 *      └──────────(la acción no resolvió)─────────┘
 *
 * Los textos de estado («Abierta», «En revisión») son los mismos que ya cuentan
 * los indicadores de riesgo del panel (useRiesgosKPIs).
 *
 * Nada aquí trae valores por defecto inventados: origen, gravedad, responsable
 * y fechas los declara quien registra la NC.
 */

export const ESTADOS_NC = ["Abierta", "En revisión", "Cerrada"] as const;
export type EstadoNC = (typeof ESTADOS_NC)[number];

export const ORIGENES_NC = [
  { id: "inspeccion", nombre: "Inspección propia" },
  { id: "ito", nombre: "Observación de la ITO / mandante" },
  { id: "ensayo", nombre: "Ensayo de laboratorio" },
  { id: "recepcion_material", nombre: "Recepción de materiales" },
  { id: "auditoria", nombre: "Auditoría" },
  { id: "subcontrato", nombre: "Trabajo de subcontrato" },
  { id: "otro", nombre: "Otro" },
] as const;
export type OrigenNC = (typeof ORIGENES_NC)[number]["id"];

/** Gravedad: menor (no afecta la función) o mayor (afecta función, seguridad o requisito contractual). */
export const GRAVEDADES_NC = [
  { id: "menor", nombre: "Menor" },
  { id: "mayor", nombre: "Mayor" },
] as const;
export type GravedadNC = (typeof GRAVEDADES_NC)[number]["id"];

export interface NoConformidad {
  id: string;
  /** Correlativo legible por proyecto: NC-001, NC-002… */
  numero: string;
  proyectoId: string;
  organizationId?: string;
  estado: EstadoNC;
  fechaDeteccion: string; // YYYY-MM-DD
  descripcion: string;
  origen: OrigenNC;
  gravedad: GravedadNC;
  /** Partida o sector afectado (texto libre o código de partida). */
  ubicacion?: string;
  responsable: string;
  /** Fecha comprometida para implementar la acción correctiva. */
  fechaCompromiso: string; // YYYY-MM-DD
  causaRaiz?: string;
  accionCorrectiva?: string;
  verificacionEficacia?: string;
  fechaCierre?: string;
  cerradaPor?: string;
  creadoPor: string;
  creadoEn: string; // ISO
  actualizadoEn: string; // ISO
  /** Registro de cambios de estado (quién, cuándo, de qué a qué, por qué). */
  historial?: Array<{ fecha: string; uid: string; de: EstadoNC; a: EstadoNC; nota?: string }>;
}

export type NuevaNC = Pick<
  NoConformidad,
  "fechaDeteccion" | "descripcion" | "origen" | "gravedad" | "ubicacion" | "responsable" | "fechaCompromiso" | "causaRaiz"
>;

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
function esFecha(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const m = FECHA.exec(v);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}
const texto = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Errores de validación de una NC nueva, por campo. Vacío = válida. */
export function validarNuevaNC(nc: Partial<NuevaNC>): Partial<Record<keyof NuevaNC, string>> {
  const e: Partial<Record<keyof NuevaNC, string>> = {};
  if (texto(nc.descripcion).length < 10) e.descripcion = "Describe el hallazgo (al menos 10 caracteres).";
  if (!ORIGENES_NC.some((o) => o.id === nc.origen)) e.origen = "Indica el origen.";
  if (!GRAVEDADES_NC.some((g) => g.id === nc.gravedad)) e.gravedad = "Indica la gravedad.";
  if (!texto(nc.responsable)) e.responsable = "Indica el responsable de la acción.";
  if (!esFecha(nc.fechaDeteccion)) e.fechaDeteccion = "Fecha de detección inválida.";
  if (!esFecha(nc.fechaCompromiso)) e.fechaCompromiso = "Fecha de compromiso inválida.";
  else if (esFecha(nc.fechaDeteccion) && nc.fechaCompromiso < nc.fechaDeteccion)
    e.fechaCompromiso = "No puede ser anterior a la detección.";
  return e;
}

export const TRANSICIONES_NC: Readonly<Record<EstadoNC, readonly EstadoNC[]>> = {
  Abierta: ["En revisión"],
  "En revisión": ["Cerrada", "Abierta"],
  Cerrada: [],
};

/**
 * Valida un cambio de estado. Devuelve el motivo del rechazo o null si procede.
 * - A «En revisión» exige la acción correctiva (y la causa raíz si es mayor).
 * - A «Cerrada» exige la verificación de eficacia.
 * - Volver a «Abierta» exige explicar por qué la acción no resolvió.
 */
export function validarTransicionNC(
  nc: Pick<NoConformidad, "estado" | "gravedad" | "causaRaiz" | "accionCorrectiva" | "verificacionEficacia">,
  a: EstadoNC,
  nota?: string,
): string | null {
  if (!TRANSICIONES_NC[nc.estado]?.includes(a)) {
    return nc.estado === "Cerrada"
      ? "La no conformidad está cerrada. Si el problema reaparece, registra una nueva."
      : `No se puede pasar de «${nc.estado}» a «${a}».`;
  }
  if (a === "En revisión") {
    if (!texto(nc.accionCorrectiva)) return "Define la acción correctiva antes de enviarla a revisión.";
    if (nc.gravedad === "mayor" && !texto(nc.causaRaiz))
      return "Una no conformidad mayor requiere el análisis de causa raíz.";
  }
  if (a === "Cerrada" && !texto(nc.verificacionEficacia))
    return "Registra cómo se verificó que la acción fue eficaz antes de cerrar.";
  if (a === "Abierta" && !texto(nota)) return "Explica por qué la acción no resolvió la no conformidad.";
  return null;
}

/** Vencida: no cerrada y con la fecha de compromiso ya pasada. */
export function estaVencida(nc: Pick<NoConformidad, "estado" | "fechaCompromiso">, hoy: string): boolean {
  return nc.estado !== "Cerrada" && esFecha(nc.fechaCompromiso) && nc.fechaCompromiso < hoy;
}

export function resumirNC(lista: readonly NoConformidad[], hoy: string) {
  let abiertas = 0;
  let enRevision = 0;
  let cerradas = 0;
  let vencidas = 0;
  let mayoresAbiertas = 0;
  for (const nc of lista) {
    if (nc.estado === "Abierta") abiertas++;
    else if (nc.estado === "En revisión") enRevision++;
    else if (nc.estado === "Cerrada") cerradas++;
    if (estaVencida(nc, hoy)) vencidas++;
    if (nc.estado !== "Cerrada" && nc.gravedad === "mayor") mayoresAbiertas++;
  }
  return { total: lista.length, abiertas, enRevision, cerradas, vencidas, mayoresAbiertas };
}

/** NC-001, NC-002… (3 dígitos mínimo; crece si hace falta). */
export function formatearNumeroNC(n: number): string {
  return `NC-${String(Math.max(1, Math.trunc(n))).padStart(3, "0")}`;
}

/** Orden de la lista: primero las no cerradas (vencidas antes), luego por número descendente. */
export function ordenarNC(lista: readonly NoConformidad[], hoy: string): NoConformidad[] {
  const peso = (nc: NoConformidad) => (nc.estado === "Cerrada" ? 2 : estaVencida(nc, hoy) ? 0 : 1);
  return [...lista].sort((a, b) => peso(a) - peso(b) || (b.numero ?? "").localeCompare(a.numero ?? "", "es", { numeric: true }));
}

export const nombreOrigenNC = (id: string) => ORIGENES_NC.find((o) => o.id === id)?.nombre ?? id;
export const nombreGravedadNC = (id: string) => GRAVEDADES_NC.find((g) => g.id === id)?.nombre ?? id;
