/**
 * Registros de prevención con firma por QR (solo servidor, Admin SDK).
 *
 * Datos: `sesiones_firma/{id}` + `firmas/{rut}` o `firmas/no-{rut}` + `archivos`.
 * La colección no tiene regla en `firestore.rules`: el cierre por defecto la deja
 * inaccesible desde el navegador. No existe función para editar ni borrar un
 * registro; equivocarse se resuelve anulando, que también queda escrito.
 */
import { createHash, randomBytes } from "node:crypto";
import { adminDb } from "@/lib/firebaseAdmin";
import { esRutValido, limpiarRut, rutDeFicha } from "@/lib/rut";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { registrarAuditoria } from "@/lib/services/auditLogService";
import {
  ErrorFirma, MAX_DOCUMENTO_BYTES, MAX_EXTRAS, VERSION_CONSENTIMIENTO, leerEntradaSesion, leerNombreEmpresa, leerNombrePersona,
  leerTrazo, motivoNoRecibeFirmas, textoImprimible as texto,
} from "@/lib/domain/prevencion/firma/reglas";
import type {
  ItemEpp, PersonaEsperada, RegistroFirma, SesionFirma,
} from "@/lib/domain/prevencion/firma/tipos";
import { guardarArchivo } from "./archivosFirma";

export interface ActorPrevencion {
  uid: string;
  nombre: string;
  organizationId: string;
  rolAplicacion: string;
}

const HORA_MS = 3_600_000;
export const sha256 = (v: string | Buffer) => createHash("sha256").update(v).digest("hex");
export const sesiones = () => adminDb().collection("sesiones_firma");
const nuevoToken = () => randomBytes(18).toString("base64url");

// ── Lectura ──────────────────────────────────────────────────────────────────

/** La sesión, solo si es de la empresa. Mismo 404 si no existe o es ajena. */
export async function leerSesion(id: string, organizationId: string): Promise<SesionFirma> {
  const snap = id && !id.includes("/") ? await sesiones().doc(id).get() : null;
  const s = snap?.exists ? ({ ...(snap.data() as SesionFirma), id: snap.id }) : null;
  if (!s || s.organizationId !== organizationId) throw new ErrorFirma("No encontramos ese registro.", 404);
  return s;
}

export async function leerRegistros(sesionId: string): Promise<RegistroFirma[]> {
  const snap = await sesiones().doc(sesionId).collection("firmas").get();
  return snap.docs
    .map((d) => ({ ...(d.data() as RegistroFirma), id: d.id }))
    .sort((a, b) => a.en.localeCompare(b.en));
}

export interface ResumenSesion {
  id: string;
  tipo: SesionFirma["tipo"];
  titulo: string;
  fecha: string;
  relator: string;
  estado: SesionFirma["estado"];
  venceEn: string;
  creadoEn: string;
  cerradoEn: string | null;
  esperados: number;
  firmas: number;
  negativas: number;
  porCompletar: boolean;
}

export async function listarSesiones(proyectoId: string, organizationId: string): Promise<ResumenSesion[]> {
  const snap = await sesiones()
    .where("organizationId", "==", organizationId)
    .where("proyectoId", "==", proyectoId)
    .get();
  const lista = await Promise.all(
    snap.docs.map(async (d) => {
      const s = d.data() as SesionFirma;
      // Cerrada: los totales quedaron escritos. Abierta: se cuentan (son pocas).
      const vivos = s.estado === "abierta" || s.estado === "cerrando" ? await leerRegistros(d.id) : [];
      return {
        id: d.id, tipo: s.tipo, titulo: s.titulo, fecha: s.fecha, relator: s.relator, estado: s.estado,
        venceEn: s.venceEn, creadoEn: s.creadoEn, cerradoEn: s.cierre?.en ?? null, esperados: s.esperados.length,
        firmas: s.cierre?.totalFirmas ?? vivos.filter((r) => r.clase === "firma").length,
        negativas: s.cierre?.totalNegativas ?? vivos.filter((r) => r.clase === "negativa").length,
        porCompletar: s.porCompletar === true,
      };
    }),
  );
  return lista.sort((a, b) => b.creadoEn.localeCompare(a.creadoEn));
}

// ── Alta ─────────────────────────────────────────────────────────────────────

async function leerObra(proyectoId: string, organizationId: string): Promise<string> {
  const snap = await adminDb().collection("proyectos").doc(proyectoId).get();
  const obra = snap.exists ? (snap.data() as Record<string, unknown>) : null;
  if (!obra || obra.organizationId !== organizationId) throw new ErrorFirma("No encontramos esa obra.", 404);
  return texto(obra.nombre, 200) || "Obra sin nombre";
}

