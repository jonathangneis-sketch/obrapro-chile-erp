import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebaseAdmin";
import { getActivePlan } from "@/lib/services/planService";
import { planLimits } from "@/types/billing";
import { denyIfReadOnly } from "@/lib/auth/apiAuth";

/**
 * POST /api/projects
 *
 * Crea un proyecto aplicando el LÍMITE DE PLAN server-side (no-burlable). Las
 * Firestore Rules deniegan el create directo de `proyectos` desde el cliente
 * (`create: if false`), así que esta es la única vía de creación.
 *
 * Enforcement: cuenta los proyectos existentes de la organización y rechaza si
 * se alcanzó el máximo del plan (free=1, pro/enterprise=ilimitado).
 *
 * Body: { idToken: string, data: { nombre, tipo, cliente, ... } }
 * Devuelve: { id } (201) | { error, upgrade } (403 si se alcanzó el límite)
 */
const CAMPOS_PERMITIDOS = [
  // Identificación
  "nombre",
  "tipo",
  "cliente",
  "mandanteRut",
  "direccion",
  "comuna",
  "region",
  // Contrato
  "modalidadLicitacion",
  "modalidadContrato",
  "presupuestoTotal",
  "fechaInicio",
  "fechaTermino",
  "multaAtraso",
  // Legal y garantías
  "ito",
  "permisoDOM",
  "garantiaSeriedad",
  "garantiaFielCumplimiento",
  "anticipo",
  // Equipo y ciclo de vida
  "jefeTerreno",
  "administradorObra",
  "estado",
  "avance",
  // Modelo de dominio `Proyecto` (src/lib/domain/proyectos/models.ts) — los usa la
  // pantalla "Nuevo proyecto". Antes esa pantalla escribía directo a Firestore y se
  // saltaba el límite de plan; ahora pasa por esta ruta.
  "codigo",
  "descripcion",
  "tipoContrato",
  "tipoProyecto",
  "mandante",
  "ubicacion",
  "plazoDias",
  "fechaEntregaTerreno",
  "fechaEntregaEstimada",
  "moneda",
  "presupuestoVenta",
  "presupuestoMeta",
  "costoDirectoEstimado",
  "rutObra",
  "codigoActividadSII",
  "licitacionOrigenId",
] as const;

/** Estados con los que puede nacer un proyecto (el resto del ciclo de vida se alcanza editando). */
const ESTADOS_INICIALES = ["EN_ESTUDIO", "ADJUDICADO", "ACTIVO", "PAUSADO"] as const;

const CAMPOS_NUMERICOS = [
  "presupuestoTotal",
  "presupuestoVenta",
  "presupuestoMeta",
  "costoDirectoEstimado",
  "plazoDias",
  "avance",
] as const;

export async function POST(request: NextRequest) {
  let idToken: string | undefined;
  let bodyData: Record<string, unknown> = {};
  try {
    const body = (await request.json()) as {
      idToken?: string;
      data?: Record<string, unknown>;
    };
    idToken = body.idToken;
    bodyData = body.data ?? {};
  } catch {
    return NextResponse.json({ error: "Body inválido" }, { status: 400 });
  }

  if (!idToken) {
    return NextResponse.json(
      { error: "Token de sesión requerido" },
      { status: 401 },
    );
  }

  let uid: string;
  let organizationId: string;
  let role: string | undefined;
  let esPortal = false;
  try {
    const decoded = await adminAuth().verifyIdToken(idToken);
    esPortal = decoded.portal === true;
    uid = decoded.uid;
    organizationId =
      (decoded.organizationId as string | undefined) ?? `org_${decoded.uid}`;
    role = decoded.role as string | undefined;
  } catch {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }

  if (esPortal) {
    return NextResponse.json(
      { error: "Esta sección no está disponible para cuentas del portal." },
      { status: 403 },
    );
  }

  // SEGURIDAD (auditoría 06-ago-2026, H1): esta ruta escribe con Admin SDK,
  // que ignora firestore.rules (que niegan create directo de proyectos desde
  // el cliente). Sin este chequeo, un miembro "lector" podía crear proyectos
  // pese a que la UI de Equipo anuncia "Lector: solo visualización".
  const forbidden = denyIfReadOnly(role);
  if (forbidden) return forbidden;

  // Enforcement de límite por plan (solo si el plan es finito).
  const plan = await getActivePlan(organizationId);
  const maxProyectos = planLimits(plan).maxProyectos;
  if (Number.isFinite(maxProyectos)) {
    const snap = await adminDb()
      .collection("proyectos")
      .where("organizationId", "==", organizationId)
      .get();
    if (snap.docs.length >= maxProyectos) {
      return NextResponse.json(
        {
          error: `Tu plan ${plan} permite ${maxProyectos} proyecto(s). Actualiza a Pro para crear proyectos ilimitados.`,
          upgrade: true,
        },
        { status: 403 },
      );
    }
  }

  // Whitelist de campos — nunca confiar en el cliente para organizationId/id.
  const data: Record<string, unknown> = {};
  for (const k of CAMPOS_PERMITIDOS) {
    if (k in bodyData) data[k] = bodyData[k];
  }
  if (!data.nombre || typeof data.nombre !== "string" || !data.nombre.trim()) {
    return NextResponse.json(
      { error: "El nombre del proyecto es requerido" },
      { status: 400 },
    );
  }

  // Un `undefined`/NaN/texto en un campo numérico contaminaría todo el tablero
  // (sumas del Centro de Operaciones, portafolio): se exige número finito ≥ 0.
  for (const k of CAMPOS_NUMERICOS) {
    if (!(k in data)) continue;
    const v = data[k];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) {
      return NextResponse.json(
        { error: `El campo ${k} debe ser un número mayor o igual a 0` },
        { status: 400 },
      );
    }
  }
  if (
    "estado" in data &&
    !(ESTADOS_INICIALES as readonly unknown[]).includes(data.estado)
  ) {
    return NextResponse.json(
      { error: "Estado inicial de proyecto inválido" },
      { status: 400 },
    );
  }

  const now = new Date().toISOString();
  const ref = adminDb().collection("proyectos").doc();
  await ref.set({
    ...data,
    organizationId,
    createdBy: uid,
    creadoEn: now,
    actualizadoEn: now,
  });

  return NextResponse.json({ id: ref.id }, { status: 201 });
}
