import { NextRequest, NextResponse } from 'next/server';
import { leerCuerpoJson, MENSAJE_CUERPO_NO_JSON } from '@/lib/infrastructure/leerCuerpoJson';
import { z } from 'zod';
import { ColaNoDisponibleError, createTask } from '@/lib/cloudTasks/queueClient';
import { avisarFalla } from '@/lib/services/avisoFallos';
import { verificarSesionStaff } from '@/lib/auth/apiSession';
import { verificarModuloDelPlan } from '@/lib/auth/moduloGuard';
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

  // La emisión de facturas es del módulo Finanzas: el rol solo no alcanza.
  const acceso = await verificarModuloDelPlan(sesion.organizationId, 'finanzas');
  if (!acceso.ok) return NextResponse.json({ error: acceso.error }, { status: acceso.status });

  try {
    const lectura = await leerCuerpoJson(req);
    if (!lectura.ok) {
      return NextResponse.json({ error: MENSAJE_CUERPO_NO_JSON }, { status: 400 });
    }
    const parsed = InvoiceSchema.safeParse(lectura.cuerpo);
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

    // Sin la URL del worker no hay a quién entregarle la tarea: antes caía a
    // una URL de ejemplo («REGION-PROJECT») y la ruta decía 202 igual.
    const workerUrl = process.env.INVOICE_WORKER_URL;
    if (!workerUrl) throw new ColaNoDisponibleError('falta INVOICE_WORKER_URL');

    const task = await createTask({
      queueName: process.env.CLOUD_TASKS_QUEUE || 'invoices-queue',
      url: workerUrl,
      payload,
      scheduleTimeSeconds: 0,
    });
    if (!task.name) throw new ColaNoDisponibleError('la cola no devolvió el identificador de la tarea');

    return NextResponse.json({ ok: true, taskId: task.name }, { status: 202 });
  } catch (err: unknown) {
    if (err instanceof ColaNoDisponibleError) {
      await avisarFalla({
        origen: 'facturas-cola',
        titulo: 'No se pudo encolar la emisión de una factura',
        detalle: [err.message, 'La factura NO quedó en cola; el usuario recibió un error y debe reintentar.'],
        gravedad: 'critica',
      });
      return NextResponse.json(
        { error: 'La cola de emisión no está disponible. La factura no se envió; intenta de nuevo más tarde.' },
        { status: 503 },
      );
    }
    console.error('Invoice enqueue error', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
