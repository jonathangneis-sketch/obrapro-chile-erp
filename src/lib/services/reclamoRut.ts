/**
 * ObraPro Chile — Reclamo del RUT de una empresa. SERVER-ONLY (Admin SDK).
 *
 * ── Por qué existe (30-dic-2026) ────────────────────────────────────────────
 * El RUT de empresa es único: `rut_empresas/{rut compacto}` lo reclama la
 * primera organización que lo registra (`/api/org/crear`). Eso dejaba tres
 * huecos:
 *
 *  1. Si alguien registraba el RUT de OTRA empresa (por error o de mala fe),
 *     la empresa real recibía un 409 y no tenía cómo recuperarlo.
 *  2. Al eliminar la cuenta (único miembro), la organización quedaba dada de
 *     baja pero el reclamo seguía ocupando el RUT para siempre.
 *  3. El Perfil de la Empresa escribía `rut` directo desde el navegador: se
 *     podía poner cualquier RUT, incluso el de otra empresa, sin pasar por la
 *     unicidad.
 *
 * ── Qué hace ────────────────────────────────────────────────────────────────
 *  · `reclamoOcupado`: un reclamo cuyo dueño ya no existe, fue dado de baja o
 *    se quedó sin miembros NO ocupa el RUT (arregla los reclamos huérfanos que
 *    dejó el defecto 2 antes de esta corrección).
 *  · `registrarReclamoRut`: la empresa que dice ser la dueña real queda creada
 *    igual (no se le bloquea el trabajo), con el RUT "en revisión", y el equipo
 *    de OBRA PRO recibe el aviso. Nunca se le avisa a la organización que hoy
 *    tiene el RUT: si es un suplantador, no debe enterarse antes de la revisión.
 *  · `resolverReclamoRut`: solo el operador de la plataforma
 *    (`esOperadorPlataforma`) aprueba o rechaza, después de pedir un documento
 *    del SII (e-RUT o carpeta tributaria). Aprobar traspasa el reclamo y quita
 *    el RUT a la otra organización; ningún dato se borra y ambas quedan con
 *    registro de auditoría.
 *  · `liberarRutDeOrganizacion`: lo usa la eliminación de cuenta.
 *  · `cambiarRutOrganizacion`: lo usa `PUT /api/org/rut` (Perfil de la Empresa).
 */
import { FieldValue } from "firebase-admin/firestore";
import type { Firestore, Transaction, DocumentReference } from "firebase-admin/firestore";
import { normalizarRut, rutCompacto } from "@/lib/rut";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import { avisarFalla } from "@/lib/services/avisoFallos";

export const COLECCION_RECLAMOS_RUT = "rut_empresas";
export const COLECCION_SOLICITUDES_RUT = "reclamos_rut";

export type EstadoVerificacionRut = "en_revision" | "verificado" | "rechazado";

export interface DatosReclamoRut {
  rut?: string;
  organizationId?: string;
  creadoPor?: string;
}

export interface SolicitudReclamoRut {
  id: string;
  rut: string;
  organizacionReclamante: string;
  nombreReclamante: string;
  uidReclamante: string;
  emailReclamante: string;
  /** Organización que tenía el RUT al momento de reclamar. */
  organizacionActual: string | null;
  estado: "pendiente" | "aprobado" | "rechazado";
  creadoEn: string;
  resueltoEn?: string;
  resueltoPor?: string;
  nota?: string;
}

/** ¿Una organización sigue viva (existe, no dada de baja, con miembros)? */
export function organizacionVigente(datos: Record<string, unknown> | undefined | null): boolean {
  if (!datos) return false;
  if (datos.eliminadaEn) return false;
  const members = datos.members;
  return !!members && typeof members === "object" && Object.keys(members as object).length > 0;
}

/**
 * Lee (DENTRO de la transacción) si el RUT está ocupado por otra organización.
 * Devuelve el id de la organización que lo ocupa, o `null` si está libre o es
 * de `orgPropia`. Un reclamo sin `organizationId` se trata como ocupado: no se
 * sabe de quién es y no se le quita a nadie a ciegas.
 */
