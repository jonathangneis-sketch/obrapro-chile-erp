"use server";

import { adminAuth } from "@/lib/firebaseAdmin";
import type { LicitacionHistorica } from "@/lib/domain/licitaciones/estudio/mercado";
import type { EstadoIngesta } from "@/lib/services/historicoLicitacionesService";

/**
 * Histórico de licitaciones adjudicadas de la empresa. La organización sale
 * siempre del token verificado, nunca de un parámetro (ver auditoría de
 * seguridad 2026-09-16 en `licitaciones.ts`). El ticket de Mercado Público no
 * sale nunca del servidor.
 */

async function organizacionDe(idToken: string): Promise<string | null> {
  const t = await adminAuth().verifyIdToken(idToken);
  const org = t.organizationId as string | undefined;
  return org && org.length > 0 ? org : null;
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
    const org = await organizacionDe(idToken);
    if (!org) return { success: false, error: "La sesión no tiene una organización asociada.", tieneTicket: false, registros: [] };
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
    const org = await organizacionDe(idToken);
    if (!org) return { success: false, error: "La sesión no tiene una organización asociada.", nuevos: 0 };
    const { ingestarTanda } = await import("@/lib/services/historicoLicitacionesService");
    const r = await ingestarTanda(org, { diasObjetivo });
    return { success: r.ok, error: r.mensaje, sinTicket: r.sinTicket, estado: r.estado, nuevos: r.nuevos };
  } catch (error) {
    console.error("Error ingestarHistoricoMercado:", error instanceof Error ? error.message : "desconocido");
    return { success: false, error: "No se pudo descargar el histórico de licitaciones.", nuevos: 0 };
  }
}
