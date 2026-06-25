"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, GitMerge, X, AlertTriangle, CheckCircle, Upload } from "lucide-react";

type EstadoClash = "Abierto" | "En revisión" | "Resuelto" | "Aceptado";
type SeveridadClash = "Grave" | "Moderado" | "Leve";

interface InterferenciaClash {
  id: string;
  clashId: string;
  descripcion: string;
  especialidad1: string;
  especialidad2: string;
  ubicacion: string;
  severidad: SeveridadClash;
  estado: EstadoClash;
  responsable: string;
  proyectoNombre: string;
  fechaDeteccion: string;
  fechaResolucion?: string;
  comentario?: string;
  organizationId: string;
}

const ESTADO_BADGE: Record<EstadoClash, { bg: string; color: string }> = {
  "Abierto":     { bg: "rgba(239,68,68,0.1)",   color: "#DC2626" },
  "En revisión": { bg: "rgba(245,158,11,0.1)",  color: "#D97706" },
  "Resuelto":    { bg: "rgba(16,185,129,0.1)",  color: "#059669" },
  "Aceptado":    { bg: "rgba(100,116,139,0.1)", color: "#64748B" },
};

const SEV_BADGE: Record<SeveridadClash, { bg: string; color: string }> = {
  "Grave":    { bg: "rgba(239,68,68,0.12)",   color: "#DC2626" },
  "Moderado": { bg: "rgba(245,158,11,0.1)",  color: "#D97706" },
  "Leve":     { bg: "rgba(16,185,129,0.1)",  color: "#059669" },
};

const ESPECIALIDADES = ["Arquitectura", "Estructura", "Eléctrico", "Sanitario", "Gas", "Térmico", "HVAC", "Mecánica", "Otro"];

const EMPTY: Omit<InterferenciaClash, "id" | "organizationId"> = {
  clashId: "", descripcion: "", especialidad1: "Estructura", especialidad2: "Sanitario",
  ubicacion: "", severidad: "Grave", estado: "Abierto", responsable: "",
  proyectoNombre: "", fechaDeteccion: new Date().toISOString().slice(0, 10),
};

