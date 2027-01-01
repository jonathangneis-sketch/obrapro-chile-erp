"use client";

/**
 * Tarjeta de la ficha del trabajador: habilitar / revocar su Portal.
 *
 * La cuenta que se crea NO es un usuario del ERP. Es una identidad separada que
 * solo puede leer sus propios documentos a través de `/api/portal/*`; no queda
 * como miembro de la organización ni puede consultar Firestore directamente.
 * El razonamiento completo está en `src/lib/services/portalTrabajadorService.ts`.
 */
import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  UserCheck,
  Send,
  ShieldOff,
  Loader2,
  Info,
  KeyRound,
  History,
  Copy,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import type { Trabajador } from "@/types/rrhh";
import { avisoPortalFiniquito } from "@/lib/rrhh/portalFiniquito";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import { origenPublicoApp } from "@/lib/utils/appOrigin";

interface AccesoFila {
  rutMascarado: string;
  ip: string | null;
  userAgent: string | null;
  resultado: "ok" | "fallo" | "bloqueado";
  en: string;
}

const ETIQUETA_ACCESO: Record<AccesoFila["resultado"], string> = {
  ok: "Entró",
  fallo: "Clave incorrecta",
  bloqueado: "Intento bloqueado",
};

interface Props {
  trabajador: Trabajador;
  /** Se llama tras habilitar o revocar, para que la ficha se recargue. */
  onCambio?: () => void;
}

