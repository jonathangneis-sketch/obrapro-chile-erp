"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useProGate } from "@/hooks/useProGate";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Plus,
  Search,
  FileText,
  User,
  Calendar,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Download,
  X,
} from "lucide-react";

// ─── Tipos ────────────────────────────────────────────────────────────────────
interface Liquidacion {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  periodo: string;
  sueldoBase: number;
  horasExtra: number;
  asignacionMovilidad: number;
  viaticos: number;
  totalHaberes: number;
  descAFP: number;
  descSalud: number;
  descCesantia: number;
  descOtros: number;
  totalDescuentos: number;
  liquido: number;
  estado: "Borrador" | "Emitida" | "Pagada";
  organizationId: string;
}

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  sueldo_base: number;
  afp: string;
  isapre: string;
}

// ─── Normativa CT Arts. 41–68 ─────────────────────────────────────────────────
const TASA_AFP = 0.1238;
const TASA_SALUD = 0.07;
const TASA_CESANTIA = 0.006;

function calcularLiquidacion(
  sueldoBase: number,
  horasExtra: number,
  asignacionMovilidad: number,
  viaticos: number,
  descOtros: number
) {
  const imponible = sueldoBase + horasExtra;
  const noImponibles = asignacionMovilidad + viaticos;
  const totalHaberes = imponible + noImponibles;
  const descAFP = Math.round(imponible * TASA_AFP);
  const descSalud = Math.round(imponible * TASA_SALUD);
  const descCesantia = Math.round(imponible * TASA_CESANTIA);
  const totalDescuentos = descAFP + descSalud + descCesantia + descOtros;
  const liquido = totalHaberes - totalDescuentos;
  return { totalHaberes, descAFP, descSalud, descCesantia, totalDescuentos, liquido };
}

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

const inputSt: React.CSSProperties = {
  width: "100%", padding: "8px 12px", background: "var(--bg-base)",
  border: "1px solid var(--border-default)", borderRadius: 7,
  color: "var(--text-primary)", fontSize: 13, outline: "none", boxSizing: "border-box",
};
const labelSt: React.CSSProperties = {
  display: "block", marginBottom: 5, fontSize: 10, fontWeight: 700,
  color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em",
};

