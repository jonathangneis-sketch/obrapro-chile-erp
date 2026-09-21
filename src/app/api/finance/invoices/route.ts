import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { FinanceRepository } from "@/lib/finance/financeRepository";
import { getAuth } from "firebase-admin/auth";
import { app } from "@/lib/firebaseAdmin";

// Esquema Zod para creación de facturas
const CreateInvoiceSchema = z.object({
  organizationId: z.string().uuid("ID de organización inválido"),
  montoNeto: z.number().positive("El monto debe ser positivo"),
  tasaIva: z.number().min(0).max(1),
  retencion: z.number().min(0).max(1),
});

export async function POST(req: NextRequest) {
  try {
    // 1. Autenticación Básica (Simulada para validación Zod por ahora)
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    // 2. Validación de Entrada (Zod)
    const body = await req.json();
    const parseResult = CreateInvoiceSchema.safeParse(body);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parseResult.error.issues },
        { status: 400 },
      );
    }

    const { organizationId, montoNeto, tasaIva, retencion } = parseResult.data;

    // 3. Aislamiento y Persistencia
    const repo = new FinanceRepository(organizationId);

    // Aquí usamos el motor creado para cálculos si fuese necesario.
    // Por ahora solo persistimos la data validada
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
  } catch (error: any) {
    console.error("[Finance API Error]:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
