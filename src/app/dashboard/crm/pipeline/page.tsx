"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { OportunidadComercial, EtapaPipeline } from "@/types/crm";
import { Plus, GripVertical, Building, DollarSign, Calendar, Target, X, TrendingUp } from "lucide-react";

const ETAPAS: EtapaPipeline[] = [
  "lead",
  "contacto",
  "presupuesto_enviado",
  "negociacion",
  "contrato_firmado",
  "perdido",
];

const ETAPA_META: Record<EtapaPipeline, { label: string; color: string; bg: string }> = {
  lead:                { label: "Lead Inicial",        color: "#3B82F6", bg: "rgba(59,130,246,0.08)"  },
  contacto:            { label: "Contacto",            color: "#FF6B2B", bg: "rgba(255,107,43,0.08)"  },
  presupuesto_enviado: { label: "Presupuesto Enviado", color: "#F59E0B", bg: "rgba(245,158,11,0.08)"  },
  negociacion:         { label: "Negociación",         color: "#8B5CF6", bg: "rgba(139,92,246,0.08)"  },
  contrato_firmado:    { label: "Contrato Firmado",    color: "#10B981", bg: "rgba(16,185,129,0.08)"  },
  perdido:             { label: "Perdido",             color: "#EF4444", bg: "rgba(239,68,68,0.08)"   },
};

interface FormState {
  nombreProyecto: string;
  clienteRazonSocial: string;
  rutCliente: string;
  descripcion: string;
  montoEstimadoNeto: string;
  probabilidadExito: string;
  etapaActual: EtapaPipeline;
  fechaEstimadaCierre: string;
}

const emptyForm = (): FormState => ({
  nombreProyecto: "",
  clienteRazonSocial: "",
  rutCliente: "",
  descripcion: "",
  montoEstimadoNeto: "",
  probabilidadExito: "50",
  etapaActual: "lead",
  fechaEstimadaCierre: "",
});

const inputSty: React.CSSProperties = {
  width: "100%", padding: "8px 12px", background: "var(--bg-base)",
  border: "1px solid var(--border-default)", borderRadius: "6px",
  color: "var(--text-primary)", fontSize: "13px", outline: "none", boxSizing: "border-box",
};

const labelSty: React.CSSProperties = {
  display: "block", marginBottom: "6px", fontSize: "11px", fontWeight: 600,
  color: "var(--text-secondary)", textTransform: "uppercase", letterSpacing: "0.05em",
};

const formatCLP = (val: number) =>
  val.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

