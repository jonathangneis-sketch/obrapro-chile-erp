/**
 * GET /api/cron/garantias
 *
 * Aviso diario (días hábiles) de garantías por vencer o ya vencidas: por cada
 * organización con boletas, pólizas o retenciones sin devolver que vencen en 30
 * días o menos, deja un aviso en la campana (SUPER_ADMIN, ADMIN y GERENTE_PROYECTO).
 * Antes la función de alertas existía pero nadie la llamaba: una garantía
 * vencida solo se notaba abriendo la ficha de la obra.
 *
 * ── Fuentes ──────────────────────────────────────────────────────
 * `organizaciones/{org}/oportunidades_seguimiento/*.garantias[]` (emitidas o
 * presentadas) y `legal_garantias` (sin devolver).
 *
 * ── Autenticación ────────────────────────────────────────────────
 * `Authorization: Bearer {CRON_SECRET}` (igual que los demás crons).
 *
 * ── Regla ────────────────────────────────────────────────────────
 * `resumenAlertaGarantias` (sobre `vigenciaGarantia`): fecha de Chile, 30 días de
 * aviso, 7 de urgencia. No define plazos propios.
 *
 * ── Privacidad ───────────────────────────────────────────────────
 * Campana y registros llevan solo cantidades: nunca beneficiarios, montos ni
 * números de documento. No envía correos (solo campana).
 *
 * ── Idempotencia ─────────────────────────────────────────────────
 * `claveUnica` por organización y día: si el cron corre dos veces queda un aviso.
 */
import { NextRequest, NextResponse } from "next/server";
import type { DocumentData, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { recorrerOrganizaciones } from "@/lib/services/recorrerOrganizaciones";
import { esOrganizacionDePrueba } from "@/lib/org/organizacionPrueba";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";
import { notificar } from "@/lib/services/notificaciones/notificar";
import {
  garantiasDeSeguimiento,
  resumenAlertaGarantias,
} from "@/lib/domain/legal/alertaGarantias";
import { fechaISOChile } from "@/lib/utils/fechaChile";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Quita direcciones de correo de un texto de error antes de registrarlo o devolverlo. */
function sinCorreos(texto: string): string {
  return texto.replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[correo]");
}

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const r = await ejecutarCronVigilado(
    {
      origen: "garantias",
      presupuestoMs: presupuestoDeCron(maxDuration, 30_000),
      descripcion: "revisión de garantías por vencer",
    },
    () => revisarGarantias(presupuestoDeCron(maxDuration, 30_000) - 20_000),
  );
  if (r.estado !== "ok") {
    return NextResponse.json(
      { ok: false, motivo: r.estado },
      { status: r.estado === "sin_tiempo" ? 504 : 500 },
    );
  }
  const resumen = r.valor;
  if (resumen.errores.length > 0) {
    await avisarFalla({
      origen: "garantias",
      titulo: `La revisión de garantías falló en ${resumen.errores.length} organización(es)`,
      detalle: resumen.errores.slice(0, 20),
      gravedad: "aviso",
    });
  }
  return NextResponse.json({
    ok: true,
    ...resumen,
    errores: resumen.errores.length > 0 ? resumen.errores : undefined,
  });
}

async function revisarGarantias(presupuestoMs: number) {
  const db = adminDb();
  const hoy = fechaISOChile();

  let organizacionesRevisadas = 0;
  let conAvisos = 0;
  const errores: string[] = [];

  // Por tandas y retomando donde quedó la corrida anterior del día
  // (ver recorrerOrganizaciones).
  const revisarOrganizacion = async (orgDoc: QueryDocumentSnapshot<DocumentData>): Promise<void> => {
    const orgId = orgDoc.id;
    // Empresas de prueba en la base real: no generan avisos ni correos.
    if (esOrganizacionDePrueba(orgId, orgDoc.data())) return;
    try {
      // Dos fuentes: las garantías de licitación (donde la pantalla de Licitaciones
      // las guarda) y la colección legal `legal_garantias`.
      const [seguimiento, legales] = await Promise.all([
        db.collection("organizaciones").doc(orgId).collection("oportunidades_seguimiento").get(),
        db.collection("legal_garantias").where("organizationId", "==", orgId).get(),
      ]);
      organizacionesRevisadas++;

      const resumen = resumenAlertaGarantias(
        [
          ...seguimiento.docs.flatMap((d) => garantiasDeSeguimiento(d.data().garantias)),
          ...legales.docs.map((d) => {
            const g = d.data();
            return {
              estado: typeof g.estado === "string" ? g.estado : undefined,
              fechaVencimiento: typeof g.fechaVencimiento === "string" ? g.fechaVencimiento : undefined,
            };
          }),
        ],
        hoy,
      );
      if (resumen.total === 0) return;
      conAvisos++;

      const partes: string[] = [];
      if (resumen.vencidas > 0) partes.push(`${resumen.vencidas} vencida${resumen.vencidas === 1 ? "" : "s"}`);
      if (resumen.criticas > 0) partes.push(`${resumen.criticas} vence${resumen.criticas === 1 ? "" : "n"} en 7 días o menos`);
      if (resumen.porVencer > 0) partes.push(`${resumen.porVencer} vence${resumen.porVencer === 1 ? "" : "n"} en los próximos 30 días`);

      await notificar({
        organizationId: orgId,
        evento: "garantias_por_vencer",
        titulo: `Garantías: ${resumen.total} requieren atención`,
        cuerpo: `${partes.join("; ")}. Renueva o gestiona la devolución antes del vencimiento.`,
        tipo: resumen.vencidas > 0 || resumen.criticas > 0 ? "error" : "warning",
        enlace: "/dashboard/licitaciones-estudios",
        audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"] },
        claveUnica: `garantias_por_vencer:${orgId}:${hoy}`,
      });
    } catch (err) {
      errores.push(`org ${orgId}: ${sinCorreos(String(err))}`);
    }
  };

  const recorrido = await recorrerOrganizaciones({
    origen: "garantias",
    dia: hoy,
    presupuestoMs,
    procesar: revisarOrganizacion,
  });

  return { organizacionesRevisadas, conAvisos, errores, terminado: recorrido.terminado };
}
