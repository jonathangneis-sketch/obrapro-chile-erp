"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, FileText, Search, Filter, CheckCircle, Clock, AlertCircle, X } from "lucide-react";

type EstadoRDI = "Abierta" | "Respondida" | "Cerrada";

interface RDI {
  id: string;
  numero: string;
  titulo: string;
  descripcion: string;
  especialidad: string;
  proyectoNombre: string;
  proyectoId: string;
  solicitante: string;
  destinatario: string;
  fechaEmision: string;
  fechaLimite: string;
  fechaRespuesta?: string;
  estado: EstadoRDI;
  respuesta?: string;
  impactoPlazos: "Sin impacto" | "Retraso menor" | "Retraso crítico";
  organizationId: string;
}

const ESPECIALIDADES = ["Arquitectura", "Estructura", "Eléctrico", "Sanitario", "Gas", "Térmico", "Mecánica Suelos", "Topografía", "HVAC", "Otro"];
const IMPACTOS: RDI["impactoPlazos"][] = ["Sin impacto", "Retraso menor", "Retraso crítico"];

const BADGE: Record<EstadoRDI, { bg: string; color: string }> = {
  Abierta:    { bg: "rgba(245,158,11,0.12)",  color: "#D97706" },
  Respondida: { bg: "rgba(59,130,246,0.12)",   color: "#2563EB" },
  Cerrada:    { bg: "rgba(16,185,129,0.12)",   color: "#059669" },
};

const IMPACTO_BADGE: Record<RDI["impactoPlazos"], { bg: string; color: string }> = {
  "Sin impacto":     { bg: "rgba(16,185,129,0.1)",  color: "#059669" },
  "Retraso menor":   { bg: "rgba(245,158,11,0.1)",  color: "#D97706" },
  "Retraso crítico": { bg: "rgba(239,68,68,0.1)",   color: "#DC2626" },
};

const EMPTY: Omit<RDI, "id" | "numero" | "organizationId"> = {
  titulo: "", descripcion: "", especialidad: "Arquitectura",
  proyectoNombre: "", proyectoId: "",
  solicitante: "", destinatario: "",
  fechaEmision: new Date().toISOString().slice(0, 10),
  fechaLimite: "", estado: "Abierta",
  impactoPlazos: "Sin impacto",
};

