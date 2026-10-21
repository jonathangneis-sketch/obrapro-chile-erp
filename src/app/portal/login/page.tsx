"use client";

/**
 * Portal del Trabajador — Entrar.
 *
 * Una sola columna, sin foto: papel liso, texto grande y un botón de tinta. El
 * trabajador entra con su RUT (o su correo) y su contraseña. Lo usan desde el
 * celular, a veces al sol, así que los campos miden 48 px y las letras de los
 * campos 16 px (con menos, el iPhone hace zoom al tocarlos).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, User } from "lucide-react";
import { Aviso, Boton, CargandoPagina, Tarjeta } from "@/components/portal/ui";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { usePortalSession } from "@/hooks/usePortalSession";
import { validarRUT } from "@/lib/security/rut";

const CAMPO =
  "min-h-12 w-full border border-[var(--pt-border)] bg-[var(--pt-surface)] pl-11 text-[16px] text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] focus:border-[var(--pt-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]";

/**
 * Convierte un RUT escrito por el trabajador al formato de correo interno que
 * espera Firebase Auth. Si ya viene como correo, lo devuelve tal cual. Está
 * aparte para que `handleLogin` y `handleRecuperar` no repitan la heurística.
 */
function resolverLoginEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  const soloNumerosYK = input.replace(/[^0-9Kk]/g, "").toUpperCase();
  const pareceRut =
    soloNumerosYK.length >= 7 &&
    soloNumerosYK.length <= 9 &&
    (input.includes("-") || !input.includes("@"));
  return pareceRut ? `${soloNumerosYK}@portal.obrapro.cl` : trimmed;
}

const MSJ_RUT_INVALIDO =
  "El RUT no es válido. Revisa que esté completo y con su dígito verificador, por ejemplo 12345678-9.";