export async function reclamoOcupado(
  tx: Transaction,
  db: Firestore,
  reclamoRef: DocumentReference,
  orgPropia?: string,
): Promise<{ ocupadoPor: string | null; existe: boolean }> {
  const reclamo = await tx.get(reclamoRef);
  if (!reclamo.exists) return { ocupadoPor: null, existe: false };
  const datos = (reclamo.data() ?? {}) as DatosReclamoRut;
  const duenio = typeof datos.organizationId === "string" ? datos.organizationId : "";
  if (!duenio) return { ocupadoPor: "desconocida", existe: true };
  if (orgPropia && duenio === orgPropia) return { ocupadoPor: null, existe: true };
  const org = await tx.get(db.collection("organizaciones").doc(duenio));
  const vigente = org.exists && organizacionVigente(org.data() as Record<string, unknown>);
  return { ocupadoPor: vigente ? duenio : null, existe: true };
}

/**
 * Libera el RUT de una organización dada de baja. Solo borra el reclamo si es
 * de ESA organización (nunca el de otra con el mismo RUT). No lanza.
 */
export async function liberarRutDeOrganizacion(
  db: Firestore,
  organizationId: string,
  rut: unknown,
): Promise<boolean> {
  const compacto = rutCompacto(rut);
  if (!compacto) return false;
  const ref = db.collection(COLECCION_RECLAMOS_RUT).doc(compacto);
  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return false;
      if ((snap.data() as DatosReclamoRut | undefined)?.organizationId !== organizationId) return false;
      tx.delete(ref);
      return true;
    });
  } catch (err) {
    console.error("[reclamoRut] No se pudo liberar el RUT:", err);
    return false;
  }
}

/**
 * Deja constancia de que `organizacionReclamante` dice ser la dueña de un RUT
 * que ya ocupa otra organización, y avisa al equipo de OBRA PRO. La
 * organización reclamante debe existir ya (la crea quien llama).
 */
export async function registrarReclamoRut(
  db: Firestore,
  entrada: {
    rutCanonico: string;
    organizacionReclamante: string;
    nombreReclamante: string;
    uidReclamante: string;
    emailReclamante: string;
    organizacionActual: string | null;
    ip?: string;
  },
  ahoraISO = new Date().toISOString(),
): Promise<string> {
  const ref = db.collection(COLECCION_SOLICITUDES_RUT).doc();
  const solicitud: Omit<SolicitudReclamoRut, "id"> = {
    rut: entrada.rutCanonico,
    organizacionReclamante: entrada.organizacionReclamante,
    nombreReclamante: entrada.nombreReclamante,
    uidReclamante: entrada.uidReclamante,
    emailReclamante: entrada.emailReclamante,
    organizacionActual: entrada.organizacionActual,
    estado: "pendiente",
    creadoEn: ahoraISO,
  };
  await ref.set(solicitud);
  await db
    .collection("organizaciones")
    .doc(entrada.organizacionReclamante)
    .set(
      {
        rut: entrada.rutCanonico,
        rutVerificacion: { estado: "en_revision", reclamoId: ref.id, desde: ahoraISO },
      },
      { merge: true },
    );

  await registrarAuditoria({
    organizationId: entrada.organizacionReclamante,
    entidad: "organizacion",
    entidadId: entrada.organizacionReclamante,
    accion: "rut_reclamado",
    realizadoPor: entrada.uidReclamante,
    motivo: "La empresa reclama un RUT que ya estaba registrado por otra organización.",
    valorNuevo: { rut: entrada.rutCanonico, reclamoId: ref.id },
    ...(entrada.ip ? { ipCliente: entrada.ip } : {}),
  });

  await avisarFalla({
    origen: "reclamo-rut",
    gravedad: "aviso",
    claveExtra: ref.id,
    titulo: `Una empresa reclama el RUT ${entrada.rutCanonico}`,
    detalle: [
      `${entrada.nombreReclamante} (${entrada.emailReclamante}) dice ser la dueña del RUT ${entrada.rutCanonico}, que ya tiene registrada la organización ${entrada.organizacionActual ?? "(desconocida)"}.`,
      "Pídele por correo un documento del SII que lo acredite (e-RUT o carpeta tributaria) y resuélvelo en el panel, en /dashboard/configuracion/reclamos-rut (solo operadores).",
      `Solicitud ${ref.id}. La otra organización no fue avisada.`,
    ],
  });
  return ref.id;
}

