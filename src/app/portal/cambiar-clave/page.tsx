"use client";

/**
 * Portal del Trabajador — Cambiar contraseña.
 *
 * ── Por qué esta pantalla existe ───────────────────────────────────────────────
 * La clave inicial se la entrega RRHH al trabajador (o la recibe por correo).
 * Sin una pantalla para cambiarla, esa clave quedaba vigente para siempre y
 * la conocían dos personas. Con la clave inicial derivada del RUT —los
 * primeros dígitos—, además, cualquiera que supiera el RUT de un compañero
 * podía entrar a ver sus liquidaciones.
 *
 * Ahora la clave inicial es aleatoria y esta pantalla es obligatoria en la
 * primera sesión: mientras el cambio esté pendiente, el servidor rechaza
 * todas las APIs del portal (ver `verificarSesionPortal`).
 *
 * ── Después de cambiar ─────────────────────────────────────────────────────────
 * El servidor revoca los refresh tokens: la sesión del celular termina y hay
 * que entrar de nuevo con la clave nueva. Por eso la pantalla termina con un
 * botón explícito en vez de dejar al trabajador esperando.
 */
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
} from "lucide-react";
import {
  Aviso,
  Boton,
  CargandoPagina,
  PortalPagina,
  Tarjeta,
} from "@/components/portal/ui";
import { CampoTexto } from "@/components/portal/perfil/CampoTexto";
import { usePortalSession } from "@/hooks/usePortalSession";
import { validarClavePortal } from "@/lib/portal/clave";

export default function CambiarClavePortal() {
  const router = useRouter();
  const {
    user,
    cargando: cargandoSesion,
    authFetch,
    salir,
    debeCambiarClave,
  } = usePortalSession();

  const [actual, setActual] = useState("");
  // Por si la pantalla creía que el cambio era obligatorio y el servidor no.
  const [servidorPideActual, setServidorPideActual] = useState(false);
  const pideActual = !debeCambiarClave || servidorPideActual;
  const [nueva, setNueva] = useState("");
  const [repetida, setRepetida] = useState("");
  const [verClave, setVerClave] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (pideActual && !actual) {
      setError("Escribe tu contraseña actual.");
      return;
    }
    if (nueva !== repetida) {
      setError("Las dos contraseñas no son iguales.");
      return;
    }
    const validacion = validarClavePortal(nueva);
    if (!validacion.ok) {
      setError(validacion.error);
      return;
    }

    setEnviando(true);
    try {
      const res = await authFetch("/api/portal/clave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(pideActual ? { actual, nueva } : { nueva }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; pideClaveActual?: boolean };
      if (!res.ok) {
        if (cuerpo.pideClaveActual) setServidorPideActual(true);
        throw new Error(cuerpo.error ?? "No pudimos cambiar tu contraseña.");
      }
      setListo(true);
    } catch (err) {
      setError(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "No pudimos cambiar tu contraseña.",
      );
    } finally {
      setEnviando(false);
    }
  };

  const entrarDeNuevo = async () => {
    await salir();
    router.replace("/portal/login");
  };

  if (cargandoSesion) return <CargandoPagina />;
  if (!user) return null;

  if (listo) {
    return (
      <PortalPagina titulo="Contraseña actualizada" descripcion="Todo listo.">
        <Tarjeta className="flex flex-col gap-4">
          <Aviso tono="ok" titulo="Tu contraseña quedó cambiada">
            Por seguridad, la sesión de este celular se cerró. Entra de nuevo
            con tu contraseña nueva.
          </Aviso>
          <Boton
            completo
            icono={ArrowRight}
            onClick={() => void entrarDeNuevo()}
          >
            Entrar con mi contraseña nueva
          </Boton>
        </Tarjeta>
      </PortalPagina>
    );
  }

  return (
    <PortalPagina
      titulo="Cambiar contraseña"
      descripcion={
        debeCambiarClave
          ? "Elige una contraseña que solo tú sepas. La que te entregó Recursos Humanos ya no sirve."
          : "Elige una contraseña que solo tú sepas."
      }
    >
      <div className="flex max-w-md flex-col gap-4">
        {debeCambiarClave && (
          <Aviso titulo="Por qué te pedimos esto">
            La contraseña inicial sirve para entrar por primera vez. Como Recursos
            Humanos también la conoce, hay que cambiarla antes de seguir.
          </Aviso>
        )}

        <Tarjeta>
          <form onSubmit={guardar} className="flex flex-col gap-4" noValidate>
            {pideActual && (
              <CampoTexto
                etiqueta="Contraseña actual"
                ayuda="Si no la recuerdas, sal y usa «¿Olvidaste tu contraseña?»."
                type={verClave ? "text" : "password"}
                autoComplete="current-password"
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                required
              />
            )}

            <CampoTexto
              etiqueta="Nueva contraseña"
              ayuda="Mínimo 8 caracteres, con al menos una letra y un número."
              type={verClave ? "text" : "password"}
              autoComplete="new-password"
              value={nueva}
              onChange={(e) => setNueva(e.target.value)}
              required
            />

            <CampoTexto
              etiqueta="Repite la contraseña"
              type={verClave ? "text" : "password"}
              autoComplete="new-password"
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
              required
            />

            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              className="flex min-h-11 items-center gap-2 self-start text-[13px] font-medium text-[var(--pt-text-soft)] underline underline-offset-4"
            >
              {verClave ? (
                <EyeOff size={16} aria-hidden />
              ) : (
                <Eye size={16} aria-hidden />
              )}
              {verClave ? "Ocultar" : "Mostrar"} la contraseña
            </button>

            {error && <Aviso tono="peligro">{error}</Aviso>}

            <Boton type="submit" completo icono={KeyRound} cargando={enviando}>
              {enviando ? "Guardando…" : "Guardar mi contraseña"}
            </Boton>
          </form>
        </Tarjeta>

        <Aviso tono="info" titulo="Después de cambiarla">
          <span className="flex items-start gap-2">
            <Lock size={15} className="mt-0.5 shrink-0" aria-hidden />
            <span>
              Volverás a entrar con la clave nueva. Tu PIN de firma (el que usas
              para firmar liquidaciones) no cambia.
            </span>
          </span>
        </Aviso>

        <p className="flex items-center gap-2 text-[13px] text-[var(--pt-text-muted)]">
          <CheckCircle2 size={15} aria-hidden />
          Nadie te va a pedir esta contraseña por teléfono, correo ni WhatsApp.
        </p>
      </div>
    </PortalPagina>
  );
}
