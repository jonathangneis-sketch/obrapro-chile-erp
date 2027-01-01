"use client";

/**
 * Bandeja de instrucción de denuncias Ley Karín (Ley 21.643).
 * Solo para SUPER_ADMIN / ADMIN / RRHH (la API lo exige; la pantalla solo
 * decide si muestra la pestaña). Lista con semáforo de plazos legales y permite
 * avanzar el estado del procedimiento registrando medidas de resguardo.
 */
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, Loader2, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { B2BPanel } from "@/components/b2b/B2BPanel";

type Estado = "ingresada" | "medidas_resguardo" | "en_investigacion" | "derivada_dt" | "resuelta";

interface DenunciaDTO {
  id: string;
  tokenSeguimiento: string;
  tipo: string;
  anonima: boolean;
  estado: Estado;
  fechaDenuncia: string;
  denunciadoNombre: string;
  denunciadoCargo: string;
  descripcion: string;
  testigos: string[];
  medidasResguardo: string;
  resolucion: string;
  denuncianteNombre: string | null;
  denuncianteRut: string | null;
  plazo: {
    descripcion: string;
    fundamento: string;
    texto: string;
    severidad: "ok" | "por_vencer" | "vencido";
    cerrado: boolean;
  };
}

const ETIQUETA_ESTADO: Record<Estado, string> = {
  ingresada: "Ingresada",
  medidas_resguardo: "Medidas de resguardo",
  en_investigacion: "En investigación",
  derivada_dt: "Derivada a la DT",
  resuelta: "Resuelta",
};

const ETIQUETA_TIPO: Record<string, string> = {
  acoso_laboral: "Acoso laboral",
  acoso_sexual: "Acoso sexual",
  violencia_trabajo: "Violencia en el trabajo",
};

const COLOR_SEVERIDAD: Record<DenunciaDTO["plazo"]["severidad"], string> = {
  vencido: "var(--status-error)",
  por_vencer: "var(--status-warning)",
  ok: "var(--status-success)",
};

/** Estados a los que se puede avanzar desde el actual. */
const SIGUIENTES: Record<Estado, Estado[]> = {
  ingresada: ["medidas_resguardo", "en_investigacion", "derivada_dt"],
  medidas_resguardo: ["en_investigacion", "derivada_dt"],
  en_investigacion: ["derivada_dt", "resuelta"],
  derivada_dt: ["resuelta"],
  resuelta: [],
};

