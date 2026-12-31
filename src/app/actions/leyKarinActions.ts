"use server";

import { adminDb } from "@/lib/firebaseAdmin";
import { verificarIdToken } from "@/lib/auth/verificarIdToken";
import { FieldValue } from "firebase-admin/firestore";
import type { DenunciaKarin } from "@/types/rrhh/compliance";
import { randomBytes } from "crypto";
import { estadoPublicoKarin } from "@/lib/domain/hr/plazosLeyKarin";
import { headers } from "next/headers";
import { avisarCasoLegalEnCampana } from "@/lib/services/notificaciones/avisoCasoLegal";
import { avisarDenunciaKarinARrhh } from "@/lib/services/email/avisoDenunciaKarin";
import { resolverAppOrigin } from "@/lib/utils/appOrigin";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";

export async function createDenunciaAction(idToken: string | null, data: Partial<DenunciaKarin>): Promise<string> {
  // Las denuncias pueden ser anónimas sin estar logueado. Si hay idToken, lo validamos.
  // Canal público: tope por IP contra denuncias masivas/falsas. Si no hay
  // contexto de request (tests, scripts) no se aplica.
  let ip: string | null = null;
  try {
    ip = getClientIp({ headers: await headers() });
  } catch {
    ip = null;
  }
  if (ip) {
    const rl = await checkRateLimit(`karin-denuncia:${ip}`, { maxRequests: 10, windowMs: 10 * 60_000 });
    if (!rl.allowed) throw new Error("Demasiadas denuncias desde tu conexión. Inténtalo más tarde.");
  }

  let registradoPor = 'anonimo';
  // OJO: el tipo `DenunciaKarin` usa `organizacionId` (en español, sin "z"),
  // a diferencia del resto del sistema que usa `organizationId`. Es una
  // inconsistencia de nomenclatura preexistente del contrato de datos; se
  // respeta el nombre real del campo para no partir la colección en dos.
  let organizacionId: string | undefined = data.organizacionId;

  if (idToken) {
    try {
      const decoded = await verificarIdToken(idToken);
      registradoPor = decoded.uid;
      // El claim manda sobre lo que venga en el body: un denunciante autenticado
      // solo puede denunciar dentro de SU organización.
      organizacionId = (decoded.organizationId as string | undefined) ?? organizacionId;
    } catch {
      // Si el token es inválido, asumimos anonimato o lanzamos error si no permite anónimo.
      if (!data.anonima) throw new Error("No autorizado");
    }
  }

  // ⚠️ AÑADIDO 2026-08-13: la denuncia DEBE llevar organizationId.
  // Antes nacía sin él, lo que la dejaba huérfana de tenant y hacía imposible
  // cualquier control de pertenencia posterior (ver `updateEstadoDenunciaAction`).
  // Para el canal anónimo público el id viaja en el formulario, que se accede
  // desde un enlace propio de cada empresa.
  if (!organizacionId) {
    throw new Error(
      "No se puede registrar la denuncia: falta la organización de destino.",
    );
  }

  const tokenSeguimiento = 'KARIN-' + new Date().getFullYear() + '-' + randomBytes(5).toString('hex').toUpperCase();

  // Lista blanca de campos: antes se hacía `...data`, así que el cliente podía
  // inyectar cualquier campo (medidasResguardo, resolucion, fechaResolucion,
  // actualizadoPor, notificacionDT...) o un documento arbitrariamente grande en
  // la colección más sensible del sistema.
  const tiposValidos = ["acoso_laboral", "acoso_sexual", "violencia_trabajo"] as const;
  if (!tiposValidos.includes(data.tipo as (typeof tiposValidos)[number])) {
    throw new Error("Tipo de denuncia inválido.");
  }
  const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const descripcion = texto(data.descripcion, 8000);
  if (!descripcion) throw new Error("Falta la descripción de los hechos.");
  const testigos = Array.isArray(data.testigos)
    ? data.testigos.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, 200)).filter(Boolean).slice(0, 20)
    : [];

  // El canal es público y el id de la empresa viene de la URL: sin esta
  // comprobación se creaban denuncias huérfanas en empresas inventadas.
  const idValido = typeof organizacionId === "string" && organizacionId.length <= 128 && !organizacionId.includes("/");
  const empresa = idValido
    ? await adminDb().collection("organizaciones").doc(organizacionId).get()
    : null;
  if (!empresa?.exists) {
    throw new Error("No se puede registrar la denuncia: la organización de destino no existe.");
  }

  const denunciaRef = await adminDb().collection("denuncias_karin").add({
    organizacionId,
    // Campo de tenencia con la grafía estándar del resto del sistema.
    organizationId: organizacionId,
    tipo: data.tipo,
    anonima: data.anonima === true,
    denunciadoNombre: texto(data.denunciadoNombre, 200),
    denunciadoCargo: texto(data.denunciadoCargo, 200),
    descripcion,
    testigos,
    evidenciaUrls: [],
    medidasResguardo: "",
    tokenSeguimiento,
    estadoPublico: 'recibida',
    estado: 'ingresada',
    fechaDenuncia: FieldValue.serverTimestamp(),
    registradoPor: data.anonima ? 'auto' : registradoPor
  });

  // Aviso inmediato a RRHH (el plazo legal corre desde el ingreso). No lanza.
  let appOrigin = "";
  try {
    appOrigin = resolverAppOrigin({ headers: await headers() });
  } catch {
    appOrigin = resolverAppOrigin(null);
  }
  // Campana y correo: por el canal público solo salía el correo, y si fallaba la
  // empresa no se enteraba mientras corría el plazo legal.
  await avisarCasoLegalEnCampana({
    caso: "ley_karin",
    organizationId: organizacionId,
    registroId: denunciaRef.id,
  });
  await avisarDenunciaKarinARrhh({
    organizationId: organizacionId,
    tipo: data.tipo as string,
    tokenSeguimiento,
    descripcion,
    anonima: data.anonima === true,
    canal: "canal-publico",
    appOrigin,
  });

  return tokenSeguimiento;
}

