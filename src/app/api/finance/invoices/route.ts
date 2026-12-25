import { NextRequest, NextResponse } from "next/server";
import { leerCuerpoJson, MENSAJE_CUERPO_NO_JSON } from "@/lib/infrastructure/leerCuerpoJson";
import { z } from "zod";
import { FinanceRepository } from "@/lib/finance/financeRepository";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import type { RolObrasPro } from "@/types/core";

/**
 * Roles que pueden crear facturas. Misma nomenclatura que
 * `/api/v1/finance/invoices`.
 *
 * Antes esta ruta solo comprobaba que el header `authorization` empezara por
 * "Bearer " (sin verificar el token) y aceptaba `organizationId` desde el body:
 * cualquiera, sin sesión, podía escribir facturas en el tenant que quisiera.
 * Ahora la identidad y el tenant salen del ID token verificado; el body ya no
 * puede elegir organización.
 */
const ROLES_FACTURACION: readonly RolObrasPro[] = ["SUPER_ADMIN", "ADMIN", "CONTADOR"];

const CreateInvoiceSchema = z.object({
  montoNeto: z.number().positive("El monto debe ser positivo"),
  tasaIva: z.number().min(0).max(1),
  retencion: z.number().min(0).max(1),
});

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_FACTURACION);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  // La emisión de facturas es del módulo Finanzas: el rol solo no alcanza.
  const acceso = await verificarModuloDelPlan(auth.sesion.organizationId, "finanzas");
  if (!acceso.ok) {
    return NextResponse.json({ error: acceso.error }, { status: acceso.status });
  }

  try {
    const lectura = await leerCuerpoJson(req);
    if (!lectura.ok) {
      return NextResponse.json({ error: MENSAJE_CUERPO_NO_JSON }, { status: 400 });
    }
    const parseResult = CreateInvoiceSchema.safeParse(lectura.cuerpo);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parseResult.error.issues },
        { status: 400 },
      );
    }

    const { montoNeto, tasaIva, retencion } = parseResult.data;

    // Tenant desde el token verificado — nunca desde el cliente.
    const repo = new FinanceRepository(auth.sesion.organizationId);

    const newInvoice = await repo.createInvoice({
      montoNeto,
      tasaIva,
      retencion,
      estado: "PENDING",
    });

    return NextResponse.json(
      { success: true, invoice: newInvoice },
      { status: 201 },
    );
  } catch (error: unknown) {
    console.error("[Finance API Error]:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