async function leerEsperados(ids: string[], organizationId: string): Promise<PersonaEsperada[]> {
  const snaps = await Promise.all(ids.map((id) => adminDb().collection("trabajadores").doc(id).get()));
  return snaps.map((snap) => {
    const t = snap.exists ? (snap.data() as Record<string, unknown>) : null;
    if (!t || t.organizationId !== organizationId)
      throw new ErrorFirma("Una de las personas ya no está en la dotación. Actualiza la lista e inténtalo de nuevo.");
    const nombre = `${texto(t.nombres, 100)} ${texto(t.apellidos, 100)}`.trim() || "Sin nombre";
    const rut = rutDeFicha(t.rut, snap.id);
    if (!esRutValido(rut)) throw new ErrorFirma(`${nombre} no tiene un RUT válido en su ficha. Corrígelo o quítalo de la lista.`);
    return { trabajadorId: snap.id, rut: limpiarRut(rut), nombre, empresa: null };
  });
}

async function leerEpp(proyectoId: string, epp: { bodegaItemId: string; cantidadPorPersona: number }[]): Promise<ItemEpp[]> {
  const col = adminDb().collection("proyectos").doc(proyectoId).collection("bodega");
  return Promise.all(
    epp.map(async (e) => {
      const snap = await col.doc(e.bodegaItemId).get();
      if (!snap.exists) throw new ErrorFirma("Un elemento ya no está en la Bodega de esta obra.");
      const d = snap.data() as Record<string, unknown>;
      return { ...e, nombre: texto(d.nombre, 200), unidad: texto(d.unidad, 20) };
    }),
  );
}

export async function crearSesion(
  cuerpo: unknown,
  archivo: { nombre: string; bytes: Buffer } | null,
  actor: ActorPrevencion,
): Promise<SesionFirma> {
  const e = leerEntradaSesion(cuerpo, fechaISOChile(), archivo !== null);
  if (archivo) {
    if (archivo.bytes.length > MAX_DOCUMENTO_BYTES) throw new ErrorFirma("El PDF pesa más de 4 MB. Redúcelo y súbelo de nuevo.", 413);
    if (archivo.bytes.subarray(0, 5).toString("latin1") !== "%PDF-") throw new ErrorFirma("El archivo no es un PDF.");
  }
  const proyectoNombre = await leerObra(e.proyectoId, actor.organizationId);
  const [dotacion, epp] = await Promise.all([
    leerEsperados(e.trabajadorIds, actor.organizationId),
    leerEpp(e.proyectoId, e.epp),
  ]);
  const esperados = [...dotacion, ...e.externos.map((x) => ({ trabajadorId: null, rut: x.rut, nombre: x.nombre, empresa: x.empresa || null }))];
  if (new Set(esperados.map((p) => p.rut)).size !== esperados.length) throw new ErrorFirma("Hay un RUT repetido en la lista.");

  const ref = sesiones().doc();
  const ahora = new Date();
  const documento = archivo
    ? {
        nombre: texto(archivo.nombre, 150) || "documento.pdf",
        tamano: archivo.bytes.length,
        sha256: sha256(archivo.bytes),
        partes: await guardarArchivo(ref.id, "documento", archivo.bytes),
      }
    : null;
  const sesion: SesionFirma = {
    id: ref.id, organizationId: actor.organizationId, proyectoId: e.proyectoId, proyectoNombre,
    tipo: e.tipo, titulo: e.titulo, contenido: e.contenido, relator: e.relator, lugar: e.lugar,
    duracionMin: e.duracionMin, fecha: e.fecha, tarea: e.tarea, documento, epp, esperados,
    estado: "abierta", token: nuevoToken(),
    venceEn: new Date(ahora.getTime() + e.horasVigencia * HORA_MS).toISOString(),
    creadoEn: ahora.toISOString(), creadoPor: actor.uid, creadoPorNombre: actor.nombre, extras: 0,
  };
  await ref.create({ ...sesion });
  await auditar(sesion, actor, "creada");
  return sesion;
}

export function auditar(s: SesionFirma, actor: ActorPrevencion, accion: string, motivo?: string) {
  return registrarAuditoria({
    organizationId: s.organizationId, entidad: "sesion_firma", entidadId: s.id, accion,
    realizadoPor: actor.uid, rolUsuario: actor.rolAplicacion, ...(motivo ? { motivo } : {}),
  });
}

// ── Mientras está abierta ────────────────────────────────────────────────────

