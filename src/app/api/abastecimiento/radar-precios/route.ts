/**
 * OBRAPRO CHILE — API: Radar de Precios de Insumos
 *
 * GET /api/abastecimiento/radar-precios?recursoId=...&recursoCodigo=...&descripcion=...
 *
 * Obtiene el precio de compra real en las últimas 3 OCs aprobadas de la organización.
 */

import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebaseAdmin";
import { verifyRequestAuth } from "@/lib/auth/apiAuth";
import { denyIfAnonimo } from "@/lib/auth/denyIfAnonimo";
import {
  extraerRadarPreciosInsumo,
  type RadarPreciosInsumo,
} from "@/lib/domain/abastecimiento/radarPrecios";
import type { OrdenCompra, EstadoOC } from "@/types/abastecimiento";

/** Quién ve los precios reales de compra: abastecimiento y presupuestos. */
const ROLES_RADAR_PRECIOS: readonly string[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "GERENTE_PROYECTO",
  "PRESUPUESTADOR",
  "BODEGUERO",
  "JEFE_TERRENO",
];

function toDate(val: unknown): Date {
  if (!val) return new Date();
  if (val instanceof Date) return val;
  if (typeof val === "object" && "toDate" in (val as Record<string, unknown>)) {
    return (val as { toDate: () => Date }).toDate();
  }
  if (typeof val === "string" || typeof val === "number") {
    const d = new Date(val);
    return isNaN(d.getTime()) ? new Date() : d;
  }
  return new Date();
}

export async function GET(req: NextRequest) {
  try {
    const auth = await verifyRequestAuth(req);
    if (auth.error !== null) return auth.error;
    const invitado = denyIfAnonimo(auth.payload);
    if (invitado) return invitado;

    // Sin claim de organización (usuario legacy) no se consulta: un filtro
    // `== undefined` no es un filtro de tenant válido.
    if (!auth.organizationId) {
      return NextResponse.json(
        { error: "Tu cuenta no tiene una organización activa. Vuelve a iniciar sesión." },
        { status: 400 },
      );
    }

    // Precios unitarios y proveedores de todas las OC: solo para quien compra
    // o presupuesta (el radar se usa en los APU). CLIENTE, ITO, SUBCONTRATISTA
    // y los roles sin relación con compras no los ven.
    const rol = auth.rolAplicacion || (auth.role === "owner" ? "SUPER_ADMIN" : undefined);
    if (auth.role === "lector" || !rol || !ROLES_RADAR_PRECIOS.includes(rol)) {
      return NextResponse.json(
        { error: "Tu rol no puede ver los precios de compra." },
        { status: 403 },
      );
    }

    const { searchParams } = new URL(req.url);
    const recursoId = searchParams.get("recursoId") || undefined;
    const recursoCodigo = searchParams.get("recursoCodigo") || undefined;
    const descripcion = searchParams.get("descripcion") || undefined;

    if (!recursoId && !recursoCodigo && !descripcion) {
      return NextResponse.json(
        { error: "Debe proveer recursoId, recursoCodigo o descripcion para consultar el radar." },
        { status: 400 },
      );
    }

    const db = adminDb();
    const snap = await db
      .collection("ordenes_compra")
      .where("organizationId", "==", auth.organizationId)
      .get();

    const ocs: OrdenCompra[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        organizationId: (data.organizationId ?? "") as string,
        proyectoId: (data.proyectoId ?? "") as string,
        proveedorId: (data.proveedorId ?? "") as string,
        proveedorNombre: (data.proveedorNombre ?? "Proveedor") as string,
        numero: (data.numero ?? docSnap.id) as string,
        estado: (data.estado ?? "BORRADOR") as EstadoOC,
        items: (data.items ?? []) as OrdenCompra["items"],
        subtotal: (data.subtotal ?? 0) as number,
        iva: (data.iva ?? 0) as number,
        total: (data.total ?? 0) as number,
        moneda: (data.moneda ?? "CLP") as OrdenCompra["moneda"],
        condicionesPago: (data.condicionesPago ?? "") as string,
        fechaEntregaEsperada: data.fechaEntregaEsperada ? toDate(data.fechaEntregaEsperada) : null,
        observaciones: (data.observaciones ?? "") as string,
        aprobadoPor: (data.aprobadoPor ?? null) as string | null,
        creadoPor: (data.creadoPor ?? "") as string,
        creadoEn: toDate(data.creadoEn),
        actualizadoEn: toDate(data.actualizadoEn),
      };
    });

    const radar: RadarPreciosInsumo | null = extraerRadarPreciosInsumo(
      { recursoId, recursoCodigo, descripcion },
      ocs,
      3,
    );

    return NextResponse.json({
      ok: true,
      radar,
    });
  } catch (err) {
    console.error("[api/abastecimiento/radar-precios GET]", err);
    return NextResponse.json(
      { error: "Error interno al consultar el radar de precios." },
      { status: 500 },
    );
  }
}
