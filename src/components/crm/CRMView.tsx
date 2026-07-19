"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { OportunidadComercial, EtapaPipeline } from "@/types/crm";
import {
  Plus,
  Briefcase,
  DollarSign,
  Calendar,
  TrendingUp,
  Building2,
  Loader2,
  X,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast, Toaster } from "sonner";

const COLUMNAS: { id: EtapaPipeline; title: string; accent: string }[] = [
  { id: "lead", title: "Leads", accent: "var(--text-muted)" },
  { id: "contacto", title: "Contacto Inicial", accent: "var(--primary)" },
  {
    id: "presupuesto_enviado",
    title: "Presupuesto Enviado",
    accent: "#F59E0B",
  },
  { id: "negociacion", title: "Negociación", accent: "#8B5CF6" },
  { id: "contrato_firmado", title: "Ganado / Contrato", accent: "#10B981" },
  { id: "perdido", title: "Perdido", accent: "#EF4444" },
];

const sty = {
  page: { display: "flex", flexDirection: "column" as const, height: "100%" },
  header: {
    padding: "1.25rem 1.5rem",
    borderBottom: "1px solid var(--border-subtle)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "1rem",
    flexShrink: 0,
    background: "var(--bg-surface)",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.625rem",
    color: "var(--text-primary)",
    fontSize: "1.25rem",
    fontWeight: 700,
  },
  subtitle: {
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    marginTop: "0.25rem",
  },
  board: {
    flex: 1,
    overflowX: "auto" as const,
    overflowY: "hidden" as const,
    padding: "1.25rem",
  },
  boardInner: {
    display: "flex",
    gap: "1rem",
    height: "100%",
    minWidth: "max-content",
  },
  col: {
    width: 300,
    display: "flex",
    flexDirection: "column" as const,
    height: "100%",
  },
  colHead: {
    padding: "0.625rem 0.875rem",
    borderRadius: "0.625rem 0.625rem 0 0",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  colBody: {
    flex: 1,
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderTop: "none",
    borderRadius: "0 0 0.625rem 0.625rem",
    padding: "0.625rem",
    overflowY: "auto" as const,
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.625rem",
  },
  card: {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.5rem",
    padding: "0.875rem",
    cursor: "pointer",
    transition: "border-color 0.15s",
  },
  cardGanado: {
    background: "rgba(16,185,129,0.05)",
    border: "1px solid rgba(16,185,129,0.3)",
    borderRadius: "0.5rem",
    padding: "0.875rem",
  },
  cardPerdido: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.5rem",
    padding: "0.875rem",
    opacity: 0.65,
  },
  empty: {
    flex: 1,
    border: "2px dashed var(--border-subtle)",
    borderRadius: "0.5rem",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: "var(--text-muted)",
    fontSize: "0.75rem",
  },
  count: {
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "9999px",
    padding: "0.1rem 0.5rem",
    fontSize: "0.7rem",
    fontWeight: 700,
  },
  tag: {
    fontSize: "0.65rem",
    padding: "0.15rem 0.4rem",
    borderRadius: "9999px",
    fontWeight: 700,
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    color: "var(--text-muted)",
  },
  mono: { fontFamily: "var(--font-mono, monospace)", fontSize: "0.75rem" },
  amtRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    background: "var(--bg-base)",
    borderRadius: "0.375rem",
    padding: "0.375rem 0.625rem",
    marginTop: "0.5rem",
    marginBottom: "0.5rem",
  },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: "0.375rem",
    borderTop: "1px solid var(--border-subtle)",
    paddingTop: "0.5rem",
    marginTop: "0.25rem",
  },
  select: {
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    color: "var(--text-primary)",
    fontSize: "0.7rem",
    borderRadius: "0.375rem",
    padding: "0.25rem 0.4rem",
    outline: "none",
    flex: 1,
    cursor: "pointer",
  },
  primaryBtn: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    background: "var(--primary)",
    color: "#fff",
    padding: "0.5rem 1rem",
    borderRadius: "0.5rem",
    fontWeight: 600,
    fontSize: "0.875rem",
    border: "none",
    cursor: "pointer",
  },
  modal: {
    position: "fixed" as const,
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  },
  modalBox: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    padding: "1.5rem",
    width: "min(540px, 90vw)",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1rem",
  },
  modalTitle: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "var(--text-primary)",
    fontWeight: 700,
    fontSize: "1rem",
  },
  label: {
    color: "var(--text-secondary)",
    fontSize: "0.75rem",
    fontWeight: 600,
    display: "block",
    marginBottom: "0.25rem",
  },
  input: {
    width: "100%",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.75rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
    boxSizing: "border-box" as const,
  },
  formGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" },
  totalVal: {
    fontSize: "0.7rem",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    color: "var(--text-muted)",
  },
};

