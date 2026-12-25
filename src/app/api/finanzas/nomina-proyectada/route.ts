/**
 * GET /api/finanzas/nomina-proyectada
 *
 * Costo mensual proyectado de la nómina de la organización, como UNA cifra
 * (`{ totalMensual, trabajadoresActivos, sinSueldo }`). Alimenta el Flujo de
 * Caja. No devuelve ni sueldos ni nombres: el gerente de proyecto necesita el
 * total, no la ficha de cada persona. La organización sale del token.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import {
  proyectarNominaMensual,
  type LiquidacionParaNomina,
  type TrabajadorParaNomina,
} from "@/lib/domain/hr/nominaProyectada";
import { fechaIngresoISODeTimestamp } from "@/lib/domain/hr/antiguedadServicio";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";

export const runtime = "nodejs";

/** Mismos roles que ven Finanzas (`rolesPermitidos('finanzas_facturacion')`) más RRHH. */
const ROLES_NOMINA_PROYECTADA = ["SUPER_ADMIN", "ADMIN", "RRHH", "CONTADOR", "GERENTE_PROYECTO"] as const;
const LIMITE = { maxRequests: 60, windowMs: 60_000 };

export async function GET(request: NextRequest) {
  const auth = await verificarSesionStaff(request, ROLES_NOMINA_PROYECTADA);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  const limite = await checkRateLimit(`nomina-proy:${sesion.uid}`, LIMITE);
  if (!limite.allowed) {
    return NextResponse.json({ error: "Demasiadas solicitudes. Espera un momento." }, { status: 429 });
  }

  try {
    const db = adminDb();
    const [trabSnap, liqSnap] = await Promise.all([
      db
        .collection("trabajadores")
        .where("organizationId", "==", sesion.organizationId)
        .where("estado", "==", "activo")
        .get(),
      db
        .collection("liquidaciones_sueldo")
        .where("organizationId", "==", sesion.organizationId)
        .limit(2000)
        .get(),
    ]);

    const trabajadores: TrabajadorParaNomina[] = trabSnap.docs.map((d) => ({
      id: d.id,
      sueldoBase: typeof d.data().sueldoBase === "number" ? (d.data().sueldoBase as number) : undefined,
      fechaIngresoISO: fechaIngresoISODeTimestamp(d.data().fechaIngreso),
    }));
    const liquidaciones: LiquidacionParaNomina[] = liqSnap.docs.map((d) => {
      const x = d.data() as Record<string, unknown>;
      return {
        trabajadorId: String(x.trabajadorId ?? ""),
        periodo: typeof x.periodo === "string" ? x.periodo : undefined,
        totalImponible: Number(x.totalImponible ?? 0),
        totalNoImponible: Number(x.totalNoImponible ?? 0),
      };
    });

    return NextResponse.json(proyectarNominaMensual(trabajadores, liquidaciones));
  } catch (error) {
    console.error("[api/finanzas/nomina-proyectada] Error:", error);
    return NextResponse.json({ error: "No se pudo calcular la nómina proyectada." }, { status: 500 });
  }
}
