import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createTask } from '@/lib/cloudTasks/queueClient';
import { verificarSesionStaff } from '@/lib/auth/apiSession';
import type { RolObrasPro } from '@/types/core';

export const runtime = 'nodejs';

/**
 * Roles que pueden encolar la emisión de una factura.
 *
 * Antes esta ruta leía el header `authorization` y lo DESCARTABA, sustituyéndolo
 * por credenciales fijas (`organizationId: 'empresa-mock'`, rol
 * `Administrador_Finanzas`) con un comentario "MOCK: simulamos la validación".
 * Es decir: cualquiera podía encolar la emisión de facturas, y todas salían
 * atribuidas al mismo tenant inventado. El `verifyJwtAndGetClaims` que el TODO
 * pedía implementar ya existía en la casa como `verificarSesionStaff`.
 *
 * Los roles se expresan con la nomenclatura real del sistema (`types/core.ts`),
 * no con las etiquetas en español que traía el mock y que no existen en ningún
 * claim.
 */
const ROLES_FACTURACION: readonly RolObrasPro[] = ['SUPER_ADMIN', 'ADMIN', 'CONTADOR'];

const InvoiceSchema = z.object({
  receptor_rut: z.string().min(3),
  monto_total: z.number().int().positive(),
  tipo_dte: z.number().int(),
  tenantId: z.string().optional(),
  invoiceId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_FACTURACION);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  try {
    const body = await req.json();
    const parsed = InvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid payload', details: parsed.error.flatten() }, { status: 400 });
    }

    // El tenant sale SIEMPRE del token verificado, nunca del body: aceptar
    // `parsed.data.tenantId` como respaldo permitía emitir facturas a nombre de
    // otra empresa. El rol ya se validó arriba, en `verificarSesionStaff`.
    const tenantId = sesion.organizationId;

    // Build task payload (minimal)
    const payload = {
      tenantId,
      invoiceId: parsed.data.invoiceId || `inv-${Date.now()}`,
      receptor_rut: parsed.data.receptor_rut,
      monto_total: parsed.data.monto_total,
      tipo_dte: parsed.data.tipo_dte,
      createdBy: sesion.uid,
    };

    // Create Cloud Task
    const task = await createTask({
      queueName: process.env.CLOUD_TASKS_QUEUE || 'invoices-queue',
      url: process.env.INVOICE_WORKER_URL || 'https://REGION-PROJECT.cloudfunctions.net/invoiceWorker',
      payload,
      scheduleTimeSeconds: 0,
    });

    return NextResponse.json({ ok: true, taskId: task.name || 'mock-task-id' }, { status: 202 });
  } catch (err: any) {
    console.error('Invoice enqueue error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
