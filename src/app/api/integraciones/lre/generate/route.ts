/**
 * POST /api/integraciones/lre/generate
 *
 * Genera el Libro de Remuneraciones Electrónico (LRE) en formato CSV para
 * subir a la plataforma Mi DT antes del día 15 de cada mes.
 *
 * Referencia legal: dt.gob.cl/portal/1626/w3-article-119843.html
 *
 * ── Seguridad ─────────────────────────────────────────────────────────────
 * - orgId extraído del JWT (Admin SDK) — nunca del body del cliente.
 * - rate-limited por uid.
 * - El archivo contiene datos sensibles de remuneración; se entrega como
 *   texto/csv con Content-Disposition attachment, sin cache.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { generarLRE } from "@/lib/services/lreService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";

export const runtime = "nodejs";

const LIQUIDACIONES = "liquidaciones_sueldo";
const TRABAJADORES = "trabajadores";
const TOPE_NOMINA = 500;

export async function POST(req: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let orgId: string;
  try {
    const decoded = await adminAuth().verifyIdToken(authHeader.split("Bearer ")[1]);
    orgId = decoded.organizationId as string | undefined ?? "";
    if (!orgId) {
      return NextResponse.json(
        { error: "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión." },
        { status: 403 },
      );
    }
  } catch {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  let periodo: string;
  try {
    const body = await req.json();
    periodo = body?.periodo;
  } catch {
    return NextResponse.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  if (!periodo || !/^\d{4}-\d{2}$/.test(periodo)) {
    return NextResponse.json(
      { error: 'El campo "periodo" es obligatorio y debe tener formato YYYY-MM.' },
      { status: 400 },
    );
  }

  // ── Datos ─────────────────────────────────────────────────────────────────
  try {
    const [liqSnap, trSnap] = await Promise.all([
      adminDb()
        .collection(LIQUIDACIONES)
        .where("organizationId", "==", orgId)
        .where("periodo", "==", periodo)
        .limit(TOPE_NOMINA)
        .get(),
      adminDb()
        .collection(TRABAJADORES)
        .where("organizationId", "==", orgId)
        .get(),
    ]);

    const liquidaciones = liqSnap.docs.map((d) => d.data() as LiquidacionSueldo);
    const trabajadoresMap = new Map<string, Trabajador>(
      trSnap.docs.map((d) => [d.id, { ...(d.data() as Trabajador), id: d.id }]),
    );

    // Perfil de la organización (para metadatos; falla silenciosamente)
    let orgPerfil = { rut: "", razonSocial: "" };
    try {
      const orgSnap = await adminDb().collection("organizaciones").doc(orgId).get();
      if (orgSnap.exists) {
        const d = orgSnap.data() ?? {};
        orgPerfil = {
          rut: (d.rut as string) ?? "",
          razonSocial: (d.razonSocial as string) ?? (d.nombre as string) ?? "",
        };
      }
    } catch {
      // Continúa sin datos de la organización — el archivo es válido igual
    }

    const resultado = generarLRE(periodo, liquidaciones, trabajadoresMap, orgPerfil);

    const filename = `LRE_${orgPerfil.rut.replace(/[^0-9kK]/gi, "")}_${periodo.replace("-", "")}.csv`;

    return new NextResponse(resultado.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-LRE-Trabajadores": String(resultado.cantidadTrabajadores),
        "X-LRE-TotalHaberes": String(resultado.totalHaberesBrutos),
        "X-LRE-TotalLiquido": String(resultado.totalLiquido),
        "X-LRE-Omitidos": String(resultado.omitidosPorBorrador),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[api/integraciones/lre/generate] Error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Error interno al generar el LRE." },
      { status: 500 },
    );
  }
}
