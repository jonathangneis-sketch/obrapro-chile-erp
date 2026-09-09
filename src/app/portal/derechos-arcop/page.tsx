"use client";

/**
 * SOLICITAR CORRECCIÓN U OPOSICIÓN — derechos de Rectificación y Oposición
 * (Ley 21.719).
 *
 * Complementa a `/portal/mis-datos` (Acceso y Portabilidad, servidos al
 * instante): esto es lo que pasa cuando el trabajador SÍ necesita que alguien
 * decida algo. La decisión no es de ObraPro — es de tu empleador, el
 * Responsable del Tratamiento — así que lo que hace esta pantalla es
 * presentar la solicitud y mostrar el plazo legal (30 días corridos,
 * prorrogables una vez) mientras se resuelve.
 */

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, FileEdit, Ban, Send, RefreshCw, AlertCircle, Clock, CheckCircle2, XCircle,
} from "lucide-react";
import { usePortalSession } from "@/hooks/usePortalSession";
import { toast } from "sonner";

type Derecho = "rectificacion" | "oposicion";

interface SolicitudDTO {
  id: string;
  derecho: Derecho;
  derechoLabel: string;
  detalle: string;
  campoObjetado: string | null;
  estado: "pendiente" | "prorrogada" | "respondida" | "rechazada";
  respuesta: string | null;
  fechaSolicitud: string;
  plazoTexto: string;
  severidad: "ok" | "por_vencer" | "vencido";
}

const SEVERIDAD_CFG: Record<SolicitudDTO["severidad"], { color: string; bg: string }> = {
  ok: { color: "var(--pt-ok)", bg: "var(--pt-ok-soft)" },
  por_vencer: { color: "var(--pt-warn)", bg: "var(--pt-warn-soft)" },
  vencido: { color: "var(--pt-danger)", bg: "var(--pt-danger-soft)" },
};

const ESTADO_LABEL: Record<SolicitudDTO["estado"], string> = {
  pendiente: "En trámite",
  prorrogada: "En trámite (prorrogada)",
  respondida: "Acogida",
  rechazada: "Rechazada",
};

