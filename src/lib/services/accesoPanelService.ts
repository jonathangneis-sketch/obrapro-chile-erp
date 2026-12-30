/**
 * Registro de accesos al panel + aviso «¿Fuiste tú?» de equipo nuevo.
 *
 * ── Qué se corrigió (30-dic-2026) ────────────────────────────────────────────
 * El aviso llegaba repetido y con datos crudos:
 *  1. `/api/auth/session` se llama cada vez que el token se renueva (≈ cada
 *     hora), y cada llamada guardaba un acceso nuevo. Como el equipo se
 *     comparaba solo contra los últimos 50 accesos, al rato los demás equipos
 *     «se olvidaban» y volvía a llegar el correo.
 *  2. La huella era el user-agent completo: cada actualización del navegador
 *     contaba como equipo nuevo.
 *  3. Dos pestañas que iniciaban sesión a la vez mandaban dos correos.
 *  4. Mostraba la IP y el user-agent tal cual, y avisaba también en el primer
 *     ingreso de una cuenta recién creada.
 *
 * Ahora:
 *  - Cada navegador lleva un identificador propio en la cookie HttpOnly
 *    `op_dispositivo` (un año). Los equipos conocidos viven en
 *    `dispositivos_panel`, sin límite de antigüedad.
 *  - Un acceso se guarda una sola vez por inicio de sesión (`auth_time`) y
 *    navegador; las renovaciones del token no agregan filas.
 *  - El aviso se crea con un id determinístico (`create()`), así que un mismo
 *    inicio de sesión produce como máximo un correo.
 *  - Solo avisa un inicio de sesión RECIÉN hecho (`auth_time` de los últimos
 *    10 minutos). Una sesión que ya existía y solo renueva su token (por
 *    ejemplo, el celular que seguía abierto el día del despliegue) registra
 *    su navegador en silencio: nadie inició sesión en ese momento.
 *  - Solo si el correo de la cuenta está verificado (nadie puede usar una
 *    cuenta sin verificar para llenarle el buzón a otra persona) y como máximo
 *    5 avisos por cuenta al día.
 *  - Transición (hasta `FIN_TRANSICION`): los usuarios que todavía no tienen
 *    equipos registrados no reciben aviso si el navegador coincide (sistema y
 *    navegador) con uno de sus accesos anteriores. Después de esa fecha la
 *    regla se apaga sola, para que no sirva de puerta trasera.
 *  - El primer ingreso de una cuenta no avisa: no hay con qué comparar.
 *
 * ── Por qué el aviso es NO FATAL ─────────────────────────────────────────────
 * Perder el correo de aviso es molesto, pero tumbar un inicio de sesión
 * legítimo porque el correo falló sería peor. Todo se intenta y sus fallos se
 * registran, sin propagarse.
 */
import { createHash, randomBytes } from "node:crypto";
import { accesoPanelRepository } from "@/lib/repositories/AccesoPanelRepository";
import { seguridadCuentaRepository } from "@/lib/repositories/SeguridadCuentaRepository";
import { enviarPorResend, remitente } from "@/lib/services/email/transporteResend";
import { correoAvisoInicioSesion } from "@/lib/services/email/avisoInicioSesion";
import { crearTokenSeguridad } from "@/lib/auth/enlaceSeguridad";
import { origenPublicoApp } from "@/lib/utils/appOrigin";
import { checkRateLimit } from "@/lib/infrastructure/rateLimiter";
import {
  construirAcceso,
  describirDispositivo,
  type AccesoPanel,
  type DescripcionDispositivo,
} from "@/lib/auth/registroAccesos";

/** Cookie HttpOnly con el identificador del navegador. */
export const COOKIE_DISPOSITIVO = "op_dispositivo";
export const FORMATO_DISPOSITIVO = /^[a-f0-9]{32}$/;
/** Un inicio de sesión cuenta como «recién hecho» durante estos minutos. */
const VENTANA_INICIO_MS = 10 * 60_000;
/** Hasta cuándo se reconoce el navegador por sistema y navegador (usuarios de antes del cambio). */
export const FIN_TRANSICION = new Date("2027-02-01T03:00:00Z");
const LIMITE_AVISOS_DIA = { maxRequests: 5, windowMs: 24 * 60 * 60_000 };

