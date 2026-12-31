"use server";

import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { esSesionAnonima, MENSAJE_SESION_ANONIMA } from "@/lib/auth/emailVerificado";
import type { LicitacionHistorica } from "@/lib/domain/licitaciones/estudio/mercado";
import type { EstadoIngesta } from "@/lib/services/historicoLicitacionesService";

/**
 * Histórico de licitaciones adjudicadas de la empresa. La organización sale
 * siempre del token verificado, nunca de un parámetro (ver auditoría de
 * seguridad 2026-09-16 en `licitaciones.ts`). El ticket de Mercado Público no
 * sale nunca del servidor.
 */

type SesionHistorico =
  | { ok: true; org: string }
  | { ok: false; error: string };

async function sesionHistoricoDe(idToken: string, escritura = false): Promise<SesionHistorico> {
  if (!idToken) return { ok: false, error: "No autorizado: falta token de autenticación." };
  const t = await verificarIdToken(idToken);
  if (t.portal === true) {
    return { ok: false, error: "Esta sección no está disponible para cuentas del portal." };
  }
  if (esSesionAnonima(t)) return { ok: false, error: MENSAJE_SESION_ANONIMA };
  const org = t.organizationId as string | undefined;
  if (!org || org.length === 0) {
    return { ok: false, error: "La sesión no tiene una organización asociada." };
  }
  if (escritura && t.role === "lector") {
    return { ok: false, error: "No autorizado: tu rol es de solo lectura." };
  }
  return { ok: true, org };
}

export interface RespuestaHistorico {
  success: boolean;
  error?: string;
  tieneTicket: boolean;
  estado?: EstadoIngesta;
  registros: LicitacionHistorica[];
}

export async function obtenerHistoricoMercado(idToken: string): Promise<RespuestaHistorico> {
  try {
    const sesion = await sesionHistoricoDe(idToken, false);
    if (!sesion.ok) return { success: false, error: sesion.error, tieneTicket: false, registros: [] };
    const org = sesion.org;
    const { leerEstadoIngesta, leerHistorico } = await import("@/lib/services/historicoLicitacionesService");
    const { getTicketForOrg } = await import("@/lib/services/mercadoPublicoSyncService");
    const [estado, registros, ticket] = await Promise.all([leerEstadoIngesta(org), leerHistorico(org), getTicketForOrg(org)]);
    return { success: true, tieneTicket: ticket !== null, estado, registros };
  } catch (error) {
    console.error("Error obtenerHistoricoMercado:", error instanceof Error ? error.message : "desconocido");
    return { success: false, error: "No se pudo leer el histórico de licitaciones.", tieneTicket: false, registros: [] };
  }
}

export interface RespuestaTanda {
  success: boolean;
  error?: string;
  sinTicket?: boolean;
  estado?: EstadoIngesta;
  nuevos: number;
}

/** Ejecuta una tanda de descarga (≈25 s). El cliente la repite hasta que `estado.completo` o no haya avance. */
export async function ingestarHistoricoMercado(idToken: string, diasObjetivo?: number): Promise<RespuestaTanda> {
  try {
    const sesion = await sesionHistoricoDe(idToken, true);
    if (!sesion.ok) return { success: false, error: sesion.error, nuevos: 0 };
    const { ingestarTanda } = await import("@/lib/services/historicoLicitacionesService");
    const r = await ingestarTanda(sesion.org, { diasObjetivo });
    return { success: r.ok, error: r.mensaje, sinTicket: r.sinTicket, estado: r.estado, nuevos: r.nuevos };
  } catch (error) {
    console.error("Error ingestarHistoricoMercado:", error instanceof Error ? error.message : "desconocido");
    return { success: false, error: "No se pudo descargar el histórico de licitaciones.", nuevos: 0 };
  }
}