export default function InterferenciasPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<InterferenciaClash[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [filtroEstado, setFiltroEstado] = useState("todos");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    const load = async () => {
      try {
        const q = query(collection(db, "interferencias_bim"), where("organizationId", "==", sesion.organizationId));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as InterferenciaClash));
        docs.sort((a, b) => b.fechaDeteccion.localeCompare(a.fechaDeteccion));
        setItems(docs);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    void load();
  }, [user, sesion]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const seq = (items.length + 1).toString().padStart(4, "0");
      const payload: Omit<InterferenciaClash, "id"> = {
        ...form,
        clashId: form.clashId || `CLH-${seq}`,
        organizationId: sesion.organizationId,
      };
      const ref = await addDoc(collection(db, "interferencias_bim"), { ...payload, creadoEn: serverTimestamp() });
      setItems([{ id: ref.id, ...payload }, ...items]);
      setForm({ ...EMPTY });
      setShowForm(false);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleChangeEstado = async (item: InterferenciaClash, estado: EstadoClash) => {
    try {
      const update: Record<string, unknown> = { estado };
      if (estado === "Resuelto" || estado === "Aceptado") {
        update.fechaResolucion = new Date().toISOString().slice(0, 10);
      }
      await updateDoc(doc(db, "interferencias_bim", item.id), update);
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, estado, ...(update.fechaResolucion ? { fechaResolucion: update.fechaResolucion as string } : {}) } : i));
    } catch (err) { console.error(err); }
  };

  const filtered = items.filter(i => filtroEstado === "todos" || i.estado === filtroEstado);
  const abiertos = items.filter(i => i.estado === "Abierto").length;
  const graves = items.filter(i => i.severidad === "Grave" && i.estado !== "Resuelto").length;
  const resueltos = items.filter(i => i.estado === "Resuelto" || i.estado === "Aceptado").length;

  const inp = { width: "100%", padding: "8px 12px", background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "7px", color: "var(--text-primary)", fontSize: "13px", outline: "none" };
  const lbl = { display: "block" as const, marginBottom: "5px", fontSize: "10.5px", fontWeight: 600 as const, color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.06em" };

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Interferencias BIM
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0 }}>
            Gestión de clashes entre especialidades exportados desde el modelo BIM (Revit, Navisworks, etc.).
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <button style={{ display: "flex", alignItems: "center", gap: "7px", background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "8px", padding: "9px 14px", fontSize: "12.5px", fontWeight: 600, cursor: "pointer" }}>
            <Upload size={14} /> Importar BCF
          </button>
          <button onClick={() => setShowForm(true)} style={{ display: "flex", alignItems: "center", gap: "7px", background: "#8B5CF6", color: "#fff", border: "none", borderRadius: "8px", padding: "9px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
            <Plus size={15} /> Nuevo Clash
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "24px" }}>
        {[
          { label: "Total Clashes", val: items.length },
          { label: "Abiertos", val: abiertos, color: "#DC2626" },
          { label: "Graves activos", val: graves, color: "#D97706" },
          { label: "Resueltos", val: resueltos, color: "#059669" },
        ].map(k => (
          <div key={k.label} style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "10px", padding: "14px 18px" }}>
            <div style={{ fontSize: "24px", fontWeight: 800, color: k.color ?? "var(--text-primary)", lineHeight: 1 }}>{k.val}</div>
            <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginTop: "3px" }}>{k.label}</div>
          </div>
        ))}
      </div>

      {/* Filtros estado */}
      <div style={{ display: "flex", gap: "8px", marginBottom: "16px", flexWrap: "wrap" }}>
        {["todos", "Abierto", "En revisión", "Resuelto", "Aceptado"].map(e => (
          <button key={e} onClick={() => setFiltroEstado(e)}
            style={{ padding: "5px 12px", borderRadius: "20px", border: "1px solid", fontSize: "11.5px", fontWeight: 600, cursor: "pointer",
              borderColor: filtroEstado === e ? "#8B5CF6" : "var(--border-default)",
              background: filtroEstado === e ? "#8B5CF6" : "transparent",
              color: filtroEstado === e ? "#fff" : "var(--text-secondary)",
            }}>
            {e === "todos" ? "Todos" : e}
          </button>
        ))}
      </div>

      {/* Tabla */}
      <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: "48px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>Cargando interferencias...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "64px", textAlign: "center" }}>
            <GitMerge size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
            <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
              {items.length === 0 ? "Sin interferencias registradas. Importa un BCF o registra manualmente." : "Sin resultados para el filtro seleccionado."}
            </p>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#0F172A" }}>
                {["ID Clash", "Descripción", "Esp. 1 × Esp. 2", "Ubicación", "Responsable", "Severidad", "Estado", ""].map(h => (
                  <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: "9.5px", fontWeight: 900, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, i) => (
                <tr key={item.id} style={{ borderTop: "1px solid var(--border-subtle)", background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)" }}>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontFamily: "monospace", fontSize: "11.5px", fontWeight: 700, color: "#8B5CF6" }}>{item.clashId}</span>
                  </td>
                  <td style={{ padding: "11px 14px", maxWidth: "200px" }}>
                    <div style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.descripcion}</div>
                    {item.proyectoNombre && <div style={{ fontSize: "10.5px", color: "var(--text-muted)", marginTop: "1px" }}>{item.proyectoNombre}</div>}
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>
                      <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{item.especialidad1}</span>
                      <span style={{ color: "#8B5CF6", margin: "0 5px", fontWeight: 800 }}>×</span>
                      <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{item.especialidad2}</span>
                    </div>
                  </td>
                  <td style={{ padding: "11px 14px", fontSize: "11.5px", color: "var(--text-secondary)" }}>{item.ubicacion || "—"}</td>
                  <td style={{ padding: "11px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>{item.responsable || "—"}</td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", ...SEV_BADGE[item.severidad] }}>{item.severidad}</span>
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", ...ESTADO_BADGE[item.estado] }}>{item.estado}</span>
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    {item.estado === "Abierto" && (
                      <button onClick={() => handleChangeEstado(item, "Resuelto")}
                        style={{ fontSize: "10.5px", padding: "4px 8px", background: "rgba(16,185,129,0.1)", color: "#059669", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: 700 }}>
                        Resolver
                      </button>
                    )}
                    {item.estado === "Abierto" && (
                      <button onClick={() => handleChangeEstado(item, "Aceptado")}
                        style={{ fontSize: "10.5px", padding: "4px 8px", background: "transparent", color: "#64748B", border: "1px solid var(--border-default)", borderRadius: "5px", cursor: "pointer", fontWeight: 600, marginLeft: "6px" }}>
                        Aceptar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
          onClick={() => setShowForm(false)}>
          <form onSubmit={handleSave} onClick={e => e.stopPropagation()}
            style={{ background: "var(--bg-surface)", borderRadius: "16px", padding: "28px", width: "100%", maxWidth: "580px", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
              <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: "18px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>Nuevo Clash / Interferencia</h2>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={18} /></button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <div>
                <label style={lbl}>ID Clash (opcional)</label>
                <input type="text" value={form.clashId} onChange={e => setForm(p => ({ ...p, clashId: e.target.value }))} style={inp} placeholder="Ej: CLH-0042 (auto si vacío)" />
              </div>
              <div>
                <label style={lbl}>Severidad</label>
                <select value={form.severidad} onChange={e => setForm(p => ({ ...p, severidad: e.target.value as SeveridadClash }))} style={inp}>
                  <option>Grave</option>
                  <option>Moderado</option>
                  <option>Leve</option>
                </select>
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Descripción del Clash *</label>
                <textarea required value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))}
                  style={{ ...inp, minHeight: "70px", resize: "vertical" }} placeholder="Describe el conflicto entre las especialidades..." />
              </div>
              <div>
                <label style={lbl}>Especialidad 1 *</label>
                <select value={form.especialidad1} onChange={e => setForm(p => ({ ...p, especialidad1: e.target.value }))} style={inp}>
                  {ESPECIALIDADES.map(e => <option key={e}>{e}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Especialidad 2 *</label>
                <select value={form.especialidad2} onChange={e => setForm(p => ({ ...p, especialidad2: e.target.value }))} style={inp}>
                  {ESPECIALIDADES.map(e => <option key={e}>{e}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Ubicación</label>
                <input type="text" value={form.ubicacion} onChange={e => setForm(p => ({ ...p, ubicacion: e.target.value }))} style={inp} placeholder="Piso, eje o coordenada BIM" />
              </div>
              <div>
                <label style={lbl}>Responsable de Resolución</label>
                <input type="text" value={form.responsable} onChange={e => setForm(p => ({ ...p, responsable: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>Proyecto</label>
                <input type="text" value={form.proyectoNombre} onChange={e => setForm(p => ({ ...p, proyectoNombre: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>Fecha Detección</label>
                <input type="date" value={form.fechaDeteccion} onChange={e => setForm(p => ({ ...p, fechaDeteccion: e.target.value }))} style={inp} />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "9px 18px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
              <button type="submit" disabled={saving} style={{ background: "#8B5CF6", color: "#fff", border: "none", borderRadius: "7px", padding: "9px 20px", fontSize: "13px", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Registrando..." : "Registrar Clash"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