/** Estados válidos del flujo de investigación (Ley N°21.643). */
const ESTADOS_DENUNCIA_VALIDOS = [
  "ingresada",
  "medidas_resguardo",
  "en_investigacion",
  "derivada_dt",
  "resuelta",
] as const;
type EstadoDenuncia = (typeof ESTADOS_DENUNCIA_VALIDOS)[number];

/**
 * Roles habilitados para instruir una denuncia de acoso.
 *
 * Es deliberadamente estrecho: la Ley 21.643 exige confidencialidad de las
 * partes, así que ni siquiera un JEFE_TERRENO o un GERENTE_PROYECTO —que puede
 * ser justamente el denunciado— debe poder alterar el expediente.
 */
const ROLES_INSTRUCTORES = ["SUPER_ADMIN", "ADMIN", "RRHH"] as const;

export async function updateEstadoDenunciaAction(
  idToken: string,
  denunciaId: string,
  nuevoEstado: string,
  medidasResguardo?: string,
) {
  if (!idToken) throw new Error("No autorizado: falta token de autenticación.");

  // ⚠️ CORREGIDO 2026-08-13 — VULNERABILIDAD CRÍTICA.
  //
  // Antes esta función tenía el comentario "Verificación de administrador
  // (simplificada)" describiendo una verificación que NO EXISTÍA: se decodificaba
  // el token y el resultado nunca se usaba. Cualquier usuario autenticado del
  // SaaS —incluido un subcontratista invitado de otra empresa— podía cerrar como
  // "resuelta" o alterar las medidas de resguardo de CUALQUIER denuncia de acoso
  // laboral de CUALQUIER organización, pasando un denunciaId arbitrario.
  //
  // Es el dato más sensible del sistema y estaba completamente abierto.
  const decoded = await verificarIdToken(idToken);
  if (decoded.portal === true) {
    throw new Error("Esta sección no está disponible para cuentas del portal.");
  }
  const organizationId = decoded.organizationId as string | undefined;
  const rolAplicacion = decoded.rolAplicacion as string | undefined;

  if (!organizationId) {
    throw new Error("No autorizado: la sesión no tiene organización asociada.");
  }
  if (decoded.role === "lector") {
    throw new Error("No autorizado: tu rol es de solo lectura.");
  }
  if (!rolAplicacion || !ROLES_INSTRUCTORES.includes(rolAplicacion as typeof ROLES_INSTRUCTORES[number])) {
    throw new Error(
      "No autorizado: solo Administración o RRHH pueden instruir una denuncia (Ley N°21.643).",
    );
  }

  if (!ESTADOS_DENUNCIA_VALIDOS.includes(nuevoEstado as EstadoDenuncia)) {
    throw new Error(`Estado de denuncia inválido: "${nuevoEstado}".`);
  }

  // Verificación de pertenencia (anti-IDOR): la denuncia debe ser de la misma
  // organización que el instructor. Sin esto, el chequeo de rol anterior sería
  // inútil: bastaría ser ADMIN de la empresa A para tocar denuncias de la B.
  const ref = adminDb().collection("denuncias_karin").doc(denunciaId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new Error("Denuncia no encontrada.");
  }
  // El documento guarda `organizacionId` (en español) — ver nota en
  // `createDenunciaAction`. Se acepta también `organizationId` para denuncias
  // creadas antes de esta corrección, que pudieran tener la otra grafía.
  const orgDenuncia =
    (snap.data()?.organizacionId as string | undefined) ??
    (snap.data()?.organizationId as string | undefined);
  if (orgDenuncia !== organizationId) {
    throw new Error("No autorizado: la denuncia pertenece a otra organización.");
  }

  const estadoPublico = estadoPublicoKarin(nuevoEstado as EstadoDenuncia);

  const updates: Record<string, unknown> = {
    estado: nuevoEstado,
    estadoPublico,
    // Trazabilidad mínima: quién instruyó y cuándo. Un expediente de acoso sin
    // autor identificado no es defendible ante la Dirección del Trabajo.
    actualizadoPor: decoded.uid,
    actualizadoEn: FieldValue.serverTimestamp(),
  };

  if (typeof medidasResguardo === "string" && medidasResguardo.trim()) {
    updates.medidasResguardo = medidasResguardo.trim().slice(0, 4000);
  }

  if (nuevoEstado === "resuelta") {
    updates.fechaResolucion = FieldValue.serverTimestamp();
  }

  await ref.update(updates);
}

