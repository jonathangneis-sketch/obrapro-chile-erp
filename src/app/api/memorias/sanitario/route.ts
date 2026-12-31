/**
 * POST /api/memorias/sanitario
 *
 * Genera la memoria de cálculo sanitaria (RIDAA) en formato PDF server-side.
 * La verificación del plan PRO ocurre aquí con Firebase Admin SDK —
 * el client-side gate (useProGate) es sólo UX, este endpoint es la barrera real.
 *
 * Flujo:
 *   1. Verifica JWT Firebase ID Token (Authorization: Bearer <token>)
 *   2. Lee organizationId del token decodificado
 *   3. Consulta plan activo en Firestore Admin
 *   4. Rechaza con 403 si plan.pdfExport === false
 *   5. Genera PDF con SanitarioMemoGenerator (jsPDF en Node 18+)
 *   6. Devuelve buffer application/pdf
 */

import { empresaDocumentoDesdeOrganizacion } from "@/lib/pdf/marca/empresaDocumento";
import { NextRequest, NextResponse } from "next/server";
import { limitar } from "@/lib/security/limiteUsuario";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { getPlanWithLimits } from "@/lib/services/planService";
import {
  SanitarioMemoGenerator,
  type SanitarioMemoPayload,
} from "@/lib/services/pdf/generators/SanitarioMemoGenerator";
import { nombreArchivoSeguro } from "@/lib/api/nombreArchivo";

// jsPDF necesita Node.js runtime — NO usar Edge
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_LINEAS_BOM = 1000;

function isValidPayload(p: unknown): p is SanitarioMemoPayload {
  if (!p || typeof p !== "object") return false;
  const o = p as Record<string, unknown>;
  return (
    typeof o.projectName === "string" &&
    typeof o.clientName === "string" &&
    typeof o.date === "string" &&
    Array.isArray(o.bomData)
  );
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── 1. Autenticación ────────────────────────────────────────────────
  const authHeader = request.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const idToken = authHeader.slice(7);
  let organizationId: string;
  let uid: string;

  try {
    const decoded = await verificarIdToken(idToken);
    const invitado = denyIfAnonimo(decoded);
    if (invitado) return invitado;
    organizationId =
      (decoded["organizationId"] as string | undefined) ?? `org_${decoded.uid}`;
    uid = decoded.uid;
  } catch {
    return NextResponse.json(
      { error: "Token inválido o expirado" },
      { status: 401 },
    );
  }

  const tope = await limitar(`memorias:${uid}`, 10);
  if (tope) return tope;

  // ── 2. Gate PRO server-side ──────────────────────────────────────────
  const { limits } = await getPlanWithLimits(organizationId);
  if (!limits.pdfExport) {
    return NextResponse.json(
      {
        error: "La exportación PDF viene desde el plan Profesional OGUC.",
        upgrade: true,
      },
      { status: 403 },
    );
  }

  // ── 3. Validar payload ───────────────────────────────────────────────
  let payload: SanitarioMemoPayload;
  try {
    const body = (await request.json()) as { payload?: unknown };
    if (!isValidPayload(body.payload)) {
      return NextResponse.json(
        {
          error:
            "Payload incompleto — se requieren projectName, clientName, date y bomData",
        },
        { status: 400 },
      );
    }
    if (body.payload.bomData.length > MAX_LINEAS_BOM) {
      return NextResponse.json(
        { error: `La cubicación admite hasta ${MAX_LINEAS_BOM} líneas.` },
        { status: 400 },
      );
    }
    payload = body.payload;
  } catch {
    return NextResponse.json(
      { error: "Body JSON malformado" },
      { status: 400 },
    );
  }

  // ── 4. Generar PDF ───────────────────────────────────────────────────
  try {
    // Membrete con el logo de la empresa (en el servidor se pasa explícito).
    const orgSnap = await adminDb().collection("organizaciones").doc(organizationId).get().catch(() => null);
    const generator = new SanitarioMemoGenerator().conEmpresa(
      empresaDocumentoDesdeOrganizacion(orgSnap?.exists ? (orgSnap.data() as Record<string, unknown>) : null),
    );
    const doc = generator.generate(payload);
    const buffer = await doc.toBuffer();

    const safeName = nombreArchivoSeguro(payload.projectName, "obra").slice(0, 60);
    const filename = `memoria_sanitaria_${safeName}_${Date.now()}.pdf`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, no-cache, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[/api/memorias/sanitario] Error generando PDF:", err);
    return NextResponse.json(
      { error: "Error interno al generar el PDF" },
      { status: 500 },
    );
  }
}
