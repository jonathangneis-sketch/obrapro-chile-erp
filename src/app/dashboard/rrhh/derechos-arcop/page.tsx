"use client";

/**
 * Panel de RRHH para atender solicitudes de Rectificación y Oposición
 * (Ley 21.719).
 *
 * Es la contraparte de `/portal/derechos-arcop`: el trabajador presenta, acá
 * se responde. El plazo (`calcularPlazoArcop`) es el MISMO motor en ambos
 * lados y en `GET /api/rrhh/derechos-arcop`, así que el semáforo que ve RRHH
 * es exactamente el que ve el trabajador — no dos cálculos que puedan
 * desalinearse.
 *
 * El panel nunca resuelve nada por sí solo: "Acoger" y "Rechazar" exigen
 * escribir una respuesta, y "Acoger" NO corrige el dato automáticamente —
 * ver el docstring de la ruta PATCH para por qué. Este panel dice si hay
 * algo pendiente y hace fácil verlo a tiempo; la corrección de la ficha
 * sigue siendo un paso aparte, deliberadamente.
 */

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  ShieldCheck,
  Loader2,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  FileEdit,
  Ban,
  Send,
  X,
  Trash2,
} from "lucide-react";

interface SolicitudDTO {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorRut: string;
  derecho: "rectificacion" | "cancelacion" | "oposicion";
  derechoLabel: string;
  detalle: string;
  campoObjetado: string | null;
  estado: "pendiente" | "prorrogada" | "respondida" | "rechazada";
  respuesta: string | null;
  fechaSolicitud: string;
  fechaLimite: string;
  diasRestantes: number;
  severidad: "ok" | "por_vencer" | "vencido";
  plazoTexto: string;
  puedeProrrogarse: boolean;
}

const SEVERIDAD_CFG: Record<
  SolicitudDTO["severidad"],
  { label: string; badge: string; punto: string }
> = {
  vencido: {
    label: "Vencido",
    badge:
      "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
    punto: "bg-[var(--status-error)]",
  },
  por_vencer: {
    label: "Por vencer",
    badge:
      "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
    punto: "bg-[var(--status-warning)]",
  },
  ok: {
    label: "En plazo",
    badge:
      "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
    punto: "bg-[var(--status-success)]",
  },
};

const DERECHO_ICON: Record<SolicitudDTO["derecho"], React.ElementType> = {
  rectificacion: FileEdit,
  cancelacion: Trash2,
  oposicion: Ban,
};

type FiltroEstado = "abiertas" | "cerradas" | "todas";