export function BandejaDenunciasKarin() {
  const [denuncias, setDenuncias] = useState<DenunciaDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [medidas, setMedidas] = useState("");
  const [resolucion, setResolucion] = useState("");
  const [procesando, setProcesando] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch("/api/rrhh/ley-karin");
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudieron cargar las denuncias."));
      const json = (await res.json()) as { denuncias?: DenunciaDTO[] };
      setDenuncias(json.denuncias ?? []);
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudieron cargar las denuncias."));
      setDenuncias([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const avanzar = async (d: DenunciaDTO, estado: Estado) => {
    setProcesando(true);
    try {
      const res = await authFetch(`/api/rrhh/ley-karin/${d.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado, medidasResguardo: medidas, resolucion }),
      });
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo actualizar la denuncia."));
      toast.success(`Denuncia actualizada: ${ETIQUETA_ESTADO[estado]}.`);
      setAbierta(null);
      setMedidas("");
      setResolucion("");
      await cargar();
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo actualizar la denuncia."));
    } finally {
      setProcesando(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 size={24} className="animate-spin text-[var(--text-muted)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-4 rounded-2xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-cuerpo"
      >
        <AlertTriangle size={18} /> {error}
        <button
          onClick={() => void cargar()}
          className="ml-auto px-4 py-2 rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] text-caption font-bold"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (denuncias.length === 0) {
    return (
      <div className="flex flex-col items-center py-20 border border-dashed border-[var(--border-default)] rounded-2xl text-center">
        <CheckCircle2 size={32} className="text-[var(--status-success)] mb-4" />
        <p className="text-cuerpo font-semibold text-[var(--text-primary)]">No hay denuncias registradas</p>
        <p className="text-caption text-[var(--text-muted)] mt-2">
          Las denuncias del portal del trabajador, del canal público y de esta pantalla aparecerán aquí.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-caption text-[var(--text-muted)] leading-relaxed">
        Información confidencial: solo Administración y RRHH acceden a esta bandeja. Los plazos se calculan como ayuda de gestión, en días hábiles
        de lunes a viernes sin descontar feriados, por lo que pueden marcar vencido uno o dos días antes. La Dirección del Trabajo no precisa si son hábiles o corridos: confírmalo antes de actuar.
      </p>
      {denuncias.map((d) => {
        const color = COLOR_SEVERIDAD[d.plazo.severidad];
        const expandida = abierta === d.id;
        const siguientes = SIGUIENTES[d.estado];
        return (
          <B2BPanel key={d.id} className="overflow-hidden">
            <div className="p-4 flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldAlert size={14} className="text-[var(--status-error)]" />
                  <span className="text-cuerpo font-bold text-[var(--text-primary)]">
                    {ETIQUETA_TIPO[d.tipo] ?? d.tipo}
                  </span>
                  <span className="text-caption font-mono text-[var(--text-muted)]">{d.tokenSeguimiento}</span>
                  <span className="text-caption font-bold uppercase text-[var(--text-secondary)]">
                    {d.anonima ? "Anónima" : "Identificada"}
                  </span>
                </div>
                <p className="text-caption text-[var(--text-secondary)]">
                  Recibida el {formatFechaCL(d.fechaDenuncia)} · Denunciado/a: {d.denunciadoNombre || "sin identificar"}
                  {d.denunciadoCargo ? ` (${d.denunciadoCargo})` : ""}
                </p>
                {!d.anonima && d.denuncianteNombre && (
                  <p className="text-caption text-[var(--text-muted)]">
                    Denunciante: {d.denuncianteNombre}
                    {d.denuncianteRut ? ` · ${d.denuncianteRut}` : ""}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <span className="text-caption font-bold uppercase tracking-wide px-2 py-0.5 rounded-md border border-[var(--border-default)] text-[var(--text-primary)]">
                  {ETIQUETA_ESTADO[d.estado]}
                </span>
                <span className="inline-flex items-center gap-2 text-caption font-bold" style={{ color }}>
                  <Clock size={11} /> {d.plazo.texto}
                </span>
                <button
                  onClick={() => {
                    setAbierta(expandida ? null : d.id);
                    setMedidas("");
                    setResolucion("");
                  }}
                  className="text-caption font-bold text-[var(--primary)] hover:underline"
                >
                  {expandida ? "Cerrar" : "Ver y gestionar"}
                </button>
              </div>
            </div>

            {expandida && (
              <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4 space-y-4">
                <div>
                  <p className="text-caption font-black uppercase tracking-widest text-[var(--text-muted)] mb-2">Relato</p>
                  <p className="text-cuerpo text-[var(--text-primary)] whitespace-pre-wrap break-words">{d.descripcion}</p>
                </div>
                {d.testigos.length > 0 && (
                  <p className="text-caption text-[var(--text-secondary)]">Testigos: {d.testigos.join(", ")}</p>
                )}
                <p className="text-caption text-[var(--text-muted)]">
                  Obligación vigente: {d.plazo.descripcion}. {d.plazo.fundamento}.
                </p>
                {d.medidasResguardo && (
                  <p className="text-caption text-[var(--text-secondary)]">
                    <strong>Medidas de resguardo:</strong> {d.medidasResguardo}
                  </p>
                )}
                {d.resolucion && (
                  <p className="text-caption text-[var(--text-secondary)]">
                    <strong>Resolución:</strong> {d.resolucion}
                  </p>
                )}

                {siguientes.length > 0 && (
                  <div className="space-y-2">
                    <textarea aria-label="Medidas de resguardo adoptadas (obligatorio al pasar a «Medidas de resguardo»)"
                      value={medidas}
                      onChange={(e) => setMedidas(e.target.value)}
                      rows={2}
                      placeholder="Medidas de resguardo adoptadas (obligatorio al pasar a «Medidas de resguardo»)"
                      className="w-full px-4 py-2 text-cuerpo bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg outline-none focus:border-[var(--primary)] resize-none"
                    />
                    {siguientes.includes("resuelta") && (
                      <textarea aria-label="Resolución / conclusiones (opcional)"
                        value={resolucion}
                        onChange={(e) => setResolucion(e.target.value)}
                        rows={2}
                        placeholder="Resolución / conclusiones (opcional)"
                        className="w-full px-4 py-2 text-cuerpo bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg outline-none focus:border-[var(--primary)] resize-none"
                      />
                    )}
                    <div className="flex flex-wrap gap-2">
                      {siguientes.map((e) => (
                        <button
                          key={e}
                          onClick={() => void avanzar(d, e)}
                          disabled={procesando}
                          className="px-4 py-2 rounded-lg text-caption font-bold uppercase tracking-wide border border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-50"
                        >
                          Pasar a: {ETIQUETA_ESTADO[e]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </B2BPanel>
        );
      })}
    </div>
  );
}
