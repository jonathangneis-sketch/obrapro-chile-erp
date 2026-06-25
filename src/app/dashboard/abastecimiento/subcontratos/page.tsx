"use client";

import React, { useEffect, useState, FormEvent } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { collection, query, where, getDocs, updateDoc, doc, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { subcontratoToCxp } from "@/lib/domain/integraciones/ocToCxp";

interface Subcontrato {
  id: string;
  organizationId: string;
  empresa: string;
  rut: string;
  especialidad: "Eléctrico" | "Sanitario" | "Hormigón" | "Estructura Metálica" | "Terminaciones" | "Ascensores" | "Climatización" | "Otro";
  representante: string;
  telefono: string;
  montoContrato: number;
  fechaInicio: string;
  fechaTermino: string;
  avance: number;
  estado: "Vigente" | "Pausado" | "Finalizado" | "Rescindido";
}

interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: "1.5rem", backgroundColor: "var(--bg-surface)", color: "var(--status-error)", borderRadius: "0.375rem", border: "1px solid var(--status-error)" }}>
          <h2 style={{ fontWeight: "bold", fontSize: "1.125rem" }}>Error en el módulo</h2>
          <p style={{ fontSize: "0.875rem" }}>{this.state.error?.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const formatCLP = (amount: number) => {
  return new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" }).format(amount);
};

const getBadgeColor = (estado: string) => {
  switch (estado) {
    case "Vigente": return "var(--status-success)";
    case "Pausado": return "var(--status-warning)";
    case "Finalizado": return "var(--primary)";
    case "Rescindido": return "var(--status-error)";
    default: return "var(--bg-elevated)";
  }
};

const AvanceEditor = ({ id, initialAvance, onUpdate }: { id: string, initialAvance: number, onUpdate: (id: string, newVal: number) => void }) => {
  const [val, setVal] = useState(initialAvance);
  
  useEffect(() => {
    setVal(initialAvance);
  }, [initialAvance]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <input 
          type="range" 
          min="0" 
          max="100" 
          value={val}
          onChange={(e) => setVal(parseInt(e.target.value))}
          onPointerUp={() => { if (val !== initialAvance) onUpdate(id, val); }}
          style={{ width: "80px", accentColor: "var(--primary)", cursor: "pointer" }}
        />
        <span style={{ fontSize: "0.875rem", color: "var(--text-secondary)", minWidth: "35px" }}>{val}%</span>
      </div>
      <div style={{ height: "6px", backgroundColor: "var(--bg-elevated)", borderRadius: "3px", width: "100%", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${val}%`, backgroundColor: "var(--primary)", transition: "width 0.2s ease" }} />
      </div>
    </div>
  );
};

function SubcontratosModule() {
  const { sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cxpCreandoId, setCxpCreandoId] = useState<string | null>(null);
  const [cxpOkId, setCxpOkId] = useState<string | null>(null);

  // Form states
  const [empresa, setEmpresa] = useState("");
  const [rut, setRut] = useState("");
  const [especialidad, setEspecialidad] = useState<Subcontrato["especialidad"]>("Eléctrico");
  const [representante, setRepresentante] = useState("");
  const [telefono, setTelefono] = useState("");
  const [montoContrato, setMontoContrato] = useState("");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaTermino, setFechaTermino] = useState("");
  const [avance, setAvance] = useState("0");
  const [estado, setEstado] = useState<Subcontrato["estado"]>("Vigente");

  const loadData = async () => {
    if (!sesion?.organizationId) return;
    try {
      setLoading(true);
      const q = query(collection(db, "subcontratos"), where("organizationId", "==", sesion.organizationId));
      const snap = await getDocs(q);
      const data: Subcontrato[] = [];
      snap.forEach(doc => {
        data.push({ id: doc.id, ...doc.data() } as Subcontrato);
      });
      setSubcontratos(data);
    } catch (error) {
      toast.error("Error al cargar subcontratos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [sesion?.organizationId]);

  const handleUpdateAvance = async (id: string, newVal: number) => {
    try {
      const docRef = doc(db, "subcontratos", id);
      await updateDoc(docRef, { avance: newVal });
      setSubcontratos(prev => prev.map(s => s.id === id ? { ...s, avance: newVal } : s));
      toast.success("Avance actualizado");
    } catch (error) {
      toast.error("Error al actualizar avance");
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    try {
      const nuevoSubcontrato = {
        organizationId: sesion.organizationId,
        empresa,
        rut,
        especialidad,
        representante,
        telefono,
        montoContrato: Number(montoContrato),
        fechaInicio,
        fechaTermino,
        avance: Number(avance),
        estado
      };

      await addDoc(collection(db, "subcontratos"), nuevoSubcontrato);
      toast.success("Subcontrato creado exitosamente");
      setIsModalOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error("Error al crear subcontrato");
    }
  };

  const handleGenerarCxp = async (s: Subcontrato) => {
    if (!sesion?.organizationId) return;
    setCxpCreandoId(s.id);
    try {
      await subcontratoToCxp({ ...s, montoContrato: s.montoContrato, organizationId: sesion.organizationId });
      setCxpOkId(s.id);
      toast.success(`CxP registrada para ${s.empresa}`);
      setTimeout(() => setCxpOkId(null), 2500);
    } catch {
      toast.error("Error al generar CxP");
    } finally {
      setCxpCreandoId(null);
    }
  };

  const resetForm = () => {
    setEmpresa("");
    setRut("");
    setEspecialidad("Eléctrico");
    setRepresentante("");
    setTelefono("");
    setMontoContrato("");
    setFechaInicio("");
    setFechaTermino("");
    setAvance("0");
    setEstado("Vigente");
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <div style={{ height: "2rem", backgroundColor: "var(--bg-elevated)", borderRadius: "0.25rem", width: "25%", animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite" }}></div>
        <div style={{ height: "16rem", backgroundColor: "var(--bg-surface)", borderRadius: "0.25rem", border: "1px solid var(--border-default)", animation: "pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite" }}></div>
      </div>
    );
  }

  const kpiTotal = subcontratos.length;
  const kpiMonto = subcontratos.reduce((acc, curr) => acc + curr.montoContrato, 0);
  const kpiActivos = subcontratos.filter(s => s.estado === "Vigente").length;
  const kpiFinalizados = subcontratos.filter(s => s.estado === "Finalizado").length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem", color: "var(--text-primary)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontSize: "1.5rem", fontWeight: "bold", margin: 0 }}>Subcontratos</h1>
        <button 
          onClick={() => setIsModalOpen(true)}
          style={{ 
            backgroundColor: "var(--primary)", 
            color: "#ffffff", 
            border: "none", 
            padding: "0.5rem 1rem", 
            borderRadius: "0.375rem", 
            cursor: "pointer",
            fontWeight: "500"
          }}
        >
          + Nuevo Subcontrato
        </button>
      </div>

      {/* KPI Row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>
        {[
          { label: "Total Subcontratos", value: kpiTotal },
          { label: "Monto Comprometido", value: formatCLP(kpiMonto) },
          { label: "Activos", value: kpiActivos },
          { label: "Finalizados", value: kpiFinalizados },
        ].map((kpi, idx) => (
          <div key={idx} style={{ 
            backgroundColor: "var(--bg-surface)", 
            padding: "1rem", 
            borderRadius: "0.5rem", 
            border: "1px solid var(--border-default)" 
          }}>
            <div style={{ color: "var(--text-secondary)", fontSize: "0.875rem", marginBottom: "0.5rem" }}>{kpi.label}</div>
            <div style={{ fontSize: "1.5rem", fontWeight: "bold" }}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div style={{ 
        backgroundColor: "var(--bg-surface)", 
        borderRadius: "0.5rem", 
        border: "1px solid var(--border-default)", 
        overflowX: "auto" 
      }}>
        <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr style={{ borderBottom: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)" }}>
              {["Empresa", "RUT", "Especialidad", "Monto Contrato", "Avance %", "Estado", "Acciones"].map((h) => (
                <th key={h} style={{ padding: "0.75rem 1rem", fontWeight: "600", color: "var(--text-secondary)", fontSize: "0.875rem" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subcontratos.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: "1rem", textAlign: "center", color: "var(--text-muted)" }}>
                  No hay subcontratos registrados.
                </td>
              </tr>
            ) : (
              subcontratos.map((s) => (
                <tr key={s.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                  <td style={{ padding: "0.75rem 1rem", fontSize: "0.875rem" }}>{s.empresa}</td>
                  <td style={{ padding: "0.75rem 1rem", fontSize: "0.875rem" }}>{s.rut}</td>
                  <td style={{ padding: "0.75rem 1rem", fontSize: "0.875rem" }}>{s.especialidad}</td>
                  <td style={{ padding: "0.75rem 1rem", fontSize: "0.875rem" }}>{formatCLP(s.montoContrato)}</td>
                  <td style={{ padding: "0.75rem 1rem" }}>
                    <AvanceEditor id={s.id} initialAvance={s.avance} onUpdate={handleUpdateAvance} />
                  </td>
                  <td style={{ padding: "0.75rem 1rem", fontSize: "0.875rem" }}>
                    <span style={{
                      backgroundColor: "transparent",
                      color: getBadgeColor(s.estado),
                      border: `1px solid ${getBadgeColor(s.estado)}`,
                      padding: "0.25rem 0.5rem",
                      borderRadius: "9999px",
                      fontSize: "0.75rem",
                      fontWeight: "600"
                    }}>
                      {s.estado}
                    </span>
                  </td>
                  <td style={{ padding: "0.75rem 1rem", fontSize: "0.875rem", display: "flex", gap: 8, alignItems: "center" }}>
                    <button style={{ color: "var(--text-secondary)", background: "transparent", border: "none", cursor: "pointer", textDecoration: "underline" }}>Detalles</button>
                    <button
                      onClick={() => handleGenerarCxp(s)}
                      disabled={cxpCreandoId === s.id || s.estado === "Rescindido"}
                      style={{
                        fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 4, border: "1px solid",
                        cursor: s.estado === "Rescindido" ? "not-allowed" : "pointer",
                        background: cxpOkId === s.id ? "rgba(22,163,74,0.1)" : "transparent",
                        color: cxpOkId === s.id ? "var(--status-success)" : "var(--primary)",
                        borderColor: cxpOkId === s.id ? "var(--status-success)" : "var(--primary)",
                        opacity: s.estado === "Rescindido" ? 0.4 : 1,
                      }}
                    >
                      {cxpOkId === s.id ? "✓ CxP" : "→ CxP"}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal Nuevo Subcontrato */}
      {isModalOpen && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          display: "flex", justifyContent: "center", alignItems: "center",
          zIndex: 50, padding: "1rem"
        }}>
          <div style={{
            backgroundColor: "var(--bg-surface)",
            padding: "1.5rem",
            borderRadius: "0.5rem",
            width: "100%",
            maxWidth: "600px",
            border: "1px solid var(--border-default)",
            maxHeight: "90vh",
            overflowY: "auto"
          }}>
            <h2 style={{ fontSize: "1.25rem", fontWeight: "bold", marginBottom: "1.5rem", color: "var(--text-primary)" }}>
              Nuevo Subcontrato
            </h2>
            <form onSubmit={handleCreate} style={{ display: "grid", gap: "1rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Empresa</label>
                  <input required value={empresa} onChange={e => setEmpresa(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>RUT</label>
                  <input required placeholder="76.123.456-7" value={rut} onChange={e => setRut(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
              </div>
              
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Especialidad</label>
                  <select required value={especialidad} onChange={e => setEspecialidad(e.target.value as any)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }}>
                    <option value="Eléctrico">Eléctrico</option>
                    <option value="Sanitario">Sanitario</option>
                    <option value="Hormigón">Hormigón</option>
                    <option value="Estructura Metálica">Estructura Metálica</option>
                    <option value="Terminaciones">Terminaciones</option>
                    <option value="Ascensores">Ascensores</option>
                    <option value="Climatización">Climatización</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Monto Contrato (CLP)</label>
                  <input required type="number" min="0" value={montoContrato} onChange={e => setMontoContrato(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Representante</label>
                  <input required value={representante} onChange={e => setRepresentante(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Teléfono</label>
                  <input required value={telefono} onChange={e => setTelefono(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Fecha Inicio</label>
                  <input required type="date" value={fechaInicio} onChange={e => setFechaInicio(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Fecha Término</label>
                  <input required type="date" value={fechaTermino} onChange={e => setFechaTermino(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Avance Inicial (%)</label>
                  <input required type="number" min="0" max="100" value={avance} onChange={e => setAvance(e.target.value)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }} />
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                  <label style={{ fontSize: "0.875rem", color: "var(--text-secondary)" }}>Estado</label>
                  <select required value={estado} onChange={e => setEstado(e.target.value as any)}
                    style={{ padding: "0.5rem", borderRadius: "0.375rem", border: "1px solid var(--border-default)", backgroundColor: "var(--bg-base)", color: "var(--text-primary)" }}>
                    <option value="Vigente">Vigente</option>
                    <option value="Pausado">Pausado</option>
                    <option value="Finalizado">Finalizado</option>
                    <option value="Rescindido">Rescindido</option>
                  </select>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", marginTop: "1rem" }}>
                <button type="button" onClick={() => setIsModalOpen(false)}
                  style={{
                    backgroundColor: "transparent",
                    color: "var(--text-primary)",
                    border: "1px solid var(--border-default)",
                    padding: "0.5rem 1rem",
                    borderRadius: "0.375rem",
                    cursor: "pointer"
                  }}
                >
                  Cancelar
                </button>
                <button type="submit"
                  style={{
                    backgroundColor: "var(--primary)",
                    color: "#ffffff",
                    border: "none",
                    padding: "0.5rem 1rem",
                    borderRadius: "0.375rem",
                    cursor: "pointer",
                    fontWeight: "500"
                  }}
                >
                  Guardar Subcontrato
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <Toaster position="top-right" />
      <div className="p-6 md:p-8 max-w-7xl mx-auto">
        <SubcontratosModule />
      </div>
    </LocalErrorBoundary>
  );
}
