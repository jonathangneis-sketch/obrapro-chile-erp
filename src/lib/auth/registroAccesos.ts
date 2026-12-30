/**
 * Registro de accesos al panel de empresas (Parte C, punto 8).
 *
 * ── Qué registra y por qué ───────────────────────────────────────────────────
 * Cada inicio de sesión del personal de empresa deja una entrada con la hora, la
 * IP aproximada, el agente de usuario (sin parsear, tal cual llegó) y si el
 * dispositivo es uno ya visto para ese usuario. El objetivo es responder a la
 * pregunta que RRHH y el propio usuario se hacen tras un incidente: "¿desde
 * dónde se entró a esta cuenta?".
 *
 * Guarda la IP COMPLETA, no el prefijo: el dato es del propio dueño de la cuenta
 * y se muestra solo a él y a quien administra la organización. Se descarta el
 * user-agent crudo a un máximo de `MAX_UA` caracteres para que no crezca sin
 * control.
 *
 * ── Colección ────────────────────────────────────────────────────────────────
 * `accesos_panel` (raíz, solo Admin SDK). No va en la subcolección de la
 * organización porque un acceso ocurre ANTES de saber la organización: el token
 * recién se acaba de emitir.
 *
 * ── Huella de dispositivo ────────────────────────────────────────────────────
 * La huella NO incluye la IP (una IP móvil cambia de red sin que cambie el
 * equipo). Es una función estable del user-agent, de modo que el mismo
 * navegador en dos redes distintas sigue siendo "el mismo dispositivo".
 */

/** Longitud máxima del user-agent que se guarda. */
export const MAX_UA = 220;

export interface AccesoPanel {
  uid: string;
  email: string | null;
  ip: string | null;
  userAgent: string | null;
  /** Hash estable del dispositivo (según user-agent). */
  huellaDispositivo: string;
  /** true si este usuario ya había entrado con esta huella antes. */
  dispositivoConocido: boolean;
  /** Proveedor de identidad (`password`, `google.com`…). */
  proveedor: string | null;
  fecha: string;
  /** «Computador Windows · Chrome». Legible para personas (desde dic-2026). */
  dispositivo?: string | null;
  /** «Santiago, Chile», según las cabeceras de Vercel. Aproximada. */
  ubicacion?: string | null;
  /** Identificador del navegador (cookie `op_dispositivo`). */
  dispositivoId?: string | null;
  /** `auth_time` del token: un mismo inicio de sesión lo conserva al renovar el token. */
  authTime?: number | null;
}

/**
 * Huella estable del dispositivo a partir del user-agent.
 *
 * Es un hash FNV-1a de 32 bits en hexadecimal. No es criptografía —no hace
 * falta: sirve para reconocer "el mismo navegador" entre accesos, no para
 * proteger nada. Se normaliza a minúsculas y se colapsan los espacios para que
 * dos variantes de espaciado del mismo UA no cuenten como equipos distintos.
 */