interface NuevaOpForm {
  clienteRazonSocial: string;
  rutCliente: string;
  nombreProyecto: string;
  descripcion: string;
  montoEstimadoNeto: string;
  probabilidadExito: string;
  etapaActual: EtapaPipeline;
  fechaEstimadaCierre: string;
}

const emptyForm = (): NuevaOpForm => ({
  clienteRazonSocial: "",
  rutCliente: "",
  nombreProyecto: "",
  descripcion: "",
  montoEstimadoNeto: "",
  probabilidadExito: "50",
  etapaActual: "lead",
  fechaEstimadaCierre: "",
});

const formatCLP = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

function TarjetaOportunidad({
  op,
  onMover,
}: {
  op: OportunidadComercial;
  onMover: (e: EtapaPipeline) => void;
}) {
  const isGanada = op.etapaActual === "contrato_firmado";
  const isPerdida = op.etapaActual === "perdido";
  const cardStyle = isGanada
    ? sty.cardGanado
    : isPerdida
      ? sty.cardPerdido
      : sty.card;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      style={cardStyle}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "0.5rem",
          marginBottom: "0.25rem",
        }}
      >
        <h3
          style={{
            fontWeight: 600,
            fontSize: "0.8rem",
            color: "var(--text-primary)",
            lineHeight: 1.35,
            flex: 1,
          }}
        >
          {op.nombreProyecto}
        </h3>
        <span
          style={{
            ...sty.mono,
            fontSize: "0.7rem",
            color: op.probabilidadExito > 60 ? "#10B981" : "#F59E0B",
            fontWeight: 700,
            whiteSpace: "nowrap" as const,
          }}
        >
          {op.probabilidadExito}%
        </span>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.375rem",
          color: "var(--text-muted)",
          fontSize: "0.7rem",
          marginBottom: "0.5rem",
        }}
      >
        <Building2 size={11} />
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap" as const,
          }}
        >
          {op.clienteRazonSocial}
        </span>
      </div>

      <div style={sty.amtRow}>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.25rem",
            ...sty.mono,
            color: "var(--primary)",
            fontWeight: 700,
          }}
        >
          <DollarSign size={12} />
          {op.montoEstimadoNeto.toLocaleString("es-CL")}
        </span>
        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.25rem",
            color: "var(--text-muted)",
            fontSize: "0.7rem",
          }}
        >
          <Calendar size={11} />
          {new Date(op.fechaEstimadaCierre).toLocaleDateString("es-CL", {
            month: "short",
            year: "2-digit",
          })}
        </span>
      </div>

      <div style={sty.actions}>
        <span style={{ ...sty.totalVal, marginRight: "auto" }}>Mover a:</span>
        <select
          style={sty.select}
          value={op.etapaActual}
          onChange={(e) => onMover(e.target.value as EtapaPipeline)}
        >
          {COLUMNAS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <ChevronRight
          size={14}
          style={{ color: "var(--text-muted)", flexShrink: 0 }}
        />
      </div>
    </motion.div>
  );
}

