/**
 * GET  /api/rrhh/cartas-aviso/[id]  — descarga la carta ya generada.
 * POST /api/rrhh/cartas-aviso/[id]  — genera el PDF de la carta de aviso
 *                                     del Art. 162 CT, lo sube a Storage
 *                                     y actualiza Firestore.
 *
 * Requiere rol RRHH / ADMIN / SUPER_ADMIN.
 * Colección Firestore: `cartas_aviso_162`.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import {
  generarYSubirCartaPdf,
  descargarPdfCarta,
  rutaStorageCarta,
  numeroDocumentoCarta,
} from "@/lib/services/pdf/cartaAvisoPdfService";
import type { CartaAviso162 } from "@/lib/services/pdf/generators/CartaAvisoPdfDocument";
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
    const snap = await adminDb().collection("cartas_aviso_162").doc(id).get();
    if (!snap.exists)
      return NextResponse.json(
        { error: "Carta no encontrada." },
        { status: 404 },
      );
    const carta = { id: snap.id, ...snap.data() } as CartaAviso162;
    if (carta.organizationId !== auth.sesion.organizationId) {
      return NextResponse.json(
        { error: "Carta no encontrada." },
        { status: 404 },
      );
    }

    const storagePath = rutaStorageCarta(carta);
    const buffer = await descargarPdfCarta(storagePath);
    if (!buffer) {
      return NextResponse.json(
        { error: "El PDF aún no ha sido generado. Usa POST para generarlo." },
        { status: 409 },
      );
    }

    const nombre = nombreArchivoSeguro(`CartaAviso_${numeroDocumentoCarta(carta)}.pdf`, "CartaAviso.pdf");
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
    console.error("[api/rrhh/cartas-aviso GET] Error:", error);
    return NextResponse.json(
      { error: "No se pudo descargar la carta." },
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

  const limite = await checkRateLimit(`generar-carta:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json(
      { error: "Demasiadas generaciones seguidas. Espera un momento." },
      { status: 429 },
    );
  }

  try {
    // 1. Obtener la carta (verificación de tenant incluida)
    const snap = await adminDb().collection("cartas_aviso_162").doc(id).get();
    if (!snap.exists)
      return NextResponse.json(
        { error: "Carta no encontrada." },
        { status: 404 },
      );
    const carta = { id: snap.id, ...snap.data() } as CartaAviso162;
    if (carta.organizationId !== sesion.organizationId) {
      return NextResponse.json(
        { error: "Carta no encontrada." },
        { status: 404 },
      );
    }

    // 2. Datos del trabajador y la organización
    const [trabajador, org] = await Promise.all([
      liquidacionAdminRepository.getTrabajador(
        carta.trabajadorId,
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
    const resultado = await generarYSubirCartaPdf({
      carta,
      trabajador: {
        nombres: trabajador.nombres,
        apellidos: trabajador.apellidos,
        rut: trabajador.rut,
        cargo: trabajador.cargoId,
        fechaIngreso: trabajador.fechaIngreso,
      },
      empresa: empresaDocumentoDesdeOrganizacion(
        org as unknown as Record<string, unknown>,
      ),
      appOrigin: resolverAppOrigin(request),
    });

    // 4. Actualizar Firestore
    await adminDb().collection("cartas_aviso_162").doc(id).update({
      ...(resultado.almacenado ? { pdfStoragePath: resultado.storagePath } : {}),
      pdfHash: resultado.pdfHash,
      contenidoHash: resultado.contenidoHash,
      codigoVerificacion: resultado.codigoVerificacion,
      pdfGeneradoEn: FieldValue.serverTimestamp(),
      pdfGeneradoPor: sesion.uid,
    });

    // 5. Servir el PDF
    const nombre = nombreArchivoSeguro(`CartaAviso_${numeroDocumentoCarta(carta)}.pdf`, "CartaAviso.pdf");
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
    console.error("[api/rrhh/cartas-aviso POST] Error:", error);
    return NextResponse.json(
      { error: "No se pudo generar la carta de aviso." },
      { status: 500 },
    );
  }
}