export default function PortalAccesoCard({ trabajador, onCambio }: Props) {
  const { user } = useAuth();
  const habilitado = Boolean(trabajador.portalUid);
  // P6: si el trabajador salió de la empresa y todavía tiene portal, hay que
  // explicar por qué NO se revoca solo y qué hacer una vez firmado el finiquito.
  const avisoFiniquito = avisoPortalFiniquito({
    estado: trabajador.estado,
    tienePortal: habilitado,
  });

  const [enviando, setEnviando] = useState(false);
  const [claveGenerada, setClaveGenerada] = useState<string | null>(null);
  const direccionPortal = `${origenPublicoApp()}/portal/login`;

  const [accesos, setAccesos] = useState<AccesoFila[] | null>(null);
  const [errorAccesos, setErrorAccesos] = useState(false);

  const cargarAccesos = useCallback(async () => {
    if (!user || !trabajador.id || !trabajador.portalUid) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/rrhh/trabajadores/${trabajador.id}/accesos`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error();
      const cuerpo = (await res.json()) as { accesos?: AccesoFila[] };
      setAccesos(cuerpo.accesos ?? []);
      setErrorAccesos(false);
    } catch {
      setErrorAccesos(true);
    }
  }, [user, trabajador.id, trabajador.portalUid]);

  useEffect(() => {
    void cargarAccesos();
  }, [cargarAccesos]);

  const conToken = async (): Promise<string> => {
    if (!user) throw new Error("Tu sesión expiró. Vuelve a entrar.");
    return user.getIdToken();
  };

  const habilitar = async () => {
    setEnviando(true);
    setClaveGenerada(null);
    try {
      const token = await conToken();
      const res = await fetch(
        `/api/rrhh/trabajadores/${trabajador.id}/portal`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ modo: "rut" }),
        },
      );
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(cuerpo?.error ?? "No se pudo habilitar el portal.");

      toast.success("Portal habilitado correctamente por RUT.");
      if (cuerpo.claveInicial) {
        setClaveGenerada(cuerpo.claveInicial);
      }
      onCambio?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo habilitar el portal.",
      );
    } finally {
      setEnviando(false);
    }
  };

  const desbloquearPin = async () => {
    setEnviando(true);
    try {
      const token = await conToken();
      const res = await fetch(
        `/api/rrhh/trabajadores/${trabajador.id}/desbloquear-pin`,
        { method: "POST", headers: { Authorization: `Bearer ${token}` } },
      );
      const cuerpo = (await res.json().catch(() => ({}))) as {
        error?: string;
        yaLibre?: boolean;
      };
      if (!res.ok)
        throw new Error(cuerpo.error ?? "No se pudo desbloquear el PIN.");
      toast.success(
        cuerpo.yaLibre
          ? "El PIN de firma ya estaba libre."
          : "PIN de firma desbloqueado. Queda registrado en la bitácora. Si el trabajador sigue sin poder, que espere unos minutos.",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo desbloquear el PIN.",
      );
    } finally {
      setEnviando(false);
    }
  };

  const copiarDireccion = async () => {
    try {
      await navigator.clipboard.writeText(direccionPortal);
      toast.success("Dirección copiada.");
    } catch {
      toast.error("No se pudo copiar. Selecciona la dirección y cópiala.");
    }
  };

  const revocar = async () => {
    setEnviando(true);
    setClaveGenerada(null);
    try {
      const token = await conToken();
      const res = await fetch(
        `/api/rrhh/trabajadores/${trabajador.id}/portal`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(cuerpo?.error ?? "No se pudo revocar el acceso.");
      toast.success("Acceso al portal revocado.");
      onCambio?.();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo revocar el acceso.",
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <B2BPanel className="overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50 flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-cuerpo font-bold text-[var(--text-primary)] uppercase tracking-wider">
          Portal del Trabajador
        </h3>
        <span
          className={`inline-flex items-center gap-2 px-2 py-1 rounded-md text-caption font-bold ${
            habilitado
              ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
              : "bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]"
          }`}
        >
          <UserCheck size={12} /> {habilitado ? "Habilitado" : "Sin acceso"}
        </span>
      </div>

      <div className="p-6 space-y-4">
        <p className="text-caption text-[var(--text-secondary)] leading-relaxed">
          Con el portal habilitado, el trabajador entra con su{" "}
          <strong>RUT</strong> y una clave inicial de 8 caracteres que te
          mostramos aquí. Al entrar por primera vez, el portal le pide cambiarla
          por una que solo él sepa: hasta que lo haga, no puede ver sus
          liquidaciones. Ya no necesita un correo personal.
        </p>

        {(habilitado || claveGenerada) && (
          <div className="flex flex-wrap items-center gap-2 border border-[var(--border-default)] p-4">
            <p className="min-w-0 flex-1 text-caption text-[var(--text-secondary)]">
              Dirección para el trabajador:{" "}
              <strong className="break-all text-[var(--text-primary)]">{direccionPortal}</strong>
            </p>
            <B2BButton variant="outline" onClick={() => void copiarDireccion()}>
              <Copy size={15} aria-hidden /> Copiar
            </B2BButton>
          </div>
        )}

        {avisoFiniquito && (
          <div className="rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] p-4 flex gap-4 items-start">
            <Info
              size={16}
              className="shrink-0 mt-2 text-[var(--status-warning)]"
            />
            <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
              {avisoFiniquito}
            </p>
          </div>
        )}

        {claveGenerada && (
          <div className="rounded-xl border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] p-4 space-y-2">
            <p className="text-caption font-bold text-[var(--status-success)] flex items-center gap-2 uppercase tracking-wider">
              <KeyRound size={14} /> Accesos Generados
            </p>
            <p className="text-caption text-[var(--status-success)] leading-relaxed">
              Infórmale al trabajador que ya puede entrar al portal con las
              siguientes credenciales:
            </p>
            <div className="mt-2 bg-[color-mix(in_srgb,var(--bg-surface)_50%,transparent)] p-4 rounded-lg border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] font-mono text-cuerpo space-y-2">
              <div>
                <span className="text-[color-mix(in_srgb,var(--status-success)_70%,transparent)]">
                  Usuario:
                </span>{" "}
                <strong>{trabajador.rut}</strong>
              </div>
              <div>
                <span className="text-[color-mix(in_srgb,var(--status-success)_70%,transparent)]">
                  Clave inicial:
                </span>{" "}
                <strong>{claveGenerada}</strong>
              </div>
            </div>
            <p className="text-caption text-[color-mix(in_srgb,var(--status-success)_80%,transparent)] italic mt-2">
              Anótala y entrégasela al trabajador. La primera vez que entre, el
              portal le pedirá cambiarla por una que solo él sepa.
            </p>
          </div>
        )}

        {habilitado && (
          <div className="border-t border-[var(--border-subtle)] pt-4">
            <p className="mb-2 flex items-center gap-2 text-caption font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <History size={13} aria-hidden /> Últimos accesos al portal
            </p>
            {errorAccesos ? (
              <p className="text-caption text-[var(--text-muted)]">
                No pudimos leer el registro de accesos ahora.
              </p>
            ) : accesos === null ? (
              <p className="text-caption text-[var(--text-muted)]">Cargando…</p>
            ) : accesos.length === 0 ? (
              <p className="text-caption text-[var(--text-muted)]">
                Aún no hay accesos registrados.
              </p>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] text-caption">
                {accesos.map((a, i) => (
                  <li
                    key={`${a.en}-${i}`}
                    className="flex flex-wrap items-baseline justify-between gap-x-4 py-2"
                  >
                    <span
                      className={
                        a.resultado === "ok"
                          ? "font-semibold text-[var(--text-primary)]"
                          : "font-semibold text-[var(--status-error)]"
                      }
                    >
                      {ETIQUETA_ACCESO[a.resultado]}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {new Date(a.en).toLocaleString("es-CL")}
                      {a.ip ? ` · ${a.ip}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <B2BButton
            onClick={() => void habilitar()}
            disabled={enviando || !trabajador.rut}
            className="flex"
          >
            {enviando ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Send size={15} />
            )}
            {habilitado ? "Restablecer clave" : "Habilitar acceso por RUT"}
          </B2BButton>

          {/* Sin condición de portal: el PIN también sirve para marcar por QR y
              sobrevive a la revocación del portal. */}
          <B2BButton
            variant="outline"
            onClick={() => void desbloquearPin()}
            disabled={enviando}
            className="flex"
          >
            <KeyRound size={15} aria-hidden /> Desbloquear PIN de firma
          </B2BButton>


          {habilitado && (
            <button
              onClick={() => void revocar()}
              disabled={enviando}
              className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] hover:text-[var(--status-error)] border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-xl px-4 py-2 text-caption font-bold transition-colors disabled:opacity-50"
            >
              <ShieldOff size={15} /> Revocar acceso
            </button>
          )}
        </div>
      </div>
    </B2BPanel>
  );
}
