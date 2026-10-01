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
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff, ROLES_NOMINA } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { generarLRE } from "@/lib/services/lreService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";
import type { Trabajador } from "@/types/rrhh";

export const runtime = "nodejs";

const LIQUIDACIONES = "liquidaciones_sueldo";
const TRABAJADORES = "trabajadores";
const TOPE_NOMINA = 500;

export async function POST(req: NextRequest) {
  // ── Auth ──────────────────────────────────────────────────────────────────
  // Token verificado (con revocación) + rol con acceso a nómina + módulo
  // contratado. Antes solo se validaba el token: cualquier rol de la
  // organización podía descargar el libro de remuneraciones completo.
  const auth = await verificarSesionStaff(req, ROLES_NOMINA);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const orgId = auth.sesion.organizationId;
  const acceso = await verificarModuloDelPlan(orgId, "rrhh");
  if (!acceso.ok) {
    return NextResponse.json({ error: acceso.error }, { status: acceso.status });
  }

  // ── Input ─────────────────────────────────────────────────────────────────
  let periodo: string;
  try {
    const body = await req.json();
    periodo = body?.periodo;
  } catch {
    return NextResponse.json({ error: "Body JSON inválido" }, { status: 400 });
  }

  if (!periodo || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodo)) {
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

    // Un libro de remuneraciones truncado en silencio es peor que un error:
    // se llegó al tope de lectura, así que el archivo podría quedar incompleto.
    if (liqSnap.size >= TOPE_NOMINA) {
      return NextResponse.json(
        {
          error:
            `El período ${periodo} tiene ${TOPE_NOMINA} o más liquidaciones y el archivo podría quedar incompleto. ` +
            "Contacta a soporte para generarlo por tramos.",
        },
        { status: 413 },
      );
    }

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
