"use client";

/**
 * Portal del Trabajador — Asistencia (entrada a marcar).
 *
 * Versión anterior (reemplazada): geocerca hardcodeada de ejemplo (Plaza de
 * Armas, Santiago), sesión validada con `localStorage.getItem("portal_rut")`
 * y botones ENTRADA/SALIDA que solo agregaban una fila a un arreglo en
 * memoria — nada se guardaba, nada se validaba de verdad.
 *
 * Esta pantalla NO reimplementa marcaje propio: la sesión del portal
 * (correo/contraseña) no está atada a ninguna obra ni geocerca, así que no
 * hay forma honesta de validar "estás en tu obra" desde acá sin debilitar la
 * garantía que exige la Resolución Exenta N°38. El marcaje real y auditado
 * ya existe en `/marca-asistencia/[token]` — la página pública a la que se
 * llega escaneando el QR físico de la obra, con geocerca propia del proyecto
 * y cadena de hashes.
 *
 * Acá solo se muestra un resumen de hoy (si ya marcaste) y se explica cómo
 * marcar. El historial completo vive en `/portal/historial`, que ya lee de
 * la misma API — esta pantalla no lo duplica.
 */
import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { QrCode, Clock, CheckCircle2, AlertTriangle, ArrowRight, LogIn, LogOut, Coffee } from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";

interface Marcaje {
  id: string;
  tipo: "entrada" | "salida" | "inicio_colacion" | "fin_colacion";
  timestamp: number;
  fechaISO: string;
}

const TIPO_INFO: Record<Marcaje["tipo"], { etiqueta: string; icono: typeof LogIn }> = {
  entrada: { etiqueta: "Entrada", icono: LogIn },
  salida: { etiqueta: "Salida", icono: LogOut },
  inicio_colacion: { etiqueta: "Inicio colación", icono: Coffee },
  fin_colacion: { etiqueta: "Fin colación", icono: Coffee },
};

function horaLegible(ms: number): string {
  return new Date(ms).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

function hoyISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function AsistenciaPortal() {
  const router = useRouter();
  const { user, cargando: cargandoSesion, authFetch } = usePortalSession();

  const [marcasHoy, setMarcasHoy] = useState<Marcaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cargandoSesion && !user) router.replace("/portal/login");
  }, [cargandoSesion, user, router]);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/asistencia");
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(cuerpo?.error ?? "No se pudo cargar tu asistencia.");
      const todas = (cuerpo.marcajes ?? []) as Marcaje[];
      const hoy = hoyISO();
      setMarcasHoy(todas.filter((m) => m.fechaISO === hoy).sort((a, b) => a.timestamp - b.timestamp));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar tu asistencia.");
    } finally {
      setCargando(false);
    }
  }, [authFetch]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mismo patrón que el resto del portal: carga inicial ligada a la sesión.
    if (user) void cargar();
  }, [user, cargar]);

  if (cargandoSesion || (cargando && marcasHoy.length === 0 && !error)) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[var(--pt-accent)]/30 border-t-[var(--pt-accent)] rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="flex-1 p-5 md:p-8 max-w-lg mx-auto w-full space-y-6">
      <div className="text-center mt-4">
        <h2 className="text-[32px] font-black font-sora text-[var(--pt-text)] tracking-widest uppercase">
          ASISTENCIA
        </h2>
        <p className="text-[12px] font-mono text-[var(--pt-text-muted)] mt-2 uppercase tracking-wide">
          REGISTRA TU ENTRADA, SALIDA Y COLACIÓN.
        </p>
      </div>

      {/* Cómo marcar */}
      <div className="pt-card border border-[var(--pt-border)] p-6 text-center space-y-5 relative">
        <div className="absolute top-0 right-0 w-3 h-3 border-t border-r border-[var(--pt-accent)]" />
        <div className="absolute bottom-0 left-0 w-3 h-3 border-b border-l border-[var(--pt-accent)]" />
        <div className="w-16 h-16 mx-auto bg-[var(--pt-bg)] text-[var(--pt-text)] flex items-center justify-center border border-[var(--pt-border)]">
          <QrCode size={30} />
        </div>
        <div>
          <h3 className="text-[14px] font-mono font-bold text-[var(--pt-text)] uppercase tracking-wider">Escanea el QR en obra</h3>
          <p className="text-[11px] font-mono text-[var(--pt-text-muted)] mt-2 leading-relaxed uppercase">
            ESTÁ INSTALADO EN LA ENTRADA. DEBES ESTAR FÍSICAMENTE DENTRO DEL RADIO DE LA OBRA.
          </p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 border border-[var(--pt-danger-border)] bg-[var(--pt-danger-soft)] px-4 py-3">
          <AlertTriangle size={18} className="text-[var(--pt-danger)] shrink-0 mt-0.5" />
          <p className="text-[12px] font-mono font-bold uppercase text-[var(--pt-danger)]">{error}</p>
        </div>
      )}

      {/* Marcas de hoy */}
      <div className="space-y-4">
        <h3 className="text-[12px] font-mono font-bold text-[var(--pt-text-muted)] uppercase tracking-[0.2em] flex items-center gap-2 border-b border-[var(--pt-border-subtle)] pb-2">
          <Clock size={15} className="text-[var(--pt-accent)]" /> REGISTRO DE HOY
        </h3>
        {!error && marcasHoy.length === 0 ? (
          <div className="pt-card border border-dashed border-[var(--pt-border)] p-6 text-center">
            <p className="text-[11px] font-mono uppercase text-[var(--pt-text-muted)]">AÚN NO HAY MARCAS REGISTRADAS HOY.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {marcasHoy.map((m) => {
              const info = TIPO_INFO[m.tipo];
              const Icono = info.icono;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 pt-card border border-[var(--pt-border)] px-4 py-3"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-8 h-8 bg-[var(--pt-bg)] text-[var(--pt-accent)] border border-[var(--pt-accent)] flex items-center justify-center shrink-0">
                      <Icono size={15} />
                    </div>
                    <span className="text-[12px] font-mono font-bold uppercase text-[var(--pt-text)]">{info.etiqueta}</span>
                  </div>
                  <span className="flex items-center gap-2 text-[14px] font-mono font-black text-[var(--pt-text)] tracking-wider">
                    <CheckCircle2 size={14} className="text-[var(--pt-ok)]" /> {horaLegible(m.timestamp)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Link
        href="/portal/historial"
        className="flex items-center justify-center gap-2 text-[11px] font-mono font-bold uppercase tracking-widest text-[var(--pt-accent)] hover:bg-[var(--pt-accent-soft)] transition-colors py-3 border border-transparent hover:border-[var(--pt-accent-ring)]"
      >
        VER HISTORIAL COMPLETO <ArrowRight size={14} />
      </Link>
    </div>
  );
}
