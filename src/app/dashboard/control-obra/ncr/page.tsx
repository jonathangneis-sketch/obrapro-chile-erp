"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, AlertTriangle, X, CheckCircle, Clock, AlertCircle } from "lucide-react";

type EstadoNCR = "Abierta" | "En revisión" | "Cerrada" | "Rechazada";
type GravedadNCR = "Menor" | "Mayor" | "Crítica";

interface NCR {
  id: string;
  numero: string;
  titulo: string;
  descripcion: string;
  ubicacion: string;
  especialidad: string;
  proyectoNombre: string;
  responsable: string;
  fechaDeteccion: string;
  fechaLimite: string;
  estado: EstadoNCR;
  gravedad: GravedadNCR;
  accionCorrectiva?: string;
  reincidente: boolean;
  organizationId: string;
}

const ESTADO_BADGE: Record<EstadoNCR, { bg: string; color: string }> = {
  "Abierta":     { bg: "rgba(239,68,68,0.1)",   color: "#DC2626" },
  "En revisión": { bg: "rgba(245,158,11,0.1)",  color: "#D97706" },
  "Cerrada":     { bg: "rgba(16,185,129,0.1)",  color: "#059669" },
  "Rechazada":   { bg: "rgba(100,116,139,0.1)", color: "#64748B" },
};

const GRAVEDAD_BADGE: Record<GravedadNCR, { bg: string; color: string }> = {
  "Menor":   { bg: "rgba(16,185,129,0.1)",  color: "#059669" },
  "Mayor":   { bg: "rgba(245,158,11,0.1)",  color: "#D97706" },
  "Crítica": { bg: "rgba(239,68,68,0.12)",  color: "#DC2626" },
};

const ESPECIALIDADES = ["Arquitectura", "Estructura", "Eléctrico", "Sanitario", "Gas", "Térmico", "Hormigón", "Terminaciones", "Otro"];

const EMPTY: Omit<NCR, "id" | "numero" | "organizationId"> = {
  titulo: "", descripcion: "", ubicacion: "", especialidad: "Arquitectura",
  proyectoNombre: "", responsable: "",
  fechaDeteccion: new Date().toISOString().slice(0, 10),
  fechaLimite: "", estado: "Abierta", gravedad: "Mayor",
  accionCorrectiva: "", reincidente: false,
};