export default function RDIPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<RDI[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("todos");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [selected, setSelected] = useState<RDI | null>(null);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    const load = async () => {
      try {
        const q = query(collection(db, "rdis"), where("organizationId", "==", sesion.organizationId));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as RDI));
        docs.sort((a, b) => b.numero.localeCompare(a.numero));
        setItems(docs);
      } catch (err) { console.error(err); }
      finally { setLoading(false); }
    };
    void load();
  }, [user, sesion]);

  const nextNumero = () => {
    const year = new Date().getFullYear();
    const seq = (items.length + 1).toString().padStart(3, "0");
    return `RDI-${year}-${seq}`;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const payload: Omit<RDI, "id"> = {
        ...form,
        numero: nextNumero(),
        organizationId: sesion.organizationId,
      };
      const ref = await addDoc(collection(db, "rdis"), { ...payload, creadoEn: serverTimestamp() });
      setItems([{ id: ref.id, ...payload }, ...items]);
      setForm({ ...EMPTY });
      setShowForm(false);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleChangeEstado = async (rdi: RDI, estado: EstadoRDI) => {
    try {
      await updateDoc(doc(db, "rdis", rdi.id), { estado, ...(estado === "Cerrada" ? { fechaRespuesta: new Date().toISOString().slice(0, 10) } : {}) });
      setItems(prev => prev.map(i => i.id === rdi.id ? { ...i, estado } : i));
      if (selected?.id === rdi.id) setSelected(prev => prev ? { ...prev, estado } : null);
    } catch (err) { console.error(err); }
  };

  const filtered = items.filter(i => {
    const matchSearch = i.titulo.toLowerCase().includes(search.toLowerCase()) || i.numero.includes(search);
    const matchEstado = filtroEstado === "todos" || i.estado === filtroEstado;
    return matchSearch && matchEstado;
  });

  const abiertas = items.filter(i => i.estado === "Abierta").length;
  const respondidas = items.filter(i => i.estado === "Respondida").length;
  const cerradas = items.filter(i => i.estado === "Cerrada").length;

  const inp = { width: "100%", padding: "8px 12px", background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "7px", color: "var(--text-primary)", fontSize: "13px", outline: "none" };
  const lbl = { display: "block" as const, marginBottom: "5px", fontSize: "10.5px", fontWeight: 600 as const, color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.06em" };

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Resolución de Diseño e Instrucciones (RDI)
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0 }}>
            Solicitudes formales de aclaración o instrucción al proyectista. Trazabilidad de cambios de diseño.
          </p>
        </div>
        <button onClick={() => setShowForm(true)} style={{ display: "flex", alignItems: "center", gap: "7px", background: "var(--primary)", color: "#fff", border: "none", borderRadius: "8px", padding: "9px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
          <Plus size={15} /> Nueva RDI
        </button>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "14px", marginBottom: "24px" }}>
        {[
          { label: "Abiertas", val: abiertas, icon: AlertCircle, color: "#D97706", bg: "rgba(245,158,11,0.1)" },
          { label: "Respondidas", val: respondidas, icon: Clock, color: "#2563EB", bg: "rgba(59,130,246,0.1)" },
          { label: "Cerradas", val: cerradas, icon: CheckCircle, color: "#059669", bg: "rgba(16,185,129,0.1)" },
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

      {/* Filtros */}
      <div style={{ display: "flex", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
        <div style={{ position: "relative" }}>
          <Search size={13} color="var(--text-muted)" style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }} />
          <input type="text" placeholder="Buscar RDI..." value={search} onChange={e => setSearch(e.target.value)}
            style={{ ...inp, paddingLeft: "32px", width: "220px" }} />
        </div>
        <select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} style={{ ...inp, width: "150px" }}>
          <option value="todos">Todos los estados</option>
          <option value="Abierta">Abiertas</option>
          <option value="Respondida">Respondidas</option>
          <option value="Cerrada">Cerradas</option>
        </select>
      </div>

      {/* Tabla */}
      <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
        {loading ? (
          <div style={{ padding: "48px", textAlign: "center", color: "var(--text-muted)", fontSize: "13px" }}>Cargando RDIs...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "64px", textAlign: "center" }}>
            <FileText size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
            <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
              {items.length === 0 ? "Aún no hay RDIs registradas. Crea la primera." : "No hay resultados para los filtros seleccionados."}
            </p>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#0F172A" }}>
                {["N° RDI", "Título", "Especialidad", "Solicitante", "Fecha Límite", "Impacto", "Estado", "Acciones"].map(h => (
                  <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: "9.5px", fontWeight: 900, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.08em", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((rdi, i) => (
                <tr key={rdi.id} style={{ borderTop: "1px solid var(--border-subtle)", background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)", cursor: "pointer" }}
                  onClick={() => setSelected(rdi)}
                >
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700, color: "var(--primary)" }}>{rdi.numero}</span>
                  </td>
                  <td style={{ padding: "11px 14px", maxWidth: "220px" }}>
                    <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rdi.titulo}</div>
                    {rdi.proyectoNombre && <div style={{ fontSize: "10.5px", color: "var(--text-muted)", marginTop: "2px" }}>{rdi.proyectoNombre}</div>}
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "11px", color: "var(--text-secondary)", fontWeight: 500 }}>{rdi.especialidad}</span>
                  </td>
                  <td style={{ padding: "11px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>{rdi.solicitante}</td>
                  <td style={{ padding: "11px 14px", fontSize: "12px", color: rdi.fechaLimite && new Date(rdi.fechaLimite) < new Date() && rdi.estado === "Abierta" ? "#DC2626" : "var(--text-secondary)" }}>
                    {rdi.fechaLimite ? new Date(rdi.fechaLimite).toLocaleDateString("es-CL") : "—"}
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", ...IMPACTO_BADGE[rdi.impactoPlazos] }}>{rdi.impactoPlazos}</span>
                  </td>
                  <td style={{ padding: "11px 14px" }}>
                    <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 7px", borderRadius: "4px", ...BADGE[rdi.estado] }}>{rdi.estado}</span>
                  </td>
                  <td style={{ padding: "11px 14px" }} onClick={e => e.stopPropagation()}>
                    {rdi.estado === "Abierta" && (
                      <button onClick={() => handleChangeEstado(rdi, "Respondida")}
                        style={{ fontSize: "10.5px", padding: "4px 8px", background: "rgba(59,130,246,0.1)", color: "#2563EB", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: 700 }}>
                        Marcar Respondida
                      </button>
                    )}
                    {rdi.estado === "Respondida" && (
                      <button onClick={() => handleChangeEstado(rdi, "Cerrada")}
                        style={{ fontSize: "10.5px", padding: "4px 8px", background: "rgba(16,185,129,0.1)", color: "#059669", border: "none", borderRadius: "5px", cursor: "pointer", fontWeight: 700 }}>
                        Cerrar RDI
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal nueva RDI */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
          onClick={() => setShowForm(false)}>
          <form onSubmit={handleSave} onClick={e => e.stopPropagation()}
            style={{ background: "var(--bg-surface)", borderRadius: "16px", padding: "28px", width: "100%", maxWidth: "640px", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
              <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: "18px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>Nueva RDI</h2>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={18} /></button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Título de la RDI *</label>
                <input type="text" required value={form.titulo} onChange={e => setForm(p => ({ ...p, titulo: e.target.value }))} style={inp} placeholder="Ej: Aclaración detalle unión pilar-viga eje C-3" />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Descripción / Consulta *</label>
                <textarea required value={form.descripcion} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))}
                  style={{ ...inp, minHeight: "80px", resize: "vertical" }} placeholder="Describe el problema o consulta técnica en detalle..." />
              </div>
              <div>
                <label style={lbl}>Especialidad</label>
                <select value={form.especialidad} onChange={e => setForm(p => ({ ...p, especialidad: e.target.value }))} style={inp}>
                  {ESPECIALIDADES.map(e => <option key={e}>{e}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Impacto en Plazos</label>
                <select value={form.impactoPlazos} onChange={e => setForm(p => ({ ...p, impactoPlazos: e.target.value as RDI["impactoPlazos"] }))} style={inp}>
                  {IMPACTOS.map(i => <option key={i}>{i}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Solicitante *</label>
                <input type="text" required value={form.solicitante} onChange={e => setForm(p => ({ ...p, solicitante: e.target.value }))} style={inp} placeholder="Nombre / empresa" />
              </div>
              <div>
                <label style={lbl}>Destinatario (Proyectista)</label>
                <input type="text" value={form.destinatario} onChange={e => setForm(p => ({ ...p, destinatario: e.target.value }))} style={inp} placeholder="Ing. / Arq. responsable" />
              </div>
              <div>
                <label style={lbl}>Nombre del Proyecto</label>
                <input type="text" value={form.proyectoNombre} onChange={e => setForm(p => ({ ...p, proyectoNombre: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>Fecha Límite de Respuesta *</label>
                <input type="date" required value={form.fechaLimite} onChange={e => setForm(p => ({ ...p, fechaLimite: e.target.value }))} style={inp} />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "9px 18px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
              <button type="submit" disabled={saving} style={{ background: "var(--primary)", color: "#fff", border: "none", borderRadius: "7px", padding: "9px 20px", fontSize: "13px", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Emitiendo..." : "Emitir RDI"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Panel detalle RDI */}
      {selected && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.5)", zIndex: 200, display: "flex", justifyContent: "flex-end" }}
          onClick={() => setSelected(null)}>
          <div style={{ background: "var(--bg-surface)", width: "420px", maxWidth: "95vw", height: "100%", overflowY: "auto", padding: "28px", boxShadow: "-8px 0 40px rgba(0,0,0,0.12)" }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
              <div>
                <div style={{ fontFamily: "monospace", fontSize: "12px", fontWeight: 700, color: "var(--primary)", marginBottom: "4px" }}>{selected.numero}</div>
                <h3 style={{ fontFamily: "Sora, sans-serif", fontSize: "16px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>{selected.titulo}</h3>
              </div>
              <button onClick={() => setSelected(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: "2px" }}><X size={16} /></button>
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
              <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", ...BADGE[selected.estado] }}>{selected.estado}</span>
              <span style={{ fontSize: "10px", fontWeight: 700, padding: "3px 8px", borderRadius: "4px", ...IMPACTO_BADGE[selected.impactoPlazos] }}>{selected.impactoPlazos}</span>
              <span style={{ fontSize: "10px", fontWeight: 600, padding: "3px 8px", borderRadius: "4px", background: "rgba(100,116,139,0.1)", color: "#64748B" }}>{selected.especialidad}</span>
            </div>

            {[
              ["Descripción", selected.descripcion],
              ["Solicitante", selected.solicitante],
              ["Destinatario", selected.destinatario || "—"],
              ["Proyecto", selected.proyectoNombre || "—"],
              ["Fecha Emisión", selected.fechaEmision ? new Date(selected.fechaEmision).toLocaleDateString("es-CL") : "—"],
              ["Fecha Límite", selected.fechaLimite ? new Date(selected.fechaLimite).toLocaleDateString("es-CL") : "—"],
              ...(selected.fechaRespuesta ? [["Fecha Respuesta", new Date(selected.fechaRespuesta).toLocaleDateString("es-CL")]] : []),
            ].map(([label, value]) => (
              <div key={label as string} style={{ marginBottom: "14px" }}>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: "4px" }}>{label}</div>
                <div style={{ fontSize: "13px", color: "var(--text-primary)", lineHeight: 1.5 }}>{value}</div>
              </div>
            ))}

            {selected.estado !== "Cerrada" && (
              <div style={{ marginTop: "24px", paddingTop: "20px", borderTop: "1px solid var(--border-subtle)", display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {selected.estado === "Abierta" && (
                  <button onClick={() => handleChangeEstado(selected, "Respondida")}
                    style={{ flex: 1, padding: "9px", background: "rgba(59,130,246,0.1)", color: "#2563EB", border: "1px solid rgba(59,130,246,0.3)", borderRadius: "8px", cursor: "pointer", fontSize: "12.5px", fontWeight: 700 }}>
                    Marcar Respondida
                  </button>
                )}
                {selected.estado === "Respondida" && (
                  <button onClick={() => handleChangeEstado(selected, "Cerrada")}
                    style={{ flex: 1, padding: "9px", background: "rgba(16,185,129,0.1)", color: "#059669", border: "1px solid rgba(16,185,129,0.3)", borderRadius: "8px", cursor: "pointer", fontSize: "12.5px", fontWeight: 700 }}>
                    Cerrar RDI
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
