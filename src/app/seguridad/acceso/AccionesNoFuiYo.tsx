"use client";

/**
 * Botones de la página «No fui yo». La acción ocurre solo al apretar el botón
 * (POST), nunca al cargar la página.
 */
import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import { B2BButton } from "@/components/b2b";
import { auth } from "@/lib/firebase";
import { restablecerConFirebase } from "@/lib/auth/correosCuentaCliente";

type Accion = "proteger" | "avisar";

interface Respuesta {
  ok?: boolean;
  error?: string;
  yaProtegida?: boolean;
  enCurso?: boolean;
  adminAvisado?: boolean;
  yaAvisado?: boolean;
  avisado?: boolean;
  restablecer?: "enviado" | "firebase" | "no_aplica";
  conGoogle?: boolean;
  email?: string;
}

const claseEnlace =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--border-default)] px-5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]";

export function AccionesNoFuiYo({ token, accionInicial }: { token: string; accionInicial: Accion }) {
  const [accion, setAccion] = useState<Accion>(accionInicial);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ accion: Accion; datos: Respuesta } | null>(null);

  const ejecutar = async (a: Accion) => {
    setEnviando(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/no-fui-yo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, accion: a }),
      });
      const datos = (await res.json().catch(() => ({}))) as Respuesta;
      if (!res.ok || !datos.ok) {
        setError(datos.error ?? "No pudimos completar la acción. Intenta de nuevo en unos minutos.");
        return;
      }
      if (datos.restablecer === "firebase" && datos.email) {
        try {
          await restablecerConFirebase(auth, datos.email);
          datos.restablecer = "enviado";
        } catch {
          datos.restablecer = "no_aplica";
        }
      }
      setResultado({ accion: a, datos });
    } catch {
      setError("No pudimos conectarnos. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setEnviando(false);
    }
  };

  if (resultado) {
    const d = resultado.datos;
    if (resultado.accion === "avisar") {
      return (
        <div role="status">
          <CheckCircle2 aria-hidden size={32} className="mx-auto mb-4 text-[var(--status-success)]" />
          <h1 className="mb-3 text-2xl">{d.yaAvisado ? "Ya habías avisado" : "Listo, avisamos al administrador"}</h1>
          <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
            {d.avisado === false
              ? "No encontramos un administrador al que escribirle. Si te preocupa este acceso, te recomendamos proteger tu cuenta."
              : "Le dejamos un aviso en su panel y un correo. Si todavía te preocupa este acceso, puedes proteger tu cuenta ahora."}
          </p>
          <B2BButton variant="peligro" tamano="lg" onClick={() => { setResultado(null); setAccion("proteger"); }}>
            Proteger mi cuenta
          </B2BButton>
        </div>
      );
    }
    return (
      <div role="status">
        <CheckCircle2 aria-hidden size={32} className="mx-auto mb-4 text-[var(--status-success)]" />
        <h1 className="mb-3 text-2xl">
          {d.enCurso ? "Ya estamos protegiendo tu cuenta" : d.yaProtegida ? "Tu cuenta ya estaba protegida" : "Protegimos tu cuenta"}
        </h1>
        <ul className="mx-auto mb-6 max-w-[400px] list-disc space-y-2 pl-5 text-left text-sm leading-relaxed text-[var(--text-secondary)]">
          <li>Cerramos tu sesión en todos los dispositivos. Puede tardar hasta una hora en cerrarse en todos.</li>
          {d.restablecer === "enviado" && (
            <li>Dejamos sin efecto tu contraseña anterior. Te enviamos un correo para crear una nueva.</li>
          )}
          {d.restablecer === "no_aplica" && !d.conGoogle && (
            <li>Usa «¿Olvidaste tu contraseña?» en la pantalla de ingreso para crear una contraseña nueva.</li>
          )}
          {d.conGoogle && (
            <li>Entras con Google: revisa también la seguridad de tu cuenta de Google y cambia esa contraseña.</li>
          )}
          {d.adminAvisado && <li>Avisamos al administrador de tu empresa.</li>}
        </ul>
        <Link href="/login" prefetch={false} className={claseEnlace}>
          Ir al ingreso
        </Link>
      </div>
    );
  }

  if (accion === "avisar") {
    return (
      <div>
        <ShieldAlert aria-hidden size={32} className="mx-auto mb-4 text-[var(--status-warning)]" />
        <h1 className="mb-3 text-2xl">Avisar al administrador</h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          Le contaremos al administrador de tu empresa que no reconoces este inicio de sesión. Tu cuenta no cambia.
        </p>
        {error && (
          <p role="alert" className="mb-4 text-sm text-[var(--status-error)]">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3">
          <B2BButton tamano="lg" cargando={enviando} disabled={enviando} onClick={() => ejecutar("avisar")}>
            Avisar al administrador
          </B2BButton>
          <B2BButton variant="outline" tamano="lg" disabled={enviando} onClick={() => setAccion("proteger")}>
            Prefiero proteger mi cuenta
          </B2BButton>
        </div>
      </div>
    );
  }

  return (
    <div>
      <ShieldAlert aria-hidden size={32} className="mx-auto mb-4 text-[var(--status-error)]" />
      <h1 className="mb-3 text-2xl">¿No reconoces este inicio de sesión?</h1>
      <p className="mb-3 text-sm leading-relaxed text-[var(--text-secondary)]">Si confirmas, vamos a:</p>
      <ul className="mx-auto mb-6 max-w-[400px] list-disc space-y-2 pl-5 text-left text-sm leading-relaxed text-[var(--text-secondary)]">
        <li>Cerrar tu sesión en todos los dispositivos, incluido este.</li>
        <li>Dejar sin efecto tu contraseña actual y enviarte un correo para crear una nueva.</li>
        <li>Avisar al administrador de tu empresa, si tu cuenta pertenece a una.</li>
      </ul>
      {error && (
        <p role="alert" className="mb-4 text-sm text-[var(--status-error)]">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <B2BButton variant="peligro" tamano="lg" cargando={enviando} disabled={enviando} onClick={() => ejecutar("proteger")}>
          Proteger mi cuenta
        </B2BButton>
        <B2BButton variant="outline" tamano="lg" disabled={enviando} onClick={() => setAccion("avisar")}>
          Solo avisar al administrador
        </B2BButton>
      </div>
    </div>
  );
}
