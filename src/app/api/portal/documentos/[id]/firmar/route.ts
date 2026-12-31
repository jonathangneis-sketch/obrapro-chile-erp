/**
 * POST /api/portal/documentos/[id]/firmar
 *
 * Firma electrónica universal — permite firmar CUALQUIER tipo de documento
 * laboral desde el Portal del Trabajador usando un único endpoint genérico.
 *
 * Tipos de documento soportados:
 *  - "contrato"    → colección "contratos_trabajo"
 *  - "finiquito"   → colección "finiquitos"
 *  - "liquidacion" → colección "liquidaciones_sueldo"
 *  - "permiso"     → colección "vacaciones" (comprobante de feriado, solo aprobado)
 *
 * El tipo se pasa en el body: { "tipo": "contrato", "pin": "123456" }
 *
 * ── Seguridad ────────────────────────────────────────────────────────────────
 * - Autenticación: verificarSesionPortal (JWT del trabajador)
 * - PIN verificado server-side (no comparado en cliente)
 * - Rate limiting: 20 intentos/60s (firma) + 5 intentos PIN/5min
 * - Fecha, IP y actorId puestos por el servidor — nunca por el cliente
 * - Audit log en Firestore (colección "auditoria")
 * - Tenant aislado: el doc debe pertenecer al organizationId del sesión
 *
 * ── Respaldo ─────────────────────────────────────────────────────────────────
 * Cada firma queda registrada con:
 *   - firmadaEn (ISO timestamp del servidor)
 *   - firmaIp (IP del cliente)
 *   - firmadoPorUid (UID Firebase del trabajador)
 * Esto cumple con la Ley 19.799 sobre documentos electrónicos (firma
 * electrónica simple: identidad + fecha + voluntad expresada).
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionPortal } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { verificarPinFirma } from "@/lib/auth/pinFirma";

export const runtime = "nodejs";

const LIMITE_FIRMA    = { maxRequests: 20, windowMs: 60_000 };
const LIMITE_PIN      = { maxRequests: 5,  windowMs: 300_000 };

/** Colección de Firestore para cada tipo de documento. */
const COLECCION: Record<string, string> = {
  contrato:    "contratos_trabajo",
  finiquito:   "finiquitos",
  liquidacion: "liquidaciones_sueldo",
  permiso:     "vacaciones",
};

