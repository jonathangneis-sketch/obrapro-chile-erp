"use client";

/**
 * Portal del Trabajador — Entrar.
 *
 * Una sola columna, sin foto: papel liso, texto grande y un botón de tinta. El
 * trabajador entra SOLO con su RUT y su contraseña. Lo usan desde el celular, a
 * veces al sol, así que los campos miden 48 px y las letras de los campos
 * 16 px (con menos, el iPhone hace zoom al tocarlos).
 *
 * ── Por qué solo RUT y no también correo ─────────────────────────────────────
 * La mayoría de los trabajadores de obra no tiene correo propio. Aceptarlo como
 * identificador obligaba a mantener dos caminos de entrada y a explicarle al
 * trabajador cuál era el suyo. El correo sigue en la ficha para RECIBIR avisos
 * (liquidaciones, contratos), pero no para entrar.
 */

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import { Aviso, Boton, CargandoPagina, Tarjeta } from "@/components/portal/ui";
import { InputRut } from "@/components/ui/InputRut";
import { ObraProLogo } from "@/components/ui/ObraProLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { usePortalSession } from "@/hooks/usePortalSession";

const CAMPO =
  "min-h-12 w-full border border-[var(--pt-border)] bg-[var(--pt-surface)] pl-11 text-[16px] text-[var(--pt-text)] placeholder:text-[var(--pt-text-muted)] focus:border-[var(--pt-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)]";

export default function PortalLogin() {
  const router = useRouter();
  const { user, cargando, disponible, debeCambiarClave, entrar, recuperarClave } =
    usePortalSession();

  const [rut, setRut] = useState("");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verClave, setVerClave] = useState(false);
  const [recuperando, setRecuperando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (!cargando && user) {
      router.replace(debeCambiarClave ? "/portal/cambiar-clave" : "/portal");
    }
  }, [cargando, user, debeCambiarClave, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    setEnviando(true);
    try {
      // Se pasa el RUT tal como lo escribió el trabajador: el servidor lo
      // normaliza (RUT → cuenta interna) y aplica el límite de intentos. Ver
      // `src/lib/portal/loginPortal.ts`.
      await entrar(rut, password);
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
    setAviso(null);
    if (!rut.trim()) {
      setError("Escribe tu RUT arriba y vuelve a tocar «¿Olvidaste tu contraseña?».");
      return;
    }
    setRecuperando(true);
    try {
      setAviso(await recuperarClave(rut));
    } catch (err) {
      setError(
        mensajeErrorUsuario(err, "No pudimos procesar la solicitud."),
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
              <InputRut
                id="portal-rut"
                variante="portal"
                value={rut}
                onChange={(valor) => setRut(valor)}
                placeholder="12345678-9"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                aria-describedby="portal-rut-ayuda"
              />
              <p
                id="portal-rut-ayuda"
                className="mt-1.5 text-[13px] text-[var(--pt-text-muted)]"
              >
                Escríbelo con o sin puntos. Incluye el dígito verificador.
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
            {aviso && <Aviso tono="ok">{aviso}</Aviso>}

            <Boton
              type="submit"
              completo
              icono={ArrowRight}
              cargando={enviando}
              disabled={!disponible || !rut.trim() || !password}
            >
              {enviando ? "Entrando…" : "Entrar al portal"}
            </Boton>

            <button
              type="button"
              onClick={handleRecuperar}
              disabled={recuperando || !disponible}
              className="-my-1 inline-flex min-h-11 items-center justify-center text-[14px] font-semibold text-[var(--pt-text)] underline underline-offset-4 hover:text-[var(--pt-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--pt-accent)] disabled:opacity-60"
            >
              {recuperando ? "Enviando…" : "¿Olvidaste tu contraseña?"}
            </button>
          </form>
        </Tarjeta>

        <Aviso titulo="¿Primera vez o no puedes entrar?">
          Pídele a Recursos Humanos de tu empresa que habilite tu acceso desde
          tu ficha de trabajador. Si olvidaste tu contraseña y tienes un correo
          registrado, te enviamos un enlace; si no, ellos pueden restablecerla.
        </Aviso>
      </main>

      <footer className="mx-auto w-full max-w-md px-4 pb-6 text-center text-[13px] text-[var(--pt-text-muted)]">
        ObraPro nunca te pedirá tu contraseña por correo, WhatsApp ni teléfono.
      </footer>
    </div>
  );
}
