/**
 * PATCH /api/projects/[id] — corrige los datos de cabecera de una obra
 * (contrato, fechas, plazo, estado, precio y meta de costo).
 *
 * La organización sale del token. Solo gerencia. Archivar y reabrir siguen en
 * `/archivar`, que controla el cupo del plan.
 */
import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";
import { verificarSesionStaff } from "@/lib/auth/apiSession";
import { adminDb } from "@/lib/firebaseAdmin";
import {
  ROLES_CABECERA_OBRA,
  cambiosDeCabecera,
  motivoNoEditable,
  validarCabeceraObra,
} from "@/lib/domain/proyectos/cabeceraObra";
import { registrarAuditoria } from "@/lib/services/auditLogService";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const ses = await verificarSesionStaff(request, ROLES_CABECERA_OBRA);
  if (!ses.ok) return NextResponse.json({ error: ses.error }, { status: ses.status });
  const { uid, organizationId, role, rolAplicacion } = ses.sesion;
  const soloLectura = denyIfReadOnly(role);
  if (soloLectura) return soloLectura;

  const { id } = await context.params;
  const v = validarCabeceraObra(await request.json().catch(() => null));
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  try {
    const ref = adminDb().collection("proyectos").doc(id);
    const actual = (await ref.get()).data() as Record<string, unknown> | undefined;
    if (!actual || actual.organizationId !== organizationId) {
      return NextResponse.json({ error: "Proyecto no encontrado." }, { status: 404 });
    }
    const motivo = motivoNoEditable(actual);
    if (motivo) return NextResponse.json({ error: motivo }, { status: 409 });

    const cambios = cambiosDeCabecera(v.datos);
    await ref.update({
      ...Object.fromEntries(Object.entries(cambios).map(([k, x]) => [k, x ?? FieldValue.delete()])),
      actualizadoEn: new Date().toISOString(),
    });
    await registrarAuditoria({
      organizationId,
      entidad: "proyecto",
      entidadId: id,
      accion: "cabecera_editada",
      realizadoPor: uid,
      rolUsuario: rolAplicacion,
      valorAnterior: Object.fromEntries(Object.keys(cambios).map((k) => [k, actual[k] ?? null])),
      valorNuevo: cambios,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[api/projects/[id]] PATCH", e);
    return NextResponse.json({ error: "No se pudieron guardar los datos de la obra. Inténtalo de nuevo." }, { status: 500 });
  }
}
