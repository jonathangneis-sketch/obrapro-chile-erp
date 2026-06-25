"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Plus, TrendingUp, TrendingDown, Minus, AlertCircle, X } from "lucide-react";

interface PuntoAvance {
  id: string;
  proyectoId: string;
  proyectoNombre: string;
  semana: string;
  pv: number;
  ev: number;
  ac: number;
  organizationId: string;
}

interface CurvaData {
  semana: string;
  "Planificado (PV)": number;
  "Valor Ganado (EV)": number;
  "Costo Real (AC)": number;
}

const EMPTY: Omit<PuntoAvance, "id" | "organizationId"> = {
  proyectoId: "", proyectoNombre: "",
  semana: new Date().toISOString().slice(0, 10),
  pv: 0, ev: 0, ac: 0,
};

function calcIndices(pv: number, ev: number, ac: number) {
  const spi = pv > 0 ? ev / pv : 1;
  const cpi = ac > 0 ? ev / ac : 1;
  const sv = ev - pv;
  const cv = ev - ac;
  return { spi, cpi, sv, cv };
}

export default function CurvaAvancePage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<PuntoAvance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [proyectoFiltro, setProyectoFiltro] = useState("todos");

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    const load = async () => {
      try {
        const q = query(collection(db, "curva_avance"), where("organizationId", "==", sesion.organizationId));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as PuntoAvance));
        docs.sort((a, b) => a.semana.localeCompare(b.semana));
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
      const payload: Omit<PuntoAvance, "id"> = { ...form, organizationId: sesion.organizationId };
      const ref = await addDoc(collection(db, "curva_avance"), { ...payload, creadoEn: serverTimestamp() });
      setItems(prev => [...prev, { id: ref.id, ...payload }].sort((a, b) => a.semana.localeCompare(b.semana)));
      setForm({ ...EMPTY });
      setShowForm(false);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const proyectos = [...new Set(items.map(i => i.proyectoNombre).filter(Boolean))];
  const filtered = items.filter(i => proyectoFiltro === "todos" || i.proyectoNombre === proyectoFiltro);

  const chartData: CurvaData[] = filtered.map(i => ({
    semana: new Date(i.semana).toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" }),
    "Planificado (PV)": i.pv,
    "Valor Ganado (EV)": i.ev,
    "Costo Real (AC)": i.ac,
  }));

  const lastPoint = filtered[filtered.length - 1];
  const indices = lastPoint ? calcIndices(lastPoint.pv, lastPoint.ev, lastPoint.ac) : null;

  const formatCLP = (v: number) => `$${(v / 1_000_000).toFixed(2)}M`;

  const inp = { width: "100%", padding: "8px 12px", background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: "7px", color: "var(--text-primary)", fontSize: "13px", outline: "none" };
  const lbl = { display: "block" as const, marginBottom: "5px", fontSize: "10.5px", fontWeight: 600 as const, color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.06em" };

  const IndexCard = ({ label, value, desc, good }: { label: string; value: number; desc: string; good: boolean }) => {
    const icon = Math.abs(value - 1) < 0.05 ? <Minus size={14} color="#94A3B8" /> : value >= 1 ? <TrendingUp size={14} color="#059669" /> : <TrendingDown size={14} color="#DC2626" />;
    const color = Math.abs(value - 1) < 0.05 ? "#94A3B8" : value >= 1 ? "#059669" : "#DC2626";
    return (
      <div style={{ background: "var(--bg-surface)", border: `1px solid ${color}30`, borderRadius: "12px", padding: "18px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
          {icon}
          <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em" }}>{label}</span>
        </div>
        <div style={{ fontSize: "28px", fontWeight: 900, color, lineHeight: 1, marginBottom: "4px", fontFamily: "JetBrains Mono, monospace" }}>
          {value.toFixed(2)}
        </div>
        <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>{desc}</div>
      </div>
    );
  };

  return (
    <div style={{ padding: "24px 32px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "24px" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            Curva de Avance — Valor Ganado
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "12.5px", margin: 0 }}>
            Desempeño de obra: PV (Planificado) vs EV (Valor Ganado) vs AC (Costo Real). Índices CPI y SPI.
          </p>
        </div>
        <button onClick={() => setShowForm(true)} style={{ display: "flex", alignItems: "center", gap: "7px", background: "#10B981", color: "#fff", border: "none", borderRadius: "8px", padding: "9px 16px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
          <Plus size={15} /> Registrar Punto
        </button>
      </div>

      {/* Filtro proyecto */}
      {proyectos.length > 1 && (
        <div style={{ display: "flex", gap: "8px", marginBottom: "20px", flexWrap: "wrap" }}>
          <button onClick={() => setProyectoFiltro("todos")} style={{ padding: "5px 12px", borderRadius: "20px", border: "1px solid", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", borderColor: proyectoFiltro === "todos" ? "#10B981" : "var(--border-default)", background: proyectoFiltro === "todos" ? "#10B981" : "transparent", color: proyectoFiltro === "todos" ? "#fff" : "var(--text-secondary)" }}>
            Todos
          </button>
          {proyectos.map(p => (
            <button key={p} onClick={() => setProyectoFiltro(p)} style={{ padding: "5px 12px", borderRadius: "20px", border: "1px solid", fontSize: "11.5px", fontWeight: 600, cursor: "pointer", borderColor: proyectoFiltro === p ? "#10B981" : "var(--border-default)", background: proyectoFiltro === p ? "#10B981" : "transparent", color: proyectoFiltro === p ? "#fff" : "var(--text-secondary)" }}>
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Índices EVM */}
      {indices && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "14px", marginBottom: "28px" }}>
          <IndexCard label="SPI" value={indices.spi} desc="Índice de Desempeño del Cronograma" good={indices.spi >= 1} />
          <IndexCard label="CPI" value={indices.cpi} desc="Índice de Desempeño del Costo" good={indices.cpi >= 1} />
          <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "18px 20px" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "8px" }}>SV (Variación Cronograma)</div>
            <div style={{ fontSize: "22px", fontWeight: 900, color: indices.sv >= 0 ? "#059669" : "#DC2626", fontFamily: "JetBrains Mono, monospace", lineHeight: 1, marginBottom: "4px" }}>
              {indices.sv >= 0 ? "+" : ""}{formatCLP(indices.sv)}
            </div>
            <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>{indices.sv >= 0 ? "Adelantado" : "Atrasado"} respecto al plan</div>
          </div>
          <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "12px", padding: "18px 20px" }}>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: "8px" }}>CV (Variación Costo)</div>
            <div style={{ fontSize: "22px", fontWeight: 900, color: indices.cv >= 0 ? "#059669" : "#DC2626", fontFamily: "JetBrains Mono, monospace", lineHeight: 1, marginBottom: "4px" }}>
              {indices.cv >= 0 ? "+" : ""}{formatCLP(indices.cv)}
            </div>
            <div style={{ fontSize: "11px", color: "var(--text-secondary)" }}>{indices.cv >= 0 ? "Bajo presupuesto" : "Sobre presupuesto"}</div>
          </div>
        </div>
      )}

      {/* Gráfico S-Curve */}
      <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: "14px", padding: "24px", marginBottom: "24px" }}>
        <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: "15px", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 20px" }}>
          Curva S — Evolución PV / EV / AC
        </h2>
        {loading ? (
          <div style={{ height: "280px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "13px" }}>Cargando datos...</div>
        ) : chartData.length === 0 ? (
          <div style={{ height: "280px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px" }}>
            <AlertCircle size={28} color="var(--text-muted)" />
            <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>Registra puntos de avance para generar la curva S.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData} margin={{ top: 4, right: 24, bottom: 4, left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey="semana" tick={{ fontSize: 11, fill: "#94A3B8" }} />
              <YAxis tickFormatter={v => `$${(v / 1_000_000).toFixed(0)}M`} tick={{ fontSize: 11, fill: "#94A3B8" }} />
              <Tooltip
                contentStyle={{ background: "var(--bg-elevated)", border: "1px solid var(--border-default)", borderRadius: "8px", fontSize: "12px" }}
                formatter={(v) => formatCLP(Number(v))}
              />
              <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "12px" }} />
              <Line type="monotone" dataKey="Planificado (PV)" stroke="#2D6BE4" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="5 3" />
              <Line type="monotone" dataKey="Valor Ganado (EV)" stroke="#10B981" strokeWidth={2.5} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="Costo Real (AC)" stroke="#F59E0B" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Tabla historial */}
      {items.length > 0 && (
        <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "#0F172A" }}>
                {["Semana", "Proyecto", "PV", "EV", "AC", "SPI", "CPI"].map(h => (
                  <th key={h} style={{ padding: "10px 14px", textAlign: "left", fontSize: "9.5px", fontWeight: 900, color: "#64748B", textTransform: "uppercase", letterSpacing: "0.08em" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...filtered].reverse().slice(0, 20).map((pt, i) => {
                const idx = calcIndices(pt.pv, pt.ev, pt.ac);
                return (
                  <tr key={pt.id} style={{ borderTop: "1px solid var(--border-subtle)", background: i % 2 === 0 ? "transparent" : "rgba(0,0,0,0.01)" }}>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)", fontFamily: "monospace" }}>{new Date(pt.semana).toLocaleDateString("es-CL")}</td>
                    <td style={{ padding: "10px 14px", fontSize: "12.5px", color: "var(--text-primary)", fontWeight: 500 }}>{pt.proyectoNombre || "—"}</td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "#2D6BE4", fontFamily: "monospace" }}>{formatCLP(pt.pv)}</td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "#10B981", fontFamily: "monospace" }}>{formatCLP(pt.ev)}</td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "#F59E0B", fontFamily: "monospace" }}>{formatCLP(pt.ac)}</td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", fontFamily: "monospace", color: idx.spi >= 1 ? "#059669" : "#DC2626", fontWeight: 700 }}>{idx.spi.toFixed(2)}</td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", fontFamily: "monospace", color: idx.cpi >= 1 ? "#059669" : "#DC2626", fontWeight: 700 }}>{idx.cpi.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,0.6)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
          onClick={() => setShowForm(false)}>
          <form onSubmit={handleSave} onClick={e => e.stopPropagation()}
            style={{ background: "var(--bg-surface)", borderRadius: "16px", padding: "28px", width: "100%", maxWidth: "520px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
              <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: "18px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>Registrar Punto de Avance</h2>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-muted)" }}><X size={18} /></button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Proyecto</label>
                <input type="text" value={form.proyectoNombre} onChange={e => setForm(p => ({ ...p, proyectoNombre: e.target.value }))} style={inp} />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>Fecha / Semana de corte *</label>
                <input type="date" required value={form.semana} onChange={e => setForm(p => ({ ...p, semana: e.target.value }))} style={inp} />
              </div>
              <div>
                <label style={lbl}>PV — Valor Planificado (CLP) *</label>
                <input type="number" required min="0" value={form.pv} onChange={e => setForm(p => ({ ...p, pv: Number(e.target.value) }))} style={inp} placeholder="0" />
              </div>
              <div>
                <label style={lbl}>EV — Valor Ganado (CLP) *</label>
                <input type="number" required min="0" value={form.ev} onChange={e => setForm(p => ({ ...p, ev: Number(e.target.value) }))} style={inp} placeholder="0" />
              </div>
              <div style={{ gridColumn: "span 2" }}>
                <label style={lbl}>AC — Costo Real Acumulado (CLP)</label>
                <input type="number" min="0" value={form.ac} onChange={e => setForm(p => ({ ...p, ac: Number(e.target.value) }))} style={inp} placeholder="0" />
              </div>
            </div>

            {(form.pv > 0 || form.ev > 0) && (
              <div style={{ marginTop: "16px", padding: "14px", background: "rgba(16,185,129,0.06)", borderRadius: "8px", border: "1px solid rgba(16,185,129,0.2)" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#059669", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.06em" }}>Vista previa de índices</div>
                <div style={{ display: "flex", gap: "20px", fontSize: "12px" }}>
                  <span>SPI: <strong style={{ fontFamily: "monospace", color: calcIndices(form.pv, form.ev, form.ac).spi >= 1 ? "#059669" : "#DC2626" }}>{calcIndices(form.pv, form.ev, form.ac).spi.toFixed(2)}</strong></span>
                  <span>CPI: <strong style={{ fontFamily: "monospace", color: calcIndices(form.pv, form.ev, form.ac).cpi >= 1 ? "#059669" : "#DC2626" }}>{calcIndices(form.pv, form.ev, form.ac).cpi.toFixed(2)}</strong></span>
                </div>
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "24px" }}>
              <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "7px", padding: "9px 18px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
              <button type="submit" disabled={saving} style={{ background: "#10B981", color: "#fff", border: "none", borderRadius: "7px", padding: "9px 20px", fontSize: "13px", fontWeight: 700, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>
                {saving ? "Guardando..." : "Registrar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