/** Identificador nuevo para la cookie `op_dispositivo`. */
export function nuevoIdDispositivo(): string {
  return randomBytes(16).toString("hex");
}

export interface DatosAcceso {
  uid: string;
  email: string | null;
  ip: string | null;
  userAgent: string | null;
  proveedor: string | null;
  /** `auth_time` del token (segundos). Igual en todas las renovaciones de un mismo inicio de sesión. */
  authTime?: number | null;
  /** `email_verified` del token. Sin correo verificado no se avisa. */
  emailVerificado?: boolean;
  /** Valor de la cookie `op_dispositivo`, si vino. */
  dispositivoId?: string | null;
  /** «Santiago, Chile» (ver `ubicacionAproximada`). */
  ubicacion?: string | null;
  organizationId?: string | null;
  /** Inyectable para tests. */
  ahora?: Date;
}

export interface ResultadoAcceso {
  acceso: AccesoPanel | null;
  /** Identificador a dejar en la cookie `op_dispositivo` (o `null` si no se pudo decidir). */
  dispositivoId: string | null;
  avisoEnviado: boolean;
}

const hash = (texto: string, largo = 32) => createHash("sha256").update(texto).digest("hex").slice(0, largo);

/** Clave del inicio de sesión: el `auth_time`, o la hora si el token no lo trae. */
function claveSesion(authTime: number | null | undefined, ahora: Date): string {
  return typeof authTime === "number" && Number.isFinite(authTime)
    ? `t${Math.floor(authTime)}`
    : `h${ahora.toISOString().slice(0, 13)}`;
}

/** id del aviso: uno por usuario e inicio de sesión. */
export function idAvisoInicioSesion(uid: string, authTime: number | null | undefined, ahora: Date): string {
  return hash(`aviso|${uid}|${claveSesion(authTime, ahora)}`);
}

export async function registrarAccesoPanel(datos: DatosAcceso): Promise<ResultadoAcceso> {
  const ahora = datos.ahora ?? new Date();
  const fecha = ahora.toISOString();
  const equipo = describirDispositivo(datos.userAgent);
  const cookieValida = typeof datos.dispositivoId === "string" && FORMATO_DISPOSITIVO.test(datos.dispositivoId);
  const dispositivoId = cookieValida ? (datos.dispositivoId as string) : nuevoIdDispositivo();
  const registroEquipo = {
    uid: datos.uid,
    dispositivoId,
    familia: equipo.familia,
    descripcion: equipo.texto,
    primeraVez: fecha,
    ultimaVez: fecha,
  };

  // ── ¿Equipo conocido? ──────────────────────────────────────────────────────
  let conocido: boolean;
  let primerIngreso = false;
  try {
    if (await seguridadCuentaRepository.existeDispositivo(datos.uid, dispositivoId)) {
      conocido = true;
    } else if (await seguridadCuentaRepository.tieneDispositivos(datos.uid)) {
      conocido = false;
    } else {
      // Sin equipos registrados: cuenta nueva o usuario de antes de este cambio.
      const previos = await accesoPanelRepository.listarPorUsuario(datos.uid, 50);
      primerIngreso = previos.length === 0;
      conocido =
        primerIngreso ||
        (ahora < FIN_TRANSICION && previos.some((a) => describirDispositivo(a.userAgent).familia === equipo.familia));
    }
  } catch (err) {
    console.error("[accesos] No se pudieron leer los equipos conocidos:", err);
    return { acceso: null, dispositivoId: cookieValida ? dispositivoId : null, avisoEnviado: false };
  }

  // Registrar el equipo. `create()`: si otra pestaña ya lo registró, este
  // acceso no avisa (solo una de las dos peticiones «gana»).
  let nuevoDeVerdad = false;
  try {
    const creado = await seguridadCuentaRepository.crearDispositivo(registroEquipo);
    if (conocido && !creado) await seguridadCuentaRepository.tocarDispositivo(datos.uid, dispositivoId, fecha);
    nuevoDeVerdad = !conocido && creado;
  } catch (err) {
    console.error("[accesos] No se pudo registrar el equipo:", err);
  }

  // ── Historial: una fila por inicio de sesión y navegador ──────────────────
  const acceso: AccesoPanel = {
    ...construirAcceso({
      uid: datos.uid,
      email: datos.email,
      ip: datos.ip,
      userAgent: datos.userAgent,
      proveedor: datos.proveedor,
      huellasPrevias: [],
      ahora,
    }),
    dispositivoConocido: conocido,
    dispositivo: equipo.texto,
    ubicacion: datos.ubicacion ?? null,
    dispositivoId,
    authTime: typeof datos.authTime === "number" ? Math.floor(datos.authTime) : null,
  };
  try {
    await accesoPanelRepository.registrarUnaVez(
      hash(`acceso|${datos.uid}|${claveSesion(datos.authTime, ahora)}|${dispositivoId}`),
      acceso,
    );
  } catch (err) {
    console.error("[accesos] No se pudo guardar el acceso:", err);
  }

  // ── Aviso «¿Fuiste tú?» ────────────────────────────────────────────────────
  const inicioReciente =
    typeof datos.authTime === "number" &&
    Number.isFinite(datos.authTime) &&
    ahora.getTime() - datos.authTime * 1000 <= VENTANA_INICIO_MS;
  let avisoEnviado = false;
  if (nuevoDeVerdad && !primerIngreso && inicioReciente && datos.emailVerificado === true && datos.email) {
    avisoEnviado = await enviarAviso(datos, equipo, ahora).catch((err) => {
      console.error("[accesos] No se pudo enviar el aviso de inicio de sesión:", err);
      return false;
    });
  }

  return { acceso, dispositivoId, avisoEnviado };
}

