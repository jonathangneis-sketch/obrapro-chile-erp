"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Plus,
  FileCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building2,
  User,
  Hash,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type TipoRecepcion = "Parcial" | "Final" | "Provisoria";
type EstadoRecepcion = "Pendiente" | "Aprobada" | "Rechazada" | "Observada";

interface RecepcionDOM {
  id: string;
  proyectoId: string;
  proyectoNombre: string;
  tipo: TipoRecepcion;
  nroResolucion: string;
  nroExpediente: string;
  fechaSolicitud: string;
  fechaRecepcion: string;
  inspectorDOM: string;
  partidasIncluidas: string;
  observaciones: string;
  estado: EstadoRecepcion;
  organizationId: string;
}

const TIPOS: TipoRecepcion[] = ["Parcial", "Final", "Provisoria"];
const ESTADOS: EstadoRecepcion[] = [
  "Pendiente",
  "Aprobada",
  "Rechazada",
  "Observada",
];

const estadoCfg: Record<
  EstadoRecepcion,
  { color: string; icon: React.ElementType }
> = {
  Pendiente: { color: "var(--status-warning)", icon: Clock },
  Aprobada: { color: "var(--status-success)", icon: CheckCircle2 },
  Rechazada: { color: "var(--status-error)", icon: XCircle },
  Observada: { color: "var(--accent)", icon: AlertCircle },
};

const tipoCfg: Record<TipoRecepcion, string> = {
  Parcial: "var(--primary)",
  Final: "var(--status-success)",
  Provisoria: "var(--status-warning)",
};

const fmt = (d: string) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("es-CL") : "—";

const st = {
  input: {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 7,
    color: "var(--text-primary)",
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
  } as React.CSSProperties,
  label: {
    display: "block",
    marginBottom: 5,
    fontSize: 10,
    fontWeight: 700,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.07em",
  } as React.CSSProperties,
  textarea: {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 7,
    color: "var(--text-primary)",
    fontSize: 13,
    outline: "none",
    resize: "vertical" as const,
    minHeight: 72,
    boxSizing: "border-box",
  } as React.CSSProperties,
};

function Kpi({
  label,
  value,
  color,
  icon: Icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: React.ElementType;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 12,
        padding: "16px 20px",
        display: "flex",
        alignItems: "center",
        gap: 14,
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          background: `${color}18`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={18} color={color} />
      </div>
      <div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 800,
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
            lineHeight: 1,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
          {label}
        </div>
      </div>
    </motion.div>
  );
}

const emptyForm = (): Omit<RecepcionDOM, "id" | "organizationId"> => ({
  proyectoId: "",
  proyectoNombre: "",
  tipo: "Parcial",
  nroResolucion: "",
  nroExpediente: "",
  fechaSolicitud: new Date().toISOString().split("T")[0],
  fechaRecepcion: "",
  inspectorDOM: "",
  partidasIncluidas: "",
  observaciones: "",
  estado: "Pendiente",
});