export default function DerechosArcopRRHHPage() {
  const { user, sesion, loading: authLoading } = useAuth();

  const [solicitudes, setSolicitudes] = useState<SolicitudDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("abiertas");
  const [expandidaId, setExpandidaId] = useState<string | null>(null);
  const [respuesta, setRespuesta] = useState("");
  const [procesando, setProcesando] = useState(false);

  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setErrorCarga(null);
    try {
      const res = await authFetch("/api/rrhh/derechos-arcop");
      if (!res.ok)
        throw new Error(
          await mensajeDeError(res, "No se pudieron cargar las solicitudes."),
        );
      const json = await res.json();
      setSolicitudes(json.solicitudes ?? []);
    } catch (err) {
      console.error(err);
      setErrorCarga(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las solicitudes.",
      );
      setSolicitudes([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !sesion?.organizationId) {
      // Sin sesión u organización no hay nada que cargar: no dejar el loader girando.
      setLoading(false);
      return;
    }
    void cargar();
  }, [authLoading, user, sesion, cargar]);

  const filtradas = useMemo(() => {
    const q = search.toLowerCase();
    return solicitudes.filter((s) => {
      const matchTexto =
        !q ||
        s.trabajadorNombre.toLowerCase().includes(q) ||
        s.trabajadorRut.toLowerCase().includes(q) ||
        s.detalle.toLowerCase().includes(q);
      const cerrado = s.estado === "respondida" || s.estado === "rechazada";
      const matchEstado =
        filtroEstado === "todas" ||
        (filtroEstado === "abiertas" ? !cerrado : cerrado);
      return matchTexto && matchEstado;
    });
  }, [solicitudes, search, filtroEstado]);

  const kpis = useMemo(() => {
    const abiertas = solicitudes.filter(
      (s) => s.estado === "pendiente" || s.estado === "prorrogada",
    );
    return {
      vencidas: abiertas.filter((s) => s.severidad === "vencido").length,
      porVencer: abiertas.filter((s) => s.severidad === "por_vencer").length,
      enPlazo: abiertas.filter((s) => s.severidad === "ok").length,
      total: abiertas.length,
    };
  }, [solicitudes]);

  const accionar = async (
    id: string,
    accion: "responder" | "rechazar" | "prorrogar",
  ) => {
    if (!user) return;
    if (
      (accion === "responder" || accion === "rechazar") &&
      respuesta.trim().length < 5
    ) {
      toast.error(
        "Escribe una respuesta para el trabajador antes de continuar.",
      );
      return;
    }
    setProcesando(true);
    try {
      const res = await authFetch(`/api/rrhh/derechos-arcop/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          accion === "prorrogar"
            ? { accion }
            : { accion, respuesta: respuesta.trim() },
        ),
      });
      const cuerpo: { error?: string; notificado?: boolean } = await res
        .json()
        .catch(() => ({}));
      if (!res.ok)
        throw new Error(cuerpo?.error ?? "No se pudo actualizar la solicitud.");
      if (accion === "prorrogar") {
        toast.success("Solicitud prorrogada por 30 días corridos más.");
      } else if (cuerpo.notificado) {
        toast.success(
          "Respuesta registrada y enviada al trabajador por correo.",
        );
      } else {
        toast.warning(
          "Respuesta registrada, pero NO se pudo avisar por correo al trabajador (sin correo registrado o falló el envío). Ya puede verla en su portal.",
        );
      }
      setExpandidaId(null);
      setRespuesta("");
      await cargar();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la solicitud.",
      );
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={ShieldCheck}
          titulo="Solicitudes ARCOP"
          descripcion="Ley 21.719 — Rectificación, Cancelación y Oposición. 30 días corridos para responder, prorrogables una vez. La empresa es el Responsable del Tratamiento: la decisión es de RRHH, este panel solo la registra."
        />

        {/* KPIs */}
        <div className="grid grid-cols-2 @md:grid-cols-4 gap-3 mb-6">
          {[
            {
              key: "vencidas" as const,
              label: "Vencidas",
              cfg: SEVERIDAD_CFG.vencido,
            },
            {
              key: "porVencer" as const,
              label: "Por vencer",
              cfg: SEVERIDAD_CFG.por_vencer,
            },
            {
              key: "enPlazo" as const,
              label: "En plazo",
              cfg: SEVERIDAD_CFG.ok,
            },
          ].map(({ key, label, cfg }) => (
            <div
              key={key}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4"
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-2 h-2 rounded-full ${cfg.punto}`} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {label}
                </span>
              </div>
              <p className="text-2xl font-black text-[var(--text-primary)]">
                {kpis[key]}
              </p>
            </div>
          ))}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block mb-1">
              Abiertas
            </span>
            <p className="text-2xl font-black text-[var(--text-primary)]">
              {kpis.total}
            </p>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-3 mb-4">
          <div className="relative flex-1 min-w-[min(220px,100%)] max-w-sm">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              type="text"
              placeholder="Buscar trabajador, RUT o detalle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg py-2 pl-9 pr-4 text-sm placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["abiertas", "cerradas", "todas"] as FiltroEstado[]).map((f) => (
              <button
                key={f}
                onClick={() => setFiltroEstado(f)}
                className={`text-[11px] font-bold uppercase tracking-wide rounded-lg px-3 py-2 border transition-colors ${
                  filtroEstado === f
                    ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                    : "border-[var(--border-default)] text-[var(--text-secondary)]"
                }`}
              >
                {f === "abiertas"
                  ? "Abiertas"
                  : f === "cerradas"
                    ? "Resueltas"
                    : "Todas"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2
              size={24}
              className="animate-spin text-[var(--text-muted)]"
            />
          </div>
        ) : errorCarga ? (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-sm"
          >
            {errorCarga}
            <button
              onClick={() => void cargar()}
              className="ml-auto px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-bold"
            >
              Reintentar
            </button>
          </div>
        ) : filtradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 border border-dashed border-[var(--border-default)] rounded-xl text-center">
            <CheckCircle2
              size={32}
              className="text-[var(--status-success)] mb-3"
            />
            <p className="text-sm font-semibold text-[var(--text-primary)] mb-1">
              Sin solicitudes{" "}
              {filtroEstado === "abiertas" ? "pendientes" : "que mostrar"}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {solicitudes.length === 0
                ? "Nadie ha presentado una solicitud ARCOP todavía."
                : "Ninguna solicitud coincide con los filtros aplicados."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtradas.map((s) => {
              const cfg = SEVERIDAD_CFG[s.severidad];
              const Icon = DERECHO_ICON[s.derecho];
              const cerrado =
                s.estado === "respondida" || s.estado === "rechazada";
              const expandida = expandidaId === s.id;
              return (
                <div
                  key={s.id}
                  className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl overflow-hidden"
                >
                  <div className="p-4 flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-[min(100%,16rem)] flex-1">
                      <div className="w-9 h-9 rounded-lg bg-[var(--bg-base)] border border-[var(--border-default)] flex items-center justify-center shrink-0">
                        <Icon
                          size={16}
                          className="text-[var(--text-secondary)]"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            {s.trabajadorNombre}
                          </span>
                          <span className="text-[10px] font-mono text-[var(--text-muted)]">
                            {s.trabajadorRut}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                            {s.derechoLabel}
                            {s.campoObjetado ? ` · ${s.campoObjetado}` : ""}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2 break-words">
                          {s.detalle}
                        </p>
                        {s.respuesta && (
                          <p className="text-xs text-[var(--text-muted)] mt-1.5 break-words">
                            Respuesta: {s.respuesta}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9.5px] font-bold border ${cfg.badge}`}
                      >
                        {cerrado ? (
                          s.estado === "respondida" ? (
                            <CheckCircle2 size={11} />
                          ) : (
                            <XCircle size={11} />
                          )
                        ) : (
                          <Clock size={11} />
                        )}
                        {cerrado
                          ? s.estado === "respondida"
                            ? "Acogida"
                            : "Rechazada"
                          : cfg.label}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono">
                        Presentada el {formatFechaCL(s.fechaSolicitud)}
                      </span>
                      <span className="text-[10px] text-[var(--text-muted)] font-mono">
                        {s.plazoTexto}
                      </span>
                      {!cerrado && (
                        <button
                          onClick={() => {
                            setExpandidaId(expandida ? null : s.id);
                            setRespuesta("");
                          }}
                          className="text-[11px] font-bold text-[var(--primary)] hover:underline"
                        >
                          {expandida ? "Cerrar" : "Responder"}
                        </button>
                      )}
                    </div>
                  </div>

                  {expandida && !cerrado && (
                    <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/50 p-4 space-y-3">
                      <textarea
                        value={respuesta}
                        onChange={(e) => setRespuesta(e.target.value)}
                        rows={3}
                        placeholder="Explica al trabajador qué decidiste y por qué — este texto le llega por correo."
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--primary)] resize-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => void accionar(s.id, "responder")}
                          disabled={procesando}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-wide bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] disabled:opacity-50"
                        >
                          <CheckCircle2 size={13} /> Acoger
                        </button>
                        <button
                          onClick={() => void accionar(s.id, "rechazar")}
                          disabled={procesando}
                          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-wide bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] disabled:opacity-50"
                        >
                          <X size={13} /> Rechazar
                        </button>
                        {s.puedeProrrogarse && (
                          <button
                            onClick={() => void accionar(s.id, "prorrogar")}
                            disabled={procesando}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-wide bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] disabled:opacity-50 ml-auto"
                          >
                            <Send size={13} /> Prorrogar 30 días
                          </button>
                        )}
                      </div>
                      {s.derecho === "rectificacion" && (
                        <p className="text-[10.5px] text-[var(--text-muted)]">
                          &quot;Acoger&quot; no corrige el dato solo: hazlo en{" "}
                          <Link
                            href={`/dashboard/rrhh/trabajadores/${s.trabajadorId}`}
                            className="underline"
                          >
                            la ficha del trabajador
                          </Link>{" "}
                          antes o después de responder.
                        </p>
                      )}
                      {s.derecho === "cancelacion" && (
                        <p className="text-[10.5px] text-[var(--text-muted)]">
                          &quot;Acoger&quot; no borra nada automáticamente:
                          elimina lo que ya no sea necesario y{" "}
                          <strong className="font-semibold">
                            di en la respuesta qué conservas y con qué
                            fundamento
                          </strong>{" "}
                          — nómina (Art. 54 CT), contrato (Art. 9), finiquito
                          (Art. 177), asistencia (Art. 33) y documentos
                          tributarios (Art. 200 Código Tributario) no se pueden
                          borrar a pedido del titular.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