export default function CRMPipelinePage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<OportunidadComercial[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<FormState>(emptyForm());
  const [dragOver, setDragOver] = useState<EtapaPipeline | null>(null);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }

    const fetchData = async () => {
      try {
        const data = await CRMRepository.getOportunidades(sesion.organizationId);
        setItems(data);
      } catch (error: unknown) {
        console.error("Error cargando pipeline", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const now = Date.now();
      const nueva: OportunidadComercial = {
        id: crypto.randomUUID(),
        organizationId: sesion.organizationId,
        nombreProyecto: formData.nombreProyecto,
        clienteRazonSocial: formData.clienteRazonSocial,
        rutCliente: formData.rutCliente,
        descripcion: formData.descripcion || undefined,
        montoEstimadoNeto: Number(formData.montoEstimadoNeto),
        probabilidadExito: Number(formData.probabilidadExito),
        etapaActual: formData.etapaActual,
        fechaEstimadaCierre: formData.fechaEstimadaCierre,
        creadoEn: now,
        actualizadoEn: now,
      };
      await CRMRepository.saveOportunidad(sesion.organizationId, nueva);
      setItems(prev => [...prev, nueva]);
      setShowForm(false);
      setFormData(emptyForm());
    } catch (error: unknown) {
      console.error("Error guardando oportunidad", error);
    } finally {
      setSaving(false);
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, id: string) => {
    e.dataTransfer.setData("opId", id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, etapa: EtapaPipeline) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOver(etapa);
  };

  const handleDragLeave = () => setDragOver(null);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>, nuevaEtapa: EtapaPipeline) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("opId");
    if (!id || !sesion?.organizationId) return;
    const current = items.find(it => it.id === id);
    if (!current || current.etapaActual === nuevaEtapa) return;

    const updated: OportunidadComercial = { ...current, etapaActual: nuevaEtapa, actualizadoEn: Date.now() };
    setItems(prev => prev.map(it => it.id === id ? updated : it));

    try {
      await CRMRepository.saveOportunidad(sesion.organizationId, updated);
    } catch (error: unknown) {
      console.error("Error moviendo oportunidad", error);
      setItems(prev => prev.map(it => it.id === id ? current : it));
    }
  };

  if (loading) {
    return (
      <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando pipeline...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Pipeline Comercial
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px" }}>
            Gestión de prospectos y licitaciones con Drag &amp; Drop — ObraPro Chile
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={() => setShowForm(true)}
          style={{
            display: "flex", alignItems: "center", gap: "8px", background: "var(--primary)",
            color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px",
            fontSize: "13px", fontWeight: 600, cursor: "pointer",
          }}
        >
          <Plus size={16} />
          Nueva Oportunidad
        </motion.button>
      </div>

      {/* Form modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            style={{
              background: "var(--bg-surface)", border: "1px solid var(--border-default)",
              borderRadius: "12px", padding: "24px", marginBottom: "24px", position: "relative",
            }}
          >
            <button
              onClick={() => { setShowForm(false); setFormData(emptyForm()); }}
              style={{ position: "absolute", top: "16px", right: "16px", background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)" }}
            >
              <X size={18} />
            </button>

            <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 20px 0" }}>
              Registrar Oportunidad Comercial
            </h2>

            <form onSubmit={handleSave}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "16px", marginBottom: "16px" }}>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelSty}>Nombre del Proyecto / Licitación</label>
                  <input type="text" name="nombreProyecto" value={formData.nombreProyecto} onChange={handleChange} style={inputSty} required placeholder="ej. Construcción Galpón Industrial Las Condes" />
                </div>
                <div>
                  <label style={labelSty}>Razón Social Cliente</label>
                  <input type="text" name="clienteRazonSocial" value={formData.clienteRazonSocial} onChange={handleChange} style={inputSty} required />
                </div>
                <div>
                  <label style={labelSty}>RUT Cliente</label>
                  <input type="text" name="rutCliente" value={formData.rutCliente} onChange={handleChange} style={inputSty} required placeholder="ej. 76.123.456-7" />
                </div>
                <div>
                  <label style={labelSty}>Monto Estimado Neto (CLP)</label>
                  <input type="number" name="montoEstimadoNeto" value={formData.montoEstimadoNeto} onChange={handleChange} style={inputSty} required min="0" />
                </div>
                <div>
                  <label style={labelSty}>Probabilidad Éxito (%)</label>
                  <input type="number" name="probabilidadExito" value={formData.probabilidadExito} onChange={handleChange} style={inputSty} required min="0" max="100" />
                </div>
                <div>
                  <label style={labelSty}>Etapa Inicial</label>
                  <select name="etapaActual" value={formData.etapaActual} onChange={handleChange} style={inputSty}>
                    {ETAPAS.map(e => (
                      <option key={e} value={e}>{ETAPA_META[e].label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={labelSty}>Fecha Estimada Cierre</label>
                  <input type="date" name="fechaEstimadaCierre" value={formData.fechaEstimadaCierre} onChange={handleChange} style={inputSty} required />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelSty}>Descripción (opcional)</label>
                  <textarea name="descripcion" value={formData.descripcion} onChange={handleChange} style={{ ...inputSty, resize: "vertical", minHeight: "56px" }} />
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
                <button type="button" onClick={() => { setShowForm(false); setFormData(emptyForm()); }} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>
                  Cancelar
                </button>
                <button type="submit" disabled={saving} style={{ background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                  {saving ? "Guardando..." : "Guardar Oportunidad"}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kanban board */}
      <div style={{ display: "flex", gap: "14px", overflowX: "auto", paddingBottom: "16px", alignItems: "flex-start", minHeight: "60vh" }}>
        {ETAPAS.map((etapa) => {
          const meta = ETAPA_META[etapa];
          const colItems = items.filter(it => it.etapaActual === etapa);
          const totalValor = colItems.reduce((acc, it) => acc + it.montoEstimadoNeto, 0);
          const isOver = dragOver === etapa;

          return (
            <div
              key={etapa}
              onDragOver={(e) => handleDragOver(e, etapa)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, etapa)}
              style={{
                flex: "0 0 272px",
                background: isOver ? meta.bg : "var(--bg-surface)",
                border: `1px solid ${isOver ? meta.color : "var(--border-subtle)"}`,
                borderRadius: "8px",
                padding: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                transition: "border-color 0.15s, background 0.15s",
              }}
            >
              {/* Column header */}
              <div style={{ paddingBottom: "8px", borderBottom: `2px solid ${meta.color}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <h3 style={{ fontSize: "11px", fontWeight: 700, color: meta.color, margin: 0, textTransform: "uppercase", letterSpacing: "0.06em" }}>
                    {meta.label}
                  </h3>
                  <span style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.color}40`, borderRadius: "10px", padding: "1px 7px", fontSize: "10px", fontWeight: 700 }}>
                    {colItems.length}
                  </span>
                </div>
                {totalValor > 0 && (
                  <span style={{ fontSize: "10px", color: "var(--text-secondary)", fontWeight: 500 }}>
                    {formatCLP(totalValor)}
                  </span>
                )}
              </div>

              {/* Cards */}
              <div style={{ display: "flex", flexDirection: "column", gap: "8px", minHeight: "120px" }}>
                <AnimatePresence>
                  {colItems.map(item => (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.94 }}
                      draggable
                      onDragStart={(e) => handleDragStart(e as unknown as React.DragEvent<HTMLDivElement>, item.id)}
                      style={{
                        background: "var(--bg-base)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: "6px",
                        padding: "12px",
                        cursor: "grab",
                        position: "relative",
                        userSelect: "none",
                      }}
                      whileHover={{ boxShadow: "0 4px 12px rgba(0,0,0,0.07)" }}
                    >
                      <GripVertical size={13} color="var(--text-muted)" style={{ position: "absolute", right: "8px", top: "10px" }} />

                      <h4 style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 8px 0", paddingRight: "20px", lineHeight: 1.3 }}>
                        {item.nombreProyecto}
                      </h4>

                      <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--text-secondary)" }}>
                          <Building size={11} color="var(--primary)" />
                          <span>{item.clienteRazonSocial}</span>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: "var(--text-secondary)" }}>
                          <DollarSign size={11} color="#10B981" />
                          <strong style={{ color: "var(--text-primary)", fontFamily: "monospace" }}>{formatCLP(item.montoEstimadoNeto)}</strong>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "4px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", color: "var(--text-muted)" }}>
                            <Calendar size={10} />
                            {new Date(item.fechaEstimadaCierre).toLocaleDateString("es-CL")}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: "3px", fontSize: "10px", fontWeight: 700, padding: "2px 6px", background: "rgba(255,107,43,0.1)", color: "var(--accent)", borderRadius: "4px" }}>
                            <Target size={9} /> {item.probabilidadExito}%
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {colItems.length === 0 && (
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "80px", border: "1px dashed var(--border-subtle)", borderRadius: "6px", gap: "6px" }}>
                    <TrendingUp size={16} color="var(--text-muted)" />
                    <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>Arrastra aquí</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
