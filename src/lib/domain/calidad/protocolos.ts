/**
 * Protocolos de calidad: inspección de una partida antes de seguir.
 *
 * El estado se DERIVA de los puntos y de la aprobación; nunca se digita. Si
 * algún punto está no conforme, el protocolo es «Observado» aunque el documento
 * traiga una aprobación (dos equipos sin señal podrían cruzarse).
 */
import type { NuevaNC } from "./noConformidades";
import type { Errores } from "./hormigones";
import {
  esFechaISO,
  limpiar,
  lugarDelRegistro,
  opcional,
  type PartidaAsociada,
  type RegistroCalidadBase,
} from "./comun";

export const TIPOS_PROTOCOLO = [
  { id: "enfierradura", nombre: "Enfierradura" },
  { id: "moldaje", nombre: "Moldaje" },
  { id: "recepcion_partida", nombre: "Recepción de partida" },
  { id: "otro", nombre: "Otro" },
] as const;
export type TipoProtocolo = (typeof TIPOS_PROTOCOLO)[number]["id"];

export const RESULTADOS_PUNTO = [
  { id: "conforme", nombre: "Conforme" },
  { id: "no_conforme", nombre: "No conforme" },
  { id: "no_aplica", nombre: "No aplica" },
] as const;
export type ResultadoPunto = (typeof RESULTADOS_PUNTO)[number]["id"];

export interface PuntoProtocolo {
  id: string;
  texto: string;
  resultado?: ResultadoPunto;
  nota?: string;
}

export interface Protocolo extends RegistroCalidadBase {
  tipo: TipoProtocolo;
  /** Nombre propio; obligatorio cuando el tipo es «Otro». */
  nombre?: string;
  ubicacion: string;
  fecha: string; // YYYY-MM-DD
  puntos: PuntoProtocolo[];
  aprobadoPor?: string;
  aprobadoPorNombre?: string;
  aprobadoEn?: string; // ISO
}

export type DatosProtocolo = Pick<Protocolo, "tipo" | "nombre" | "ubicacion" | "fecha" | "puntos"> & PartidaAsociada;

export type FormProtocolo = PartidaAsociada & {
  tipo: TipoProtocolo | "";
  nombre: string;
  ubicacion: string;
  fecha: string;
  puntos: PuntoProtocolo[];
};

export const formProtocolo = (p?: Partial<Protocolo>): FormProtocolo => ({
  partidaId: p?.partidaId,
  partidaCodigo: p?.partidaCodigo,
  partidaNombre: p?.partidaNombre,
  tipo: p?.tipo ?? "",
  nombre: p?.nombre ?? "",
  ubicacion: p?.ubicacion ?? "",
  fecha: p?.fecha ?? "",
  puntos: p?.puntos ?? [],
});

/**
 * Puntos genéricos de EJEMPLO, sin medidas ni tolerancias: remiten siempre al
 * plano o a la especificación de la obra. El usuario los edita o borra.
 */
export const EJEMPLOS_PUNTOS: Readonly<Record<TipoProtocolo, readonly string[]>> = {
  enfierradura: [
    "Diámetros, cantidad y separación según plano",
    "Traslapos y anclajes según plano",
    "Separadores puestos y recubrimiento según especificación",
    "Amarras firmes",
    "Barras limpias, sin aceite ni óxido suelto",
  ],
  moldaje: [
    "Dimensiones y niveles según plano",
    "Aplomo y alineación revisados",
    "Alzaprimas y arriostramientos firmes",
    "Juntas cerradas, sin fugas de lechada",
    "Limpio y con desmoldante",
    "Pasadas e insertos en su lugar",
  ],
  recepcion_partida: [
    "Ejecutada según planos y especificaciones",
    "Medidas y niveles revisados",
    "Materiales corresponden a lo especificado",
    "Terminación sin daños a la vista",
    "Área limpia para la partida siguiente",
  ],
  otro: [],
};

export const nombreTipoProtocolo = (p: Pick<Protocolo, "tipo" | "nombre">): string => {
  const tipo = TIPOS_PROTOCOLO.find((t) => t.id === p.tipo)?.nombre ?? p.tipo;
  return p.nombre ? (p.tipo === "otro" ? p.nombre : `${tipo} · ${p.nombre}`) : tipo;
};

