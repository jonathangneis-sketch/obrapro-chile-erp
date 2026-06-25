"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, BookOpen, DollarSign, Calendar, Target } from "lucide-react";

interface CursoSence {
  id: string;
  nombreCurso: string;
  otec: string;
  fechaEjecucion: string;
  costoTotal: number;
  montoImputable: number;
  participantes: number;
  estado: "Planificado" | "Ejecutado" | "Liquidado SENCE";
  organizationId: string;
}

export default function SencePage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<CursoSence[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState<Partial<CursoSence>>({
    nombreCurso: "",
    otec: "",
    fechaEjecucion: "",
    costoTotal: 0,
    montoImputable: 0,
    participantes: 1,
    estado: "Planificado"
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const qSence = query(collection(db, "sence_capacitaciones"), where("organizationId", "==", orgId));
        const snap = await getDocs(qSence);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as CursoSence));
        docs.sort((a, b) => new Date(b.fechaEjecucion).getTime() - new Date(a.fechaEjecucion).getTime());
        setItems(docs);
      } catch (error) {
        console.error("Error fetching sence", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ 
      ...prev, 
      [name]: ["costoTotal", "montoImputable", "participantes"].includes(name) ? Number(value) : value 
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "sence_capacitaciones"), {
        ...formData,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp()
      });
      setItems([{ id: docRef.id, ...formData, organizationId: sesion.organizationId } as CursoSence, ...items]);
      setShowForm(false);
      setFormData({
        nombreCurso: "", otec: "", fechaEjecucion: "", costoTotal: 0, montoImputable: 0, participantes: 1, estado: "Planificado"
      });
    } catch (error) {
      console.error("Error guardando curso sence", error);
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(it => it.nombreCurso.toLowerCase().includes(search.toLowerCase()) || it.otec.toLowerCase().includes(search.toLowerCase()));

  const inputStyle = {
    width: "100%", padding: "8px 12px", background: "var(--bg-base)",
    border: "1px solid var(--border-default)", borderRadius: "6px",
    color: "var(--text-primary)", fontSize: "13px", outline: "none"
  };

  const labelStyle = {
    display: "block", marginBottom: "6px", fontSize: "11px", fontWeight: 600,
    color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.05em"
  };

  const formatCLP = (val: number) => val.toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

  if (loading) {
    return (
      <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando franquicias SENCE...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Capacitaciones (Franquicia SENCE)
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px" }}>
            Control de cursos OTEC y uso del 1% de la planilla tributable.
          </p>
        </div>

        <button 
          onClick={() => setShowForm(!showForm)}
          style={{ 
            display: "flex", alignItems: "center", gap: "8px", background: "var(--primary)", 
            color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px",
            fontSize: "13px", fontWeight: 600, cursor: "pointer", height: "36px"
          }}
        >
          <Plus size={16} />
          Registrar Curso
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} style={{ 
          background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "12px", padding: "24px", marginBottom: "24px"
        }}>
          <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 20px 0" }}>Nuevo Curso vía Franquicia Tributaria SENCE</h2>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Nombre del Curso</label>
              <input type="text" name="nombreCurso" value={formData.nombreCurso} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Organismo Técnico (OTEC)</label>
              <input type="text" name="otec" value={formData.otec} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Fecha Ejecución</label>
              <input type="month" name="fechaEjecucion" value={formData.fechaEjecucion} onChange={handleChange} style={inputStyle} required />
            </div>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Costo Total Facturado (CLP)</label>
              <input type="number" name="costoTotal" value={formData.costoTotal} onChange={handleChange} style={inputStyle} required min="0" />
            </div>
            <div>
              <label style={labelStyle}>Monto Imputable (Franquicia SENCE)</label>
              <input type="number" name="montoImputable" value={formData.montoImputable} onChange={handleChange} style={inputStyle} required min="0" />
            </div>
            <div>
              <label style={labelStyle}>Nº de Participantes (Trabajadores)</label>
              <input type="number" name="participantes" value={formData.participantes} onChange={handleChange} style={inputStyle} required min="1" />
            </div>
            <div>
              <label style={labelStyle}>Estado</label>
              <select name="estado" value={formData.estado} onChange={handleChange} style={inputStyle} required>
                <option value="Planificado">Planificado / Inscrito</option>
                <option value="Ejecutado">Ejecutado (Pendiente Factura)</option>
                <option value="Liquidado SENCE">Liquidado en SII / SENCE</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
            <button type="submit" disabled={saving} style={{ background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>{saving ? "Guardando..." : "Registrar Curso"}</button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <BookOpen size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>No hay cursos SENCE registrados en este ejercicio contable.</p>
        </div>
      ) : (
        items.length > 0 && (
          <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {["Curso & OTEC", "Periodo", "Participantes", "Costo Facturado", "A Recuperar (SENCE)", "Estado"].map(h => (
                    <th key={h} style={{
                      padding: "10px 14px", textAlign: "left",
                      fontSize: "9.5px", fontWeight: 900, color: "#64748B",
                      textTransform: "uppercase", letterSpacing: "0.08em"
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item, i) => (
                  <tr key={item.id} style={{
                    borderTop: "1px solid var(--border-subtle)",
                    background: i % 2 === 0 ? "#FAFBFC" : "#ffffff"
                  }}>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
                        <Target size={14} color="var(--primary)" style={{ marginTop: "2px" }} />
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{item.nombreCurso}</div>
                          <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>OTEC: {item.otec}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <Calendar size={12} /> {item.fechaEjecucion}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-primary)", fontWeight: 500 }}>
                      {item.participantes} Personas
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-primary)" }}>
                      {formatCLP(item.costoTotal)}
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "13px", color: "#2ecc71", fontWeight: 700 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <DollarSign size={12} color="#2ecc71" /> {formatCLP(item.montoImputable)}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.estado === "Planificado" && <span style={{ padding: "4px 8px", background: "var(--bg-elevated)", color: "var(--text-secondary)", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase", border: "1px solid var(--border-subtle)" }}>Planificado</span>}
                      {item.estado === "Ejecutado" && <span style={{ padding: "4px 8px", background: "rgba(243, 156, 18, 0.1)", color: "#f39c12", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Pendiente Liquidar</span>}
                      {item.estado === "Liquidado SENCE" && <span style={{ padding: "4px 8px", background: "rgba(46, 204, 113, 0.1)", color: "#2ecc71", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Liquidado SII</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
