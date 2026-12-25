/**
 * Registro de accesos al panel + aviso de dispositivo nuevo (Parte C, punto 8).
 *
 * Orquesta: arma la entrada con `construirAcceso`, la guarda y, si el
 * dispositivo no se había visto antes, manda un correo de aviso al usuario.
 *
 * ── Por qué el aviso es NO FATAL ─────────────────────────────────────────────
 * Igual que el resto de los flujos de gobernanza del proyecto: perder el correo
 * de aviso es molesto, pero tumbar un inicio de sesión legítimo porque Resend
 * falló sería peor. Las dos cosas (guardar y avisar) se intentan y sus fallos
 * se registran, sin propagarse.
 */
import { accesoPanelRepository } from "@/lib/repositories/AccesoPanelRepository";
import { enviarEmail } from "@/lib/services/email/enviarEmail";
import { renderCorreo } from "@/lib/services/email/plantillaCorreo";
import {
  construirAcceso,
  mensajeDispositivoNuevo,
  type AccesoPanel,
} from "@/lib/auth/registroAccesos";

export interface DatosAcceso {
  uid: string;
  email: string | null;
  ip: string | null;
  userAgent: string | null;
  proveedor: string | null;
  /** Inyectable para tests. */
  ahora?: Date;
}

/**
 * Registra un acceso al panel. Devuelve la entrada guardada (o `null` si no se
 * pudo guardar) para que el llamador pueda saber si era un dispositivo nuevo.
 */
export async function registrarAccesoPanel(
  datos: DatosAcceso,
): Promise<AccesoPanel | null> {
  let acceso: AccesoPanel;
  try {
    const huellasPrevias = await accesoPanelRepository.huellasPrevias(
      datos.uid,
    );
    acceso = construirAcceso({ ...datos, huellasPrevias });
  } catch (err) {
    console.error("[accesos] No se pudieron leer los accesos previos:", err);
    return null;
  }

  try {
    await accesoPanelRepository.registrar(acceso);
  } catch (err) {
    console.error("[accesos] No se pudo guardar el acceso:", err);
    return null;
  }

  // Aviso solo la PRIMERA vez que aparece este dispositivo.
  if (!acceso.dispositivoConocido && acceso.email) {
    const { asunto, cuerpo } = mensajeDispositivoNuevo(acceso);
    // `cuerpo` es texto plano con la IP y el user-agent, que controla quien
    // inicia sesión (son cabeceras). Se escapa ANTES de convertir los saltos de
    // línea: así las únicas etiquetas del correo son las que pone esta línea, y
    // un user-agent con `<a href>` no puede colar un enlace en un aviso de
    // seguridad que llega con el sello de ObraPro.
    const html = renderCorreo({
      categoria: "Seguridad de tu cuenta",
      tono: "aviso",
      titulo: asunto,
      parrafos: cuerpo.split("\n\n"),
      preheader: "Si no reconoces este acceso, cambia tu contraseña",
    }).html;
    await enviarEmail(acceso.email, asunto, html, "email:acceso-nuevo");
  }

  return acceso;
}

/** Últimos accesos del propio usuario (el uid lo pone la ruta, no el cliente). */
export async function listarAccesosPanel(
  uid: string,
  limite = 20,
): Promise<AccesoPanel[]> {
  return accesoPanelRepository.listarPorUsuario(uid, limite);
}
