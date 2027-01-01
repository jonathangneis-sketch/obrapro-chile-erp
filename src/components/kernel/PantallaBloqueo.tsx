"use client";

/**
 * Pantalla de bloqueo por inactividad. Oculta el panel y pide la contraseña de
 * la MISMA cuenta. No ofrece entrar con Google (en un equipo compartido anularía
 * la protección). «Cerrar sesión» es la salida para otra persona en el mismo
 * equipo: `signOut` avisa antes de perder cambios sin enviar.
 */
import React, { useState } from "react";
import { Lock } from "lucide-react";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { mensajeErrorDesbloqueo } from "@/lib/auth/bloqueoSesion";
import { useAuth } from "@/contexts/AuthContext";
import { B2BButton } from "@/components/b2b/B2BButton";

export function PantallaBloqueo({
  email,
  motivo,
  onDesbloquear,
}: {
  email: string | null | undefined;
  motivo: "bloqueado_inactividad" | "bloqueado_tope";
  onDesbloquear: (contrasena: string) => Promise<void>;
}) {
  const { signOut } = useAuth();
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [recuperacion, setRecuperacion] = useState<string | null>(null);

  const explicacion =
    motivo === "bloqueado_tope"
      ? "Por seguridad, vuelve a escribir tu contraseña. Tu sesión lleva más de 12 horas abierta."
      : "La pantalla se bloqueó tras 30 minutos sin uso. Lo que ya habías guardado no se pierde.";

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contrasena || enviando) return;
    setEnviando(true);
    setError(null);
    try {
      await onDesbloquear(contrasena);
      setContrasena("");
    } catch (err) {
      const codigo = (err as { code?: string })?.code;
      setError(mensajeErrorDesbloqueo(codigo));
    } finally {
      setEnviando(false);
    }
  };

  const olvide = async () => {
    if (!email) return;
    try {
      await sendPasswordResetEmail(auth, email);
      setRecuperacion("Te enviamos un correo para crear una nueva contraseña.");
    } catch {
      setRecuperacion("No pudimos enviar el correo. Inténtalo de nuevo en unos minutos.");
    }
  };

  return (
    // Reemplaza todo el panel (no es una superposición): el contenido protegido no se monta.
    <main
      className="flex min-h-dvh w-full items-center justify-center p-6"
      style={{ background: "var(--bg-base)" }}
    >
      <form
        aria-labelledby="titulo-bloqueo"
        onSubmit={enviar}
        className="max-w-[420px] w-full flex flex-col items-center text-center p-10"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-default)",
        }}
      >
        <div
          className="mb-6 flex h-16 w-16 items-center justify-center"
          style={{ background: "var(--text-primary)" }}
        >
          <Lock className="text-[var(--bg-surface)]" size={26} strokeWidth={2} />
        </div>
        <h1
          id="titulo-bloqueo"
          className="text-titulo font-semibold text-[var(--text-primary)] mb-2 font-display"
        >
          Sesión bloqueada
        </h1>
        <p className="text-caption text-[var(--text-secondary)] leading-relaxed mb-6">
          {explicacion}
        </p>
        <p className="text-caption text-[var(--text-muted)] mb-2 font-mono">Cuenta</p>
        <p className="text-caption font-bold text-[var(--text-primary)] mb-6 font-mono break-all">
          {email || "tu cuenta"}
        </p>

        <label htmlFor="contrasena-bloqueo" className="sr-only">
          Contraseña
        </label>
        <input
          id="contrasena-bloqueo"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          placeholder="Contraseña"
          disabled={enviando}
          className="w-full h-[46px] mb-4 px-4 text-cuerpo border bg-transparent text-[var(--text-primary)] disabled:opacity-60"
          style={{ borderColor: "var(--border-default)" }}
        />
        {error && (
          <p role="alert" className="text-caption text-[var(--status-error)] mb-4">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={!contrasena || enviando}
          className="w-full h-[46px] mb-4 bg-[var(--text-primary)] text-[var(--text-inverse)] font-semibold text-caption disabled:opacity-60 transition-colors"
        >
          {enviando ? "Verificando…" : "Desbloquear"}
        </button>
        <button
          type="button"
          onClick={olvide}
          className="text-caption text-[var(--text-secondary)] underline underline-offset-4"
        >
          Olvidé mi contraseña
        </button>
        {recuperacion && (
          <p className="text-caption text-[var(--text-muted)] mt-4">{recuperacion}</p>
        )}
        <B2BButton type="button" variant="outline" className="w-full mt-6" onClick={() => void signOut()}>
          Cerrar sesión
        </B2BButton>
      </form>
    </main>
  );
}
