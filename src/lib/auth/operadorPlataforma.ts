/**
 * ¿Quien pregunta es el operador de la plataforma (el equipo de OBRA PRO) y no
 * un cliente? SERVER-ONLY.
 *
 * En ObraPro, SUPER_ADMIN y ADMIN son roles DENTRO de cada empresa cliente: el
 * dueño de una constructora es SUPER_ADMIN de la suya. No sirven para decidir
 * quién ve la configuración interna (variables de Vercel, dominio de Resend,
 * errores del proveedor). Para eso se usa la lista de correos del equipo:
 * `OPERADORES_PLATAFORMA` y, si no está, `ALERTAS_EMAIL` (quien ya recibe los
 * avisos de fallas). Además se exige que el correo de la cuenta esté
 * verificado, para que nadie se registre con esa dirección y pase por operador.
 */
import { adminAuth } from "@/lib/firebaseAdmin";

function listaOperadores(): string[] {
  const fuente = process.env.OPERADORES_PLATAFORMA?.trim() || process.env.ALERTAS_EMAIL?.trim() || "";
  return fuente
    .split(/[,;\s]+/)
    .map((c) => c.trim().toLowerCase())
    .filter((c) => c.includes("@"));
}

export async function esOperadorPlataforma(sesion: { uid: string; email?: string | null }): Promise<boolean> {
  const email = sesion.email?.trim().toLowerCase();
  if (!email || !listaOperadores().includes(email)) return false;
  try {
    const usuario = await adminAuth().getUser(sesion.uid);
    return usuario.emailVerified === true && usuario.email?.trim().toLowerCase() === email;
  } catch {
    return false;
  }
}
