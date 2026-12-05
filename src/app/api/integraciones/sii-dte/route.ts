/**
 * OBRAPRO CHILE — API: Emisión de DTE vía proveedor externo certificado.
 * POST /api/integraciones/sii-dte
 *
 * Body (uno de tres):
 *  - Factura NUEVA:   { documento: "factura", claveIdempotencia, afecta, monto, entidad,
 *                       fechaVencimiento, pagada?, descripcion?, receptor: { rut, giro, direccion, comuna, … } }
 *  - Reintento:       { documento: "factura", facturaId }   (factura creada por este flujo, en "emitiendo")
 *  - Nota NC/ND:      { documento: "nota", notaId }        (nota ya registrada en finanzas_notas_dte)
 *
 * Seguridad:
 *  - Sesión de staff verificada (token revocable) y rol de facturación.
 *  - `organizationId` SIEMPRE del token; nunca del body.
 *  - Emisor del DTE = perfil de la organización (el cliente no puede enviarlo).
 *  - La API key del proveedor se lee en el servidor; no viaja ni se loguea.
 *
 * Sin proveedor configurado → 409 (no 501). Ver `dteProvider.ts`.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimitAsync, rateLimitHeaders, EXPORT_RATE_LIMIT } from "@/lib/security/rateLimit";
import { rateLimitedResponse, badRequestResponse } from "@/lib/security/apiAuth";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { verificarModuloDelPlan } from "@/lib/auth/moduloGuard";
import { emitirDTEReal, type SolicitudEmision } from "@/lib/services/sii/dteProvider";
import { respuestaDeErrorDte } from "@/lib/services/sii/errorHttp";

export const runtime = "nodejs";
/** Emitir implica firmar y enviar al SII: el proveedor puede tardar. */
export const maxDuration = 60;

/** Quién puede emitir documentos tributarios (mismo criterio que `/api/v1/finance/invoices`). */
const ROLES_EMISION_DTE = ["SUPER_ADMIN", "ADMIN", "CONTADOR"] as const;

const fechaISO = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD).");

const receptorSchema = z.object({
  rut: z.string().min(3).max(14),
  giro: z.string().max(80),
  direccion: z.string().max(120),
  comuna: z.string().max(40),
  ciudad: z.string().max(40).optional(),
  email: z.string().max(80).optional(),
});

const facturaNuevaSchema = z.object({
  documento: z.literal("factura"),
  claveIdempotencia: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  afecta: z.boolean().default(true),
  monto: z.number().int().positive().max(9_999_999_999),
  entidad: z.string().min(1).max(100),
  descripcion: z.string().max(80).optional(),
  fechaVencimiento: fechaISO,
  pagada: z.boolean().optional(),
  receptor: receptorSchema,
});
const facturaReintentoSchema = z.object({
  documento: z.literal("factura"),
  facturaId: z.string().min(1).max(128),
});
const notaSchema = z.object({
  documento: z.literal("nota"),
  notaId: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  const auth = await verificarSesionStaff(req, ROLES_EMISION_DTE);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const { sesion } = auth;

  // Esta ruta corre con privilegios de servidor y no pasa por firestore.rules:
  // un miembro de solo lectura no puede emitir documentos tributarios.
  const forbidden = denyIfReadOnly(sesion.role);
  if (forbidden) return forbidden;

  // Emitir DTE es del módulo Finanzas: el rol solo no alcanza (402 si el plan no lo incluye).
  const acceso = await verificarModuloDelPlan(sesion.organizationId, "finanzas");
  if (!acceso.ok) return NextResponse.json({ error: acceso.error }, { status: acceso.status });

  const rl = await checkRateLimitAsync(`dte:${sesion.organizationId}`, EXPORT_RATE_LIMIT);
  if (!rl.allowed) return rateLimitedResponse(Math.ceil(rl.resetIn / 1000));

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequestResponse("Body JSON inválido.");
  }

  const base = { organizationId: sesion.organizationId, uid: sesion.uid };
  let solicitud: SolicitudEmision;

  const b = body as { documento?: unknown; facturaId?: unknown };
  if (b?.documento === "nota") {
    const p = notaSchema.safeParse(body);
    if (!p.success) return badRequestResponse("Solicitud de nota inválida: falta notaId.");
    solicitud = { ...base, documento: "nota", notaId: p.data.notaId };
  } else if (b?.documento === "factura" && b.facturaId !== undefined) {
    const p = facturaReintentoSchema.safeParse(body);
    if (!p.success) return badRequestResponse("Solicitud de reintento inválida: falta facturaId.");
    solicitud = { ...base, documento: "factura", facturaId: p.data.facturaId };
  } else if (b?.documento === "factura") {
    const p = facturaNuevaSchema.safeParse(body);
    if (!p.success) {
      return badRequestResponse(
        `Datos de la factura inválidos: ${p.error.issues.map((i) => i.path.join(".") || "body").join(", ")}.`,
      );
    }
    const { claveIdempotencia, ...datos } = p.data;
    solicitud = {
      ...base,
      documento: "factura",
      claveIdempotencia,
      datos: {
        entidad: datos.entidad,
        monto: datos.monto,
        afecta: datos.afecta,
        descripcion: datos.descripcion,
        fechaVencimiento: datos.fechaVencimiento,
        pagada: datos.pagada,
        // El nombre del receptor es la razón social del cliente registrado.
        receptor: { ...datos.receptor, razonSocial: datos.entidad },
      },
    };
  } else {
    return badRequestResponse('Indica documento: "factura" o "nota".');
  }

  try {
    const resultado = await emitirDTEReal(solicitud);
    return NextResponse.json(resultado, { status: 200, headers: rateLimitHeaders(rl) });
  } catch (err) {
    return respuestaDeErrorDte(err, "api/integraciones/sii-dte");
  }
}
