/**
 * GET /api/rrhh/trabajadores/[id]/documentos
 *
 * Panel de respaldo completo de documentos laborales de un trabajador.
 *
 * Devuelve la lista unificada de todos los documentos laborales asociados
 * al trabajador: contratos, liquidaciones, finiquitos, comprobantes de
 * vacaciones y documentos adjuntos (EPP, ODI, contratos físicos escaneados).
 *
 * ── Propósito ─────────────────────────────────────────────────────────────
 * Antes no existía un único lugar donde ver TODOS los documentos de un
 * trabajador. RRHH tenía que revisar 4 colecciones distintas manualmente.
 * Este endpoint los consolida en un único JSON paginado, apto para:
 *  1. El panel "Expediente Digital" en la ficha del trabajador.
 *  2. La exportación/descarga de respaldo por trabajador.
 *  3. La fiscalización de la DT (Dirección del Trabajo) — pueden pedir el
 *     historial completo de documentación laboral.
 *
 * ── Seguridad ──────────────────────────────────────────────────────────────
 * Solo personal de RRHH, ADMIN y SUPER_ADMIN puede acceder.
 * Cada query filtra por organizationId del token.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: trabajadorId } = await params;

  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  try {
    const db  = adminDb();
    const org = sesion.organizationId;

    // ── Consultas en paralelo ─────────────────────────────────────────────
    const [trabSnap, contratosSnap, liquidacionesSnap, finiquitosSnap, vacacionesSnap] = await Promise.all([
      db.collection("trabajadores").doc(trabajadorId).get(),
      db.collection("contratos_trabajo")
        .where("organizationId", "==", org)
        .where("trabajadorId",   "==", trabajadorId)
        .get(),
      db.collection("liquidaciones_sueldo")
        .where("organizationId", "==", org)
        .where("trabajadorId",   "==", trabajadorId)
        .orderBy("periodo", "desc")
        .limit(36)  // últimos 3 años
        .get(),
      db.collection("finiquitos")
        .where("organizationId", "==", org)
        .where("trabajadorId",   "==", trabajadorId)
        .get(),
      db.collection("vacaciones")
        .where("organizationId", "==", org)
        .where("trabajadorId",   "==", trabajadorId)
        .get(),
    ]);

    if (!trabSnap.exists || trabSnap.data()?.organizationId !== org) {
      return NextResponse.json({ error: "Trabajador no encontrado." }, { status: 404 });
    }

    const trabData = trabSnap.data() ?? {};
    const trab: {
      id: string;
      nombres?: string;
      apellidos?: string;
      rut?: string;
      cargo?: string;
      cargoId?: string;
      estado?: string;
      documentos?: { eppUrl?: string; eppFecha?: string; odiUrl?: string; odiFecha?: string };
    } = { id: trabSnap.id, ...trabData };

    // ── Unificar documentos ───────────────────────────────────────────────
    const documentos: Array<Record<string, unknown> & { firmado: boolean }> = [];

    // Contratos
    contratosSnap.docs.forEach((d) => {
      const data = d.data();
      documentos.push({
        id:        d.id,
        tipo:      "contrato",
        subtipo:   data.tipoContrato ?? "indefinido",
        titulo:    `Contrato de Trabajo — ${data.tipoContrato ?? ""}`,
        periodo:   data.fechaInicio ?? null,
        estado:    data.estadoContrato ?? "borrador",
        firmado:   Boolean(data.firmado || data.firmadaEn),
        firmadaEn: data.firmadaEn ?? null,
        pdfUrl:    data.pdfStoragePath ? `/api/rrhh/contratos/generar/${d.id}` : null,
        hash:      data.pdfHash ?? null,
        codigoVerificacion: data.codigoVerificacion ?? null,
      });
    });

    // Liquidaciones
    liquidacionesSnap.docs.forEach((d) => {
      const data = d.data();
      documentos.push({
        id:        d.id,
        tipo:      "liquidacion",
        subtipo:   data.periodo,
        titulo:    `Liquidación de Sueldo — ${data.periodo}`,
        periodo:   data.periodo ?? null,
        estado:    data.estado ?? "emitido",
        firmado:   Boolean(data.firmadaEn),
        firmadaEn: data.firmadaEn ?? null,
        pdfUrl:    data.pdfStoragePath ? `/api/rrhh/liquidaciones/${d.id}/pdf` : null,
        hash:      data.pdfHash ?? null,
        alcanceLiquido: data.alcanceLiquido ?? null,
      });
    });

    // Finiquitos
    finiquitosSnap.docs.forEach((d) => {
      const data = d.data();
      documentos.push({
        id:        d.id,
        tipo:      "finiquito",
        subtipo:   data.causal ?? "",
        titulo:    "Finiquito Laboral",
        periodo:   data.fechaFiniquito ?? null,
        estado:    data.firmado ? "firmado" : "pendiente",
        firmado:   Boolean(data.firmado || data.firmadaEn),
        firmadaEn: data.firmadaEn ?? null,
        pdfUrl:    `/api/rrhh/finiquitos/${d.id}/pdf`,
        hash:      data.pdfHash ?? null,
        totalPagar: data.totalPagar ?? null,
      });
    });

    // Comprobantes de vacaciones
    vacacionesSnap.docs.forEach((d) => {
      const data = d.data();
      documentos.push({
        id:        d.id,
        tipo:      "permiso",
        subtipo:   "feriado_legal",
        titulo:    `Feriado Legal — ${data.fechaInicio ?? ""} al ${data.fechaFin ?? ""}`,
        periodo:   data.fechaInicio ?? null,
        estado:    data.estado ?? "Pendiente",
        firmado:   data.estado === "Aprobado",
        firmadaEn: data.aprobadoEn ?? null,
        pdfUrl:    data.comprobantePath ? `/api/rrhh/vacaciones/${d.id}/comprobante` : null,
        hash:      data.comprobantePdfHash ?? null,
        diasHabiles: data.dias ?? null,
      });
    });

    // Documentos adjuntos de la ficha (EPP, ODI, contrato físico)
    const docsAdjuntos = trab.documentos ?? {};
    if (docsAdjuntos.eppUrl) {
      documentos.push({
        id: `epp_${trabajadorId}`, tipo: "adjunto", subtipo: "epp",
        titulo: "Comprobante Entrega EPP",
        periodo: docsAdjuntos.eppFecha ?? null,
        estado: "firmado", firmado: true,
        pdfUrl: docsAdjuntos.eppUrl,
      });
    }
    if (docsAdjuntos.odiUrl) {
      documentos.push({
        id: `odi_${trabajadorId}`, tipo: "adjunto", subtipo: "odi",
        titulo: "Obligación de Informar (ODI)",
        periodo: docsAdjuntos.odiFecha ?? null,
        estado: "firmado", firmado: true,
        pdfUrl: docsAdjuntos.odiUrl,
      });
    }

    // ── Estadísticas del expediente ────────────────────────────────────────
    const stats = {
      total:           documentos.length,
      firmados:        documentos.filter((d) => d.firmado).length,
      pendientes:      documentos.filter((d) => !d.firmado).length,
      contratos:       contratosSnap.size,
      liquidaciones:   liquidacionesSnap.size,
      finiquitos:      finiquitosSnap.size,
      permisos:        vacacionesSnap.size,
    };

    return NextResponse.json({
      ok: true,
      trabajador: {
        id:       trab.id,
        nombre:   `${trab.nombres ?? ""} ${trab.apellidos ?? ""}`.trim(),
        rut:      trab.rut,
        cargoId:  trab.cargoId,
        estado:   trab.estado,
      },
      documentos,
      stats,
    });

  } catch (error) {
    console.error("[api/rrhh/trabajadores/documentos] Error:", error);
    return NextResponse.json({ error: "No se pudo cargar el expediente." }, { status: 500 });
  }
}
