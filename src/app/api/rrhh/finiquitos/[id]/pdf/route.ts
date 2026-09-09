/**
 * GET  /api/rrhh/finiquitos/[id]/pdf
 *
 * Genera (si no existe) y sirve el PDF oficial del finiquito.
 *
 * ── Por qué NO generamos en el cliente ──────────────────────────────────────
 * La página `/dashboard/rrhh/finiquitos` tenía una función `exportarFiniquitoPDF`
 * que usaba jsPDF en el navegador. Ese PDF:
 *   - No quedaba archivado en ningún lado.
 *   - No era el mismo que vería el trabajador en su portal.
 *   - Carecía de hash de integridad ni código de verificación.
 *
 * Ahora el único PDF válido para un finiquito es el que genera este endpoint,
 * se sube a Firebase Storage con su SHA-256 y se vincula en Firestore.
 * RRHH y el trabajador descargan siempre el mismo archivo.
 *
 * ── Roles autorizados ────────────────────────────────────────────────────────
 * Los mismos que para liquidaciones: SUPER_ADMIN | ADMIN | RRHH | CONTADOR.
 */
import { NextRequest, NextResponse } from "next/server";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { documentosLaboralesAdminRepository } from "@/lib/repositories/DocumentosLaboralesAdminRepository";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { organizacionService } from "@/lib/services/organizacionService";
import {
  generarYSubirFiniquitoPdf,
  descargarPdfFiniquito,
  rutaStorageFiniquito,
} from "@/lib/services/pdf/finiquitoPdfService";
import { adminStorage } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  // ── 1. Autenticación y autorización ────────────────────────────────────────
  const auth = await verificarSesionStaff(request, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    // ── 2. Obtener el finiquito (con verificación de tenant) ────────────────
    const finiquito = await documentosLaboralesAdminRepository.getFiniquito(
      id,
      auth.sesion.organizationId,
    );
    if (!finiquito) {
      return NextResponse.json({ error: "Finiquito no encontrado." }, { status: 404 });
    }

    // ── 3. Si el PDF ya existe en Storage, servirlo directamente ───────────
    const storagePath = rutaStorageFiniquito(finiquito);
    const existingBuffer = await descargarPdfFiniquito(storagePath);

    if (existingBuffer) {
      const rut = finiquito.trabajadorId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10);
      return new NextResponse(new Uint8Array(existingBuffer), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="Finiquito_${rut}.pdf"`,
          "Cache-Control": "private, no-store, max-age=0",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    // ── 4. Si NO existe, generarlo ahora (primera vez o re-generación) ─────
    const [trabajador, org] = await Promise.all([
      rrhhDocumentosApplicationService
        .listTrabajadores(auth.sesion.organizationId)
        .then((list) => list.find((t) => t.id === finiquito.trabajadorId) ?? null),
      organizacionService.obtener(auth.sesion.organizationId),
    ]);

    if (!trabajador) {
      return NextResponse.json(
        { error: "Trabajador vinculado al finiquito no encontrado." },
        { status: 404 },
      );
    }
    if (!org) {
      return NextResponse.json(
        { error: "Datos de la organización no disponibles." },
        { status: 404 },
      );
    }

    const resultado = await generarYSubirFiniquitoPdf({
      finiquito,
      trabajador: {
        nombres:   trabajador.nombres,
        apellidos: trabajador.apellidos,
        rut:       trabajador.rut,
        cargo:     trabajador.cargoId,
      },
      empresa: {
        nombre:         org.razonSocial ?? org.nombre ?? "Empresa",
        rut:            org.rut ?? "—",
        representante:  (org as any).representanteLegal,
      },
    });

    return new NextResponse(new Uint8Array(resultado.buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="Finiquito_${trabajador.rut}.pdf"`,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "X-PDF-Hash": resultado.pdfHash,
      },
    });
  } catch (error) {
    console.error("[api/rrhh/finiquitos/pdf] Error:", error);
    return NextResponse.json(
      { error: "No se pudo generar el documento." },
      { status: 500 },
    );
  }
}
