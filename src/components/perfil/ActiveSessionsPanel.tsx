"use client";

/**
 * Panel de seguridad de la cuenta — cerrar sesión en todos los dispositivos.
 *
 * ⚠ REESCRITO 28-ago-2026. La versión anterior mostraba una lista de sesiones
 * INVENTADA: "MacBook Pro 16\"" desde Santiago, un iPhone en Providencia, un PC
 * en Antofagasta, con IPs escritas a mano y una marcada como IP nueva que se
 * resaltaba como alerta de intrusión. Revocar filtraba ese arreglo en memoria
 * y decía "Sesión revocada correctamente". Ninguna sesión se cerraba nunca.
 *
 * Firebase Auth NO expone las sesiones activas de un usuario: no existe API
 * para enumerarlas. Inventar la lista fue exactamente el error. Lo que sí se
 * puede hacer es invalidar todos los refresh tokens de una vez, y eso es lo
 * único que esta pantalla ofrece ahora — dicho con su nombre, sin prometer un
 * detalle por dispositivo que el sistema no puede conocer.
 */

import React, { useState } from "react";
import { Globe, LogOut, Info, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";

export function ActiveSessionsPanel() {
  const { user, signOut } = useAuth();
  const [cerrando, setCerrando] = useState(false);
  const [confirmarAbierto, setConfirmarAbierto] = useState(false);

  const solicitarCierre = () => {
    if (!user) {
      toast.error("Tu sesión expiró. Vuelve a iniciar sesión.");
      return;
    }
    setConfirmarAbierto(true);
  };

  const cerrarTodas = async () => {
    if (!user) {
      setConfirmarAbierto(false);
      toast.error("Tu sesión expiró. Vuelve a iniciar sesión.");
      return;
    }

    setCerrando(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/auth/revocar-sesiones", {
        method: "POST",
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data: { ok?: boolean; error?: string } = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "No se pudieron cerrar las sesiones.");
        return;
      }
      setConfirmarAbierto(false);
      toast.success("Sesiones cerradas en todos los dispositivos.");
      // Esta sesión también quedó revocada: se cierra localmente para no dejar
      // la interfaz operando con un token que el servidor ya no acepta.
      await signOut();
    } catch {
      toast.error("No se pudieron cerrar las sesiones. Revisa tu conexión.");
    } finally {
      setCerrando(false);
    }
  };

  return (
    <div className="bg-[var(--bg-surface)] rounded-none border border-[color-mix(in_srgb,var(--ink)_3%,transparent)] p-5 @md:p-8 h-full flex flex-col">
      <div className="flex items-center gap-2 text-[11px] font-black text-[var(--status-error)] uppercase tracking-widest mb-6">
        <Globe size={16} /> Dispositivos y Sesiones
      </div>

      <div className="flex items-start gap-3 p-4 rounded-2xl bg-[color-mix(in_srgb,var(--ink)_2%,transparent)] border border-[color-mix(in_srgb,var(--ink)_4%,transparent)] mb-6">
        <Info size={16} className="text-[var(--text-muted)] shrink-0 mt-0.5" />
        <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
          No podemos mostrarte un listado por dispositivo: el proveedor de identidad
          no expone las sesiones abiertas. Lo que sí puedes hacer es cerrarlas todas
          de una vez.
        </p>
      </div>

      <p className="text-[13px] leading-relaxed text-[var(--text-secondary)] mb-6">
        Úsalo si crees que alguien más entró a tu cuenta. Cada dispositivo pierde el
        acceso en menos de una hora, y este se cerrará de inmediato. Cambia también tu
        contraseña.
      </p>

      <button
        type="button"
        onClick={solicitarCierre}
        disabled={cerrando}
        className="mt-auto w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl font-bold text-[14px] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] hover:bg-[var(--status-error)] hover:text-[var(--bg-surface)] transition-colors disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-[var(--status-error)]"
      >
        {cerrando ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
        {cerrando ? "Cerrando sesiones…" : "Cerrar sesión en todos los dispositivos"}
      </button>

      <B2BConfirmModal
        abierto={confirmarAbierto}
        onCerrar={() => setConfirmarAbierto(false)}
        onConfirmar={cerrarTodas}
        titulo="Cerrar sesión en todos los dispositivos"
        mensaje="Se cerrará la sesión en todos los dispositivos, incluido este. Tendrás que volver a iniciar sesión. ¿Continuar?"
        textoConfirmar="Cerrar sesiones"
        cargando={cerrando}
      />
    </div>
  );
}

export default ActiveSessionsPanel;