export function huellaDeDispositivo(
  userAgent: string | null | undefined,
): string {
  const limpio = (userAgent ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  if (!limpio) return "00000000";

  let hash = 0x811c9dc5;
  for (let i = 0; i < limpio.length; i++) {
    hash ^= limpio.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

/** Recorta el user-agent al máximo guardado. */
export function normalizarUserAgent(
  userAgent: string | null | undefined,
): string | null {
  if (typeof userAgent !== "string") return null;
  const limpio = userAgent.trim().slice(0, MAX_UA);
  return limpio.length > 0 ? limpio : null;
}

/** ¿Este acceso llega de un dispositivo ya visto para el usuario? */
export function esDispositivoConocido(
  huella: string,
  huellasPrevias: readonly string[],
): boolean {
  return huellasPrevias.includes(huella);
}

export interface NuevaEntradaAcceso {
  uid: string;
  email: string | null;
  ip: string | null;
  userAgent: string | null;
  proveedor: string | null;
  /** Fechas ISO de accesos previos del mismo usuario (para reconocer el equipo). */
  huellasPrevias: readonly string[];
  /** Momento del acceso; inyectado para poder testear. */
  ahora?: Date;
}

/**
 * Construye la entrada del registro a partir de los datos del request.
 *
 * Función pura (no toca Firestore): armar y persiste los llama el servicio
 * `registrarAccesoPanel`. Así la decisión de "dispositivo conocido" se puede
 * probar sin base de datos.
 */
export function construirAcceso(entrada: NuevaEntradaAcceso): AccesoPanel {
  const userAgent = normalizarUserAgent(entrada.userAgent);
  const huellaDispositivo = huellaDeDispositivo(userAgent);
  return {
    uid: entrada.uid,
    email: entrada.email ?? null,
    ip: entrada.ip ?? null,
    userAgent,
    huellaDispositivo,
    dispositivoConocido: esDispositivoConocido(
      huellaDispositivo,
      entrada.huellasPrevias,
    ),
    proveedor: entrada.proveedor ?? null,
    fecha: (entrada.ahora ?? new Date()).toISOString(),
  };
}

/**
 * Texto del aviso "acceso desde un dispositivo nuevo". Se envía SOLO la primera
 * vez que aparece una huella, para no convertir la bandeja en ruido.
 */
export function mensajeDispositivoNuevo(acceso: {
  ip: string | null;
  userAgent: string | null;
  fecha: string;
}): { asunto: string; cuerpo: string } {
  const fecha = new Date(acceso.fecha).toLocaleString("es-CL", {
    timeZone: "America/Santiago",
  });
  const donde = acceso.ip ? ` desde la IP ${acceso.ip}` : "";
  const equipo = acceso.userAgent ? `\n\nDispositivo: ${acceso.userAgent}` : "";
  return {
    asunto: "Nuevo inicio de sesión en tu cuenta de ObraPro",
    cuerpo:
      `Se inició sesión en tu cuenta de ObraPro${donde} el ${fecha}.${equipo}\n\n` +
      "Si fuiste tú, no tienes que hacer nada. Si no reconoces este acceso, " +
      "cambia tu contraseña y avisa a quien administra tu organización.",
  };
}

// ── Descripción legible del dispositivo (dic-2026) ────────────────────────────

export type TipoDispositivo = "computador" | "celular" | "tablet" | "desconocido";

export interface DescripcionDispositivo {
  tipo: TipoDispositivo;
  sistema: string | null;
  navegador: string | null;
  /** «Computador Windows · Chrome», «iPhone · Safari», «Celular Android · Chrome». */
  texto: string;
  /**
   * Familia estable (tipo|sistema|navegador, sin versiones). A diferencia de
   * `huellaDeDispositivo`, no cambia cuando el navegador se actualiza.
   */
  familia: string;
}

/**
 * Traduce un user-agent a algo que una persona reconoce. No intenta ser un
 * analizador completo: cubre los sistemas y navegadores que de verdad usan los
 * clientes (Windows, Mac, Android, iPhone, iPad, ChromeOS, Linux; Chrome, Edge,
 * Safari, Firefox, Opera, Samsung Internet). Lo que no reconoce lo dice así.
 */
export function describirDispositivo(userAgent: string | null | undefined): DescripcionDispositivo {
  const ua = (userAgent ?? "").slice(0, 400);
  if (!ua.trim()) {
    return { tipo: "desconocido", sistema: null, navegador: null, texto: "Dispositivo no identificado", familia: "desconocido" };
  }

  let sistema: string | null = null;
  let tipo: TipoDispositivo = "computador";
  if (/iPhone|iPod/i.test(ua)) {
    sistema = "iPhone";
    tipo = "celular";
  } else if (/iPad/i.test(ua)) {
    sistema = "iPad";
    tipo = "tablet";
  } else if (/Android/i.test(ua)) {
    sistema = "Android";
    tipo = /Mobile/i.test(ua) ? "celular" : "tablet";
  } else if (/Windows/i.test(ua)) {
    sistema = "Windows";
  } else if (/CrOS/i.test(ua)) {
    sistema = "ChromeOS";
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    sistema = "Mac";
  } else if (/Linux/i.test(ua)) {
    sistema = "Linux";
  } else {
    tipo = "desconocido";
  }

  let navegador: string | null = null;
  if (/Edg(e|A|iOS)?\//.test(ua)) navegador = "Edge";
  else if (/OPR\/|Opera/.test(ua)) navegador = "Opera";
  else if (/SamsungBrowser\//.test(ua)) navegador = "Samsung Internet";
  else if (/CriOS\//.test(ua)) navegador = "Chrome";
  else if (/FxiOS\/|Firefox\//.test(ua)) navegador = "Firefox";
  else if (/Chrome\//.test(ua)) navegador = "Chrome";
  else if (/Safari\//.test(ua) && /Version\//.test(ua)) navegador = "Safari";

  let equipo: string;
  if (sistema === "iPhone" || sistema === "iPad") equipo = sistema;
  else if (tipo === "celular") equipo = `Celular ${sistema}`;
  else if (tipo === "tablet") equipo = `Tablet ${sistema}`;
  else if (sistema) equipo = `Computador ${sistema}`;
  else equipo = "Dispositivo no identificado";

  const texto = navegador ? `${equipo} · ${navegador}` : equipo;
  const familia = [tipo, sistema ?? "?", navegador ?? "?"].join("|").toLowerCase();
  return { tipo, sistema, navegador, texto, familia };
}

/** Deja solo letras, números, espacios y puntuación simple; recorta. */
function limpiarLugar(valor: string | null | undefined): string | null {
  if (typeof valor !== "string") return null;
  let t = valor;
  try {
    t = decodeURIComponent(valor);
  } catch {
    // ya venía sin codificar
  }
  t = t.replace(/[^\p{L}\p{N} .,'()-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
  return t.length > 0 ? t : null;
}

let nombresPais: Intl.DisplayNames | null = null;
function nombrePais(codigo: string): string | null {
  if (!/^[A-Z]{2}$/.test(codigo)) return null;
  try {
    nombresPais ??= new Intl.DisplayNames(["es"], { type: "region" });
    return nombresPais.of(codigo) ?? null;
  } catch {
    return null;
  }
}

/**
 * Ubicación aproximada a partir de las cabeceras que agrega Vercel a cada
 * petición (`x-vercel-ip-city`, `x-vercel-ip-country`). Es la ubicación de la
 * red, no del equipo: puede marcar otra ciudad (operador móvil, VPN). Por eso
 * el correo dice «aproximada». Fuera de Vercel devuelve `null`.
 */
export function ubicacionAproximada(cabeceras: { get(nombre: string): string | null }): string | null {
  const ciudad = limpiarLugar(cabeceras.get("x-vercel-ip-city"));
  const codigoPais = (cabeceras.get("x-vercel-ip-country") ?? "").trim().toUpperCase();
  const pais = nombrePais(codigoPais);
  if (ciudad && pais) return `${ciudad}, ${pais}`;
  return pais ?? ciudad ?? null;
}