export default function PortalLogin() {
  const router = useRouter();
  const {
    user,
    cargando,
    disponible,
    debeCambiarClave,
    entrar,
    recuperarClave,
  } = usePortalSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoRecuperacion, setAvisoRecuperacion] = useState<string | null>(
    null,
  );
  const [verClave, setVerClave] = useState(false);

  useEffect(() => {
    if (!cargando && user) {
      router.replace(debeCambiarClave ? "/portal/cambiar-clave" : "/portal");
    }
  }, [cargando, user, debeCambiarClave, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAvisoRecuperacion(null);

    if (!email.includes("@") && email.trim() !== "" && !validarRUT(email)) {
      setError(MSJ_RUT_INVALIDO);
      return;
    }

    setEnviando(true);
    try {
      // Se pasa el identificador tal como lo escribió el trabajador: el
      // servidor lo normaliza (RUT → correo interno o correo tal cual) y aplica
      // el límite de intentos. Ver `src/lib/portal/loginPortal.ts`.
      await entrar(email, password);
      router.replace("/portal");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos iniciar tu sesión. Inténtalo de nuevo.",
      );
    } finally {
      setEnviando(false);
    }
  };

  const handleRecuperar = async () => {
    setError(null);
    setAvisoRecuperacion(null);
    if (!email.trim()) {
      setError(
        "Escribe tu RUT arriba y luego toca «¿Olvidaste tu contraseña?».",
      );
      return;
    }
    if (!email.includes("@") && !validarRUT(email)) {
      setError(MSJ_RUT_INVALIDO);
      return;
    }

    // Las cuentas creadas por RUT usan un correo sintético
    // (rut@portal.obrapro.cl) que no es un buzón real: mandar un correo de
    // recuperación ahí no llega a nadie y hace ruido. Para esas cuentas la
    // clave la restablece Recursos Humanos desde la ficha del trabajador.
    if (!email.includes("@")) {
      setAvisoRecuperacion(
        "Tu cuenta entra con tu RUT. Para restablecer la clave, pídele a Recursos Humanos que la restablezca desde tu ficha de trabajador.",
      );
      return;
    }

    setRecuperando(true);
    try {
      await recuperarClave(resolverLoginEmail(email));
      setAvisoRecuperacion(
        "Si ese correo tiene una cuenta en el portal, te enviaremos un enlace para crear una contraseña nueva. Si no te llega, pídele a Recursos Humanos que te la restablezca.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos enviar el enlace. Inténtalo de nuevo en un momento.",
      );
    } finally {
      setRecuperando(false);
    }
  };

  if (cargando) return <CargandoPagina />;

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-[var(--pt-bg)]">
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-3 px-4 pt-4">
        <div className="flex min-h-11 items-center gap-2 text-[var(--pt-text)]">
          <ObraProLogo variante="logotipo" alto={26} />
          <span aria-hidden className="h-2 w-2 bg-[var(--pt-accent)]" />
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle size="sm" />
          <Link
            href="/"
            className="-mr-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-[14px] font-medium text-[var(--pt-text-muted)] hover:text-[var(--pt-text)]"
          >
            <ArrowLeft size={16} aria-hidden /> Volver al sitio
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-5 px-4 py-8">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--pt-text-muted)]">
            Portal del trabajador
          </p>
          <h1 className="mt-2 border-b border-[var(--pt-ink)] pb-4 font-display text-[30px] font-bold leading-[1.1] tracking-[-0.02em] text-[var(--pt-text)]">
            Entra a tu portal
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--pt-text-soft)]">
            Con tu RUT y tu contraseña ves tus liquidaciones, tus documentos y
            tu asistencia.
          </p>
        </div>

        {!disponible && (
          <Aviso tono="alerta" titulo="El portal no está disponible ahora">
            Inténtalo más tarde. Si sigue igual, avisa a Recursos Humanos.
          </Aviso>
        )}

        <Tarjeta>
          <form
            onSubmit={handleLogin}
            className="flex flex-col gap-5"
            noValidate
          >
            <div>
              <label
                htmlFor="portal-rut"
                className="mb-1.5 block text-[14px] font-semibold text-[var(--pt-text)]"
              >
                Tu RUT
              </label>
              <div className="relative">
                <User
                  size={18}
                  aria-hidden
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--pt-text-muted)]"
                />
                <input
                  id="portal-rut"
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="12345678-9"
                  aria-describedby="portal-rut-ayuda"
                  className={`${CAMPO} pr-3`}
                />
              </div>
              <p
                id="portal-rut-ayuda"
                className="mt-1.5 text-[13px] text-[var(--pt-text-muted)]"
              >
                Con guion y dígito verificador. También puedes usar tu correo.
              </p>
            </div>

            <div>
              <label
                htmlFor="portal-clave"
                className="mb-1.5 block text-[14px] font-semibold text-[var(--pt-text)]"
              >
                Tu contraseña
              </label>
              <div className="relative">
                <Lock
                  size={18}
                  aria-hidden
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--pt-text-muted)]"
                />
                <input
                  id="portal-clave"
                  type={verClave ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${CAMPO} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setVerClave((v) => !v)}
                  aria-label={
                    verClave ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-pressed={verClave}
                  className="absolute right-0 top-0 flex h-12 w-12 items-center justify-center text-[var(--pt-text-muted)] hover:text-[var(--pt-text)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--pt-accent)]"
                >
                  {verClave ? (
                    <EyeOff size={19} aria-hidden />
                  ) : (
                    <Eye size={19} aria-hidden />
                  )}
                </button>
              </div>
            </div>

            {error && <Aviso tono="peligro">{error}</Aviso>}
            {avisoRecuperacion && <Aviso tono="ok">{avisoRecuperacion}</Aviso>}

            <Boton
              type="submit"
              completo
              icono={ArrowRight}
              cargando={enviando}
              disabled={!disponible || !email.trim() || !password}
            >
              {enviando ? "Entrando…" : "Entrar al portal"}
            </Boton>

            <Boton
              variante="texto"
              completo
              onClick={() => void handleRecuperar()}
              cargando={recuperando}
              disabled={!disponible}
            >
              ¿Olvidaste tu contraseña?
            </Boton>
          </form>
        </Tarjeta>

        <Aviso titulo="¿Primera vez o no puedes entrar?">
          Pídele a Recursos Humanos de tu empresa que habilite tu acceso desde
          tu ficha de trabajador.
        </Aviso>
      </main>

      <footer className="mx-auto w-full max-w-md px-4 pb-6 text-center text-[13px] text-[var(--pt-text-muted)]">
        ObraPro nunca te pedirá tu contraseña por correo, WhatsApp ni teléfono.
      </footer>
    </div>
  );
}