// ─── PDF Export via jsPDF ─────────────────────────────────────────────────────
async function exportarPDF(liq: Liquidacion) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const lm = 20, rm = 190;

  doc.setFillColor(45, 107, 228);
  doc.rect(0, 0, 216, 20, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("LIQUIDACIÓN DE SUELDO", lm, 13);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Período: ${liq.periodo}`, rm, 13, { align: "right" });

  doc.setTextColor(30, 30, 30);
  doc.setFontSize(10);
  let y = 30;
  const row = (label: string, value: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.text(label, lm, y);
    doc.text(value, rm, y, { align: "right" });
    y += 7;
  };
  const line = () => { doc.line(lm, y, rm, y); y += 5; };

  row("Trabajador", liq.trabajadorNombre);
  row("RUT", liq.rut);
  row("Estado", liq.estado);
  line();
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text("HABERES", lm, y); y += 5; doc.setFontSize(10);
  row("Sueldo Base", fmt(liq.sueldoBase));
  row("Horas Extra (imponible)", fmt(liq.horasExtra));
  row("Asign. Movilización (N.I.)", fmt(liq.asignacionMovilidad));
  row("Viáticos (N.I.)", fmt(liq.viaticos));
  row("TOTAL HABERES", fmt(liq.totalHaberes), true);
  line();
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.text(`DESCUENTOS (CT Arts. 58–68)`, lm, y); y += 5; doc.setFontSize(10);
  row(`AFP ${(TASA_AFP * 100).toFixed(2)}%`, `− ${fmt(liq.descAFP)}`);
  row(`Salud ${(TASA_SALUD * 100).toFixed(0)}%`, `− ${fmt(liq.descSalud)}`);
  row(`Seg. Cesantía ${(TASA_CESANTIA * 100).toFixed(1)}%`, `− ${fmt(liq.descCesantia)}`);
  if (liq.descOtros) row("Otros descuentos", `− ${fmt(liq.descOtros)}`);
  row("TOTAL DESCUENTOS", `− ${fmt(liq.totalDescuentos)}`, true);
  y += 4;
  doc.setFillColor(45, 107, 228);
  doc.rect(lm, y - 2, rm - lm, 11, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("LÍQUIDO A PAGAR", lm + 3, y + 5);
  doc.text(fmt(liq.liquido), rm - 3, y + 5, { align: "right" });
  doc.save(`Liq_${liq.trabajadorNombre.replace(/ /g, "_")}_${liq.periodo}.pdf`);
}

// ─── Sub-componentes ──────────────────────────────────────────────────────────
function KpiCard({ label, value, icon: Icon, color, delay }: { label: string; value: string; icon: React.ElementType; color: string; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.2 }}
      style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: "16px 20px", display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: 38, height: 38, borderRadius: 10, background: `${color}18`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon size={18} color={color} />
      </div>
      <div>
        <div style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-mono)", lineHeight: 1 }}>{value}</div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>{label}</div>
      </div>
    </motion.div>
  );
}

function EstadoBadge({ estado }: { estado: Liquidacion["estado"] }) {
  const map: Record<Liquidacion["estado"], { bg: string; color: string; border?: string }> = {
    Borrador: { bg: "var(--bg-elevated)", color: "var(--text-muted)", border: "1px solid var(--border-subtle)" },
    Emitida: { bg: "rgba(45,107,228,0.08)", color: "var(--primary)", border: "1px solid rgba(45,107,228,0.2)" },
    Pagada: { bg: "rgba(22,163,74,0.1)", color: "var(--status-success)" },
  };
  const s = map[estado];
  return (
    <span style={{ padding: "3px 8px", background: s.bg, color: s.color, border: s.border, borderRadius: 4, fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>
      {estado}
    </span>
  );
}

// ─── Inner (usa useSearchParams) ──────────────────────────────────────────────
function LiquidacionesInner() {
  const { user, sesion } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { requirePro } = useProGate();

  const [items, setItems] = useState<Liquidacion[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);

  const emptyForm = {
    trabajadorId: "", trabajadorNombre: "", rut: "", afp: "", isapre: "",
    periodo: new Date().toISOString().slice(0, 7),
    sueldoBase: 0, horasExtra: 0, asignacionMovilidad: 0, viaticos: 0, descOtros: 0,
    estado: "Borrador" as Liquidacion["estado"],
  };
  const [form, setForm] = useState(emptyForm);

  const preselId = searchParams.get("id");

  const fetchData = useCallback(async () => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    try {
      const orgId = sesion.organizationId;
      const [snapLiq, snapTrab] = await Promise.all([
        getDocs(query(collection(db, "liquidaciones"), where("organizationId", "==", orgId))),
        getDocs(query(collection(db, "trabajadores"), where("organizationId", "==", orgId))),
      ]);
      setItems(snapLiq.docs.map((d) => ({ id: d.id, ...d.data() } as Liquidacion))
        .sort((a, b) => b.periodo.localeCompare(a.periodo)));
      const trabs = snapTrab.docs.map((d) => ({
        id: d.id,
        nombre: d.data().nombre as string,
        rut: d.data().rut as string,
        sueldo_base: (d.data().sueldo_base as number) || 0,
        afp: (d.data().afp as string) || "Modelo",
        isapre: (d.data().isapre as string) || "FONASA",
      }));
      setTrabajadores(trabs);
      if (preselId) {
        const t = trabs.find((x) => x.id === preselId);
        if (t) {
          setForm((p) => ({ ...p, trabajadorId: t.id, trabajadorNombre: t.nombre, rut: t.rut, sueldoBase: t.sueldo_base, afp: t.afp, isapre: t.isapre }));
          setShowModal(true);
        }
        router.replace("/dashboard/rrhh/liquidaciones");
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [user, sesion, preselId, router]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const t = trabajadores.find((x) => x.id === e.target.value);
    if (t) setForm((p) => ({ ...p, trabajadorId: t.id, trabajadorNombre: t.nombre, rut: t.rut, sueldoBase: t.sueldo_base, afp: t.afp, isapre: t.isapre }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const nums = ["sueldoBase", "horasExtra", "asignacionMovilidad", "viaticos", "descOtros"];
    setForm((p) => ({ ...p, [name]: nums.includes(name) ? Number(value) : value }));
  };

  const calc = calcularLiquidacion(form.sueldoBase, form.horasExtra, form.asignacionMovilidad, form.viaticos, form.descOtros);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !form.trabajadorId) return;
    setSaving(true);
    try {
      const data = { ...form, ...calc, organizationId: sesion.organizationId, creadoEn: serverTimestamp() };
      const ref = await addDoc(collection(db, "liquidaciones"), data);
      setItems((prev) => [{ id: ref.id, ...form, ...calc, organizationId: sesion.organizationId }, ...prev]);
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const handleExport = async (liq: Liquidacion) => {
    setExporting(liq.id);
    try { await exportarPDF(liq); } finally { setExporting(null); }
  };

  const filtered = items.filter((it) => {
    const q = search.toLowerCase();
    return it.trabajadorNombre.toLowerCase().includes(q) || it.rut.includes(q) || it.periodo.includes(q);
  });

  const totalNomina = items.filter((i) => i.estado !== "Borrador").reduce((s, i) => s + i.liquido, 0);
  const pendientes = items.filter((i) => i.estado === "Emitida").length;
  const pagadas = items.filter((i) => i.estado === "Pagada").length;

  if (loading) return (
    <div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <p style={{ color: "var(--text-muted)", fontSize: 13 }}>Cargando liquidaciones...</p>
    </div>
  );

  return (
    <div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* Cabecera */}
      <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
        style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{
              width: "48px", height: "48px", borderRadius: "16px",
              background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <FileText size={22} color="#10b981" />
          </div>
          <div>
            <h1 style={{ fontSize: "30px", fontWeight: 900, color: "var(--text-primary)", letterSpacing: "-0.03em", margin: 0 }}>
              Liquidaciones de Sueldo
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "4px 0 0 0" }}>
              Cálculo y archivo de liquidaciones · Normativa laboral chilena
            </p>
          </div>
        </div>
        <button onClick={() => { setShowModal(true); setForm(emptyForm); }}
          style={{ display: "flex", alignItems: "center", gap: 7, background: "var(--primary)", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
          <Plus size={15} />Emitir Liquidación
        </button>
      </motion.div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
        <KpiCard label="Total nómina emitida" value={fmt(totalNomina)} icon={DollarSign} color="var(--primary)" delay={0.05} />
        <KpiCard label="Pendientes de pago" value={String(pendientes)} icon={TrendingUp} color="var(--status-warning)" delay={0.1} />
        <KpiCard label="Liquidaciones pagadas" value={String(pagadas)} icon={CheckCircle2} color="var(--status-success)" delay={0.15} />
      </div>

      {/* Búsqueda */}
      <div style={{ position: "relative", width: 320, marginBottom: 16 }}>
        <Search size={13} color="var(--text-muted)" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
        <input type="text" placeholder="Buscar por trabajador, RUT o periodo…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputSt, paddingLeft: 32 }} />
      </div>

      {/* Tabla */}
      {filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{ padding: 56, textAlign: "center", background: "var(--bg-surface)", border: "1px dashed var(--border-default)", borderRadius: 12 }}>
          <FileText size={28} color="var(--text-muted)" style={{ margin: "0 auto 10px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>{items.length === 0 ? "Sin liquidaciones emitidas." : "Sin resultados."}</p>
        </motion.div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          style={{ background: "var(--bg-surface)", borderRadius: 12, border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {["Trabajador", "RUT", "Periodo", "Haberes", "Descuentos", "Líquido", "Estado", ""].map((h) => (
                  <th key={h} style={{ padding: "9px 14px", textAlign: "left", fontSize: 9.5, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.08em", borderBottom: "1px solid var(--border-subtle)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, i) => (
                <motion.tr key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}
                  style={{ borderBottom: "1px solid var(--border-subtle)", background: "transparent", transition: "background 0.1s" }}
                  onMouseEnter={e => (e.currentTarget as HTMLTableRowElement).style.background = "var(--bg-elevated)"}
                  onMouseLeave={e => (e.currentTarget as HTMLTableRowElement).style.background = "transparent"}>
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <div style={{ width: 28, height: 28, borderRadius: "50%", background: "var(--primary-muted)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <User size={13} color="var(--primary)" />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>{item.trabajadorNombre}</span>
                    </div>
                  </td>
                  <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>{item.rut}</td>
                  <td style={{ padding: "14px 16px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--text-primary)", fontWeight: 600 }}>
                      <Calendar size={11} color="var(--text-muted)" />{item.periodo}
                    </span>
                  </td>
                  <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>{fmt(item.totalHaberes)}</td>
                  <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--status-error)", fontFamily: "var(--font-mono)" }}>−{fmt(item.totalDescuentos)}</td>
                  <td style={{ padding: "14px 16px", fontSize: 13, fontWeight: 700, color: "var(--status-success)", fontFamily: "var(--font-mono)" }}>{fmt(item.liquido)}</td>
                  <td style={{ padding: "14px 16px" }}><EstadoBadge estado={item.estado} /></td>
                  <td style={{ padding: "14px 16px" }}>
                    <button onClick={() => requirePro(() => handleExport(item), "pdfExport")} disabled={exporting === item.id}
                      style={{ display: "flex", alignItems: "center", gap: 5, background: "var(--bg-base)", border: "1px solid var(--border-default)", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", cursor: "pointer" }}>
                      <Download size={11} />{exporting === item.id ? "…" : "PDF"}
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: "8px 14px", borderTop: "1px solid var(--border-subtle)", fontSize: 11, color: "var(--text-muted)" }}>{filtered.length} liquidacion{filtered.length !== 1 ? "es" : ""}</div>
        </motion.div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <>
            <motion.div key="ov" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 999 }} />
            <motion.div key="pnl"
              initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: 560, background: "var(--bg-surface)", borderLeft: "1px solid var(--border-subtle)", zIndex: 1000, display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-display)" }}>Emitir Liquidación</h2>
                  <p style={{ margin: "3px 0 0", fontSize: 11, color: "var(--text-muted)" }}>Cálculo automático — normativa CT chilena</p>
                </div>
                <button onClick={() => setShowModal(false)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4 }}><X size={18} /></button>
              </div>
              <form onSubmit={handleSave} style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20 }}>
                <div>
                  <p style={{ ...labelSt, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Trabajador y periodo</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div style={{ gridColumn: "span 2" }}>
                      <label style={labelSt}>Trabajador</label>
                      <select name="trabajadorId" value={form.trabajadorId} onChange={handleTrabajadorSelect} required style={inputSt}>
                        <option value="">— Selecciona —</option>
                        {trabajadores.map((t) => <option key={t.id} value={t.id}>{t.nombre} ({t.rut})</option>)}
                      </select>
                    </div>
                    <div><label style={labelSt}>Periodo</label><input type="month" name="periodo" value={form.periodo} onChange={handleChange} required style={inputSt} /></div>
                    <div>
                      <label style={labelSt}>Estado</label>
                      <select name="estado" value={form.estado} onChange={handleChange} style={inputSt}>
                        <option value="Borrador">Borrador</option>
                        <option value="Emitida">Emitida</option>
                        <option value="Pagada">Pagada</option>
                      </select>
                    </div>
                    {form.afp && (
                      <div style={{ gridColumn: "span 2", display: "flex", gap: 8 }}>
                        <span style={{ fontSize: 11, padding: "3px 8px", background: "var(--bg-elevated)", borderRadius: 4, color: "var(--text-secondary)", border: "1px solid var(--border-subtle)" }}>AFP: {form.afp}</span>
                        <span style={{ fontSize: 11, padding: "3px 8px", background: "var(--bg-elevated)", borderRadius: 4, color: "var(--text-secondary)", border: "1px solid var(--border-subtle)" }}>{form.isapre}</span>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <p style={{ ...labelSt, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Haberes y descuentos</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div style={{ gridColumn: "span 2" }}><label style={labelSt}>Sueldo base ($)</label><input type="number" name="sueldoBase" value={form.sueldoBase} onChange={handleChange} min={0} step={10000} required style={inputSt} /></div>
                    <div><label style={labelSt}>Horas extras ($)</label><input type="number" name="horasExtra" value={form.horasExtra} onChange={handleChange} min={0} style={inputSt} /></div>
                    <div><label style={labelSt}>Otros descuentos ($)</label><input type="number" name="descOtros" value={form.descOtros} onChange={handleChange} min={0} style={inputSt} /></div>
                    <div><label style={labelSt}>Asign. movilización N.I. ($)</label><input type="number" name="asignacionMovilidad" value={form.asignacionMovilidad} onChange={handleChange} min={0} style={inputSt} /></div>
                    <div><label style={labelSt}>Viáticos N.I. ($)</label><input type="number" name="viaticos" value={form.viaticos} onChange={handleChange} min={0} style={inputSt} /></div>
                  </div>
                </div>
                {/* Resumen */}
                <div style={{ background: "var(--bg-base)", borderRadius: 10, padding: 16, border: "1px solid var(--border-subtle)" }}>
                  <p style={{ ...labelSt, fontSize: 9, marginBottom: 10, color: "var(--primary)" }}>● Resumen automático</p>
                  {[
                    { label: "Total Haberes", value: fmt(calc.totalHaberes), color: "var(--text-primary)" },
                    { label: `AFP ${(TASA_AFP*100).toFixed(2)}%`, value: `−${fmt(calc.descAFP)}`, color: "var(--status-error)" },
                    { label: "Salud 7%", value: `−${fmt(calc.descSalud)}`, color: "var(--status-error)" },
                    { label: "Seg. Cesantía 0.6%", value: `−${fmt(calc.descCesantia)}`, color: "var(--status-error)" },
                  ].map(({ label, value, color }) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{label}</span>
                      <span style={{ fontSize: 12, fontFamily: "var(--font-mono)", fontWeight: 600, color }}>{value}</span>
                    </div>
                  ))}
                  <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 10, display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: "var(--text-primary)" }}>LÍQUIDO A PAGAR</span>
                    <span style={{ fontSize: 18, fontWeight: 800, fontFamily: "var(--font-mono)", color: "var(--status-success)" }}>{fmt(calc.liquido)}</span>
                  </div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8, borderTop: "1px solid var(--border-subtle)", marginTop: "auto" }}>
                  <button type="button" onClick={() => setShowModal(false)}
                    style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
                  <button type="submit" disabled={saving || !form.trabajadorId}
                    style={{ background: (!form.trabajadorId || saving) ? "var(--text-muted)" : "var(--primary)", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700, cursor: (!form.trabajadorId || saving) ? "not-allowed" : "pointer" }}>
                    {saving ? "Procesando…" : "Emitir Liquidación"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function LiquidacionesPage() {
  return (
    <Suspense fallback={<div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}><p style={{ color: "var(--text-muted)", fontSize: 13 }}>Cargando...</p></div>}>
      <LiquidacionesInner />
    </Suspense>
  );
}