export type ResultadoResolucion =
  | { ok: true; estado: "aprobado" | "rechazado" }
  | { ok: false; status: number; error: string };

/**
 * Resuelve una solicitud pendiente. Aprobar: el reclamo de `rut_empresas` pasa
 * a la organización reclamante y la otra queda sin RUT (conserva todos sus
 * datos). Rechazar: la reclamante queda sin RUT y se le pide revisarlo.
 */
export async function resolverReclamoRut(
  db: Firestore,
  entrada: { solicitudId: string; decision: "aprobar" | "rechazar"; operadorUid: string; nota?: string },
  ahoraISO = new Date().toISOString(),
): Promise<ResultadoResolucion> {
  const solicitudRef = db.collection(COLECCION_SOLICITUDES_RUT).doc(entrada.solicitudId);
  let resumen: { reclamante: string; anterior: string | null; rut: string } | null = null;

  const resultado = await db.runTransaction<ResultadoResolucion>(async (tx) => {
    const snap = await tx.get(solicitudRef);
    if (!snap.exists) return { ok: false, status: 404, error: "La solicitud no existe." };
    const s = snap.data() as Omit<SolicitudReclamoRut, "id">;
    if (s.estado !== "pendiente") {
      return { ok: false, status: 409, error: "La solicitud ya fue resuelta." };
    }
    const compacto = rutCompacto(s.rut);
    if (!compacto) return { ok: false, status: 400, error: "La solicitud tiene un RUT inválido." };
    const reclamoRef = db.collection(COLECCION_RECLAMOS_RUT).doc(compacto);
    const reclamanteRef = db.collection("organizaciones").doc(s.organizacionReclamante);
    const reclamo = await tx.get(reclamoRef);
    const reclamante = await tx.get(reclamanteRef);
    if (!reclamante.exists || !organizacionVigente(reclamante.data() as Record<string, unknown>)) {
      return { ok: false, status: 409, error: "La organización que reclama ya no existe." };
    }
    const duenioActual = reclamo.exists
      ? ((reclamo.data() as DatosReclamoRut | undefined)?.organizationId ?? null)
      : null;
    const anteriorRef =
      duenioActual && duenioActual !== s.organizacionReclamante
        ? db.collection("organizaciones").doc(duenioActual)
        : null;
    const anterior = anteriorRef ? await tx.get(anteriorRef) : null;

    const resolucion = {
      estado: entrada.decision === "aprobar" ? "aprobado" : "rechazado",
      resueltoEn: ahoraISO,
      resueltoPor: entrada.operadorUid,
      ...(entrada.nota ? { nota: entrada.nota.slice(0, 500) } : {}),
    };

    if (entrada.decision === "aprobar") {
      tx.set(reclamoRef, {
        rut: s.rut,
        organizationId: s.organizacionReclamante,
        creadoPor: s.uidReclamante,
        creadoEn: FieldValue.serverTimestamp(),
        traspasadoDesde: duenioActual,
        reclamoId: entrada.solicitudId,
      });
      tx.update(reclamanteRef, {
        rut: s.rut,
        rutVerificacion: { estado: "verificado", reclamoId: entrada.solicitudId, desde: ahoraISO },
      });
      if (anteriorRef && anterior?.exists) {
        tx.update(anteriorRef, {
          rut: FieldValue.delete(),
          rutRetirado: { rut: s.rut, en: ahoraISO, reclamoId: entrada.solicitudId },
        });
      }
    } else {
      tx.update(reclamanteRef, {
        rut: FieldValue.delete(),
        rutVerificacion: { estado: "rechazado", reclamoId: entrada.solicitudId, desde: ahoraISO },
      });
    }
    tx.update(solicitudRef, resolucion);
    resumen = { reclamante: s.organizacionReclamante, anterior: anteriorRef ? duenioActual : null, rut: s.rut };
    return { ok: true, estado: resolucion.estado as "aprobado" | "rechazado" };
  });

  if (resultado.ok && resumen) {
    const r = resumen as { reclamante: string; anterior: string | null; rut: string };
    await registrarAuditoria({
      organizationId: r.reclamante,
      entidad: "organizacion",
      entidadId: r.reclamante,
      accion: resultado.estado === "aprobado" ? "rut_reclamo_aprobado" : "rut_reclamo_rechazado",
      realizadoPor: entrada.operadorUid,
      motivo: "Resolución del equipo de OBRA PRO sobre el reclamo del RUT.",
      valorNuevo: { rut: r.rut, solicitud: entrada.solicitudId },
    });
    if (resultado.estado === "aprobado" && r.anterior) {
      await registrarAuditoria({
        organizationId: r.anterior,
        entidad: "organizacion",
        entidadId: r.anterior,
        accion: "rut_retirado_por_reclamo",
        realizadoPor: entrada.operadorUid,
        motivo: "Otra empresa acreditó ante OBRA PRO ser la dueña de este RUT.",
        valorAnterior: { rut: r.rut },
      });
    }
  }
  return resultado;
}

