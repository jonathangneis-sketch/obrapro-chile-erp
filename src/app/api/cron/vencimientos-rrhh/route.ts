/**
 * GET /api/cron/vencimientos-rrhh
 *
 * Tarea programada (Vercel Cron, schedule en vercel.json: 0 12 * * * = 08:00 Chile)
 * que revisa los vencimientos de TODA la nómina de TODAS las organizaciones activas
 * y envía un correo de resumen al responsable RRHH de cada una. Desde la Parte 24
 * (20-nov-2026) también deja un aviso en la campana (colección `notificaciones`,
 * audiencia SUPER_ADMIN/ADMIN/RRHH), incluso si la organización no tiene correo.
 *
 * ── Autenticación ────────────────────────────────────────────────────────────
 * Vercel Cron inyecta el header Authorization: Bearer {CRON_SECRET}. Sin este
 * header válido, la ruta devuelve 401. No requiere idToken de usuario.
 *
 * ── Estrategia de correo ─────────────────────────────────────────────────────
 * Solo envía si hay alertas de nivel "vencido", "critico" o "urgente".
 * "proximo" (>15 días) se omite del correo para no generar ruido diario;
 * quien quiera ver el cuadro completo usa el panel.
 *
 * Solo se revisan organizaciones cuyo plan incluye el módulo Capital Humano
 * (`verificarModuloDelPlan(orgId, "rrhh")`, igual que el cron de cobranza).
 *
 * ── Correo del responsable ───────────────────────────────────────────────────
 * Lo resuelve `resolverDestinatarioRrhh` (emailRrhh → emailContacto →
 * emailAdmin, ignorando campos vacíos). Si ninguno está cargado, respaldo: el
 * correo de un administrador de la organización (SUPER_ADMIN/ADMIN; el primero
 * por orden alfabético de correo; ver `adminOrganizacion.ts`). El respaldo se
 * deja dicho en la campana y en el resumen (`conRespaldoAdmin`) para que el
 * dueño cargue el correo de RR.HH. Si tampoco hay administrador con correo no se
 * envía nada: el aviso en la aplicación sí se crea y se deja `avisarFalla` (una
 * vez por organización y día).
 *
 * ── Privacidad ───────────────────────────────────────────────────────────────
 * Logs, `avisarFalla` y el resumen llevan solo id de organización y conteos:
 * nunca nombres ni RUT de trabajadores ni correos (los errores se limpian con
 * `sinCorreos`). El asunto del correo trae solo la cantidad y la empresa.
 *
 * ── Idempotencia ─────────────────────────────────────────────────────────────
 * Marcador `cron_vencimientos_rrhh/{orgId}_{AAAA-MM-DD}` (solo tras envío
 * exitoso): si el cron corre dos veces el mismo día no repite el correo.
 *
 * ── Escalabilidad (31-dic-2026) ─────────────────────────────────────────────
 * Las organizaciones se recorren por páginas y de a varias a la vez
 * (`recorrerOrganizaciones`). Si el tiempo no alcanza, se guarda hasta dónde se
 * llegó y la segunda corrida del día (vercel.json) sigue desde ahí; antes, con
 * miles de empresas, las últimas de la lista nunca recibían el aviso. Las
 * organizaciones sin correo de RR.HH. van en UN aviso resumen por corrida, no
 * en un correo de alerta por organización.
 */
import { confirmarMarcadorCron, liberarMarcadorCron, reservarMarcadorCron, type DocumentoMarcador } from "@/lib/services/cronMarcador";
import { esOrganizacionDePrueba } from "@/lib/org/organizacionPrueba";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { calcularVencimientosNomina } from "@/lib/services/vencimientosRRHHService";
import { resolverDestinatarioRrhhConRespaldo } from "@/lib/services/email/destinatarioRrhhConRespaldo";
import { notificarVencimientosEmpleador } from "@/lib/services/email/rrhhNotificaciones";
import { conDatosDelContrato, contarContratos } from "@/lib/domain/hr/fichaDesdeContrato";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { notificar } from "@/lib/services/notificaciones/notificar";
import { verificarSecretoCron } from "@/lib/infrastructure/apiError";
import { avisarFalla } from "@/lib/services/avisoFallos";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { ejecutarCronVigilado, presupuestoDeCron } from "@/lib/services/cronVigilado";
import type { Trabajador } from "@/types/rrhh";
import { origenPublicoApp } from "@/lib/utils/appOrigin";
import { recorrerOrganizaciones } from "@/lib/services/recorrerOrganizaciones";
import type { DocumentData, QueryDocumentSnapshot } from "firebase-admin/firestore";