export default function NCRPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<NCR[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [selected, setSelected] = useState<NCR | null>(null);
  const [filtroEstado, setFiltroEstado] = useState("todos");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    const load = async () => {
      try {
        const q = query(collection(db, "no_conformidades"), where("organizationId", "==", sesion.organizationId));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as NCR));
        docs.sort((a, b) => b.numero?.localeCompare(a.numero ?? "") ?? 0);
        setItems(docs);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    void load();
  }, [user, sesion]);

  const nextNumero = () => {
    const year = new Date().getFullYear();
    const seq = (items.length + 1).toString().padStart(3, "0");
    return `NCR-${year}-${seq}`;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const payload: Omit<NCR, "id"> = { ...form, numero: nextNumero(), organizationId: sesion.organizationId };
      const ref = await addDoc(collection(db, "no_conformidades"), { ...payload, creadoEn: serverTimestamp() });
      setItems([{ id: ref.id, ...payload }, ...items]);
      setForm({ ...EMPTY });
      setShowForm(false);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleChangeEstado = async (ncr: NCR, estado: EstadoNCR) => {
    try {
      await updateDoc(doc(db, "no_conformidades", ncr.id), { estado });
      setItems(prev => prev.map(i => i.id === ncr.id ? { ...i, estado } : i));
      if (selected?.id === ncr.id) setSelected(prev => prev ? { ...prev, estado } : null);
    } catch (err) { console.error(err); }
  };

  const filtered = items.filter(i => filtroEstado === "todos" || i.estado === filtroEstado);
  const abiertas = items.filter(i => i.estado === "Abierta").length;
  const criticas = items.filter(i => i.gravedad === "Crítica").length;
  const reincidentes = items.filter(i => i.reincidente).length;

  const inp = { width: "100%", padding: "8px 12px", background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "7px", color: "var(--text-primary)", fontSize: "13px", outline: "none" };
  const lbl = { display: "block" as const, marginBottom: "5px", fontSize: "10.5px", fontWeight: 600 as const, color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.06em" };

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            No Conformidades (NCR)
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0 }}>
            Registro, seguimiento y cierre de defectos de calidad en obra. Control de reincidencias.
          </p>
        </div>
        <button onClick={() => setShowForm(true)} style={{ display: "flex", alignItems: "center", gap: "7px", background: "#DC2626", color: "#fff", border: "none", borderRadius: "8px", padding: "9px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
          <Plus size={15} /> Nueva NCR
        </button>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px", marginBottom: "24px" }}>
        {[
          { label: "Abiertas", val: abiertas, icon: AlertCircle, color: "#DC2626", bg: "rgba(239,68,68,0.1)" },
          { label: "Críticas", val: criticas, icon: AlertTriangle, color: "#D97706", bg: "rgba(245,158,11,0.1)" },
          { label: "Reincidentes", val: reincidentes, icon: Clock, color: "#8B5CF6", bg: "rgba(139,92,246,0.1)" },
        ].map(k => (
          <div key={k.label} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "10px", padding: "14px 18px", display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "36px", height: "36px", borderRadius: "9px", background: k.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <k.icon size={16} color={k.color} />
            </div>
            <div>
              <div style={{ fontSize: "24px", fontWeight: 800, color: "var(--text-primary)", lineHeight: 1 }}>{k.val}</div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "2px" }}>{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Filtro estado */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
        {["todos", "Abierta", "En revisión", "Cerrada", "Rechazada"].map(e => (
          <button key={e} onClick={() => setFiltroEstado(e)}
            style={{ padding: "5px 12px", borderRadius: "20px", border: "1px solid", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", transition: "all 0.1s",
              borderColor: filtroEstado === e ? "var(--primary)" : "var(--border-default)",
              background: filtroEstado === e ? "var(--primary)" : "transparent",
              color: filtroEstado === e ? "#fff" : "var(--text-secondary)",
            }}>
            {e === "todos" ? "Todas" : e}
          </button>
        ))}
      </div>

      {/* Tabla */}
      <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: "48px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>Cargando NCRs...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "64px", textAlign: "center" }}>
            <CheckCircle size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
            <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
              {items.length === 0 ? "Sin NCRs registradas — ¡excelente calidad de obra!" : "No hay NCRs en este estado."}
            </p>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#0F172A" }}>
                {["N° NCR", "Título", "Especialidad", "Ubicación", "Responsable", "Gravedad", "Reincidente", "Estado", ""].map(h => (
                  <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: "9.5px", fontWeight: 900, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((ncr, i) => (
                <tr key={ncr.id} style={{ borderTop: "1px solid var(--border-subtle)", background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)", cursor: "pointer" }}
                  onClick={() => setSelected(ncr)}>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700, color: "#DC2626" }}>{ncr.numero}</span>
                  </td>
                  <td style={{ padding: "11px 14px", maxWidth: "200px" }}>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ncr.titulo}</div>
                    {ncr.proyectoNombre && <div style={{ fontSize: "10.5px", color: "var(--text-muted)", marginTop: "1px" }}>{ncr.proyectoNombre}</div>}
                  </td>
                  <td style={{ padding: "11px 14px", fontSize: "11.5px", color: "var(--text-secondary)" }}>{ncr.especialidad}</td>
                  <td style={{ padding: "11px 14px", fontSize: "11.5px", color: "var(--text-secondary)" }}>{ncr.ubicacion || "—"}</td>
                  <td style={{ padding: "11px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>{ncr.responsable}</td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", ...GRAVEDAD_BADGE[ncr.gravedad] }}>{ncr.gravedad}</span>
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    {ncr.reincidente ? (
                      <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", background: "rgba(139,92,246,0.1)", color: "#7C3AED" }}>SÍ</span>
                    ) : (
                      <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>No</span>
                    )}
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", ...ESTADO_BADGE[ncr.estado] }}>{ncr.estado}</span>
                  </td>
                  <td style={{ padding: "11px 14px" }} onClick={e => e.stopPropagation()}>
                    {ncr.estado === "Abierta" && (
                      <button onClick={() => handleChangeEstado(ncr, "En revisión")}
                        style={{ fontSize: "10.5px", padding: "4px 8px", background: "rgba(245,158,11,0.1)", color: "#D97706", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: 700 }}>
                        Revisar
                      </button>
                    )}
                    {ncr.estado === "En revisión" && (
                      <button onClick={() => handleChangeEstado(ncr, "Cerrada")}
                        style={{ fontSize: "10.5px", padding: "4px 8px", background: "rgba(16,185,129,0.1)", color: "#059669", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: 700 }}>
                        Cerrar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal nueva NCR */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
          onClick={() => setShowForm(false)}>
          <form onSubmit={handleSave} onClick={e => e.stopPropagation()}
            style={{ background: "var(--bg-surface)", borderRadius: "16px", padding: "28px", width: "100%", maxWidth: "600px", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
              <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: "18px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>Nueva No Conformidad</h2>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={18} /></button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Título *</label>
                <input type="text" required value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} style={inp} placeholder="Descripción breve del defecto detectado" />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Descripción del Defecto *</label>
                <textarea required value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))}
                  style={{ ...inp, minHeight: "72px", resize: "vertical" }} />
              </div>
              <div>
                <label style={lbl}>Ubicación en Obra</label>
                <input type="text" value={form.ubicacion} onChange={e => setForm(p => ({ ...p, ubicacion: e.target.value }))} style={inp} placeholder="Ej: Piso 3, Eje B-5" />
              </div>
              <div>
                <label style={lbl}>Especialidad</label>
                <select value={form.especialidad} onChange={e => setForm(p => ({ ...p, especialidad: e.target.value }))} style={inp}>
                  {ESPECIALIDADES.map(e => <option key={e}>{e}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Gravedad</label>
                <select value={form.gravedad} onChange={e => setForm(p => ({ ...p, gravedad: e.target.value as GravedadNCR }))} style={inp}>
                  <option>Menor</option>
                  <option>Mayor</option>
                  <option>Crítica</option>
                </select>
              </div>
              <div>
                <label style={lbl}>Responsable Corrección</label>
                <input type="text" value={form.responsable} onChange={e => setForm(p => ({ ...p, responsable: e.target.value }))} style={inp} placeholder="Nombre / empresa" />
              </div>
              <div>
                <label style={lbl}>Proyecto</label>
                <input type="text" value={form.proyectoNombre} onChange={e => setForm(p => ({ ...p, proyectoNombre: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>Fecha Límite de Corrección</label>
                <input type="date" value={form.fechaLimite} onChange={e => setForm(p => ({ ...p, fechaLimite: e.target.value }))} style={inp} />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Acción Correctiva Propuesta</label>
                <textarea value={form.accionCorrectiva} onChange={e => setForm(p => ({ ...p, accionCorrectiva: e.target.value }))}
                  style={{ ...inp, minHeight: "60px", resize: "vertical" }} placeholder="Describe la acción correctiva a ejecutar..." />
              </div>
              <div style={{ gridColumn: "span 2", display: "flex", alignItems: "center", gap: "10px" }}>
                <input type="checkbox" id="reincidente" checked={form.reincidente} onChange={e => setForm(p => ({ ...p, reincidente: e.target.checked }))}
                  style={{ width: "16px", height: "16px", cursor: "pointer" }} />
                <label htmlFor="reincidente" style={{ fontSize: "13px", color: "var(--text-primary)", cursor: "pointer", fontWeight: 600 }}>
                  Marcar como reincidente (mismo defecto registrado anteriormente)
                </label>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "9px 18px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
              <button type="submit" disabled={saving} style={{ background: "#DC2626", color: "#fff", border: "none", borderRadius: "7px", padding: "9px 20px", fontSize: "13px", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Registrando..." : "Registrar NCR"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Panel detalle */}
      {selected && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 200, display: "flex", justifyContent: "flex-end" }}
          onClick={() => setSelected(null)}>
          <div style={{ background: "var(--bg-surface)", width: "400px", maxWidth: "95vw", height: "100%", overflowY: "auto", padding: "28px", boxShadow: "-8px 0 40px rgba(0,0,0,0.12)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "18px" }}>
              <div>
                <div style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700, color: "#DC2626", marginBottom: "4px" }}>{selected.numero}</div>
                <h3 style={{ fontFamily: "Sora, sans-serif", fontSize: "15px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>{selected.titulo}</h3>
              </div>
              <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={16} /></button>
            </div>

            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "18px" }}>
              <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", ...ESTADO_BADGE[selected.estado] }}>{selected.estado}</span>
              <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", ...GRAVEDAD_BADGE[selected.gravedad] }}>{selected.gravedad}</span>
              {selected.reincidente && <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", background: "rgba(139,92,246,0.1)", color: "#7C3AED" }}>REINCIDENTE</span>}
            </div>

            {[
              ["Descripción", selected.descripcion],
              ["Especialidad", selected.especialidad],
              ["Ubicación", selected.ubicacion || "—"],
              ["Responsable", selected.responsable],
              ["Proyecto", selected.proyectoNombre || "—"],
              ["Acción Correctiva", selected.accionCorrectiva || "—"],
            ].map(([label, value]) => (
              <div key={label as string} style={{ marginBottom: "12px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "3px" }}>{label}</div>
                <div style={{ fontSize: "13px", color: "var(--text-primary)", lineHeight: 1.5 }}>{value}</div>
              </div>
            ))}

            {selected.estado !== "Cerrada" && selected.estado !== "Rechazada" && (
              <div style={{ marginTop: "20px", paddingTop: "16px", borderTop: "1px solid var(--border-subtle)", display: "flex", gap: "8px" }}>
                {selected.estado === "Abierta" && (
                  <button onClick={() => handleChangeEstado(selected, "En revisión")} style={{ flex: 1, padding: "9px", background: "rgba(245,158,11,0.1)", color: "#D97706", border: "1px solid rgba(245,158,11,0.3)", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}>
                    Poner en Revisión
                  </button>
                )}
                {selected.estado === "En revisión" && (
                  <button onClick={() => handleChangeEstado(selected, "Cerrada")} style={{ flex: 1, padding: "9px", background: "rgba(16,185,129,0.1)", color: "#059669", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontWeight: 700 }}>
                    Cerrar NCR
                  </button>
                )}
                <button onClick={() => handleChangeEstado(selected, "Rechazada")} style={{ padding: "9px 14px", background: "transparent", color: "#64748B", border: "1px solid var(--border-default)", borderRadius: "7px", cursor: "pointer", fontSize: "12px", fontWeight: 600 }}>
                  Rechazar
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