/** Copia solo los textos: resultados, notas y no conformidades no se heredan. */
export function copiarPuntos(textos: readonly string[], nuevoId: () => string): PuntoProtocolo[] {
  return textos.map((texto) => ({ id: nuevoId(), texto }));
}

export function validarProtocolo(
  f: FormProtocolo,
  { hoy, exigePartida }: { hoy: string; exigePartida: boolean },
): Errores<FormProtocolo> {
  const e: Errores<FormProtocolo> = {};
  if (!TIPOS_PROTOCOLO.some((t) => t.id === f.tipo)) e.tipo = "Elige el tipo.";
  if (f.tipo === "otro" && !limpiar(f.nombre)) e.nombre = "Escribe qué se inspecciona.";
  if (exigePartida && !f.partidaId) e.partidaId = "Elige la partida.";
  if (!limpiar(f.ubicacion)) e.ubicacion = "Indica el elemento o lugar.";
  if (!esFechaISO(f.fecha)) e.fecha = "Indica la fecha.";
  else if (f.fecha > hoy) e.fecha = "No puede ser una fecha futura.";
  if (f.puntos.length === 0) e.puntos = "Agrega al menos un punto a revisar.";
  else if (f.puntos.some((p) => !limpiar(p.texto))) e.puntos = "Hay un punto sin texto: escríbelo o quítalo.";
  return e;
}

export function datosProtocolo(f: FormProtocolo): DatosProtocolo {
  return {
    partidaId: opcional(f.partidaId),
    partidaCodigo: opcional(f.partidaCodigo),
    partidaNombre: opcional(f.partidaNombre),
    tipo: f.tipo || "otro",
    nombre: opcional(f.nombre),
    ubicacion: limpiar(f.ubicacion),
    fecha: f.fecha,
    puntos: f.puntos.map((p) => ({ id: p.id, texto: limpiar(p.texto), resultado: p.resultado, nota: opcional(p.nota) })),
  };
}

export type EstadoProtocolo = "Borrador" | "Observado" | "Aprobado";

export function estadoProtocolo(p: Pick<Protocolo, "puntos" | "aprobadoEn" | "aprobadoPor">): EstadoProtocolo {
  if (p.puntos.some((x) => x.resultado === "no_conforme")) return "Observado";
  return p.aprobadoEn && p.aprobadoPor && motivoNoAprobable(p.puntos) === null ? "Aprobado" : "Borrador";
}

/** Por qué todavía no se puede aprobar, o null si se puede. */
export function motivoNoAprobable(puntos: readonly PuntoProtocolo[]): string | null {
  if (puntos.length === 0) return "Agrega al menos un punto a revisar.";
  if (puntos.some((p) => p.resultado === "no_conforme")) return "Hay puntos no conformes: corrígelos antes de aprobar.";
  const faltan = puntos.filter((p) => p.resultado !== "conforme" && p.resultado !== "no_aplica").length;
  if (faltan > 0) return faltan === 1 ? "Falta revisar 1 punto." : `Faltan revisar ${faltan} puntos.`;
  return null;
}

const PESO: Record<EstadoProtocolo, number> = { Observado: 0, Borrador: 1, Aprobado: 2 };
/** Observados, luego borradores y al final aprobados; dentro de cada grupo, el más reciente primero. */
export function ordenarProtocolos(lista: readonly Protocolo[]): Protocolo[] {
  return [...lista].sort(
    (a, b) =>
      PESO[estadoProtocolo(a)] - PESO[estadoProtocolo(b)] ||
      b.fecha.localeCompare(a.fecha) ||
      b.creadoEn.localeCompare(a.creadoEn),
  );
}

export function ncDesdePunto(p: Pick<Protocolo, "tipo" | "nombre" | "ubicacion" | "fecha"> & PartidaAsociada, punto: PuntoProtocolo): Partial<NuevaNC> {
  return {
    fechaDeteccion: p.fecha,
    origen: "inspeccion",
    ubicacion: lugarDelRegistro(p),
    descripcion: `Protocolo ${nombreTipoProtocolo(p)}: punto no conforme «${punto.texto}».${punto.nota ? ` ${punto.nota}` : ""}`,
  };
}