/** Cambia el QR por uno nuevo: el anterior deja de servir en el acto. */
export async function renovarQr(id: string, horas: number, actor: ActorPrevencion): Promise<SesionFirma> {
  const s = await leerSesion(id, actor.organizationId);
  const token = nuevoToken();
  const venceEn = new Date(Date.now() + horas * HORA_MS).toISOString();
  await adminDb().runTransaction(async (tx) => {
    const actual = (await tx.get(sesiones().doc(id))).data() as SesionFirma;
    if (actual.estado !== "abierta") throw new ErrorFirma("Este registro ya no está abierto.", 409);
    tx.update(sesiones().doc(id), { token, venceEn });
  });
  await auditar(s, actor, "qr_renovado");
  return { ...s, token, venceEn };
}

export async function anularSesion(id: string, motivoBruto: unknown, actor: ActorPrevencion): Promise<void> {
  const motivo = texto(motivoBruto, 500);
  if (motivo.length < 5) throw new ErrorFirma("Explica por qué anulas el registro.");
  const s = await leerSesion(id, actor.organizationId);
  await adminDb().runTransaction(async (tx) => {
    const actual = (await tx.get(sesiones().doc(id))).data() as SesionFirma;
    // Un cierre que se cortó también se puede anular: si no, quedaría trabado.
    if (actual.estado !== "abierta" && !cierreColgado(actual))
      throw new ErrorFirma("Solo se anula un registro abierto. Uno cerrado no se modifica.", 409);
    tx.update(sesiones().doc(id), {
      estado: "anulada",
      anulacion: { en: new Date().toISOString(), por: actor.uid, porNombre: actor.nombre, motivo },
    });
  });
  await auditar(s, actor, "anulada", motivo);
}

const CIERRE_COLGADO_MS = 2 * 60_000;
/** El servidor se cortó mientras cerraba: pasados dos minutos se puede repetir o anular. */
export const cierreColgado = (s: SesionFirma): boolean =>
  s.estado === "cerrando" && Date.now() - Date.parse(s.intento?.en ?? "1970-01-01") > CIERRE_COLGADO_MS;

/** Anota que alguien no quiso firmar, con quién lo presenció. */
export async function registrarNegativaEnTerreno(id: string, cuerpo: unknown, actor: ActorPrevencion): Promise<RegistroFirma> {
  const s = await leerSesion(id, actor.organizationId);
  const b = (cuerpo ?? {}) as Record<string, unknown>;
  const motivo = texto(b.motivo, 500);
  const testigo = texto(b.testigo, 120);
  if (!motivo) throw new ErrorFirma("Anota el motivo, aunque sea «no quiso decirlo».");
  if (!testigo) throw new ErrorFirma("Indica quién presenció la negativa.");
  return escribirRegistro(s.id, b, { clase: "negativa", motivo, testigo, registradaPor: actor.uid });
}

// ── Lo que hace la persona desde su teléfono ─────────────────────────────────

export interface OrigenFirma {
  ip: string | null;
  dispositivo: string | null;
}

/** Busca por token. Un token inexistente y uno mal escrito responden igual. */
export async function leerSesionPorToken(token: string): Promise<SesionFirma> {
  if (!/^[\w-]{20,40}$/.test(token)) throw new ErrorFirma("Este código QR no existe. Escanéalo de nuevo.", 404);
  const snap = await sesiones().where("token", "==", token).limit(1).get();
  if (snap.empty) throw new ErrorFirma("Este código QR ya no sirve. Pide que te muestren el actual.", 404);
  const s = { ...(snap.docs[0].data() as SesionFirma), id: snap.docs[0].id };
  const motivo = motivoNoRecibeFirmas(s, new Date());
  if (motivo) throw motivo;
  return s;
}

/**
 * Confirma si el RUT está en la lista. Devuelve el nombre SOLO de esa persona:
 * el QR está a la vista de todos y nunca debe entregar la lista.
 */
export async function identificar(token: string, rutBruto: unknown): Promise<{ enLista: boolean; nombre: string | null; firmoEn: string | null }> {
  const s = await leerSesionPorToken(token);
  if (!esRutValido(rutBruto)) throw new ErrorFirma("Ese RUT no es válido. Revisa el número y el dígito verificador.");
  const rut = limpiarRut(rutBruto);
  const esperado = s.esperados.find((p) => p.rut === rut);
  const firma = await sesiones().doc(s.id).collection("firmas").doc(rut).get();
  return { enLista: Boolean(esperado), nombre: esperado?.nombre ?? null, firmoEn: firma.exists ? (firma.data() as RegistroFirma).en : null };
}

