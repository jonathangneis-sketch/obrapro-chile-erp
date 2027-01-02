/**
 * GET /api/cron/plazos-legales
 *
 * Vigila los plazos de las denuncias Ley Karin y de las solicitudes de derechos
 * ARCOP que siguen abiertas, y avisa a RRHH de lo que está por vencer o ya
 * venció. Antes el semáforo solo se veía si alguien abría la bandeja.
 *
 * ── Autenticación ────────────────────────────────────────────────────────────
 * Igual que los demás crons: `Authorization: Bearer {CRON_SECRET}`.
 *
 * ── Qué avisa ────────────────────────────────────────────────────────────────
 * Reutiliza `calcularPlazoLeyKarin` y `calcularPlazoArcop` (no define plazos
 * propios). Solo entra lo que está `por_vencer` o `vencido` y no cerrado. Un
 * correo resumen por organización (más un aviso en la campana), sin nombres ni
 * descripción: código, tipo y plazo.
 *
 * Solo organizaciones cuyo plan incluye Capital Humano
 * (`verificarModuloDelPlan(orgId, "rrhh")`, igual que el cron de cobranza).
 *
 * ── Destinatario ─────────────────────────────────────────────────────────────
 * organizaciones/{orgId}.emailRrhh → emailContacto → emailAdmin. Si no hay
 * ninguno, `avisarFalla` crítica: es un plazo legal corriendo.
 *
 * ── Idempotencia ─────────────────────────────────────────────────────────────
 * Un marcador `cron_plazos_legales/{orgId}_{AAAA-MM-DD}` (se escribe solo tras
 * enviar con éxito) evita reenviar el correo si el cron corre dos veces el mismo
 * día; la campana usa `claveUnica` por organización y día.
 */
import { confirmarMarcadorCron, liberarMarcadorCron, reservarMarcadorCron, type DocumentoMarcador } from "@/lib/services/cronMarcador";
import { esOrganizacionDePrueba } from "@/lib/org/organizacionPrueba";
import { NextRequest, NextResponse } from "next/server";
import type { DocumentData, QueryDocumentSnapshot } from "firebase-admin/firestore";
import { recorrerOrganizaciones } from "@/lib/services/recorrerOrganizaciones";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";
import { notificar } from "@/lib/services/notificaciones/notificar";
import { resolverDestinatarioRrhhConRespaldo } from "@/lib/services/email/destinatarioRrhhConRespaldo";
import { etiquetaTipoDenuncia } from "@/lib/services/email/leyKarin";
import {
  notificarPlazosLegales,
  type ItemPlazoLegal,
} from "@/lib/services/email/plazosLegales";
import {
  calcularPlazoLeyKarin,
  FERIADOS_PLAZOS_LEGALES,
  describirPlazo,
  esEstadoDenunciaKarin,
} from "@/lib/domain/hr/plazosLeyKarin";
import {
  calcularPlazoArcop,
  describirPlazoArcop,
  LABEL_DERECHO,
  type DerechoArcop,
  type EstadoSolicitudArcop,
} from "@/lib/domain/legal/derechosArcop";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

export const runtime = "nodejs";
export const maxDuration = 300;

const COLECCION_MARCADOR = "cron_plazos_legales";