export const runtime = "nodejs";
export const maxDuration = 300; // 5 min — suficiente para N organizaciones

const COLECCION_MARCADOR = "cron_vencimientos_rrhh";

const NIVELES_QUE_NOTIFICAN = new Set(["vencido", "critico", "urgente"]);

/** Quita direcciones de correo de un texto de error antes de registrarlo o devolverlo. */
function sinCorreos(texto: string): string {
  return texto.replace(/[^\s@<>"']+@[^\s@<>"']+/g, "[correo]");
}

export async function GET(req: NextRequest) {
  // ── 1. Autenticación por CRON_SECRET (timing-safe) ────────────────────────
  if (!verificarSecretoCron(req)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  // Vigilado (18-nov-2026): si la revisión revienta o no alcanza el tiempo,
  // avisa a ALERTAS_EMAIL en vez de quedar solo en el log.
  const r = await ejecutarCronVigilado(
    {
      origen: "vencimientos-rrhh",
      presupuestoMs: presupuestoDeCron(maxDuration, 30_000),
      descripcion: "revisión de vencimientos de RR.HH.",
    },
    () => revisarVencimientos(presupuestoDeCron(maxDuration, 30_000) - 20_000),
  );
  if (r.estado !== "ok") {
    return NextResponse.json(
      { ok: false, motivo: r.estado },
      { status: r.estado === "sin_tiempo" ? 504 : 500 },
    );
  }
  const resumen = r.valor;
  if (resumen.errores.length > 0) {
    // Organizaciones puntuales que fallaron (las demás sí se revisaron). Los
    // correos que no salieron ya avisan por su cuenta desde el transporte.
    await avisarFalla({
      origen: "vencimientos-rrhh",
      titulo: `La revisión de vencimientos de RR.HH. falló en ${resumen.errores.length} organización(es)`,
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

async function revisarVencimientos(presupuestoMs: number): Promise<{
  organizacionesRevisadas: number;
  correosEnviados: number;
  sinCorreo: number;
  /** Organizaciones sin correo de RR.HH. cuyo aviso salió al administrador. */
  conRespaldoAdmin: number;
  /** Ids de las organizaciones con alertas urgentes y sin correo de RR.HH. cargado. */
  orgsSinCorreoRrhh: string[];
  yaAvisadas: number;
  sinAlertas: number;
  errores: string[];
  /** false si el tiempo no alcanzó: la próxima corrida del día sigue desde ahí. */
  terminado: boolean;
}> {
  const db = adminDb();
  const appOrigin = origenPublicoApp();

  let organizacionesRevisadas = 0;
  let correosEnviados = 0;
  let sinCorreo = 0;
  let conRespaldoAdmin = 0;
  const orgsSinCorreoRrhh: string[] = [];
  let yaAvisadas = 0;
  let sinAlertas = 0;
  const errores: string[] = [];
  /** Organizaciones cuyo aviso salió al administrador por falta de correo de RR.HH. */
  const faltaCorreoConRespaldo: string[] = [];
  /** Organizaciones con alertas urgentes y sin nadie a quien escribir. */
  const faltaCorreoSinDestino: string[] = [];

  // ── 2. Revisar cada organización (por tandas, ver recorrerOrganizaciones) ──
  const revisarOrganizacion = async (orgDoc: QueryDocumentSnapshot<DocumentData>): Promise<void> => {
    const orgData = orgDoc.data();
    const orgId = orgDoc.id;
    // Empresas de prueba en la base real: no generan avisos ni correos.
    if (esOrganizacionDePrueba(orgId, orgDoc.data())) return;

    let reservado: DocumentoMarcador | null = null;
    try {
      // Solo organizaciones cuyo plan incluye Capital Humano (2026-12-30):
      // una que volvió al plan gratuito dejaba de ver el módulo pero seguía
      // recibiendo a diario el correo con nombres y RUT de su nómina. Mismo
      // criterio que el cron de cobranza: no cuenta como revisada.
      const modulo = await verificarModuloDelPlan(orgId, "rrhh");
      if (!modulo.ok) return;

      // ── 3. Cargar la nómina de la organización ─────────────────────────────
      const trabajadoresSnap = await db
        .collection("trabajadores")
        .where("organizationId", "==", orgId)
        .get();

      const trabajadores = trabajadoresSnap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Trabajador,
      );

      if (trabajadores.length === 0) {
        sinAlertas++;
        return;
      }

      // ── 4. Calcular alertas y filtrar las que merecen correo ───────────────
      // El mapa de días usados alimenta la alerta de feriado acumulado
      // (Art. 70): sin él, asumiría 0 días usados para todos y sobre-alertaría
      // a cualquiera que sí haya tomado vacaciones aprobadas. El de contratos
      // previos alimenta la de segunda renovación (Art. 159 N°4) — antes de
      // esta auditoría (2026-09-30) el cron no lo pasaba, dejándola muerta.
      const [diasUsadosPorTrabajador, contratos] =
        await Promise.all([
          liquidacionAdminRepository.diasFeriadoUsadosPorOrganizacion(orgId),
          liquidacionAdminRepository.contratosPorOrganizacion(orgId),
        ]);
      const todasLasAlertas = calcularVencimientosNomina(
        conDatosDelContrato(trabajadores, contratos),
        new Date(),
        diasUsadosPorTrabajador,
        contarContratos(contratos),
      );
      const alertasUrgentes = todasLasAlertas.filter((a) =>
        NIVELES_QUE_NOTIFICAN.has(a.nivel),
      );

      organizacionesRevisadas++;

      if (alertasUrgentes.length === 0) {
        sinAlertas++;
        return;
      }

      // Correo de destino: emailRrhh → emailContacto → emailAdmin (ignora vacíos)
      // y, si no hay ninguno, un administrador de la organización. Sin destino la
      // organización igual se revisa: la campana no lo necesita. Se resuelve acá
      // (solo con alertas urgentes) para no consultar administradores en vano.
      const destino = await resolverDestinatarioRrhhConRespaldo(orgId, orgData);
      const usaRespaldo = destino?.origen === "adminOrg";
      if (!destino || usaRespaldo) orgsSinCorreoRrhh.push(orgId);

      // Con el respaldo el correo sale igual, pero el equipo tiene que saber que
      // falta cargar el correo de RR.HH. (si no, solo se vería en la campana).
      // (Un solo aviso resumen al final de la corrida, no uno por organización.)
      if (usaRespaldo) faltaCorreoConRespaldo.push(orgId);

      // ── 5. Aviso dentro de la aplicación (campana) ───────────────────────
      // Una por organización y día: si el cron corre dos veces no se duplica.
      const hoy = fechaISOChile();
      const vencidos = alertasUrgentes.filter((a) => a.nivel === "vencido").length;
      const criticos = alertasUrgentes.filter((a) => a.nivel === "critico").length;
      const urgentes = alertasUrgentes.length - vencidos - criticos;
      await notificar({
        organizationId: orgId,
        evento: "vencimientos_rrhh",
        titulo: `Vencimientos de RR.HH.: ${alertasUrgentes.length} por atender`,
        cuerpo:
          `${vencidos} vencido(s), ${criticos} crítico(s) y ${urgentes} urgente(s). Revisa el detalle en el panel.` +
          (!destino
            ? " No hay correo de RR.HH. cargado ni un administrador con correo: no salió ningún correo. Cárgalo en Empresa > Perfil de empresa."
            : usaRespaldo
              ? " No hay correo de RR.HH. cargado: el correo salió al administrador. Cárgalo en Empresa > Perfil de empresa."
              : ""),
        tipo: vencidos > 0 ? "error" : "warning",
        enlace: "/dashboard/rrhh/vencimientos",
        audiencia: { roles: ["SUPER_ADMIN", "ADMIN", "RRHH"] },
        claveUnica: `vencimientos_rrhh:${orgId}:${hoy}`,
      });

      // ── 6. Enviar correo ──────────────────────────────────────────────────
      if (!destino) {
        sinCorreo++;
        faltaCorreoSinDestino.push(orgId);
        return;
      }

      // Idempotencia diaria del correo: si el cron corre dos veces el mismo día
      // (reintento de Vercel o disparo manual) no se duplica. El marcador se
      // escribe solo tras un envío exitoso.
      const marcador = db.collection(COLECCION_MARCADOR).doc(`${orgId}_${hoy}`);
      // Se reserva ANTES de enviar: dos corridas simultáneas no duplican el correo.
      if (!(await reservarMarcadorCron(marcador, { organizationId: orgId, dia: hoy }))) {
        yaAvisadas++;
        return;
      }
      reservado = marcador;
      const resultado = await notificarVencimientosEmpleador({
        destinatario: destino.email,
        empresaNombre: orgData.razonSocial ?? orgData.nombre ?? orgId,
        alertas: alertasUrgentes.map((a) => ({
          trabajadorNombre: a.trabajadorNombre,
          rut: a.rut,
          tipo: a.tipo,
          detalle: a.detalle,
          diasRestantes: a.diasRestantes,
          nivel: a.nivel,
          accionSugerida: a.accionSugerida,
        })),
        panelUrl: `${appOrigin}/dashboard/rrhh/vencimientos`,
      });

      if (resultado.ok) {
        correosEnviados++;
        if (usaRespaldo) conRespaldoAdmin++;
        await confirmarMarcadorCron(marcador, {
          organizationId: orgId,
          dia: hoy,
          enviadoEn: new Date().toISOString(),
          alertas: alertasUrgentes.length,
          origenDestinatario: destino.origen,
        });
      } else {
        await liberarMarcadorCron(marcador);
        errores.push(`org ${orgId}: ${sinCorreos(resultado.error ?? "error desconocido")}`);
      }
    } catch (err) {
      if (reservado) await liberarMarcadorCron(reservado);
      errores.push(`org ${orgId}: ${sinCorreos(String(err))}`);
    }
  };

  const recorrido = await recorrerOrganizaciones({
    origen: "vencimientos-rrhh",
    dia: fechaISOChile(),
    presupuestoMs,
    procesar: revisarOrganizacion,
  });

  // ── 7. Avisos resumen al sistema (uno por corrida, no uno por organización) ─
  if (faltaCorreoSinDestino.length > 0) {
    await avisarFalla({
      origen: "vencimientos-rrhh",
      titulo: `Falta correo de RR.HH. en ${faltaCorreoSinDestino.length} organización(es) con vencimientos urgentes`,
      detalle: [
        "No hay correo de RR.HH. ni administrador con correo: solo se avisó en la campana.",
        `Organizaciones: ${faltaCorreoSinDestino.slice(0, 20).join(", ")}${faltaCorreoSinDestino.length > 20 ? ` y ${faltaCorreoSinDestino.length - 20} más` : ""}.`,
        "Cargar el correo de RR.HH. en Empresa > Perfil de empresa.",
      ],
      gravedad: "aviso",
      claveExtra: "sin-destino",
    });
  }
  if (faltaCorreoConRespaldo.length > 0) {
    await avisarFalla({
      origen: "vencimientos-rrhh",
      titulo: `Falta correo de RR.HH. en ${faltaCorreoConRespaldo.length} organización(es): el aviso salió al administrador`,
      detalle: [
        `Organizaciones: ${faltaCorreoConRespaldo.slice(0, 20).join(", ")}${faltaCorreoConRespaldo.length > 20 ? ` y ${faltaCorreoConRespaldo.length - 20} más` : ""}.`,
        "Cargar el correo de RR.HH. en Empresa > Perfil de empresa.",
      ],
      gravedad: "aviso",
      claveExtra: "respaldo",
    });
  }

  return {
    organizacionesRevisadas,
    correosEnviados,
    sinCorreo,
    conRespaldoAdmin,
    orgsSinCorreoRrhh,
    yaAvisadas,
    sinAlertas,
    errores,
    terminado: recorrido.terminado,
  };
}
