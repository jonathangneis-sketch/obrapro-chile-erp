"use client";

/**
 * Tarjeta de la ficha del trabajador: habilitar / revocar su Portal.
 *
 * La cuenta que se crea NO es un usuario del ERP. Es una identidad separada que
 * solo puede leer sus propios documentos a través de `/api/portal/*`; no queda
 * como miembro de la organización ni puede consultar Firestore directamente.
 * El razonamiento completo está en `src/lib/services/portalTrabajadorService.ts`.
 */
import React, { useState } from "react";
import { toast } from "sonner";
import {
  UserCheck, Mail, Send, ShieldOff, Loader2, Copy, Check, Info,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import type { Trabajador } from "@/types/rrhh";

interface Props {
  trabajador: Trabajador;
  /** Se llama tras habilitar o revocar, para que la ficha se recargue. */
  onCambio?: () => void;
}

export default function PortalAccesoCard({ trabajador, onCambio }: Props) {
  const { user } = useAuth();
  const habilitado = Boolean(trabajador.portalUid);

  const [email, setEmail] = useState(
    trabajador.portalEmail || trabajador.emailPersonal || trabajador.emailEmpresa || "",
  );
  const [enviando, setEnviando] = useState(false);
  const [linkManual, setLinkManual] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  const conToken = async (): Promise<string> => {
    if (!user) throw new Error("Tu sesión expiró. Vuelve a entrar.");
    return user.getIdToken();
  };

  const habilitar = async () => {
    setEnviando(true);
    setLinkManual(null);
    try {
      const token = await conToken();
      const res = await fetch(`/api/rrhh/trabajadores/${trabajador.id}/portal`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(cuerpo?.error ?? "No se pudo habilitar el portal.");

      if (cuerpo.correoEnviado) {
        toast.success(`Invitación enviada a ${email}`);
      } else {
        // El acceso quedó creado igual; lo que falló fue el correo. Se entrega
        // el enlace para que RRHH lo haga llegar por otra vía, en vez de dejar
        // al trabajador con una cuenta que no puede activar.
        toast.warning("Portal habilitado, pero no se pudo enviar el correo.");
        if (cuerpo.linkActivacion) setLinkManual(cuerpo.linkActivacion as string);
      }
      onCambio?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo habilitar el portal.");
    } finally {
      setEnviando(false);
    }
  };

  const revocar = async () => {
    setEnviando(true);
    try {
      const token = await conToken();
      const res = await fetch(`/api/rrhh/trabajadores/${trabajador.id}/portal`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(cuerpo?.error ?? "No se pudo revocar el acceso.");
      toast.success("Acceso al portal revocado.");
      onCambio?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo revocar el acceso.");
    } finally {
      setEnviando(false);
    }
  };

  const copiarLink = async () => {
    if (!linkManual) return;
    await navigator.clipboard.writeText(linkManual);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2000);
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/50 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider">
          Portal del Trabajador
        </h3>
        <span
          className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[11px] font-bold ${
            habilitado
              ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
              : "bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]"
          }`}
        >
          <UserCheck size={12} /> {habilitado ? "Habilitado" : "Sin acceso"}
        </span>
      </div>

      <div className="p-6 space-y-4">
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
          Con el portal habilitado, el trabajador entra con su propio correo y contraseña para ver y
          descargar sus liquidaciones y dejar registrado que las recibió conforme. Solo accede a{" "}
          <strong>sus</strong> documentos.
        </p>

        <div>
          <label
            htmlFor={`portal-email-${trabajador.id}`}
            className="block text-xs text-[var(--text-muted)] mb-1.5"
          >
            Correo de acceso
          </label>
          <div className="relative">
            <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              id={`portal-email-${trabajador.id}`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo.personal@ejemplo.cl"
              className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl pl-10 pr-3 py-2.5 text-sm font-medium focus:outline-none focus:border-[var(--primary)] text-[var(--text-primary)]"
            />
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-1.5">
            Usa un correo personal del trabajador. No sirve un correo que ya tenga cuenta de usuario en
            el ERP.
          </p>
        </div>

        {trabajador.portalInvitadoEn && (
          <p className="text-[11px] text-[var(--text-muted)]">
            Última invitación: {new Date(trabajador.portalInvitadoEn).toLocaleString("es-CL")}
          </p>
        )}

        {linkManual && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
            <p className="text-[12px] font-bold text-amber-700 flex items-center gap-1.5">
              <Info size={13} /> Entrégale este enlace de activación al trabajador
            </p>
            <p className="text-[11px] text-amber-700/90 leading-relaxed">
              Es de un solo uso y permite fijar la contraseña de su cuenta: trátalo como una credencial y
              no lo compartas por canales públicos.
            </p>
            <button
              onClick={() => void copiarLink()}
              className="flex items-center gap-1.5 text-[12px] font-bold text-amber-800 hover:underline"
            >
              {copiado ? <Check size={13} /> : <Copy size={13} />}
              {copiado ? "Copiado" : "Copiar enlace"}
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            onClick={() => void habilitar()}
            disabled={enviando || !email.trim()}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2.5 text-[13px] font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            {enviando ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            {habilitado ? "Reenviar invitación" : "Habilitar portal"}
          </button>

          {habilitado && (
            <button
              onClick={() => void revocar()}
              disabled={enviando}
              className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-rose-500/10 hover:text-rose-600 border border-[var(--border-subtle)] text-[var(--text-secondary)] rounded-xl px-4 py-2.5 text-[13px] font-bold transition-colors disabled:opacity-50"
            >
              <ShieldOff size={15} /> Revocar acceso
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