function comoFecha(valor: unknown): Date | null {
  const v = valor as { toDate?: () => Date } | Date | string | undefined;
  if (v instanceof Date) return v;
  if (typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return typeof v?.toDate === "function" ? v.toDate() : null;
}

export async function GET(req: NextRequest) {
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const r = await ejecutarCronVigilado(
    {
      origen: "plazos-legales",
      presupuestoMs: presupuestoDeCron(maxDuration, 30_000),
      descripcion: "vigilancia de plazos legales (Ley Karin y ARCOP)",
    },
    () => revisarPlazos(presupuestoDeCron(maxDuration, 30_000) - 20_000),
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
      origen: "plazos-legales",
      titulo: `La vigilancia de plazos legales falló en ${resumen.errores.length} organización(es)`,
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

async function revisarPlazos(presupuestoMs: number) {
  const db = adminDb();
  const appOrigin = origenPublicoApp();
  const hoy = new Date();
  const dia = hoy.toISOString().slice(0, 10);

  let organizacionesRevisadas = 0;
  let correosEnviados = 0;
  let sinAlertas = 0;
  let yaAvisadas = 0;
  let sinDestinatario = 0;
  const errores: string[] = [];

  // Por tandas y retomando donde quedó la corrida anterior del día
  // (ver recorrerOrganizaciones).
  const revisarOrganizacion = async (orgDoc: QueryDocumentSnapshot<DocumentData>): Promise<void> => {
    const orgId = orgDoc.id;
    // Empresas de prueba en la base real: no generan avisos ni correos.
    if (esOrganizacionDePrueba(orgId, orgDoc.data())) return;
    const org = orgDoc.data();
    let reservado: DocumentoMarcador | null = null;
    try {
      // Ley Karin y ARCOP viven en Capital Humano: sus rutas exigen el módulo
      // "rrhh" del plan. Una organización que volvió al plan gratuito no ve la
      // bandeja, así que tampoco se le escribe (2026-12-30). Mismo criterio
      // que el cron de cobranza: no cuenta como revisada.
      const modulo = await verificarModuloDelPlan(orgId, "rrhh");
      if (!modulo.ok) return;

      const items: ItemPlazoLegal[] = [];

      // ── Ley Karin (el campo de organización de esta colección es `organizacionId`) ──
      const karinSnap = await db
        .collection("denuncias_karin")
        .where("organizacionId", "==", orgId)
        .get();
      for (const doc of karinSnap.docs) {
        const d = doc.data();
        const estado = esEstadoDenunciaKarin(d.estado) ? d.estado : "ingresada";
        const fecha = comoFecha(d.fechaDenuncia);
        if (!fecha) continue;
        const plazo = calcularPlazoLeyKarin(fecha, estado, hoy, FERIADOS_PLAZOS_LEGALES);
        if (plazo.cerrado || plazo.severidad === "ok") continue;
        items.push({
          origen: "karin",
          codigo: typeof d.tokenSeguimiento === "string" && d.tokenSeguimiento ? d.tokenSeguimiento : doc.id,
          tipo: etiquetaTipoDenuncia(String(d.tipo ?? "")),
          severidad: plazo.severidad,
          plazoTexto: describirPlazo(plazo),
        });
      }

      // ── Derechos ARCOP ───────────────────────────────────────────────────
      const arcopSnap = await db
        .collection("solicitudes_arcop")
        .where("organizationId", "==", orgId)
        .get();
      for (const doc of arcopSnap.docs) {
        const d = doc.data();
        const derecho = d.derecho as DerechoArcop;
        const fecha = comoFecha(d.creadoEn);
        if (!fecha || !(derecho in LABEL_DERECHO)) continue;
        const plazo = calcularPlazoArcop(fecha, derecho, d.estado as EstadoSolicitudArcop, hoy);
        if (plazo.cerrado || plazo.severidad === "ok") continue;
        items.push({
          origen: "arcop",
          codigo: doc.id,
          tipo: LABEL_DERECHO[derecho],
          severidad: plazo.severidad,
          plazoTexto: describirPlazoArcop(plazo),
        });
      }

      organizacionesRevisadas++;
      if (items.length === 0) {
        sinAlertas++;
        return;
      }
      items.sort((a, b) => (a.severidad === b.severidad ? 0 : a.severidad === "vencido" ? -1 : 1));

      const marcador = db.collection(COLECCION_MARCADOR).doc(`${orgId}_${dia}`);
      const vencidos = items.filter((i) => i.severidad === "vencido").length;
      await notificar({
        organizationId: orgId,
        evento: "plazos_legales",
        titulo: `Plazos legales: ${items.length} caso(s) por atender`,
        cuerpo: `${vencidos} vencido(s) y ${items.length - vencidos} por vencer (Ley Karin y derechos ARCOP). Revisa el detalle en el panel.`,
        tipo: vencidos > 0 ? "error" : "warning",
        enlace: "/dashboard/rrhh/ley-karin",
        audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "RRHH"] },
        claveUnica: `plazos_legales:${orgId}:${dia}`,
      });

      const destinatario = (await resolverDestinatarioRrhhConRespaldo(orgId, org))?.email;
      if (!destinatario) {
        sinDestinatario++;
        await avisarFalla({
          origen: "plazos-legales",
          titulo: "Hay plazos legales por vencer y no hay correo de RRHH configurado",
          detalle: [
            `Organización ${orgId} · ${items.length} caso(s) (${vencidos} vencido(s)).`,
            "Nadie fue notificado por correo. Revisa Ley Karin y derechos ARCOP y configura el correo de RRHH.",
          ],
          gravedad: "critica",
          // Una alerta por organización y día: una org sin correo no tapa a otra
          // ni a una falla real del cron.
          claveExtra: orgId,
        });
        return;
      }

      // Se reserva ANTES de enviar: dos corridas simultáneas no duplican el correo.
      if (!(await reservarMarcadorCron(marcador, { organizationId: orgId, dia }))) {
        yaAvisadas++;
        return;
      }
      reservado = marcador;

      const resultado = await notificarPlazosLegales({
        destinatario,
        empresaNombre: org.razonSocial ?? org.nombre ?? orgId,
        items,
        appOrigin,
        organizationId: orgId,
      });
      if (resultado.ok) {
        correosEnviados++;
        await confirmarMarcadorCron(marcador, { organizationId: orgId, dia, enviadoEn: hoy.toISOString(), casos: items.length });
      } else {
        await liberarMarcadorCron(marcador);
        errores.push(`org ${orgId}: ${resultado.error ?? "error desconocido"}`);
      }
    } catch (err) {
      if (reservado) await liberarMarcadorCron(reservado);
      errores.push(`org ${orgId}: ${String(err)}`);
    }
  };

  const recorrido = await recorrerOrganizaciones({
    origen: "plazos-legales",
    dia: dia,
    presupuestoMs,
    procesar: revisarOrganizacion,
  });

  return { organizacionesRevisadas, correosEnviados, sinAlertas, yaAvisadas, sinDestinatario, errores, terminado: recorrido.terminado };
}