/**
 * Consulta pública del estado de una denuncia por su código de seguimiento
 * (denunciante anónimo, sin sesión). Usa el SDK admin: la colección
 * `denuncias_karin` está cerrada a los clientes en firestore.rules a propósito
 * (es información confidencial) — solo se devuelve el `estadoPublico`, nunca el
 * contenido ni el denunciado.
 */
export async function consultarEstadoPublicoAction(token: string): Promise<string | null> {
  const limpio = (token ?? "").trim().toUpperCase();
  if (!/^KARIN-\d{4}-[A-Z0-9]{5,12}$/.test(limpio)) return null;
  // Canal público sin sesión: tope por IP para que nadie pruebe códigos de
  // seguimiento en masa. Sin contexto de request (scripts) no se aplica.
  let ip: string | null = null;
  try {
    ip = getClientIp({ headers: await headers() });
  } catch {
    ip = null;
  }
  if (ip) {
    const rl = await checkRateLimit(`karin-consulta:${ip}`, { maxRequests: 20, windowMs: 10 * 60_000 });
    if (!rl.allowed) throw new Error("Demasiadas consultas desde tu conexión. Inténtalo más tarde.");
  }
  const snap = await adminDb()
    .collection("denuncias_karin")
    .where("tokenSeguimiento", "==", limpio)
    .limit(1)
    .get();
  if (snap.empty) return null;
  return (snap.docs[0].data().estadoPublico as string | undefined) ?? null;
}
