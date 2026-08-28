import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  separarPorRetencionLegal,
  explicarRetencion,
} from "@/lib/domain/legal/retencionDocumental";
import {
  checkRateLimit,
  getClientIp,
  RATE_LIMIT_CONFIGS,
} from "@/lib/infrastructure/rateLimiter";

/**
 * POST /api/auth/delete-account
 *
 * ⚠ HALLAZGO (ago-2026, auditoría de gobernanza B2B): el botón "Eliminar
 * Cuenta y Datos" en empresa/perfil/page.tsx llamaba solo a
 * `auth.currentUser.delete()` — borraba la credencial de login de Firebase
 * Auth y le mostraba al usuario "Se ha ejercido el Derecho al Olvido", pero
 * NUNCA tocaba Firestore: la organización, sus proyectos, trabajadores,
 * liquidaciones de sueldo, facturación — todo seguía intacto para siempre,
 * simplemente sin nadie que pudiera volver a iniciar sesión para borrarlo.
 * Un "derecho al olvido" falso es peor que no tenerlo: genera la falsa
 * sensación de cumplimiento.
 *
 * Esta ruta reemplaza esa llamada directa con un borrado real, server-side
 * (Admin SDK — evita además el error "auth/requires-recent-login" del SDK
 * de cliente, que rompía el flujo si el usuario no había iniciado sesión
 * hace poco):
 *
 *   - Si el usuario es el ÚNICO miembro de su organización: purga las
 *     colecciones planas con ese organizationId (mismo listado que
 *     esColeccionPlanaConTenancy() en firestore.rules — mantener
 *     sincronizado) EXCEPTO las que tienen retención legal, y deja la
 *     organización sin miembros en vez de borrarla.
 *
 *     Qué se conserva y por qué está en `lib/domain/legal/retencionDocumental`:
 *     liquidaciones, contratos, finiquitos, asistencia, facturación y la
 *     bitácora. El derecho de supresión no alcanza a los datos necesarios
 *     para cumplir una obligación legal (Ley 21.719); borrarlos dejaba a la
 *     empresa sin cómo acreditar sueldos y cotizaciones ante la DT o el SII.
 *     Al usuario se le informa exactamente qué quedó y con qué fundamento.
 *   - Si comparte la organización con otros miembros: NO se tocan los
 *     datos compartidos (serían de las otras personas) — solo se le quita
 *     del mapa `members` y se registra en el audit_log de gobernanza.
 *   - Siempre: se borran usuarios/{uid} y users/{uid}, y la cuenta de
 *     Firebase Auth.
 *
 * ⚠ Acción irreversible por diseño (derecho al olvido real). Verificada por
 * revisión de código + tsc + build — no se ejecutó un borrado real contra
 * el proyecto de producción en esta sesión (sería destructivo verificarlo
 * así). Recomendado probarla primero contra una cuenta de prueba real antes
 * de confiar en ella para una solicitud de borrado de un cliente real.
 */

const FLAT_COLLECTIONS_CON_TENANCY = [
  "activos_inventario", "activos_maquinaria", "activos_traslados", "apus",
  "asistencia_diaria", "audit_logs", "configuracion_parametros",
  "configuracion_usuarios", "contratos_trabajo", "crm_clientes",
  "crm_contratos", "crm_postventa", "crm_propuestas",
  "empresa_actas_directorio", "empresa_auditorias_internas",
  "empresa_objetivos", "expediente_docs",
  "finiquitos",
  "ito_informes", "legal_auditorias", "legal_contratos", "legal_garantias",
  "legal_juicios", "legal_normativas",
  "mantenciones",
  "memoria_tecnica", "no_conformidades", "ordenes_compra",
  "partes_diarios", "permisos_dom", "presupuestos",
  "presupuestos_historial", "proyectos", "quality_checklists", "rdis",
  "recepciones_dom", "resources", "rrhh_tratos", "sence_capacitaciones",
  "subcontratos", "trabajadores", "vacaciones",
  // Colecciones sensibles (nómina/finanzas) — ver esColeccionSensibleConRol()
  "liquidaciones_sueldo", "finanzas_facturacion",
  "finanzas_cuentas_bancarias", "finanzas_movimientos_bancarios",
  "finanzas_presupuestos", "cuentas_por_cobrar",
];

const BATCH_SIZE = 400;

