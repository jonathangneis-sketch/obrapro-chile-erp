/**
 * POST /api/portal/login
 *
 * Inicio de sesión del Portal del Trabajador con límite de intentos PROPIO.
 *
 * ── Por qué esta ruta existe ──────────────────────────────────────────────────
 * Antes la pantalla llamaba directo a `signInWithEmailAndPassword` del SDK de
 * Firebase desde el navegador. Firebase tiene su propio freno
 * (`auth/too-many-requests`), pero es un freno COMPARTIDO y opaco: no lo
 * controlamos, no distingue por cuenta de nuestra forma, no deja rastro
 * auditable y un atacante distribuido (muchas IP, la misma cuenta) lo esquiva.
 *
 * El identificador de este login es el RUT, que NO es un secreto: está en la
 * ficha, el contrato y la credencial de la obra. Lo único secreto es la
 * contraseña, así que el ataque realista es fuerza bruta contra la cuenta de un
 * compañero conocido. Para frenarlo hacen falta DOS cubetas de límite:
 *
 *   1. Por IP      → corta a un mismo origen probando muchas cuentas (spray).
 *   2. Por cuenta  → corta a muchas IP probando la MISMA cuenta (fuerza bruta
 *                    distribuida), que es justo lo que el freno de Google deja
 *                    pasar.
 *
 * ── Verificación de la contraseña en el servidor ─────────────────────────────
 * El Admin SDK no sabe comprobar una contraseña (solo las gestiona). Se usa la
 * API REST de Identity Toolkit (`accounts:signInWithPassword`) con la API key
 * pública del proyecto —la misma que ya viaja en el bundle del cliente, así que
 * no agrega ningún secreto nuevo—. El flujo es:
 *
 *   rate-limit (por IP y por cuenta)
 *     → REST verifica la contraseña
 *       → si es correcta, se emite un CUSTOM TOKEN con `createCustomToken`
 *         → el cliente lo canjea con `signInWithCustomToken` y obtiene una
 *           sesión de Firebase normal, con refresh incluido.
 *
 * Nunca se devuelve el motivo exacto del fallo (cuenta inexistente vs.
 * contraseña incorrecta): distinguirlos permite enumerar cuentas.
 *
 * ── Aislamiento de identidades ────────────────────────────────────────────────
 * Los claims `{ portal, portalOrgId, trabajadorId }` los pone el alta del
 * trabajador (`portalTrabajadorService`), NO esta ruta. Aquí solo se emite el
 * token para un usuario YA existente; si el correo no tiene cuenta, no se crea
 * ninguna. Un token de staff jamás pasa por aquí porque las cuentas de staff no
 * tienen `debeCambiarClave`/`portal` y, sobre todo, porque no las crea el
 * portal: si un correo de ERP se colara, `verificarSesionPortal` lo rechazaría
 * después (no tiene los tres claims de portal).
 */
import { NextRequest } from "next/server";
import { adminAuth } from "@/lib/firebaseAdmin";
import { checkRateLimit, getClientIp } from "@/lib/infrastructure/rateLimiter";
import { fetchConTimeout } from "@/lib/infrastructure/fetchConTimeout";
import {
  resolverIdentificadorPortal,
  rutCanonicoPortal,
} from "@/lib/portal/loginPortal";
import { resolverCuentaPortalPorRut } from "@/lib/services/portalCuentaRutService";
import { json } from "@/lib/portal/perfil/respuesta";
import { estaBloqueado, mensajeBloqueo } from "@/lib/portal/bloqueoLogin";
import { construirAccesoPortal, type ResultadoAccesoPortal } from "@/lib/portal/accesoPortal";
import { portalSeguridadRepository } from "@/lib/repositories/PortalSeguridadRepository";
import { correoDeTrabajador } from "@/lib/services/email/destinatarioTrabajador";
import { enviarAvisoBloqueoPortal } from "@/lib/services/email/portalSeguridad";
import type { Trabajador } from "@/types/rrhh";

export const runtime = "nodejs";

/**
 * Límite por IP: un mismo origen no puede probar más de 15 combinaciones por
 * cuenta en un minuto. Se deja algo más holgado que el AUTH genérico (10)
 * porque el portal lo usa gente real desde redes compartidas de obra (una
 * misma salida a internet para muchos trabajadores): un límite demasiado bajo
 * bloquearía a los compañeros, no al atacante.
 */
const LIMITE_POR_IP = { maxRequests: 15, windowMs: 60_000 };

/**
 * Límite por CUENTA: 5 intentos por minuto contra la misma cuenta. Es el
 * estrecho a propósito: es el que frena la fuerza bruta contra el RUT de un
 * compañero, incluso si el atacante rota IP.
 */
const LIMITE_POR_CUENTA = { maxRequests: 5, windowMs: 60_000 };

