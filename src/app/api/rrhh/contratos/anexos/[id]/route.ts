/**
 * GET  /api/rrhh/contratos/anexos/[id]  — descarga el PDF ya generado.
 * POST /api/rrhh/contratos/anexos/[id]  — genera el PDF, lo sube a Storage
 *                                         y actualiza Firestore.
 *
 * Requiere rol RRHH / ADMIN / SUPER_ADMIN.
 * Colección Firestore: `contratos_anexos`.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import {
  generarYSubirAnexoPdf,
  descargarPdfAnexo,
  rutaStorageAnexo,
  numeroDocumentoAnexo,
} from "@/lib/services/pdf/anexoContratoPdfService";
import type { AnexoContrato } from "@/lib/services/pdf/generators/AnexoContratoPdfDocument";
import { FieldValue } from "firebase-admin/firestore";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

export const runtime = "nodejs";
export const maxDuration = 60;

const LIMITE = { maxRequests: 20, windowMs: 60_000 };

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }

  try {
    const snap = await adminDb().collection("contratos_anexos").doc(id).get();
    if (!snap.exists)
      return NextResponse.json(
        { error: "Anexo no encontrado." },
        { status: 404 },
      );
    const anexo = { id: snap.id, ...snap.data() } as AnexoContrato;
    if (anexo.organizationId !== auth.sesion.organizationId) {
      return NextResponse.json(
        { error: "Anexo no encontrado." },
        { status: 404 },
      );
    }

    const storagePath = rutaStorageAnexo(anexo);
    const buffer = await descargarPdfAnexo(storagePath);
    if (!buffer) {
      return NextResponse.json(
        { error: "El PDF aún no ha sido generado. Usa POST para generarlo." },
        { status: 409 },
      );
    }

    const nombre = nombreArchivoSeguro(`Anexo_${numeroDocumentoAnexo(anexo)}.pdf`, "Anexo.pdf");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombre}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[api/rrhh/contratos/anexos GET] Error:", error);
    return NextResponse.json(
      { error: "No se pudo descargar el anexo." },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok)
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  // Candado de PLAN (no de rol): el módulo RRHH debe estar contratado.
  const accesoModulo = await verificarModuloDelPlan(auth.sesion.organizationId, "rrhh");
  if (!accesoModulo.ok) {
    return NextResponse.json({ error: accesoModulo.error }, { status: accesoModulo.status });
  }
  const { sesion } = auth;

  const limite = await checkRateLimit(`generar-anexo:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas generaciones seguidas. Espera un momento." },
      { status: 429 },
    );
  }

  try {
    // 1. Obtener el anexo (verificación de tenant incluida)
    const snap = await adminDb().collection("contratos_anexos").doc(id).get();
    if (!snap.exists)
      return NextResponse.json(
        { error: "Anexo no encontrado." },
        { status: 404 },
      );
    const anexo = { id: snap.id, ...snap.data() } as AnexoContrato;
    if (anexo.organizationId !== sesion.organizationId) {
      return NextResponse.json(
        { error: "Anexo no encontrado." },
        { status: 404 },
      );
    }

    // 2. Datos del trabajador y la organización
    const [trabajador, org] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(
        anexo.trabajadorId,
        sesion.organizationId,
      ),
      liquidacionAdminRepository.getOrganizacionCompleta(sesion.organizationId),
    ]);

    if (!trabajador) {
      return NextResponse.json(
        { error: "Trabajador no encontrado." },
        { status: 404 },
      );
    }
    if (!org) {
      return NextResponse.json(
        { error: "Datos de la organización no disponibles." },
        { status: 404 },
      );
    }

    // 3. Generar PDF y subir a Storage
    const resultado = await generarYSubirAnexoPdf({
      anexo,
      trabajador: {
        nombres: trabajador.nombres,
        apellidos: trabajador.apellidos,
        rut: trabajador.rut,
        cargo: trabajador.cargoId,
      },
      empresa: empresaDocumentoDesdeOrganizacion(
        org as unknown as Record<string, unknown>,
      ),
      appOrigin: resolverAppOrigin(request),
    });

    // 4. Actualizar Firestore
    await adminDb().collection("contratos_anexos").doc(id).update({
      ...(resultado.almacenado ? { pdfStoragePath: resultado.storagePath } : {}),
      pdfHash: resultado.pdfHash,
      contenidoHash: resultado.contenidoHash,
      codigoVerificacion: resultado.codigoVerificacion,
      pdfGeneradoEn: FieldValue.serverTimestamp(),
      pdfGeneradoPor: sesion.uid,
    });

    // 5. Servir el PDF
    const nombre = nombreArchivoSeguro(`Anexo_${numeroDocumentoAnexo(anexo)}.pdf`, "Anexo.pdf");
    return new NextResponse(new Uint8Array(resultado.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${nombre}"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "X-PDF-Hash": resultado.pdfHash,
        "X-Codigo-Verificacion": resultado.codigoVerificacion,
      },
    });
  } catch (error) {
    console.error("[api/rrhh/contratos/anexos POST] Error:", error);
    return NextResponse.json(
      { error: "No se pudo generar el anexo." },
      { status: 500 },
    );
  }
}
