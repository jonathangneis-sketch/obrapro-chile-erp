/**
 * Pedir los correos de la cuenta desde el navegador (dic-2026).
 *
 * El servidor manda el correo con el diseño de OBRA PRO cuando puede entregarlo
 * a cualquier persona. Si no puede (remitente de pruebas de Resend, sin clave,
 * o el envío falló), responde `usarFirebase: true` y aquí se le pide el correo
 * a Firebase, que siempre entrega aunque con su propio diseño. Así nadie se
 * queda sin verificar su cuenta ni sin recuperar su contraseña por un problema
 * de configuración del correo.
 */
import { sendEmailVerification, sendPasswordResetEmail, type Auth, type User } from "firebase/auth";

interface RespuestaCorreo {
  usarFirebase?: boolean;
  error?: string;
}

/** Correo de verificación para la cuenta recién creada (o para reenviarlo). */
export async function pedirCorreoVerificacion(user: User): Promise<void> {
  try {
    const token = await user.getIdToken();
    const res = await fetch("/api/auth/verificar-correo", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as RespuestaCorreo;
      if (!data.usarFirebase) return;
    }
  } catch {
    // Sin servidor: se usa Firebase.
  }
  await sendEmailVerification(user);
}

/**
 * Pide a Firebase el correo de restablecer contraseña. Si la cuenta no existe
 * se calla: la pantalla dice lo mismo exista o no (no revela qué correos tienen
 * cuenta).
 */
export async function restablecerConFirebase(auth: Auth, email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "";
    if (code === "auth/user-not-found" || code === "auth/invalid-email") return;
    throw err;
  }
}