/** Campo que indica si el documento ya está firmado, por tipo. */
const CAMPO_FIRMADO: Record<string, string> = {
  contrato:    "firmadaEn",
  finiquito:   "firmadaEn",
  liquidacion: "firmadaEn",
  // `aprobadoEn` lo pone RR.HH. al aprobar: no es la firma del trabajador.
  permiso:     "firmadaEn",
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id }  = await params;
  const auth    = await verificarSesionPortal(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  // Rate limiting — firma
  const limiteFirma = await checkRateLimit(`firmar-doc:${sesion.uid}`, LIMITE_FIRMA);
  if (!limiteFirma.allowed) {
    return NextResponse.json({ error: "Demasiados intentos seguidos. Espera un momento." }, { status: 429 });
  }

  try {
    const body = await request.json().catch(() => ({})) as { tipo?: string; pin?: string };
    const tipo = (body.tipo ?? "contrato").toLowerCase();

    const coleccion = COLECCION[tipo];
    if (!coleccion) {
      return NextResponse.json(
        { error: `Tipo de documento no reconocido: "${tipo}". Tipos válidos: ${Object.keys(COLECCION).join(", ")}.` },
        { status: 400 },
      );
    }

    // ── 1. Verificar PIN ──────────────────────────────────────────────────
    const limitePin = await checkRateLimit(`pin-intento:${sesion.uid}`, LIMITE_PIN);
    if (!limitePin.allowed) {
      return NextResponse.json({ error: "Demasiados intentos de PIN. Espera unos minutos." }, { status: 429 });
    }

    const pinCheck = await verificarPinFirma(sesion.trabajadorId, body.pin);
    if (!pinCheck.ok) {
      return NextResponse.json(
        { error: pinCheck.error, pinNoConfigurado: pinCheck.pinNoConfigurado, pinDebeCambiar: pinCheck.pinDebeCambiar },
        { status: pinCheck.status },
      );
    }

    // ── 2. Obtener el documento ───────────────────────────────────────────
    const db    = adminDb();
    const snap  = await db.collection(coleccion).doc(id).get();

    if (!snap.exists) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    const data = snap.data()!;

    // Verificación de tenant + propiedad del documento
    if (data.organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "Documento no encontrado." }, { status: 404 });
    }

    // Solo el propio trabajador puede firmar su documento
    const esDelTrabajador =
      data.trabajadorId === sesion.trabajadorId ||
      data.firmadoPorId  === sesion.trabajadorId;

    if (!esDelTrabajador) {
      return NextResponse.json({ error: "No tienes permiso para firmar este documento." }, { status: 403 });
    }

    // ── 3. Verificar estado del documento ─────────────────────────────────
    // Contratos en borrador no se pueden firmar
    if (tipo === "contrato" && data.estadoContrato === "borrador") {
      return NextResponse.json(
        { error: "Este contrato todavía no está disponible para firma." },
        { status: 409 },
      );
    }

    // Igual que en `liquidaciones/[id]/firmar`: solo lo emitido con PDF.
    if (tipo === "liquidacion" && (data.estado === "borrador" || !data.pdfStoragePath)) {
      return NextResponse.json(
        { error: "Esta liquidación todavía no está emitida oficialmente." },
        { status: 409 },
      );
    }

    // Un feriado solo se firma cuando RR.HH. ya lo aprobó.
    if (tipo === "permiso" && data.estado !== "Aprobado") {
      return NextResponse.json(
        { error: "Esta solicitud todavía no está aprobada." },
        { status: 409 },
      );
    }

    // Si ya tiene firma, no se puede re-firmar
    const campoFirmado = CAMPO_FIRMADO[tipo];
    if (data[campoFirmado] || data.firmado === true) {
      return NextResponse.json({ error: "Este documento ya fue firmado.", yaFirmada: true }, { status: 409 });
    }

    // ── 4. Registrar la firma en Firestore (transacción) ──────────────────
    const firmadaEn = new Date().toISOString();
    const firmaIp   = getClientIp(request);

    await db.runTransaction(async (tx) => {
      const refSnap = await tx.get(db.collection(coleccion).doc(id));
      if (!refSnap.exists) throw new Error("Documento no encontrado en transacción.");
      const refData = refSnap.data()!;
      if (refData[campoFirmado] || refData.firmado === true) throw new Error("ya_firmado");
      if (tipo === "permiso" && refData.estado !== "Aprobado") throw new Error("no_aprobado");

      tx.update(db.collection(coleccion).doc(id), {
        firmado:          true,
        firmadaEn,
        firmaIp,
        firmadoPorUid:    sesion.uid,
        firmadoPorId:     sesion.trabajadorId,
      });
    });

    // ── 5. Auditoría ──────────────────────────────────────────────────────
    await registrarAuditoria({
      organizationId: sesion.organizationId,
      entidad:        coleccion,
      entidadId:      id,
      accion:         "firmado_por_trabajador",
      realizadoPor:   sesion.uid,
      rolUsuario:     "PORTAL_TRABAJADOR",
      valorNuevo:     { firmadaEn, tipo, trabajadorId: sesion.trabajadorId },
      motivo:         `Firma electrónica simple (Ley 19.799) desde Portal del Trabajador — tipo: ${tipo}`,
      ipCliente:      firmaIp,
    });

    return NextResponse.json({ ok: true, firmadaEn, tipo });

  } catch (error: unknown) {
    if (error instanceof Error && error.message === "ya_firmado") {
      return NextResponse.json({ error: "Este documento ya fue firmado.", yaFirmada: true }, { status: 409 });
    }
    if (error instanceof Error && error.message === "no_aprobado") {
      return NextResponse.json({ error: "Esta solicitud todavía no está aprobada." }, { status: 409 });
    }
    console.error("[api/portal/documentos/firmar] Error:", error);
    return NextResponse.json({ error: "No se pudo registrar la firma." }, { status: 500 });
  }
}