async function enviarAviso(datos: DatosAcceso, equipo: DescripcionDispositivo, ahora: Date): Promise<boolean> {
  const email = datos.email as string;
  const avisoId = idAvisoInicioSesion(datos.uid, datos.authTime, ahora);
  const organizationId = datos.organizationId ?? null;

  let nombreOrg: string | null = null;
  if (organizationId) {
    try {
      nombreOrg = (await seguridadCuentaRepository.organizacion(organizationId))?.nombre ?? null;
    } catch {
      nombreOrg = null;
    }
  }

  // Tope por cuenta: aunque alguien borre su cookie una y otra vez, no más de 5 al día.
  const cupo = await checkRateLimit(`aviso-inicio-sesion:${datos.uid}`, LIMITE_AVISOS_DIA);
  if (!cupo.allowed) return false;

  // Una sola vez por inicio de sesión, aunque lleguen dos peticiones juntas.
  const creado = await seguridadCuentaRepository.crearAviso(avisoId, {
    uid: datos.uid,
    email,
    organizationId,
    dispositivo: equipo.texto,
    ubicacion: datos.ubicacion ?? null,
    creadoEl: ahora.toISOString(),
    estado: "enviado",
  });
  if (!creado) return false;

  const correo = correoAvisoInicioSesion({
    email,
    organizacion: nombreOrg,
    dispositivo: equipo.texto,
    tipoDispositivo: equipo.tipo,
    ubicacion: datos.ubicacion ?? null,
    fecha: ahora,
    proveedor: datos.proveedor,
    token: crearTokenSeguridad({ uid: datos.uid, avisoId }, ahora),
    origen: origenPublicoApp(),
  });

  const r = await enviarPorResend(
    {
      from: remitente(process.env.RESEND_FROM_SEGURIDAD, "OBRA PRO Seguridad <seguridad@obrapro.cl>"),
      to: email,
      subject: correo.asunto,
      html: correo.html,
      text: correo.texto,
    },
    {
      etiqueta: "email:acceso-nuevo",
      evento: "inicio_sesion_nuevo",
      destinatarioTipo: "usuario",
      organizationId,
      entidadRef: `avisos_inicio_sesion/${avisoId}`,
      claveIdempotencia: `inicio-sesion/${avisoId}`,
    },
  );
  return r.ok;
}

/** Últimos accesos del propio usuario (el uid lo pone la ruta, no el cliente). */
export async function listarAccesosPanel(uid: string, limite = 20): Promise<AccesoPanel[]> {
  return accesoPanelRepository.listarPorUsuario(uid, limite);
}