export async function firmar(token: string, cuerpo: unknown, origen: OrigenFirma): Promise<RegistroFirma> {
  const s = await leerSesionPorToken(token);
  const b = (cuerpo ?? {}) as Record<string, unknown>;
  if (b.desconoce === true) return escribirRegistro(s.id, b, { clase: "desconoce", token, origen });
  if (b.negativa === true) {
    return escribirRegistro(s.id, b, { clase: "negativa", motivo: texto(b.motivo, 500), token, origen });
  }
  if (b.leyo !== true) throw new ErrorFirma("Antes de firmar, confirma que leíste el contenido.");
  if (b.acepta !== true) throw new ErrorFirma("Para firmar en el teléfono tienes que aceptar la firma electrónica.");
  const correo = texto(b.correo, 160).toLowerCase();
  if (correo && !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/.test(correo)) throw new ErrorFirma("Revisa el correo: no parece válido.");
  return escribirRegistro(s.id, b, {
    clase: "firma", trazo: JSON.stringify(leerTrazo(b.trazo)), correo: correo || null, token, origen,
  });
}

interface DatosRegistro {
  clase: RegistroFirma["clase"];
  trazo?: string;
  motivo?: string;
  testigo?: string;
  registradaPor?: string;
  correo?: string | null;
  /** Presente cuando firma la persona: tiene que seguir siendo el QR vigente. */
  token?: string;
  origen?: OrigenFirma;
}

/**
 * Escribe la firma o la negativa en una transacción que relee la sesión: si se
 * cerró, se anuló o cambió el QR un segundo antes, no entra. El id es el RUT,
 * así que dos envíos de la misma persona dejan una sola firma.
 */
async function escribirRegistro(sesionId: string, b: Record<string, unknown>, d: DatosRegistro): Promise<RegistroFirma> {
  if (!esRutValido(b.rut)) throw new ErrorFirma("Ese RUT no es válido. Revisa el número y el dígito verificador.");
  const rut = limpiarRut(b.rut);
  const ref = sesiones().doc(sesionId);
  const firmaRef = ref.collection("firmas").doc(rut);
  const negativaRef = ref.collection("firmas").doc(`no-${rut}`);
  const desconoceRef = ref.collection("firmas").doc(`desconoce-${rut}`);
  const destino = { firma: firmaRef, negativa: negativaRef, desconoce: desconoceRef }[d.clase];

  return adminDb().runTransaction(async (tx) => {
    const s = (await tx.get(ref)).data() as SesionFirma;
    const firma = await tx.get(firmaRef);
    const previo = await tx.get(destino);
    const ahora = new Date();
    // En terreno la negativa se puede anotar aunque el QR haya vencido.
    const motivo = motivoNoRecibeFirmas(d.token ? s : { ...s, venceEn: "9999-12-31T00:00:00Z" }, ahora);
    if (motivo) throw motivo;
    if (d.token && s.token !== d.token) throw new ErrorFirma("Este código QR ya no sirve. Pide que te muestren el actual.", 410);
    if (d.clase === "desconoce") {
      if (!firma.exists) throw new ErrorFirma("No hay una firma con ese RUT.", 409);
      if (previo.exists) throw new ErrorFirma("Ya avisaste que esa firma no es tuya.", 409);
    } else if (firma.exists) throw new ErrorFirma("Esta persona ya firmó. Quedó registrada la primera firma.", 409);
    // Quien se negó puede cambiar de opinión y firmar: quedan los dos registros.
    if (previo.exists) throw new ErrorFirma("La negativa de esta persona ya está registrada.", 409);

    const esperado = s.esperados.find((p) => p.rut === rut);
    const anterior = firma.exists ? (firma.data() as RegistroFirma) : null;
    const nombre = esperado?.nombre ?? anterior?.nombre ?? leerNombrePersona(b.nombre);
    if (!esperado && s.extras >= MAX_EXTRAS)
      throw new ErrorFirma("Este registro ya tiene demasiadas personas fuera de la lista. Pide que creen otro.", 409);
    const registro: RegistroFirma = {
      id: destino.id,
      clase: d.clase, rut, nombre,
      empresa: esperado ? esperado.empresa : leerNombreEmpresa(b.empresa),
      trabajadorId: esperado?.trabajadorId ?? null,
      fueraDeCuadrilla: !esperado,
      en: ahora.toISOString(),
      trazo: d.trazo ?? "",
      consentimiento: d.clase === "firma" ? VERSION_CONSENTIMIENTO : null,
      motivo: d.motivo || null,
      testigo: d.testigo || null,
      registradaPor: d.registradaPor ?? null,
      ip: d.origen?.ip ?? null,
      dispositivo: d.origen?.dispositivo?.slice(0, 200) ?? null,
      correo: d.correo ?? null,
      copia: { estado: "pendiente", en: null },
    };
    tx.create(destino, { ...registro });
    // Solo los de fuera tocan la sesión: la cuadrilla firma a la vez sin chocar.
    if (!esperado) tx.update(ref, { extras: s.extras + 1 });
    return registro;
  });
}
