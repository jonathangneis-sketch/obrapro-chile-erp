/**
 * Correos de la cuenta: restablecer contraseña y verificar el correo (dic-2026).
 *
 * Funciones puras con el diseño único (`plantillaCorreo.ts`). Los enlaces los
 * genera Firebase Auth (`generatePasswordResetLink`,
 * `generateEmailVerificationLink`): son de un solo uso y vencen solos.
 */
import { renderCorreo, type CorreoRenderizado } from "./plantillaCorreo";

export interface CorreoCuenta extends CorreoRenderizado {
  asunto: string;
}

export function correoRestablecerContrasena(enlace: string, origen?: string, motivo?: "solicitud" | "proteccion"): CorreoCuenta {
  const proteccion = motivo === "proteccion";
  const r = renderCorreo({
    categoria: "Seguridad de tu cuenta",
    iconoCategoria: "llave",
    tono: "info",
    titulo: proteccion ? "Crea una contraseña nueva" : "Restablece tu contraseña",
    subtitulo: proteccion
      ? "Protegimos tu cuenta de **OBRA PRO**"
      : "Recibimos una solicitud para tu cuenta de **OBRA PRO**",
    parrafos: [
      proteccion
        ? "Cerramos todas tus sesiones y dejamos sin efecto tu contraseña anterior. Para volver a entrar, elige una contraseña nueva con el botón."
        : "Si fuiste tú, elige una contraseña nueva con el botón. Si no lo pediste, puedes ignorar este correo: tu contraseña actual sigue funcionando.",
    ],
    parrafosCentrados: true,
    boton: { texto: "Elegir contraseña nueva", url: enlace },
    alerta: {
      texto: "El enlace sirve **una sola vez** y vence en poco tiempo. Nunca te pediremos tu contraseña por correo.",
      tono: "info",
    },
    nota: `Si el botón no funciona, copia y pega este enlace en tu navegador: ${enlace}`,
    preheader: proteccion ? "Elige una contraseña nueva para volver a entrar" : "Enlace para elegir una contraseña nueva",
    origen,
  });
  return {
    asunto: proteccion ? "Crea una contraseña nueva para tu cuenta de OBRA PRO" : "Restablece tu contraseña de OBRA PRO",
    ...r,
  };
}

export function correoVerificarCorreo(enlace: string, nombre?: string | null, origen?: string): CorreoCuenta {
  const primerNombre = (nombre ?? "").trim().split(/\s+/)[0] || "";
  const r = renderCorreo({
    categoria: "Tu cuenta",
    iconoCategoria: "correo",
    tono: "info",
    titulo: "Confirma tu correo",
    subtitulo: "Un paso más para empezar a usar **OBRA PRO**",
    saludo: primerNombre ? `Hola, ${primerNombre}:` : undefined,
    parrafos: ["Confirma que esta dirección es tuya para activar tu cuenta. Así podremos avisarte de lo importante y ayudarte a recuperar el acceso si lo necesitas."],
    parrafosCentrados: true,
    boton: { texto: "Confirmar mi correo", url: enlace, conCheck: true },
    alerta: {
      texto: "Si no creaste una cuenta en OBRA PRO, ignora este correo. Nadie podrá usar esta dirección sin confirmarla.",
      tono: "info",
    },
    nota: `Si el botón no funciona, copia y pega este enlace en tu navegador: ${enlace}`,
    preheader: "Confirma tu correo para activar tu cuenta",
    origen,
  });
  return { asunto: "Confirma tu correo en OBRA PRO", ...r };
}
