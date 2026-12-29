"use client";

/**
 * Entrar o crear cuenta para aceptar una invitación.
 *
 * La pantalla /unirse solo ofrecía Google: quien usa el correo de su empresa sin
 * cuenta de Google no podía sumarse al equipo. Aquí también puede con correo y
 * contraseña. No crea ninguna empresa: la persona entra a la que la invitó.
 */
import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { validarClavePanel } from "@/lib/auth/clavePanel";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { interpretarErrorGoogle } from "@/lib/auth/errorGoogle";

const CAMPO =
  "h-12 w-full border border-[var(--border-default)] bg-[var(--bg-base)] px-3 text-[16px] text-[var(--text-primary)] read-only:opacity-70";
const ETIQUETA = "mb-1 block text-[13px] font-medium text-[var(--text-secondary)]";

export function AccesoInvitacion({ correoInvitado }: { correoInvitado: string }) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  const [modo, setModo] = useState<"crear" | "entrar">("crear");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState(correoInvitado);
  const [clave, setClave] = useState("");
  const [aceptaLegal, setAceptaLegal] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const creando = modo === "crear";

  const conEspera = async (accion: () => Promise<unknown>, siFalla: string) => {
    setEnviando(true);
    try {
      await accion();
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, siFalla));
    } finally {
      setEnviando(false);
    }
  };

  const conGoogle = async () => {
    setEnviando(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      const { email, mensaje } = interpretarErrorGoogle(e);
      if (email) setModo("entrar"); // ese correo ya tiene contraseña
      toast.error(mensaje || "No se pudo entrar con Google. Inténtalo de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (creando) {
      const valida = validarClavePanel(clave, { email: correo });
      if (!valida.ok) {
        toast.error(valida.error);
        return;
      }
    }
    void conEspera(
      () => (creando ? signUpWithEmail(correo, clave, nombre.trim()) : signInWithEmail(correo, clave)),
      creando ? "No se pudo crear la cuenta." : "Correo o contraseña incorrectos.",
    );
  };

  const recuperar = () =>
    conEspera(async () => {
      await resetPassword(correo);
      toast.success("Si el correo tiene cuenta, te enviamos cómo cambiar la contraseña.");
    }, "No se pudo enviar el correo de recuperación.");

  return (
    <div className="w-full text-left">
      <button
        type="button"
        onClick={() => void conGoogle()}
        disabled={enviando}
        className="h-12 w-full border border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[14px] font-medium text-[var(--text-primary)]"
      >
        Continuar con Google
      </button>

      <p className="my-4 text-center text-[13px] text-[var(--text-muted)]">
        o con tu correo y una contraseña
      </p>

      <form onSubmit={enviar} className="flex flex-col gap-4">
        {creando && (
          <div>
            <label htmlFor="inv-nombre" className={ETIQUETA}>Tu nombre</label>
            <input id="inv-nombre" autoComplete="name" required maxLength={120} value={nombre}
              onChange={(e) => setNombre(e.target.value)} className={CAMPO} />
          </div>
        )}
        <div>
          <label htmlFor="inv-correo" className={ETIQUETA}>Correo</label>
          {/* Solo sirve el correo al que llegó la invitación: el servidor rechaza otro. */}
          <input id="inv-correo" type="email" autoComplete="email" required value={correo}
            readOnly={correoInvitado !== ""} onChange={(e) => setCorreo(e.target.value)} className={CAMPO} />
        </div>
        <div>
          <label htmlFor="inv-clave" className={ETIQUETA}>Contraseña</label>
          <input id="inv-clave" type="password" required value={clave}
            autoComplete={creando ? "new-password" : "current-password"}
            onChange={(e) => setClave(e.target.value)} className={CAMPO} />
        </div>
        {creando && (
          <label className="flex items-start gap-3 text-[13px] leading-snug text-[var(--text-secondary)]">
            <input type="checkbox" required checked={aceptaLegal}
              onChange={(e) => setAceptaLegal(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
            <span>
              Acepto los <Link href="/legal/terminos" target="_blank" className="underline">Términos legales</Link> y la{" "}
              <Link href="/legal/privacidad" target="_blank" className="underline">Política de Privacidad</Link>.
            </span>
          </label>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="flex h-12 w-full items-center justify-center bg-[var(--accent)] text-[14px] font-bold text-[var(--bg-surface)] disabled:opacity-60"
        >
          {enviando ? <Loader2 className="animate-spin" size={20} aria-label="Enviando" /> : creando ? "Crear mi cuenta" : "Entrar"}
        </button>
      </form>

      <div className="mt-2 flex flex-wrap justify-between gap-x-4 text-[13px] text-[var(--text-primary)]">
        <button type="button" onClick={() => setModo(creando ? "entrar" : "crear")} className="min-h-11 underline">
          {creando ? "Ya tengo cuenta" : "Crear una cuenta"}
        </button>
        {!creando && (
          <button type="button" onClick={() => void recuperar()} disabled={enviando} className="min-h-11 underline">
            Olvidé mi contraseña
          </button>
        )}
      </div>
    </div>
  );
}