export default function CRMView() {
  const { sesion } = useAuth();
  const [oportunidades, setOportunidades] = useState<OportunidadComercial[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<NuevaOpForm>(emptyForm());
  const [saving, setSaving] = useState(false);

  const orgId = sesion?.organizationId || "demo-org";

  async function loadData() {
    try {
      const data = await CRMRepository.getOportunidades(orgId);
      setOportunidades(data);
    } catch (error: unknown) {
      console.error(error);
      toast.error("Error cargando pipeline comercial");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId]);

  const moverOportunidad = useCallback(
    async (opId: string, nuevaEtapa: EtapaPipeline) => {
      const op = oportunidades.find((o) => o.id === opId);
      if (!op) return;

      const opActualizada: OportunidadComercial = {
        ...op,
        etapaActual: nuevaEtapa,
        actualizadoEn: Date.now(),
      };

      setOportunidades((prev) =>
        prev.map((o) => (o.id === opId ? opActualizada : o)),
      );

      try {
        await CRMRepository.saveOportunidad(orgId, opActualizada);
        if (nuevaEtapa === "contrato_firmado") {
          toast.success(
            "¡Oportunidad Ganada! El proyecto está listo para ser creado.",
          );
        } else {
          const col = COLUMNAS.find((c) => c.id === nuevaEtapa);
          toast.success(`Movido a ${col?.title ?? nuevaEtapa}`);
        }
      } catch (error: unknown) {
        console.error(error);
        toast.error("Error al mover la oportunidad");
        void loadData();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    },
    [oportunidades, orgId],
  );

  const handleSubmit = async () => {
    if (
      !form.clienteRazonSocial ||
      !form.nombreProyecto ||
      !form.montoEstimadoNeto
    )
      return;
    setSaving(true);
    try {
      const id = crypto.randomUUID();
      const op: OportunidadComercial = {
        id,
        organizationId: orgId,
        clienteRazonSocial: form.clienteRazonSocial,
        rutCliente: form.rutCliente,
        nombreProyecto: form.nombreProyecto,
        descripcion: form.descripcion || undefined,
        montoEstimadoNeto:
          parseFloat(form.montoEstimadoNeto.replace(/\./g, "")) || 0,
        probabilidadExito: parseInt(form.probabilidadExito) || 50,
        etapaActual: form.etapaActual,
        fechaEstimadaCierre: form.fechaEstimadaCierre,
        creadoEn: Date.now(),
        actualizadoEn: Date.now(),
      };
      await CRMRepository.saveOportunidad(orgId, op);
      toast.success("Oportunidad creada exitosamente");
      setShowModal(false);
      setForm(emptyForm());
      void loadData();
    } catch (error: unknown) {
      console.error(error);
      toast.error("Error al crear la oportunidad");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          height: "50vh",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Loader2
          size={32}
          className="animate-spin"
          style={{ color: "var(--text-muted)" }}
        />
      </div>
    );
  }

  const totalPipeline = oportunidades
    .filter((o) => o.etapaActual !== "perdido")
    .reduce((s, o) => s + o.montoEstimadoNeto, 0);

  return (
    <div style={sty.page}>
      <Toaster position="bottom-right" />
      {/* Header */}
      <div style={sty.header}>
        <div>
          <div style={sty.titleRow}>
            <Briefcase size={22} style={{ color: "var(--primary)" }} />
            <span>Pipeline Comercial</span>
          </div>
          <p style={sty.subtitle}>
            Gestión de prospectos, licitaciones y contratos — ObraPro Chile
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          {totalPipeline > 0 && (
            <div style={{ textAlign: "right" as const }}>
              <div style={{ ...sty.totalVal }}>Pipeline Total</div>
              <div
                style={{
                  fontFamily: "var(--font-mono, monospace)",
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  fontSize: "1rem",
                }}
              >
                {formatCLP(totalPipeline)}
              </div>
            </div>
          )}
          <button onClick={() => setShowModal(true)} style={sty.primaryBtn}>
            <Plus size={16} /> Nueva Oportunidad
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      <div style={sty.board}>
        <div style={sty.boardInner}>
          {COLUMNAS.map((col) => {
            const ops = oportunidades.filter((o) => o.etapaActual === col.id);
            const totalMonto = ops.reduce((s, o) => s + o.montoEstimadoNeto, 0);

            return (
              <div key={col.id} style={sty.col}>
                <div
                  style={{
                    ...sty.colHead,
                    borderTop: `3px solid ${col.accent}`,
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                    borderTopColor: col.accent,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: col.accent,
                      }}
                    />
                    <span
                      style={{
                        fontWeight: 600,
                        fontSize: "0.8rem",
                        color: "var(--text-primary)",
                      }}
                    >
                      {col.title}
                    </span>
                  </div>
                  <span
                    style={{ ...sty.count, color: "var(--text-secondary)" }}
                  >
                    {ops.length}
                  </span>
                </div>

                <div style={sty.colBody}>
                  {totalMonto > 0 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.65rem",
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-mono, monospace)",
                        padding: "0 0.25rem 0.375rem",
                        borderBottom: "1px solid var(--border-subtle)",
                        marginBottom: "0.125rem",
                      }}
                    >
                      <span>Pipeline:</span>
                      <span style={{ color: col.accent, fontWeight: 700 }}>
                        {formatCLP(totalMonto)}
                      </span>
                    </div>
                  )}

                  <AnimatePresence>
                    {ops.map((op) => (
                      <TarjetaOportunidad
                        key={op.id}
                        op={op}
                        onMover={(e) => void moverOportunidad(op.id, e)}
                      />
                    ))}
                  </AnimatePresence>

                  {ops.length === 0 && <div style={sty.empty}>Vacío</div>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Nueva Oportunidad */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={sty.modal}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowModal(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              style={sty.modalBox}
            >
              <div style={sty.modalTitle}>
                <span>Nueva Oportunidad Comercial</span>
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={sty.formGrid}>
                <div style={{ gridColumn: "span 2" }}>
                  <label style={sty.label}>Nombre del Proyecto</label>
                  <input
                    value={form.nombreProyecto}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, nombreProyecto: e.target.value }))
                    }
                    placeholder="Edificio Vista Andina — 12 Pisos"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label style={sty.label}>Cliente (Razón Social)</label>
                  <input
                    value={form.clienteRazonSocial}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        clienteRazonSocial: e.target.value,
                      }))
                    }
                    placeholder="Constructora Horizon SpA"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label style={sty.label}>RUT Cliente</label>
                  <input
                    value={form.rutCliente}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, rutCliente: e.target.value }))
                    }
                    placeholder="76.123.456-9"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label style={sty.label}>Monto Estimado Neto (CLP)</label>
                  <input
                    type="number"
                    value={form.montoEstimadoNeto}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        montoEstimadoNeto: e.target.value,
                      }))
                    }
                    placeholder="1250000000"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label style={sty.label}>Probabilidad de Éxito (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.probabilidadExito}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        probabilidadExito: e.target.value,
                      }))
                    }
                    style={sty.input}
                  />
                </div>
                <div>
                  <label style={sty.label}>Etapa Inicial</label>
                  <select
                    value={form.etapaActual}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        etapaActual: e.target.value as EtapaPipeline,
                      }))
                    }
                    style={sty.input}
                  >
                    {COLUMNAS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={sty.label}>Fecha Estimada de Cierre</label>
                  <input
                    type="date"
                    value={form.fechaEstimadaCierre}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        fechaEstimadaCierre: e.target.value,
                      }))
                    }
                    style={sty.input}
                  />
                </div>
                <div style={{ gridColumn: "span 2" }}>
                  <label style={sty.label}>Descripción (opcional)</label>
                  <input
                    value={form.descripcion}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, descripcion: e.target.value }))
                    }
                    placeholder="Detalles adicionales..."
                    style={sty.input}
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.75rem",
                }}
              >
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  Cancelar
                </button>
                <button
                  onClick={() => void handleSubmit()}
                  disabled={
                    saving ||
                    !form.clienteRazonSocial ||
                    !form.nombreProyecto ||
                    !form.montoEstimadoNeto
                  }
                  style={{
                    ...sty.primaryBtn,
                    opacity:
                      saving ||
                      !form.clienteRazonSocial ||
                      !form.nombreProyecto ||
                      !form.montoEstimadoNeto
                        ? 0.5
                        : 1,
                  }}
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Plus size={16} />
                  )}
                  Crear Oportunidad
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