export type ResultadoCambioRut =
  | { ok: true; rut: string; sinCambios?: boolean }
  | { ok: false; status: number; error: string; codigo?: "RUT_DUPLICADO" };

/**
 * Cambia el RUT de una organización respetando la unicidad: reclama el nuevo,
 * libera el anterior (si era suyo) y actualiza el documento, todo en una sola
 * transacción.
 */
export async function cambiarRutOrganizacion(
  db: Firestore,
  entrada: { organizationId: string; rut: unknown; uid: string },
): Promise<ResultadoCambioRut> {
  const nuevo = normalizarRut(entrada.rut);
  const compacto = rutCompacto(entrada.rut);
  if (!nuevo || !compacto) {
    return { ok: false, status: 400, error: "El RUT no es válido. Revisa el dígito verificador." };
  }
  const orgRef = db.collection("organizaciones").doc(entrada.organizationId);
  return db.runTransaction<ResultadoCambioRut>(async (tx) => {
    const org = await tx.get(orgRef);
    if (!org.exists) return { ok: false, status: 404, error: "Organización no encontrada." };
    const datos = (org.data() ?? {}) as Record<string, unknown>;
    if (datos.tipoCuenta === "personal") {
      return { ok: false, status: 400, error: "Una cuenta personal no tiene RUT de empresa." };
    }
    const verificacion = datos.rutVerificacion as { estado?: string } | undefined;
    if (verificacion?.estado === "en_revision") {
      return {
        ok: false,
        status: 409,
        error: "Tu RUT está en revisión por un reclamo. Espera la respuesta del equipo de OBRA PRO antes de cambiarlo.",
      };
    }
    const anterior = rutCompacto(datos.rut);
    if (anterior === compacto && normalizarRut(datos.rut) === nuevo) {
      return { ok: true, rut: nuevo, sinCambios: true };
    }
    const nuevoRef = db.collection(COLECCION_RECLAMOS_RUT).doc(compacto);
    const { ocupadoPor } = await reclamoOcupado(tx, db, nuevoRef, entrada.organizationId);
    const anteriorRef =
      anterior && anterior !== compacto ? db.collection(COLECCION_RECLAMOS_RUT).doc(anterior) : null;
    const anteriorSnap = anteriorRef ? await tx.get(anteriorRef) : null;
    if (ocupadoPor) {
      return {
        ok: false,
        status: 409,
        codigo: "RUT_DUPLICADO",
        error: "Ese RUT ya está registrado por otra empresa en OBRA PRO.",
      };
    }
    tx.set(nuevoRef, {
      rut: nuevo,
      organizationId: entrada.organizationId,
      creadoPor: entrada.uid,
      creadoEn: FieldValue.serverTimestamp(),
    });
    if (
      anteriorRef &&
      anteriorSnap?.exists &&
      (anteriorSnap.data() as DatosReclamoRut | undefined)?.organizationId === entrada.organizationId
    ) {
      tx.delete(anteriorRef);
    }
    tx.update(orgRef, { rut: nuevo, actualizadoEn: FieldValue.serverTimestamp() });
    return { ok: true, rut: nuevo };
  });
}
