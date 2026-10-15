/**
 * Lógica pura de Solicitudes: vacaciones, licencias y permisos (sin React, con tests).
 * Todo lo que llega de la API se normaliza acá para que la pantalla no dependa
 * de mayúsculas, de que falte una fecha o de que una fecha venga mal.
 */
import { aFecha, claveDia } from "@/lib/portal/fechas";
import type { TonoEstado } from "@/components/portal/ui";

const texto = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const numero = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
/** Día calendario `yyyy-mm-dd` si el valor sirve como fecha; `null` si no. */
function dia(v: unknown): string | null {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v.trim())) return v.trim().slice(0, 10);
  return claveDia(v);
}

/* ───────── Solicitudes de vacaciones ───────── */

export interface SolicitudVista {
  id: string;
  tipo: string;
  fechaInicio: string | null;
  fechaFin: string | null;
  dias: number | null;
  /** En minúscula: `pendiente`, `aprobado`, `rechazado` u otro. */
  estado: string;
  creadoEn: string | null;
}

export function normalizarSolicitud(crudo: unknown): SolicitudVista | null {
  if (crudo === null || typeof crudo !== "object") return null;
  const o = crudo as Record<string, unknown>;
  const id = texto(o.id);
  if (!id) return null;
  return {
    id,
    tipo: texto(o.tipo) ?? "Vacaciones",
    fechaInicio: dia(o.fechaInicio),
    fechaFin: dia(o.fechaFin),
    dias: numero(o.dias) ?? (texto(o.dias) !== null && Number.isFinite(Number(o.dias)) ? Number(o.dias) : null),
    estado: (texto(o.estado) ?? "pendiente").toLowerCase(),
    creadoEn: aFecha(o.creadoEn)?.toISOString() ?? null,
  };
}

export function normalizarSolicitudes(crudas: unknown): SolicitudVista[] {
  if (!Array.isArray(crudas)) return [];
  return crudas.map(normalizarSolicitud).filter((s): s is SolicitudVista => s !== null);
}

export interface EstadoVisible {
  tono: TonoEstado;
  texto: string;
  /** Una frase para explicar qué sigue. */
  ayuda: string;
}

export function estadoDeSolicitud(estado: string): EstadoVisible {
  switch (estado.toLowerCase()) {
    case "aprobado":
    case "aprobada":
      return { tono: "ok", texto: "Aprobada", ayuda: "Tu empresa aprobó estos días." };
    case "rechazado":
    case "rechazada":
      return { tono: "alerta", texto: "Rechazada", ayuda: "Tu empresa no la aprobó. Habla con tu jefatura o con Recursos Humanos si tienes dudas." };
    case "pendiente":
      return { tono: "pendiente", texto: "En revisión", ayuda: "Tu empresa todavía no responde." };
    default: {
      const t = estado.trim();
      return { tono: "neutro", texto: t ? t.charAt(0).toUpperCase() + t.slice(1) : "Sin estado", ayuda: "" };
    }
  }
}

export interface SaldoVista {
  disponibles: number;
  devengados: number | null;
  usados: number | null;
  advertencia: string | null;
}

/** El saldo de la API; `null` si la empresa no tiene registrada la fecha de ingreso («No registrado»). */
export function normalizarSaldo(crudo: { diasDisponibles?: unknown; saldo?: unknown }): SaldoVista | null {
  const s = crudo.saldo && typeof crudo.saldo === "object" ? (crudo.saldo as Record<string, unknown>) : null;
  const disponibles = numero(crudo.diasDisponibles) ?? numero(s?.disponibles);
  if (disponibles === null) return null;
  return {
    disponibles,
    devengados: numero(s?.devengados),
    usados: numero(s?.usados),
    advertencia: texto(s?.advertencia),
  };
}

/* ───────── Licencias y permisos ───────── */

export interface AusenciaVista {
  id: string;
  etiqueta: string;
  categoria: "licencia" | "permiso";
  baseLegal: string | null;
  efecto: "subsidio" | "pagado" | "descuento" | null;
  fechaInicio: string | null;
  fechaFin: string | null;
  dias: number | null;
  computo: "corridos" | "habiles" | null;
  folioLicencia: string | null;
  tipoLicenciaEtiqueta: string | null;
}

export function normalizarAusencia(crudo: unknown): AusenciaVista | null {
  if (crudo === null || typeof crudo !== "object") return null;
  const o = crudo as Record<string, unknown>;
  const id = texto(o.id);
  if (!id) return null;
  const efecto = o.efecto === "subsidio" || o.efecto === "pagado" || o.efecto === "descuento" ? o.efecto : null;
  const tipo = texto(o.tipo) ?? "";
  return {
    id,
    etiqueta: texto(o.etiqueta) ?? "Ausencia",
    categoria: o.categoria === "licencia" || tipo === "licencia_medica" ? "licencia" : "permiso",
    baseLegal: texto(o.baseLegal),
    efecto,
    fechaInicio: dia(o.fechaInicio),
    fechaFin: dia(o.fechaFin),
    dias: numero(o.dias),
    computo: o.computo === "corridos" || o.computo === "habiles" ? o.computo : null,
    folioLicencia: texto(o.folioLicencia),
    tipoLicenciaEtiqueta: texto(o.tipoLicenciaEtiqueta),
  };
}

export function normalizarAusencias(crudas: unknown): AusenciaVista[] {
  if (!Array.isArray(crudas)) return [];
  return crudas.map(normalizarAusencia).filter((a): a is AusenciaVista => a !== null);
}

export type MomentoAusencia = "en_curso" | "proxima" | "terminada" | "sin_fechas";

/** Compara los días calendario (`yyyy-mm-dd`, se ordenan como texto) contra el día de hoy. */
export function momentoDeAusencia(a: Pick<AusenciaVista, "fechaInicio" | "fechaFin">, hoy: string): MomentoAusencia {
  if (!a.fechaInicio) return "sin_fechas";
  const fin = a.fechaFin ?? a.fechaInicio;
  if (hoy < a.fechaInicio) return "proxima";
  if (hoy > fin) return "terminada";
  return "en_curso";
}

export const ETIQUETA_MOMENTO: Record<MomentoAusencia, string> = {
  en_curso: "En curso",
  proxima: "Próxima",
  terminada: "Terminada",
  sin_fechas: "Sin fechas",
};

/** Quién paga esos días, en palabras del trabajador. */
export function textoEfecto(efecto: AusenciaVista["efecto"]): string | null {
  switch (efecto) {
    case "subsidio":
      return "Los días de licencia no los paga tu empresa: los paga tu entidad de salud como subsidio.";
    case "pagado":
      return "Con goce de sueldo: tu empresa te los paga.";
    case "descuento":
      return "Sin goce de sueldo: se descuentan en tu liquidación.";
    default:
      return null;
  }
}

/** «5 días corridos», «4 días hábiles», «1 día». */
export function textoDias(dias: number | null, computo: AusenciaVista["computo"]): string {
  if (dias === null) return "Sin días registrados";
  const base = `${dias} ${dias === 1 ? "día" : "días"}`;
  if (computo === "corridos") return `${base} ${dias === 1 ? "corrido" : "corridos"}`;
  if (computo === "habiles") return `${base} ${dias === 1 ? "hábil" : "hábiles"}`;
  return base;
}
