"use client";

import React, { useEffect, useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { FieldValue } from "firebase/firestore";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Plus,
  Search,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Download,
  FileSignature,
} from "lucide-react";

// --- Tipos ---
interface InformeIto {
  id: string;
  proyectoId: string;
  proyectoNombre: string;
  numeroInforme: string;
  fechaVisita: string;
  inspector: string;
  tipoVisita: "Rutinaria" | "Urgente" | "Final" | "Administrativa";
  partidasInspeccionadas: string;
  observaciones: string;
  estado: "Conforme" | "Con Observaciones" | "No Conforme";
  organizationId: string;
  _ts?: FieldValue;
}

// --- Componente Principal ---
export default function ItoPage() {
  const { user, sesion } = useAuth();

  const [informes, setInformes] = useState<InformeIto[]>([]);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [form, setForm] = useState<Partial<InformeIto>>({
    proyectoId: "",
    proyectoNombre: "",
    numeroInforme: "",
    fechaVisita: new Date().toISOString().split("T")[0],
    inspector: "",
    tipoVisita: "Rutinaria",
    partidasInspeccionadas: "",
    observaciones: "",
    estado: "Conforme",
  });

  const isGuest =
    user?.isAnonymous || (user?.uid?.startsWith("demo-") ?? false);

  const fetchData = async () => {
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [data, proys] = await Promise.all([
        legalRepository.listInformesITO(sesion.organizationId),
        new ProjectRepository().listByOrganization(sesion.organizationId),
      ]);
      // Sort by fechaVisita desc locally
      data.sort(
        (a: any, b: any) =>
          new Date(b.fechaVisita).getTime() - new Date(a.fechaVisita).getTime(),
      );
      setInformes(data as InformeIto[]);
      setProyectos((proys as any[]).map((p) => ({ id: p.id, nombre: p.nombre })));
    } catch (e) {
      console.error(e);
      toast.error("Error al cargar informes ITO");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [sesion?.organizationId, isGuest]);

  const filtrados = useMemo(() => {
    if (!busqueda) return informes;
    const term = busqueda.toLowerCase();
    return informes.filter(
      (it) =>
        it.numeroInforme.toLowerCase().includes(term) ||
        it.inspector.toLowerCase().includes(term) ||
        it.tipoVisita.toLowerCase().includes(term) ||
        (it.proyectoNombre ?? "").toLowerCase().includes(term),
    );
  }, [informes, busqueda]);

  const kpis = useMemo(() => {
    const total = informes.length;
    const conformes = informes.filter((i) => i.estado === "Conforme").length;
    const observaciones = informes.filter(
      (i) => i.estado === "Con Observaciones",
    ).length;
    const noConformes = informes.filter(
      (i) => i.estado === "No Conforme",
    ).length;
    return { total, conformes, observaciones, noConformes };
  }, [informes]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    if (!form.proyectoId) {
      toast.error("Selecciona el proyecto de este informe.");
      return;
    }
    setIsSubmitting(true);
    try {
      await legalRepository.saveInformeITO(sesion.organizationId, form);
      toast.success("Informe ITO registrado");
      setModalOpen(false);
      setForm({
        proyectoId: "",
        proyectoNombre: "",
        numeroInforme: "",
        fechaVisita: new Date().toISOString().split("T")[0],
        inspector: "",
        tipoVisita: "Rutinaria",
        partidasInspeccionadas: "",
        observaciones: "",
        estado: "Conforme",
      });
      fetchData();
    } catch (err) {
      toast.error("Error al crear informe");
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "8px 12px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 6,
    color: "var(--text-primary)",
    fontSize: 13,
    outline: "none",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    marginBottom: 6,
    fontSize: 11,
    fontWeight: 600,
    color: "var(--text-muted)",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  };

  if (loading) {
    return (
      <div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
          Cargando informes...
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "32px 24px",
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
          marginBottom: 32,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <FileSignature size={24} /> Inspector Técnico de Obra (ITO)
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: 14,
              margin: "4px 0 0",
            }}
          >
            Control y validación del avance conforme a normativas y
            especificaciones.
          </p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 16px",
            background: "var(--primary)",
            border: "none",
            color: "#fff",
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          <Plus size={16} /> Nuevo Informe
        </button>
      </div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            padding: 20,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-muted)",
              textTransform: "uppercase",
            }}
          >
            Total Informes
          </p>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: 24,
              fontWeight: 700,
              color: "var(--text-primary)",
            }}
          >
            {kpis.total}
          </p>
        </div>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            padding: 20,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-muted)",
              textTransform: "uppercase",
            }}
          >
            Conformes
          </p>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: 24,
              fontWeight: 700,
              color: "var(--status-success)",
            }}
          >
            {kpis.conformes}
          </p>
        </div>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            padding: 20,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-muted)",
              textTransform: "uppercase",
            }}
          >
            Con Observaciones
          </p>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: 24,
              fontWeight: 700,
              color: "var(--status-warning)",
            }}
          >
            {kpis.observaciones}
          </p>
        </div>
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            padding: 20,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 11,
              fontWeight: 600,
              color: "var(--text-muted)",
              textTransform: "uppercase",
            }}
          >
            No Conformes
          </p>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: 24,
              fontWeight: 700,
              color: "var(--status-error)",
            }}
          >
            {kpis.noConformes}
          </p>
        </div>
      </div>

      {/* Búsqueda y Tabla */}
      <div
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: 12,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            padding: 16,
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <Search size={16} color="var(--text-muted)" />
          <input
            type="text"
            placeholder="Buscar por N° Informe, Inspector o Tipo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{
              flex: 1,
              border: "none",
              background: "transparent",
              color: "var(--text-primary)",
              fontSize: 14,
              outline: "none",
            }}
          />
        </div>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              textAlign: "left",
            }}
          >
            <thead>
              <tr
                style={{
                  background: "var(--bg-elevated)",
                  borderBottom: "1px solid var(--border-default)",
                }}
              >
                {[
                  "Proyecto",
                  "N° Informe",
                  "Fecha Visita",
                  "Inspector",
                  "Tipo Visita",
                  "Partidas",
                  "Estado",
                  "Acción",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "12px 16px",
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      padding: 32,
                      textAlign: "center",
                      color: "var(--text-muted)",
                      fontSize: 13,
                    }}
                  >
                    No hay informes registrados.
                  </td>
                </tr>
              ) : (
                filtrados.map((it) => {
                  let badgeBg = "";
                  let badgeColor = "";
                  let Icon = CheckCircle2;

                  if (it.estado === "Conforme") {
                    badgeBg = "rgba(22, 163, 74, 0.1)";
                    badgeColor = "var(--status-success)";
                    Icon = CheckCircle2;
                  } else if (it.estado === "Con Observaciones") {
                    badgeBg = "rgba(234, 179, 8, 0.1)";
                    badgeColor = "var(--status-warning)";
                    Icon = AlertTriangle;
                  } else {
                    badgeBg = "rgba(220, 38, 38, 0.1)";
                    badgeColor = "var(--status-error)";
                    Icon = XCircle;
                  }

                  return (
                    <tr
                      key={it.id}
                      style={{ borderBottom: "1px solid var(--border-subtle)" }}
                    >
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: 13,
                          color: "var(--text-primary)",
                          fontWeight: 700,
                        }}
                      >
                        {it.proyectoNombre || "—"}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: 13,
                          color: "var(--text-primary)",
                          fontWeight: 600,
                        }}
                      >
                        {it.numeroInforme}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: 13,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {it.fechaVisita.split("-").reverse().join("/")}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: 13,
                          color: "var(--text-primary)",
                        }}
                      >
                        {it.inspector}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: 13,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {it.tipoVisita}
                      </td>
                      <td
                        style={{
                          padding: "12px 16px",
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          maxWidth: 200,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {it.partidasInspeccionadas}
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            padding: "4px 8px",
                            background: badgeBg,
                            color: badgeColor,
                            fontSize: 11,
                            borderRadius: 4,
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                          }}
                        >
                          <Icon size={12} /> {it.estado}
                        </span>
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <button
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            padding: "6px 10px",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            color: "var(--text-primary)",
                            borderRadius: 6,
                            fontSize: 12,
                            fontWeight: 500,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          <Download size={14} /> Exportar PDF
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Nuevo Informe */}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {modalOpen && (
              <div
                style={{
                  position: "fixed",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  zIndex: 9999,
                }}
              >
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setModalOpen(false)}
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(0,0,0,0.6)",
                    backdropFilter: "blur(2px)",
                  }}
                />
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  style={{
                    position: "relative",
                    width: 550,
                    maxWidth: "90vw",
                    background: "var(--bg-surface)",
                    borderRadius: 12,
                    padding: 24,
                    boxShadow: "0 10px 40px rgba(0,0,0,0.3)",
                  }}
                >
                  <h2
                    style={{
                      margin: "0 0 20px 0",
                      fontSize: 18,
                      color: "var(--text-primary)",
                    }}
                  >
                    Nuevo Informe ITO
                  </h2>
                  <form
                    onSubmit={handleCreate}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 16,
                    }}
                  >
                    <div>
                      <label style={labelStyle}>Proyecto</label>
                      <select
                        required
                        style={inputStyle}
                        value={form.proyectoId}
                        onChange={(e) => {
                          const p = proyectos.find((x) => x.id === e.target.value);
                          setForm({
                            ...form,
                            proyectoId: e.target.value,
                            proyectoNombre: p?.nombre ?? "",
                          });
                        }}
                      >
                        <option value="">Selecciona un proyecto…</option>
                        {proyectos.map((p) => (
                          <option key={p.id} value={p.id}>{p.nombre}</option>
                        ))}
                      </select>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 16,
                      }}
                    >
                      <div>
                        <label style={labelStyle}>N° de Informe</label>
                        <input
                          required
                          placeholder="Ej: ITO-001"
                          style={inputStyle}
                          value={form.numeroInforme}
                          onChange={(e) =>
                            setForm({ ...form, numeroInforme: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Fecha de Visita</label>
                        <input
                          required
                          type="date"
                          style={inputStyle}
                          value={form.fechaVisita}
                          onChange={(e) =>
                            setForm({ ...form, fechaVisita: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 16,
                      }}
                    >
                      <div>
                        <label style={labelStyle}>
                          Inspector (Nombre Completo)
                        </label>
                        <input
                          required
                          style={inputStyle}
                          value={form.inspector}
                          onChange={(e) =>
                            setForm({ ...form, inspector: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label style={labelStyle}>Tipo de Visita</label>
                        <select
                          required
                          style={inputStyle}
                          value={form.tipoVisita}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              tipoVisita: e.target.value as any,
                            })
                          }
                        >
                          <option value="Rutinaria">Rutinaria</option>
                          <option value="Urgente">Urgente</option>
                          <option value="Final">Final</option>
                          <option value="Administrativa">Administrativa</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>Partidas Inspeccionadas</label>
                      <textarea
                        required
                        placeholder="Ej: Hormigonado de losa piso 2, enfierradura columnas..."
                        style={{ ...inputStyle, resize: "vertical" }}
                        rows={3}
                        value={form.partidasInspeccionadas}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            partidasInspeccionadas: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Observaciones Generales</label>
                      <textarea
                        required
                        placeholder="Detalle los hallazgos o instrucciones..."
                        style={{ ...inputStyle, resize: "vertical" }}
                        rows={3}
                        value={form.observaciones}
                        onChange={(e) =>
                          setForm({ ...form, observaciones: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Estado de Inspección</label>
                      <select
                        required
                        style={{ ...inputStyle, fontWeight: 600 }}
                        value={form.estado}
                        onChange={(e) =>
                          setForm({ ...form, estado: e.target.value as any })
                        }
                      >
                        <option value="Conforme">✅ Conforme</option>
                        <option value="Con Observaciones">
                          ⚠️ Con Observaciones
                        </option>
                        <option value="No Conforme">❌ No Conforme</option>
                      </select>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: 12,
                        marginTop: 8,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setModalOpen(false)}
                        style={{
                          padding: "8px 16px",
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-secondary)",
                          borderRadius: 6,
                          cursor: "pointer",
                          fontSize: 13,
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        style={{
                          padding: "8px 16px",
                          background: "var(--primary)",
                          border: "none",
                          color: "#fff",
                          borderRadius: 6,
                          cursor: isSubmitting ? "not-allowed" : "pointer",
                          fontSize: 13,
                          fontWeight: 600,
                        }}
                      >
                        {isSubmitting ? "Registrando..." : "Registrar Informe"}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