/** Respuesta única para todo fallo de credenciales: no revela si la cuenta existe. */
const ERROR_CREDENCIALES = "RUT o contraseña incorrectos.";

interface RespuestaIdentityToolkit {
  idToken?: string;
  localId?: string;
  error?: { message?: string };
}

/**
 * Comprueba usuario y contraseña contra Firebase Auth por REST.
 *
 * Devuelve el `uid` si las credenciales son válidas, o `null` en cualquier otro
 * caso (contraseña mala, cuenta inexistente, cuenta deshabilitada). No
 * distingue el motivo hacia afuera.
 *
 * La API key es la pública del proyecto (NEXT_PUBLIC_*): no es un secreto, ya
 * está en el navegador. El endpoint de Identity Toolkit solo la usa para
 * identificar el proyecto, no autoriza nada por sí mismo.
 */
async function verificarCredenciales(
  email: string,
  password: string,
): Promise<string | null> {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    // Sin API key no se puede verificar; se trata como fallo de configuración
    // (500 aguas arriba), no como credenciales malas.
    throw new Error("Falta NEXT_PUBLIC_FIREBASE_API_KEY");
  }

  // Con el emulador de Auth (solo desarrollo local) la misma API vive en él.
  const emulador =
    process.env.NODE_ENV !== "production"
      ? process.env.FIREBASE_AUTH_EMULATOR_HOST
      : undefined;
  const base = emulador
    ? `http://${emulador}/identitytoolkit.googleapis.com`
    : "https://identitytoolkit.googleapis.com";
  // EST-09: tope de tiempo; si Firebase no responde, el error sube como fallo de
  // servicio (500 aguas arriba), nunca como "credenciales malas".
  const resp = await fetchConTimeout(
    `${base}/v1/accounts:signInWithPassword?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, returnSecureToken: false }),
    },
    { timeoutMs: 10_000, nombreServicio: "firebase-auth-portal" },
  );

  const data = (await resp
    .json()
    .catch(() => ({}))) as RespuestaIdentityToolkit;
  if (resp.ok && typeof data.localId === "string" && data.localId) {
    return data.localId;
  }
  // Ningún código de error se propaga al cliente: todos significan lo mismo
  // desde afuera ("no entras"). Se registran solo del lado del servidor.
  if (data.error?.message) {
    console.warn(
      // Sin el correo: la cuenta sintética contiene el RUT (SEC-20).
      `[api/portal/login] login rechazado (${data.error.message})`,
    );
  }
  return null;
}

/**
 * Resuelve la cuenta de Firebase Auth con la que hay que verificar la
 * contraseña, a partir del RUT que escribió el trabajador.
 *
 * Hay dos caminos de alta y ambos deben poder entrar con el MISMO dato (el RUT):
 *   · Alta por RUT → cuenta sintética `rut@portal.obrapro.cl`.
 *   · Alta por correo (invitación) → cuenta con el correo real del trabajador.
 *
 * Para el segundo caso se resuelve la cuenta por RUT (validada contra los
 * claims de Firebase Auth, ver `portalCuentaRutService`) y se usa el correo de
 * ESA cuenta. Si no hay cuenta válida, se cae al correo sintético: el intento se rechazará
 * igual, pero sin distinguir el motivo hacia afuera.
 *
 * El correo devuelto NUNCA se expone al cliente: solo se usa para la llamada a
 * Identity Toolkit.
 */
async function resolverCuenta(
  emailSintetico: string,
  rutCrudo: unknown,
): Promise<{ email: string; ficha: Trabajador | null }> {
  const rutCanonico = rutCanonicoPortal(rutCrudo);
  if (!rutCanonico) return { email: emailSintetico, ficha: null };

  try {
    // SEC-01: la ficha por RUT solo vale si la cuenta de Auth (claims del
    // servidor) la reconoce. Una ficha inventada en otra organización no
    // cambia la cuenta contra la que se verifica ni recibe avisos.
    const cuenta = await resolverCuentaPortalPorRut(rutCanonico);
    if (cuenta.estado === "ok") {
      return { email: cuenta.emailCuenta, ficha: cuenta.ficha };
    }
    // Sin cuenta o ambiguo: se sigue con la sintética (se rechazará igual si
    // no existe) y sin ficha, para no avisar ni registrar a ciegas.
    return { email: emailSintetico, ficha: null };
  } catch (err) {
    // Si la búsqueda falla, se sigue con el correo sintético: un error de
    // lectura no debe convertirse en un login imposible. El fallo queda en el
    // log del servidor, no en la respuesta.
    console.warn(
      "[api/portal/login] No se pudo resolver la ficha por RUT:",
      err,
    );
  }
  return { email: emailSintetico, ficha: null };
}

/**
 * Deja constancia del acceso (ok / fallo / bloqueado). Nunca debe romper el
 * login: si no hay ficha (no se sabe la organización) o la escritura falla, se
 * registra en el log del servidor y se sigue.
 */
async function anotarAcceso(
  ficha: Trabajador | null,
  rutCanonico: string,
  request: NextRequest,
  resultado: ResultadoAccesoPortal,
): Promise<void> {
  if (!ficha?.id || !ficha.organizationId) return;
  try {
    await portalSeguridadRepository.registrarAcceso(
      construirAccesoPortal({
        organizationId: ficha.organizationId,
        trabajadorId: ficha.id,
        rutCanonico,
        ip: getClientIp(request),
        userAgent: request.headers.get("user-agent"),
        resultado,
      }),
    );
  } catch (err) {
    console.warn("[api/portal/login] No se pudo registrar el acceso:", err);
  }
}

export async function POST(request: NextRequest) {
  let body: { rut?: unknown; password?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return json({ error: "Solicitud inválida." }, 400);
  }

  const password = typeof body.password === "string" ? body.password : "";
  if (!password) {
    return json({ error: "Escribe tu contraseña." }, 400);
  }

  const emailSintetico = resolverIdentificadorPortal(body.rut);
  if (!emailSintetico) {
    return json(
      { error: "Escribe tu RUT completo, con su dígito verificador." },
      400,
    );
  }

  // Límite por IP: frena el barrido de muchas cuentas desde un mismo origen.
  const ip = getClientIp(request);
  const limiteIp = await checkRateLimit(`portal-login-ip:${ip}`, LIMITE_POR_IP);
  if (!limiteIp.allowed) {
    return json(
      { error: "Demasiados intentos. Espera un minuto e inténtalo de nuevo." },
      429,
    );
  }

  // Límite por CUENTA: el que realmente frena la fuerza bruta contra un RUT
  // conocido. Se cuenta sobre la forma canónica del RUT (la misma para todas
  // sus formas de escritura y para ambos tipos de cuenta), así que cambiar los
  // puntos o las mayúsculas NO evade el límite.
  const limiteCuenta = await checkRateLimit(
    `portal-login-cuenta:${emailSintetico}`,
    LIMITE_POR_CUENTA,
  );
  if (!limiteCuenta.allowed) {
    return json(
      {
        error:
          "Demasiados intentos para esta cuenta. Espera un minuto y vuelve a intentarlo.",
      },
      429,
    );
  }

  const rutCanonico = rutCanonicoPortal(body.rut) ?? "";

  try {
    const { email, ficha } = await resolverCuenta(emailSintetico, body.rut);

    // Bloqueo progresivo por RUT (10 fallos en 15 min → 15 min). La clave es el
    // RUT canónico y no depende de que la cuenta exista: no es un oráculo. Si la
    // lectura falla se deja pasar (el límite por minuto sigue vigente) antes que
    // dejar a todos los trabajadores fuera por una falla de Firestore.
    try {
      const bloqueo = estaBloqueado(
        await portalSeguridadRepository.leerBloqueo(rutCanonico),
        Date.now(),
      );
      if (bloqueo.bloqueado) {
        await anotarAcceso(ficha, rutCanonico, request, "bloqueado");
        return json({ error: mensajeBloqueo(bloqueo.reintentarEnMs) }, 429);
      }
    } catch (err) {
      console.warn("[api/portal/login] No se pudo leer el bloqueo:", err);
    }

    const uid = await verificarCredenciales(email, password);
    if (!uid) {
      try {
        const fallo = await portalSeguridadRepository.anotarFallo(
          rutCanonico,
          Date.now(),
        );
        if (fallo.recienBloqueado) {
          const destino = correoDeTrabajador(ficha);
          if (destino) {
            void enviarAvisoBloqueoPortal(
              destino,
              ficha?.nombres?.trim() || "trabajador",
            ).catch(() => undefined);
          }
        }
      } catch (err) {
        console.warn("[api/portal/login] No se pudo anotar el fallo:", err);
      }
      await anotarAcceso(ficha, rutCanonico, request, "fallo");
      return json({ error: ERROR_CREDENCIALES }, 401);
    }

    // Credenciales correctas: se emite el token que el cliente canjeará por
    // una sesión real. Los claims de portal los puso el alta del trabajador.
    const customToken = await adminAuth().createCustomToken(uid);
    void portalSeguridadRepository.limpiarBloqueo(rutCanonico).catch(() => undefined);
    await anotarAcceso(ficha, rutCanonico, request, "ok");
    return json({ ok: true, customToken });
  } catch (err) {
    console.error("[api/portal/login] Error:", err);
    return json(
      {
        error:
          "No pudimos iniciar tu sesión. Inténtalo de nuevo en un momento.",
      },
      500,
    );
  }
}
