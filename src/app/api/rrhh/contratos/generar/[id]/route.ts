/**
 * POST /api/rrhh/contratos/generar
 *
 * Genera el PDF oficial de un contrato de trabajo y lo sube a Firebase Storage.
 * Actualiza el documento en Firestore con la ruta del PDF y el hash de integridad.
 *
 * ── Flujo ─────────────────────────────────────────────────────────────────
 * 1. Autentica al usuario (RRHH, ADMIN, SUPER_ADMIN).
 * 2. Lee el contrato de Firestore (verifica tenant).
 * 3. Lee el trabajador y la organización para poblar el PDF.
 * 4. Genera el PDF con @react-pdf/renderer + hash SHA-256.
 * 5. Sube el PDF a Storage.
 * 6. Actualiza Firestore: pdfStoragePath, pdfHash, pdfGeneradoEn.
 * 7. Retorna el buffer como application/pdf (descarga inmediata en el navegador).
 *
 * ── Por qué aquí y no en el cliente ────────────────────────────────────────
 * Idéntica razón que liquidaciones y finiquitos: el PDF generado en el cliente
 * (jsPDF) no queda archivado, no tiene hash ni código de verificación, y el
 * trabajador nunca lo ve en su portal. El motor server-side produce el único
 * documento válido.
 */
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { NextRequest, NextResponse } from "next/server";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import {
  generarYSubirContratoPdf,
  descargarPdfContrato,
  rutaStorageContrato,
  numeroDocumentoContrato,
} from "@/lib/services/pdf/contratoPdfService";
import { FieldValue } from "firebase-admin/firestore";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import type { ContratoTrabajo } from "@/types/rrhh";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";

export const runtime  = "nodejs";
export const maxDuration = 60;

const LIMITE_GENERACION = { maxRequests: 20, windowMs: 60_000 };

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Sirve el PDF ya generado (sin re-generarlo)
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    const snap = await adminDb().collection("contratos_trabajo").doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
    const contrato = { id: snap.id, ...snap.data() } as ContratoTrabajo;
    if (contrato.organizationId !== auth.sesion.organizationId) {
      return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
    }

    const storagePath = rutaStorageContrato(contrato);
    const buffer = await descargarPdfContrato(storagePath);
    if (!buffer) {
      return NextResponse.json({ error: "El PDF aún no ha sido generado. Usa POST para generarlo." }, { status: 409 });
    }

    const nombre = nombreArchivoSeguro(`Contrato_${numeroDocumentoContrato(contrato)}.pdf`, "Contrato.pdf");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":           "application/pdf",
        "Content-Disposition":    `inline; filename="${nombre}"`,
        "Cache-Control":          "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/contratos/generar GET] Error:", error);
    return NextResponse.json({ error: "No se pudo descargar el contrato." }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`generar-contrato:${sesion.uid}`, LIMITE_GENERACION);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas generaciones seguidas. Espera un momento." },
      { status: 429 },
    );
  }

  try {
    // 1. Obtener contrato (con verificación de tenant)
    const snap = await adminDb().collection("contratos_trabajo").doc(id).get();
    if (!snap.exists) return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
    const contrato = { id: snap.id, ...snap.data() } as ContratoTrabajo;
    if (contrato.organizationId !== sesion.organizationId) {
      return NextResponse.json({ error: "Contrato no encontrado." }, { status: 404 });
    }
    // Un contrato firmado no se regenera: el PDF y su hash son los que el
    // trabajador firmó. Cambios posteriores van por anexo.
    if (contrato.firmado || contrato.firmadaEn) {
      return NextResponse.json(
        { error: "Este contrato ya fue firmado y su PDF no se puede regenerar. Para cambios, emite un anexo." },
        { status: 409 },
      );
    }

    // 2. Obtener trabajador y organización
    const [trabajador, org] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(contrato.trabajadorId, sesion.organizationId),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
    ]);

    if (!trabajador) {
      return NextResponse.json({ error: "Trabajador del contrato no encontrado." }, { status: 404 });
    }
    if (!org) {
      return NextResponse.json({ error: "Datos de la organización no disponibles." }, { status: 404 });
    }

    // 3. Generar PDF y subir a Storage
    const resultado = await generarYSubirContratoPdf({
      contrato,
      trabajador: {
        nombres:      trabajador.nombres,
        apellidos:    trabajador.apellidos,
        rut:          trabajador.rut,
        cargo:        trabajador.cargoId,
        direccion:       trabajador.direccion,
        comuna:          trabajador.comuna,
        nacionalidad:    trabajador.nacionalidad,
        estadoCivil:     trabajador.estadoCivil,
        fechaNacimiento: trabajador.fechaNacimiento,
        afp:             trabajador.afp,
        prevision:       trabajador.prevision,
        // Art. 10 N°2 (Ley 21.327): correo de las partes. Personal primero.
        correo:          correoDeTrabajador(trabajador) ?? undefined,
      },
      // Membrete completo con el logo que la empresa subió en su perfil.
      empresa: empresaDocumentoDesdeOrganizacion(org as unknown as Record<string, unknown>),
      appOrigin: resolverAppOrigin(request),
    });

    // 4. Actualizar Firestore con la ruta del PDF y metadata de integridad
    await adminDb().collection("contratos_trabajo").doc(id).update({
      ...(resultado.almacenado ? { pdfStoragePath: resultado.storagePath } : {}),
      pdfHash:        resultado.pdfHash,
      contenidoHash:  resultado.contenidoHash,
      codigoVerificacion: resultado.codigoVerificacion,
      pdfGeneradoEn:  FieldValue.serverTimestamp(),
      pdfGeneradoPor: sesion.uid,
      estadoContrato: contrato.estadoContrato === "borrador" ? "borrador" : contrato.estadoContrato,
    });

    // 5. Servir el PDF directamente (descarga/preview en el navegador)
    const nombre = nombreArchivoSeguro(`Contrato_${numeroDocumentoContrato(contrato)}.pdf`, "Contrato.pdf");
    return new NextResponse(new Uint8Array(resultado.buffer), {
      status: 200,
      headers: {
        "Content-Type":           "application/pdf",
        "Content-Disposition":    `inline; filename="${nombre}"`,
        "Cache-Control":          "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "X-PDF-Hash":             resultado.pdfHash,
        "X-Codigo-Verificacion":  resultado.codigoVerificacion,
      },
    });
  } catch (error) {
    console.error("[api/rrhh/contratos/generar POST] Error:", error);
    return NextResponse.json({ error: "No se pudo generar el contrato." }, { status: 500 });
  }
}
