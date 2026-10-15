/**
 * Lógica pura de las marcas de asistencia del portal (sin React, con tests).
 *
 * La pantalla no confía en la forma de lo que llega: `normalizarMarca` acepta
 * el `timestamp` como milisegundos, texto ISO o Timestamp de Firestore
 * serializado, y descarta la marca si no trae una hora válida. Así una fila
 * rota ya no tumba el Historial («RangeError: Invalid time value»).
 */
import { aFecha, claveDia } from "@/lib/portal/fechas";

export type TipoMarca = "entrada" | "inicio_colacion" | "fin_colacion" | "salida";

export interface MarcaVista {
  id: string;
  /** Clave del tipo tal como viene; puede ser desconocida. */
  tipo: string;
  /** Milisegundos desde 1970. */
  timestamp: number;
  /** Día calendario en Chile, `yyyy-mm-dd`. */
  dia: string;
  obra: string | null;
  /** Código corto de verificación (8 caracteres). */
  codigo: string | null;
  hash: string | null;
  offline: boolean;
  conGps: boolean;
}

export const ETIQUETA_MARCA: Record<TipoMarca, string> = {
  entrada: "Entrada",
  inicio_colacion: "Inicio de colación",
  fin_colacion: "Fin de colación",
  salida: "Salida",
};

export function etiquetaMarca(tipo: string): string {
  if ((tipo as TipoMarca) in ETIQUETA_MARCA) return ETIQUETA_MARCA[tipo as TipoMarca];
  const t = tipo.replace(/_/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Marca";
}

const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Los primeros 8 caracteres del hash en mayúsculas, o `null`. */
export function codigoDeHash(hash: unknown): string | null {
  const h = texto(hash);
  return h && h.length >= 8 ? h.slice(0, 8).toUpperCase() : null;
}

/** Muestra el código en dos mitades para leerlo en voz alta: `A1B2-C3D4`. */
export function codigoLegible(codigo: string | null | undefined): string {
  if (!codigo) return "Sin código";
  return codigo.length === 8 ? `${codigo.slice(0, 4)}-${codigo.slice(4)}` : codigo;
}

/** Convierte lo que devuelve la API en una marca segura de mostrar, o `null` si no tiene hora válida. */
export function normalizarMarca(crudo: unknown): MarcaVista | null {
  if (crudo === null || typeof crudo !== "object") return null;
  const o = crudo as Record<string, unknown>;
  const fecha = aFecha(o.timestamp) ?? aFecha(o._serverTimestamp);
  if (!fecha) return null;
  const dia = claveDia(fecha);
  if (!dia) return null;
  const hash = texto(o.hash);
  return {
    id: texto(o.id) ?? `${fecha.getTime()}-${texto(o.tipo) ?? "marca"}`,
    tipo: texto(o.tipo) ?? "",
    timestamp: fecha.getTime(),
    dia,
    obra: texto(o.obra),
    codigo: texto(o.codigo)?.toUpperCase() ?? codigoDeHash(hash),
    hash,
    offline: o.offline === true || o.metodo === "portal_offline" || (typeof o.timestampOffline === "number" && o.timestampOffline > 0),
    conGps: o.conGps === true || (o.geolocalizacion != null && o.geolocalizacion !== false),
  };
}

export function normalizarMarcas(crudas: unknown): MarcaVista[] {
  if (!Array.isArray(crudas)) return [];
  return crudas.map(normalizarMarca).filter((m): m is MarcaVista => m !== null);
}

export interface DiaDeMarcas {
  /** `yyyy-mm-dd` */
  dia: string;
  /** De la más temprana a la más tardía. */
  marcas: MarcaVista[];
}

/** Agrupa por día de Chile: días de más nuevo a más antiguo, y las marcas de cada día en orden de hora. */
export function agruparPorDia(marcas: MarcaVista[]): DiaDeMarcas[] {
  const porDia = new Map<string, MarcaVista[]>();
  for (const m of marcas) {
    const lista = porDia.get(m.dia);
    if (lista) lista.push(m);
    else porDia.set(m.dia, [m]);
  }
  return [...porDia.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dia, lista]) => ({ dia, marcas: [...lista].sort((a, b) => a.timestamp - b.timestamp) }));
}

const DIA_MS = 86_400_000;

/** `yyyy-mm-dd` → mediodía UTC de ese día calendario (no depende de la zona del teléfono). */
function mediodiaUTC(dia: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
  return Number.isFinite(t) ? t : null;
}

/** «Hoy», «Ayer» o el día de la semana y la fecha: «miércoles 14 de octubre de 2026». */
export function tituloDia(dia: string, hoy: string): string {
  if (dia === hoy) return "Hoy";
  const t = mediodiaUTC(dia);
  if (t === null) return "—";
  const tHoy = mediodiaUTC(hoy);
  if (tHoy !== null && Math.round((tHoy - t) / DIA_MS) === 1) return "Ayer";
  return new Intl.DateTimeFormat("es-CL", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(t));
}

/* ───────── Estado de hoy ───────── */

export interface EstadoHoy {
  entrada: MarcaVista | null;
  inicioColacion: MarcaVista | null;
  finColacion: MarcaVista | null;
  salida: MarcaVista | null;
  /** Lo que puede marcar ahora, la opción principal primero. Vacío si la jornada ya cerró. */
  opciones: TipoMarca[];
  /** `true` si ya marcó la salida. */
  cerrada: boolean;
}

/**
 * Qué lleva marcado el trabajador hoy y qué le toca marcar ahora. Se guía por
 * la última marca: entrada → colación o salida; inicio de colación → fin;
 * fin de colación → salida. Después de la salida no se ofrece nada.
 */
export function estadoDeHoy(marcas: MarcaVista[], hoy: string): EstadoHoy {
  const deHoy = marcas.filter((m) => m.dia === hoy).sort((a, b) => a.timestamp - b.timestamp);
  const ultima = (tipo: TipoMarca) => [...deHoy].reverse().find((m) => m.tipo === tipo) ?? null;
  const ultimaMarca = deHoy[deHoy.length - 1] ?? null;

  let opciones: TipoMarca[];
  switch (ultimaMarca?.tipo) {
    case undefined:
      opciones = ["entrada"];
      break;
    case "entrada":
      opciones = ["inicio_colacion", "salida"];
      break;
    case "inicio_colacion":
      opciones = ["fin_colacion"];
      break;
    case "fin_colacion":
      opciones = ["salida"];
      break;
    case "salida":
      opciones = [];
      break;
    default:
      // Un tipo que no conocemos: no adivinamos, dejamos las dos opciones seguras.
      opciones = ["entrada", "salida"];
  }

  return {
    entrada: ultima("entrada"),
    inicioColacion: ultima("inicio_colacion"),
    finColacion: ultima("fin_colacion"),
    salida: ultima("salida"),
    opciones,
    cerrada: ultimaMarca?.tipo === "salida",
  };
}