async function purgarColeccionPlana(
  db: FirebaseFirestore.Firestore,
  coleccion: string,
  organizationId: string,
): Promise<number> {
  let totalBorrados = 0;
  while (true) {
    const snap = await db
      .collection(coleccion)
      .where("organizationId", "==", organizationId)
      .limit(BATCH_SIZE)
      .get();
    if (snap.empty) break;
    const batch = db.batch();
    for (const doc of snap.docs) {
      // 'proyectos' tiene subcolecciones propias (presupuesto_partidas, edps,
      // gastos, bodega, etc.) — recursiveDelete también las alcanza.
      if (coleccion === "proyectos") {
        await db.recursiveDelete(doc.ref);
      } else {
        batch.delete(doc.ref);
      }
    }
    if (coleccion !== "proyectos") await batch.commit();
    totalBorrados += snap.size;
    if (snap.size < BATCH_SIZE) break;
  }
  return totalBorrados;
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`delete-account:${ip}`, RATE_LIMIT_CONFIGS.AUTH);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Demasiados intentos. Espera unos minutos." },
      { status: 429 },
    );
  }

  let body: { idToken?: string };
  try {
    body = (await request.json()) as { idToken?: string };
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }
  if (!body.idToken) {
    return NextResponse.json({ error: "Falta idToken" }, { status: 400 });
  }

  let uid: string;
  try {
    // checkRevoked: true — una acción irreversible como esta no debe
    // aceptar un token cuya sesión ya fue revocada en otro dispositivo.
    const decoded = await adminAuth().verifyIdToken(body.idToken, true);
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: "Token inválido o expirado" }, { status: 401 });
  }

  const db = adminDb();

  // organizationId: usuarios/{uid} es el hogar canónico; users/{uid} es el
  // puente legado (ver AuthContext.tsx) — se comprueban ambos.
  const [usuarioSnap, userLegadoSnap] = await Promise.all([
    db.collection("usuarios").doc(uid).get(),
    db.collection("users").doc(uid).get(),
  ]);
  const organizationId =
    (usuarioSnap.data()?.organizationId as string | undefined) ??
    (userLegadoSnap.data()?.organizationId as string | undefined);

  let datosOrganizacionEliminados = false;
  let coleccionesRetenidas: { coleccion: string; fundamento: string }[] = [];

  if (organizationId) {
    const orgRef = db.collection("organizaciones").doc(organizationId);
    const orgSnap = await orgRef.get();

    if (orgSnap.exists) {
      const members = (orgSnap.data()?.members ?? {}) as Record<string, string>;
      const esUnicoMiembro = uid in members && Object.keys(members).length === 1;

      if (esUnicoMiembro) {
        /**
         * ⚠ CORREGIDO 28-ago-2026 — antes se purgaban TODAS las colecciones,
         * incluidas liquidaciones de sueldo, contratos, finiquitos, registro
         * de asistencia, facturación y la propia bitácora de auditoría.
         *
         * El derecho de supresión no alcanza a los datos necesarios para
         * cumplir una obligación legal del responsable (Ley 21.719). Borrar
         * esos documentos dejaba a la empresa sin cómo acreditar que pagó
         * sueldos y cotizaciones, y destruía la prueba que protege al propio
         * trabajador. Ver `retencionDocumental.ts` para el fundamento de cada
         * colección.
         */
        const { purgables, retenidas } = separarPorRetencionLegal(
          FLAT_COLLECTIONS_CON_TENANCY,
        );
        coleccionesRetenidas = retenidas;

        /**
         * La auditoría se escribe ANTES de purgar, no después: el borrado
         * alcanza `audit_logs` y `organizaciones/{orgId}` —donde vive el
         * `audit_log` de gobernanza—, así que un registro posterior se
         * escribiría sobre lo ya destruido o se perdería con él. Antes esta
         * rama, la más destructiva del sistema, era la única que no dejaba
         * ningún rastro.
         */
        await registrarAuditoria({
          organizationId,
          entidad: "organizacion",
          entidadId: organizationId,
          accion: "datos_organizacion_purgados",
          realizadoPor: uid,
          motivo:
            "El usuario eliminó su cuenta siendo único miembro. Se purgan los datos operativos; " +
            "se conservan los documentos con retención legal.",
          valorNuevo: {
            coleccionesPurgadas: purgables,
            coleccionesRetenidas: retenidas.map((r) => r.coleccion),
          },
          ipCliente: ip,
        });

        for (const coleccion of purgables) {
          await purgarColeccionPlana(db, coleccion, organizationId).catch((err) =>
            console.error(`[delete-account] Error purgando ${coleccion}:`, err),
          );
        }

        /**
         * `recursiveDelete(orgRef)` arrasaba las subcolecciones anidadas
         * —entre ellas `marcajes_asistencia`, `resumen_jornada` y
         * `audit_log_asistencia`, que `firestore.rules` declara inmutables con
         * `allow delete: if false`—. El Admin SDK salta esas reglas, así que
         * la única barrera es no llamarlo.
         *
         * En su lugar se marca la organización como dada de baja: queda sin
         * miembros (nadie puede volver a entrar) pero los documentos con
         * retención legal siguen alcanzables ante una fiscalización.
         */
        await orgRef.update({
          members: {},
          eliminadaEn: new Date().toISOString(),
          eliminadaPor: uid,
          conservaDocumentosLegales: retenidas.map((r) => r.coleccion),
        });
        datosOrganizacionEliminados = true;
      } else {
        // Organización compartida: no se borran datos de otras personas —
        // solo se retira al usuario que se está dando de baja.
        await orgRef.update({ [`members.${uid}`]: FieldValue.delete() });
        await registrarAuditoria({
          organizationId,
          entidad: "membresia",
          entidadId: uid,
          accion: "cuenta_eliminada_removido_de_org",
          realizadoPor: uid,
          motivo: "El usuario eliminó su cuenta; la organización sigue activa para el resto de miembros.",
          ipCliente: ip,
        });
      }
    }
  }

  await db.collection("usuarios").doc(uid).delete().catch(() => {});
  await db.collection("users").doc(uid).delete().catch(() => {});

  try {
    await adminAuth().deleteUser(uid);
  } catch (err) {
    console.error("[delete-account] Error borrando usuario de Firebase Auth:", err);
    return NextResponse.json(
      {
        error:
          "Se borraron tus datos pero hubo un problema borrando el acceso de inicio de sesión. Contáctanos para completarlo.",
        datosOrganizacionEliminados,
      },
      { status: 500 },
    );
  }

  // Se le dice al usuario exactamente qué se conservó y por qué. Callarlo
  // sería repetir el defecto original de este flujo —afirmar "Se ha ejercido
  // el Derecho al Olvido" sin que fuera cierto— solo que al revés.
  return NextResponse.json({
    ok: true,
    datosOrganizacionEliminados,
    documentosConservados: coleccionesRetenidas,
    aviso: explicarRetencion(coleccionesRetenidas),
  });
}