export default function RecepcionesPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<RecepcionDOM[]>([]);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [busqueda, setBusqueda] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isGuest =
    user?.isAnonymous || (user?.uid?.startsWith("demo-") ?? false);

  const fetchData = useCallback(async () => {
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [data, proys] = await Promise.all([
        legalRepository.listRecepcionesDOM<RecepcionDOM>(sesion.organizationId),
        new ProjectRepository().listByOrganization(sesion.organizationId),
      ]);
      data.sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud));
      setItems(data);
      setProyectos(proys.map((p) => ({ id: p.id, nombre: p.nombre })));
    } catch {
      toast.error("Error al cargar recepciones");
    } finally {
      setLoading(false);
    }
  }, [isGuest, sesion?.organizationId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      await legalRepository.saveRecepcionDOM(sesion.organizationId, form);
      toast.success("Recepción registrada correctamente.");
      setShowModal(false);
      setForm(emptyForm());
      void fetchData();
    } catch {
      toast.error("Error al guardar recepción.");
    } finally {
      setSaving(false);
    }
  };

  const filtrados = useMemo(() => {
    if (!busqueda) return items;
    const t = busqueda.toLowerCase();
    return items.filter(
      (i) =>
        i.nroResolucion.toLowerCase().includes(t) ||
        i.inspectorDOM.toLowerCase().includes(t) ||
        i.tipo.toLowerCase().includes(t) ||
        (i.proyectoNombre ?? "").toLowerCase().includes(t),
    );
  }, [items, busqueda]);

  const kpis = useMemo(
    () => ({
      total: items.length,
      aprobadas: items.filter((i) => i.estado === "Aprobada").length,
      pendientes: items.filter((i) => i.estado === "Pendiente").length,
      observadas: items.filter(
        (i) => i.estado === "Observada" || i.estado === "Rechazada",
      ).length,
    }),
    [items],
  );

  return (
    <div
      style={{
        padding: "28px 24px",
        minHeight: "100vh",
        background: "transparent",
      }}
    >
      <Toaster position="top-right" />

      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginBottom: 28,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <FileCheck2 size={22} color="var(--primary)" /> Recepciones DOM
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: 13,
              margin: "4px 0 0",
            }}
          >
            Recepciones de obras ante la Dirección de Obras Municipales — LGUC
            Art. 144
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <input
            type="text"
            placeholder="Buscar por N° resolución, inspector..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ ...st.input, width: 260 }}
          />
          <button
            onClick={() => setShowModal(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 18px",
              background: "var(--primary)",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Plus size={16} /> Nueva Recepción
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
          marginBottom: 28,
        }}
      >
        <Kpi
          label="Total Recepciones"
          value={kpis.total}
          color="var(--primary)"
          icon={FileCheck2}
        />
        <Kpi
          label="Aprobadas"
          value={kpis.aprobadas}
          color="var(--status-success)"
          icon={CheckCircle2}
        />
        <Kpi
          label="Pendientes"
          value={kpis.pendientes}
          color="var(--status-warning)"
          icon={Clock}
        />
        <Kpi
          label="Observadas / Rechaz."
          value={kpis.observadas}
          color="var(--status-error)"
          icon={AlertCircle}
        />
      </div>

      {/* Tabla */}
      {loading ? (
        <div
          style={{
            padding: 40,
            textAlign: "center",
            color: "var(--text-muted)",
            fontSize: 14,
          }}
        >
          Cargando recepciones...
        </div>
      ) : filtrados.length === 0 ? (
        <div
          style={{
            padding: "64px 0",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: "1px dashed var(--border-default)",
            borderRadius: 12,
          }}
        >
          <FileCheck2
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 12px" }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
            {items.length === 0
              ? "No hay recepciones registradas."
              : "Sin resultados para la búsqueda."}
          </p>
        </div>
      ) : (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {[
                  "Proyecto",
                  "Tipo",
                  "N° Resolución",
                  "N° Expediente",
                  "F. Solicitud",
                  "F. Recepción",
                  "Inspector DOM",
                  "Estado",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "9px 14px",
                      textAlign: "left",
                      fontSize: 9.5,
                      fontWeight: 900,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.07em",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtrados.map((item, i) => {
                const cfg = estadoCfg[item.estado];
                const StatusIcon = cfg.icon;
                return (
                  <motion.tr
                    key={item.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      background:
                        i % 2 === 0 ? "var(--bg-surface)" : "var(--bg-base)",
                    }}
                  >
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: 12,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                      }}
                    >
                      {item.proyectoNombre || "—"}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        style={{
                          fontSize: 10,
                          fontWeight: 800,
                          padding: "3px 9px",
                          borderRadius: 4,
                          background: `${tipoCfg[item.tipo]}18`,
                          color: tipoCfg[item.tipo],
                        }}
                      >
                        {item.tipo.toUpperCase()}
                      </span>
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: 12,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Hash size={11} color="var(--text-muted)" />
                        {item.nroResolucion || "—"}
                      </div>
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: 12,
                        color: "var(--text-secondary)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {item.nroExpediente || "—"}
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: 12,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {fmt(item.fechaSolicitud)}
                    </td>
                    <td
                      style={{
                        padding: "10px 14px",
                        fontSize: 12,
                        color: "var(--text-secondary)",
                      }}
                    >
                      {fmt(item.fechaRecepcion)}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          fontSize: 12,
                          color: "var(--text-primary)",
                        }}
                      >
                        <User size={11} color="var(--text-muted)" />
                        {item.inspectorDOM || "—"}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: 10,
                          fontWeight: 800,
                          padding: "3px 9px",
                          borderRadius: 4,
                          background: `${cfg.color}18`,
                          color: cfg.color,
                        }}
                      >
                        <StatusIcon size={11} />
                        {item.estado}
                      </span>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {showModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                  position: "fixed",
                  inset: 0,
                  background: "rgba(0,0,0,0.5)",
                  zIndex: 9999,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 24,
                }}
                onClick={(e) =>
                  e.target === e.currentTarget && setShowModal(false)
                }
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 14,
                    padding: 28,
                    width: "100%",
                    maxWidth: 620,
                    maxHeight: "90vh",
                    overflowY: "auto",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 22,
                    }}
                  >
                    <h2
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      Nueva Recepción DOM
                    </h2>
                    <button
                      onClick={() => setShowModal(false)}
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        fontSize: 18,
                      }}
                    >
                      ✕
                    </button>
                  </div>

                  <form onSubmit={handleSave}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 16,
                        marginBottom: 16,
                      }}
                    >
                      <div style={{ gridColumn: "span 2" }}>
                        <label style={st.label}>Proyecto</label>
                        <select
                          value={form.proyectoId}
                          onChange={(e) => {
                            const p = proyectos.find((x) => x.id === e.target.value);
                            setForm((prev) => ({
                              ...prev,
                              proyectoId: e.target.value,
                              proyectoNombre: p?.nombre ?? "",
                            }));
                          }}
                          style={st.input}
                          required
                        >
                          <option value="">Selecciona un proyecto…</option>
                          {proyectos.map((p) => (
                            <option key={p.id} value={p.id}>{p.nombre}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={st.label}>Tipo de Recepción</label>
                        <select
                          name="tipo"
                          value={form.tipo}
                          onChange={handleChange}
                          style={st.input}
                          required
                        >
                          {TIPOS.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={st.label}>Estado</label>
                        <select
                          name="estado"
                          value={form.estado}
                          onChange={handleChange}
                          style={st.input}
                          required
                        >
                          {ESTADOS.map((e) => (
                            <option key={e}>{e}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={st.label}>N° Resolución DOM</label>
                        <input
                          name="nroResolucion"
                          value={form.nroResolucion}
                          onChange={handleChange}
                          style={st.input}
                          placeholder="ej. 1234-2026"
                        />
                      </div>
                      <div>
                        <label style={st.label}>N° Expediente</label>
                        <input
                          name="nroExpediente"
                          value={form.nroExpediente}
                          onChange={handleChange}
                          style={st.input}
                          placeholder="ej. EXP-2026-0045"
                        />
                      </div>
                      <div>
                        <label style={st.label}>Fecha de Solicitud</label>
                        <input
                          type="date"
                          name="fechaSolicitud"
                          value={form.fechaSolicitud}
                          onChange={handleChange}
                          style={st.input}
                          required
                        />
                      </div>
                      <div>
                        <label style={st.label}>Fecha de Recepción</label>
                        <input
                          type="date"
                          name="fechaRecepcion"
                          value={form.fechaRecepcion}
                          onChange={handleChange}
                          style={st.input}
                        />
                      </div>
                      <div style={{ gridColumn: "span 2" }}>
                        <label style={st.label}>Inspector DOM</label>
                        <input
                          name="inspectorDOM"
                          value={form.inspectorDOM}
                          onChange={handleChange}
                          style={st.input}
                          placeholder="Nombre completo del Inspector Municipal"
                        />
                      </div>
                      <div style={{ gridColumn: "span 2" }}>
                        <label style={st.label}>
                          Partidas / Etapas incluidas
                        </label>
                        <textarea
                          name="partidasIncluidas"
                          value={form.partidasIncluidas}
                          onChange={handleChange}
                          style={st.textarea}
                          placeholder="Ej: Obra gruesa piso 1-3, instalaciones sanitarias..."
                        />
                      </div>
                      <div style={{ gridColumn: "span 2" }}>
                        <label style={st.label}>Observaciones</label>
                        <textarea
                          name="observaciones"
                          value={form.observaciones}
                          onChange={handleChange}
                          style={st.textarea}
                          placeholder="Observaciones o condicionantes de la recepción..."
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: 10,
                        paddingTop: 16,
                        borderTop: "1px solid var(--border-subtle)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowModal(false)}
                        style={{
                          padding: "8px 18px",
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-secondary)",
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={saving}
                        style={{
                          padding: "8px 22px",
                          background: "var(--primary)",
                          color: "#fff",
                          border: "none",
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: saving ? "not-allowed" : "pointer",
                          opacity: saving ? 0.7 : 1,
                        }}
                      >
                        {saving ? "Guardando..." : "Registrar Recepción"}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