export default function DerechosArcopPage() {
  const router = useRouter();
  const { user, authFetch, salir } = usePortalSession();

  const [solicitudes, setSolicitudes] = useState<SolicitudDTO[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mostrarForm, setMostrarForm] = useState(false);
  const [derecho, setDerecho] = useState<Derecho>("rectificacion");
  const [campoObjetado, setCampoObjetado] = useState("");
  const [detalle, setDetalle] = useState("");
  const [enviando, setEnviando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/derechos-arcop");
      if (res.status === 401) { await salir(); router.replace("/portal/login"); return; }
      if (!res.ok) throw new Error("No se pudieron cargar tus solicitudes.");
      const json = await res.json();
      setSolicitudes(json.solicitudes ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron cargar tus solicitudes.");
    } finally {
      setCargando(false);
    }
  }, [authFetch, salir, router]);

  useEffect(() => { if (user) void cargar(); }, [user, cargar]);

  const enviarSolicitud = async () => {
    if (detalle.trim().length < 10) {
      toast.error("Cuéntanos con más detalle qué dato está mal o a qué te opones (mínimo 10 caracteres).");
      return;
    }
    setEnviando(true);
    try {
      const res = await authFetch("/api/portal/derechos-arcop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          derecho,
          detalle: detalle.trim(),
          campoObjetado: campoObjetado.trim() || undefined,
        }),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(cuerpo?.error ?? "No se pudo enviar tu solicitud.");
      toast.success("Solicitud enviada. Tu empleador tiene 30 días corridos para responder.");
      setDetalle("");
      setCampoObjetado("");
      setMostrarForm(false);
      await cargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo enviar tu solicitud.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen pb-28" style={{ background: "var(--pt-bg)" }}>
      <header className="px-5 pt-6 pb-5 border-b" style={{ borderColor: "var(--pt-border)" }}>
        <Link
          href="/portal/mis-datos"
          className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest mb-4 opacity-70"
          style={{ color: "var(--pt-text)" }}
        >
          <ArrowLeft size={14} /> Mis datos personales
        </Link>
        <div className="flex items-start gap-3">
          <FileEdit size={26} style={{ color: "var(--pt-accent)" }} />
          <div>
            <h1 className="text-xl font-black uppercase tracking-tight" style={{ color: "var(--pt-text)" }}>
              Corrección u oposición
            </h1>
            <p className="text-[13px] mt-1 opacity-75" style={{ color: "var(--pt-text)" }}>
              Pide corregir un dato incorrecto o oponte a un tratamiento. Tu empleador
              (el Responsable del Tratamiento) tiene 30 días corridos para responder.
            </p>
          </div>
        </div>
      </header>

      <div className="px-5 py-6 space-y-5">
        {!mostrarForm ? (
          <button
            onClick={() => setMostrarForm(true)}
            className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 font-bold text-sm uppercase tracking-wide"
            style={{ background: "var(--pt-accent)", color: "var(--pt-bg)" }}
          >
            <Send size={17} /> Nueva solicitud
          </button>
        ) : (
          <section className="rounded-2xl border p-4 space-y-4" style={{ borderColor: "var(--pt-border)" }}>
            <div className="flex gap-2">
              {(["rectificacion", "oposicion"] as Derecho[]).map((d) => (
                <button
                  key={d}
                  onClick={() => setDerecho(d)}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-[12px] font-bold uppercase tracking-wide border"
                  style={
                    derecho === d
                      ? { background: "var(--pt-accent-soft)", color: "var(--pt-accent)", borderColor: "var(--pt-accent-ring)" }
                      : { background: "var(--pt-bg)", color: "var(--pt-text)", borderColor: "var(--pt-border)" }
                  }
                >
                  {d === "rectificacion" ? <FileEdit size={14} /> : <Ban size={14} />}
                  {d === "rectificacion" ? "Rectificación" : "Oposición"}
                </button>
              ))}
            </div>
            <p className="text-[11px] opacity-65 leading-relaxed" style={{ color: "var(--pt-text)" }}>
              {derecho === "rectificacion"
                ? "Usa Rectificación cuando un dato está incorrecto, desactualizado o incompleto."
                : "Usa Oposición cuando no quieres que se siga tratando un dato, y no hay una obligación legal que lo impida."}
            </p>

            {derecho === "rectificacion" && (
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wide opacity-70 block mb-1.5" style={{ color: "var(--pt-text)" }}>
                  Dato a corregir (opcional)
                </label>
                <input
                  type="text"
                  value={campoObjetado}
                  onChange={(e) => setCampoObjetado(e.target.value)}
                  placeholder="Ej: dirección, nacionalidad, estado civil"
                  className="w-full rounded-xl px-3 py-2.5 text-[13px] border outline-none"
                  style={{ background: "var(--pt-bg)", borderColor: "var(--pt-border)", color: "var(--pt-text)" }}
                />
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wide opacity-70 block mb-1.5" style={{ color: "var(--pt-text)" }}>
                Explica tu solicitud
              </label>
              <textarea
                value={detalle}
                onChange={(e) => setDetalle(e.target.value)}
                rows={4}
                placeholder={
                  derecho === "rectificacion"
                    ? "Ej: mi dirección registrada es la antigua, me mudé en marzo de 2026 a..."
                    : "Ej: no quiero que se siga usando mi número personal para..."
                }
                className="w-full rounded-xl px-3 py-2.5 text-[13px] border outline-none resize-none"
                style={{ background: "var(--pt-bg)", borderColor: "var(--pt-border)", color: "var(--pt-text)" }}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setMostrarForm(false)}
                disabled={enviando}
                className="flex-1 rounded-xl py-2.5 text-[12px] font-bold uppercase tracking-wide border"
                style={{ borderColor: "var(--pt-border)", color: "var(--pt-text)" }}
              >
                Cancelar
              </button>
              <button
                onClick={() => void enviarSolicitud()}
                disabled={enviando}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl py-2.5 text-[12px] font-bold uppercase tracking-wide"
                style={{ background: "var(--pt-accent)", color: "var(--pt-bg)" }}
              >
                {enviando ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                Enviar solicitud
              </button>
            </div>
          </section>
        )}

        {cargando && (
          <div className="flex items-center gap-3 py-10 opacity-70" style={{ color: "var(--pt-text)" }}>
            <RefreshCw size={16} className="animate-spin" />
            <span className="text-sm">Cargando tus solicitudes…</span>
          </div>
        )}

        {error && !cargando && (
          <div className="p-4 rounded-2xl flex items-start gap-3" style={{ background: "var(--pt-danger-soft)", color: "var(--pt-danger)" }}>
            <AlertCircle size={18} />
            <div className="text-sm">
              <p className="font-bold">{error}</p>
              <button onClick={() => void cargar()} className="underline mt-1">Reintentar</button>
            </div>
          </div>
        )}

        {!cargando && !error && solicitudes.length === 0 && (
          <div className="text-center py-10 opacity-60 text-[13px]" style={{ color: "var(--pt-text)" }}>
            No has presentado ninguna solicitud todavía.
          </div>
        )}

        {!cargando && solicitudes.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-[11px] font-black uppercase tracking-widest opacity-60 px-1" style={{ color: "var(--pt-text)" }}>
              Tus solicitudes
            </h2>
            {solicitudes.map((s) => {
              const cfg = SEVERIDAD_CFG[s.severidad];
              const cerrado = s.estado === "respondida" || s.estado === "rechazada";
              return (
                <div key={s.id} className="rounded-2xl border p-4" style={{ borderColor: "var(--pt-border)" }}>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-[13px] font-bold" style={{ color: "var(--pt-text)" }}>
                      {s.derechoLabel}{s.campoObjetado ? ` · ${s.campoObjetado}` : ""}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-widest px-2 py-1 rounded-md"
                      style={{ background: cfg.bg, color: cfg.color }}
                    >
                      {cerrado ? (s.estado === "respondida" ? <CheckCircle2 size={11} /> : <XCircle size={11} />) : <Clock size={11} />}
                      {ESTADO_LABEL[s.estado]}
                    </span>
                  </div>
                  <p className="text-[12px] opacity-75 leading-relaxed mb-2" style={{ color: "var(--pt-text)" }}>
                    {s.detalle}
                  </p>
                  {s.respuesta && (
                    <div className="mt-2 p-3 rounded-xl text-[12px] leading-relaxed" style={{ background: "var(--pt-bg)", color: "var(--pt-text)" }}>
                      <span className="font-bold block mb-1 opacity-70">Respuesta:</span>
                      {s.respuesta}
                    </div>
                  )}
                  <p className="text-[10.5px] mt-2 opacity-55" style={{ color: "var(--pt-text)" }}>
                    {new Date(s.fechaSolicitud).toLocaleDateString("es-CL")} · {s.plazoTexto}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] leading-relaxed opacity-55 px-1 pt-2" style={{ color: "var(--pt-text)" }}>
          Si no estás de acuerdo con la respuesta, puedes reclamar ante la Agencia de
          Protección de Datos Personales.
        </p>
      </div>
    </div>
  );
}
