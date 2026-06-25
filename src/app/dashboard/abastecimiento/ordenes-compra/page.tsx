"use client";

import React, { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection, query, where, getDocs, addDoc, updateDoc, doc, serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Plus, Search, ShoppingCart, DollarSign, Clock, Users, X, Trash2,
  Building, Calendar, ArrowRight,
} from "lucide-react";
import { ocToCxp } from "@/lib/domain/integraciones/ocToCxp";

// ─── Tipos ────────────────────────────────────────────────────────────────────
type EstadoOC = "Borrador" | "Enviada" | "Recibida" | "Pagada";

interface ItemOC {
  descripcion: string;
  cantidad: number;
  unidad: string;
  precioUnitario: number;
  total: number;
}

interface OrdenCompra {
  id: string;
  numeroOC: string;
  proveedor: string;
  rutProveedor?: string;
  proyecto: string;
  fechaEmision: string;
  fechaEntregaEstimada?: string;
  items: ItemOC[];
  montoNeto: number;
  montoIva: number;
  montoTotal: number;
  estado: EstadoOC;
  organizationId: string;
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

const ESTADO_FLOW: Record<EstadoOC, EstadoOC | null> = {
  Borrador: "Enviada", Enviada: "Recibida", Recibida: "Pagada", Pagada: null,
};
const ESTADO_COLOR: Record<EstadoOC, { bg: string; color: string; border?: string }> = {
  Borrador: { bg: "var(--bg-elevated)", color: "var(--text-muted)", border: "1px solid var(--border-subtle)" },
  Enviada:  { bg: "rgba(45,107,228,0.08)", color: "var(--primary)", border: "1px solid rgba(45,107,228,0.2)" },
  Recibida: { bg: "rgba(217,119,6,0.1)", color: "var(--status-warning)" },
  Pagada:   { bg: "rgba(22,163,74,0.1)", color: "var(--status-success)" },
};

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

function EstadoBadge({ estado }: { estado: EstadoOC }) {
  const s = ESTADO_COLOR[estado];
  return (
    <span style={{ padding: "3px 8px", background: s.bg, color: s.color, border: s.border, borderRadius: 4, fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", whiteSpace: "nowrap" }}>
      {estado === "Recibida" ? "Material en Obra" : estado}
    </span>
  );
}

function ItemRow({ item, idx, onChange, onRemove }: { item: ItemOC; idx: number; onChange: (i: number, f: keyof ItemOC, v: string | number) => void; onRemove: (i: number) => void }) {
  const sm: React.CSSProperties = { ...inputSt, fontSize: 12, padding: "6px 8px" };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "2fr 70px 70px 120px 120px 28px", gap: 6, alignItems: "center" }}>
      <input placeholder="Descripción del ítem" value={item.descripcion} onChange={(e) => onChange(idx, "descripcion", e.target.value)} style={sm} required />
      <input type="number" placeholder="Cant." value={item.cantidad || ""} onChange={(e) => onChange(idx, "cantidad", Number(e.target.value))} style={sm} min={0} />
      <input placeholder="Und." value={item.unidad} onChange={(e) => onChange(idx, "unidad", e.target.value)} style={sm} />
      <input type="number" placeholder="P. Unit." value={item.precioUnitario || ""} onChange={(e) => onChange(idx, "precioUnitario", Number(e.target.value))} style={sm} min={0} />
      <div style={{ fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--text-secondary)", padding: "6px 8px", background: "var(--bg-elevated)", borderRadius: 7, textAlign: "right" }}>{fmt(item.total)}</div>
      <button type="button" onClick={() => onRemove(idx)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--status-error)", padding: 2 }}><Trash2 size={13} /></button>
    </div>
  );
}

export default function OrdenesCompraPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<OrdenCompra[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [advancingId, setAdvancingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const emptyForm = { numeroOC: "", proveedor: "", rutProveedor: "", proyecto: "", fechaEmision: new Date().toISOString().slice(0, 10), fechaEntregaEstimada: "", estado: "Borrador" as EstadoOC };
  const [form, setForm] = useState(emptyForm);
  const [lineItems, setLineItems] = useState<ItemOC[]>([{ descripcion: "", cantidad: 1, unidad: "un", precioUnitario: 0, total: 0 }]);

  const fetchData = useCallback(async () => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    try {
      const snap = await getDocs(query(collection(db, "abastecimiento_oc"), where("organizationId", "==", sesion.organizationId)));
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() } as OrdenCompra)).sort((a, b) => new Date(b.fechaEmision).getTime() - new Date(a.fechaEmision).getTime()));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [user, sesion]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  const handleItemChange = (idx: number, field: keyof ItemOC, value: string | number) => {
    setLineItems((prev) => prev.map((it, i) => {
      if (i !== idx) return it;
      const next = { ...it, [field]: value };
      next.total = Math.round(next.cantidad * next.precioUnitario);
      return next;
    }));
  };

  const montoNeto = lineItems.reduce((s, it) => s + it.total, 0);
  const montoIva = Math.round(montoNeto * 0.19);
  const montoTotal = montoNeto + montoIva;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const data = { ...form, items: lineItems.filter((it) => it.descripcion), montoNeto, montoIva, montoTotal, organizationId: sesion.organizationId, creadoEn: serverTimestamp() };
      const ref = await addDoc(collection(db, "abastecimiento_oc"), data);
      setItems((prev) => [{ id: ref.id, ...data } as OrdenCompra, ...prev]);
      setShowModal(false);
      setForm(emptyForm);
      setLineItems([{ descripcion: "", cantidad: 1, unidad: "un", precioUnitario: 0, total: 0 }]);
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  const avanzarEstado = async (oc: OrdenCompra) => {
    const siguiente = ESTADO_FLOW[oc.estado];
    if (!siguiente) return;
    setAdvancingId(oc.id);
    try {
      await updateDoc(doc(db, "abastecimiento_oc", oc.id), { estado: siguiente });
      if (siguiente === "Recibida" && sesion?.organizationId) {
        for (const it of (oc.items || [])) {
          await addDoc(collection(db, "bodega_movimientos"), {
            organizationId: sesion.organizationId,
            tipo: "ingreso", origen: "oc", origenId: oc.id,
            descripcion: it.descripcion, cantidad: it.cantidad, unidad: it.unidad,
            proyecto: oc.proyecto, proveedor: oc.proveedor,
            fecha: new Date().toISOString().split("T")[0], creadoEn: serverTimestamp(),
          });
        }
        // Genera CxP automática al recibir mercadería (obligación de pago)
        try {
          await ocToCxp({ ...oc, organizationId: sesion.organizationId });
        } catch (err) {
          console.error("CxP no registrada:", err);
        }
      }
      setItems((prev) => prev.map((o) => o.id === oc.id ? { ...o, estado: siguiente } : o));
    } catch (err) { console.error(err); }
    finally { setAdvancingId(null); }
  };

  const filtered = items.filter((it) => {
    const q = search.toLowerCase();
    return it.numeroOC.toLowerCase().includes(q) || it.proveedor.toLowerCase().includes(q) || it.proyecto.toLowerCase().includes(q);
  });

  const pendientes = items.filter((i) => i.estado === "Borrador" || i.estado === "Enviada").length;
  const comprometido = items.filter((i) => i.estado !== "Pagada").reduce((s, i) => s + i.montoTotal, 0);
  const proveedores = new Set(items.map((i) => i.proveedor)).size;

  if (loading) return (
    <div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <p style={{ color: "var(--text-muted)", fontSize: 13 }}>Cargando órdenes de compra...</p>
    </div>
  );

  return (
    <div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh" }}>
      <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
        style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 700, color: "var(--text-primary)", margin: 0 }}>Órdenes de Compra</h1>
          <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 4 }}>Flujo: Borrador → Enviada → Recibida (actualiza bodega) → Pagada</p>
        </div>
        <button onClick={() => { setShowModal(true); setForm(emptyForm); setLineItems([{ descripcion: "", cantidad: 1, unidad: "un", precioUnitario: 0, total: 0 }]); }}
          style={{ display: "flex", alignItems: "center", gap: 7, background: "var(--primary)", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
          <Plus size={15} />Nueva OC
        </button>
      </motion.div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
        <KpiCard label="OCs pendientes" value={String(pendientes)} icon={Clock} color="var(--status-warning)" delay={0.05} />
        <KpiCard label="Monto comprometido" value={fmt(comprometido)} icon={DollarSign} color="var(--primary)" delay={0.1} />
        <KpiCard label="Proveedores activos" value={String(proveedores)} icon={Users} color="var(--status-success)" delay={0.15} />
      </div>

      <div style={{ position: "relative", width: 320, marginBottom: 16 }}>
        <Search size={13} color="var(--text-muted)" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
        <input type="text" placeholder="Buscar por N° OC, proveedor o proyecto…" value={search} onChange={(e) => setSearch(e.target.value)} style={{ ...inputSt, paddingLeft: 32 }} />
      </div>

      {filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{ padding: 56, textAlign: "center", background: "var(--bg-surface)", border: "1px dashed var(--border-default)", borderRadius: 12 }}>
          <ShoppingCart size={28} color="var(--text-muted)" style={{ margin: "0 auto 10px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>{items.length === 0 ? "Sin órdenes de compra." : "Sin resultados."}</p>
        </motion.div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((oc, i) => {
            const siguiente = ESTADO_FLOW[oc.estado];
            const expanded = expandedId === oc.id;
            return (
              <motion.div key={oc.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "12px 18px", display: "grid", gridTemplateColumns: "130px 1fr 1fr 130px 140px auto", gap: 14, alignItems: "center" }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, fontFamily: "var(--font-mono)", color: "var(--primary)" }}>{oc.numeroOC || `OC-${oc.id.slice(0, 6)}`}</div>
                    <div style={{ fontSize: 10, color: "var(--text-muted)", marginTop: 2, display: "flex", alignItems: "center", gap: 3 }}><Calendar size={10} />{new Date(oc.fechaEmision).toLocaleDateString("es-CL")}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>{oc.proveedor}</div>
                    {oc.rutProveedor && <div style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>{oc.rutProveedor}</div>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: "var(--text-secondary)" }}><Building size={12} color="var(--text-muted)" />{oc.proyecto}</div>
                  <div>
                    <div style={{ fontSize: 9.5, color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase" }}>Total c/IVA</div>
                    <div style={{ fontSize: 14, fontWeight: 700, fontFamily: "var(--font-mono)", color: "var(--text-primary)" }}>{fmt(oc.montoTotal)}</div>
                  </div>
                  <EstadoBadge estado={oc.estado} />
                  <div style={{ display: "flex", gap: 6 }}>
                    <button onClick={() => setExpandedId(expanded ? null : oc.id)}
                      style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)", borderRadius: 6, padding: "5px 8px", fontSize: 11, color: "var(--text-muted)", cursor: "pointer" }}>
                      {expanded ? "Cerrar" : "Items"}
                    </button>
                    {siguiente && (
                      <button onClick={() => avanzarEstado(oc)} disabled={advancingId === oc.id}
                        style={{ display: "flex", alignItems: "center", gap: 4, background: "var(--bg-elevated)", border: "1px solid var(--border-default)", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 600, color: "var(--text-secondary)", cursor: advancingId === oc.id ? "not-allowed" : "pointer", whiteSpace: "nowrap" }}>
                        {advancingId === oc.id ? "…" : <><ArrowRight size={10} />{siguiente === "Recibida" ? "Recepcionar" : siguiente}</>}
                      </button>
                    )}
                  </div>
                </div>
                <AnimatePresence>
                  {expanded && (
                    <motion.div key="items" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} style={{ overflow: "hidden" }}>
                      <div style={{ borderTop: "1px solid var(--border-subtle)", padding: "12px 18px", background: "var(--bg-base)" }}>
                        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                          <thead>
                            <tr>{["Descripción", "Cant.", "Und.", "P. Unit.", "Total"].map((h) => (
                              <th key={h} style={{ textAlign: "left", padding: "4px 8px", fontSize: 9.5, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em" }}>{h}</th>
                            ))}</tr>
                          </thead>
                          <tbody>
                            {(oc.items || []).map((it, ii) => (
                              <tr key={ii} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                                <td style={{ padding: "6px 8px", color: "var(--text-primary)" }}>{it.descripcion}</td>
                                <td style={{ padding: "6px 8px", color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>{it.cantidad}</td>
                                <td style={{ padding: "6px 8px", color: "var(--text-muted)" }}>{it.unidad}</td>
                                <td style={{ padding: "6px 8px", color: "var(--text-secondary)", fontFamily: "var(--font-mono)" }}>{fmt(it.precioUnitario)}</td>
                                <td style={{ padding: "6px 8px", color: "var(--text-primary)", fontWeight: 700, fontFamily: "var(--font-mono)" }}>{fmt(it.total)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end", gap: 20, fontSize: 12 }}>
                          <span style={{ color: "var(--text-muted)" }}>Neto: <b style={{ fontFamily: "var(--font-mono)", color: "var(--text-secondary)" }}>{fmt(oc.montoNeto)}</b></span>
                          <span style={{ color: "var(--text-muted)" }}>IVA: <b style={{ fontFamily: "var(--font-mono)", color: "var(--status-warning)" }}>{fmt(oc.montoIva)}</b></span>
                          <span style={{ color: "var(--text-muted)" }}>Total: <b style={{ fontFamily: "var(--font-mono)", color: "var(--text-primary)", fontSize: 14 }}>{fmt(oc.montoTotal)}</b></span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <>
            <motion.div key="ov" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowModal(false)}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 999 }} />
            <motion.div key="pnl" initial={{ opacity: 0, x: "100%" }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
              style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: 640, background: "var(--bg-surface)", borderLeft: "1px solid var(--border-subtle)", zIndex: 1000, display: "flex", flexDirection: "column" }}>
              <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-display)" }}>Nueva Orden de Compra</h2>
                  <p style={{ margin: "3px 0 0", fontSize: 11, color: "var(--text-muted)" }}>IVA 19% calculado automáticamente · bodega actualiza al recepcionar</p>
                </div>
                <button onClick={() => setShowModal(false)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4 }}><X size={18} /></button>
              </div>
              <form onSubmit={handleSave} style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 18 }}>
                <div>
                  <p style={{ ...labelSt, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Encabezado</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div><label style={labelSt}>N° de OC</label><input value={form.numeroOC} onChange={(e) => setForm(p => ({ ...p, numeroOC: e.target.value }))} placeholder="OC-2025-001" required style={inputSt} /></div>
                    <div><label style={labelSt}>Proyecto</label><input value={form.proyecto} onChange={(e) => setForm(p => ({ ...p, proyecto: e.target.value }))} required style={inputSt} /></div>
                    <div style={{ gridColumn: "span 2" }}><label style={labelSt}>Proveedor</label><input value={form.proveedor} onChange={(e) => setForm(p => ({ ...p, proveedor: e.target.value }))} required style={inputSt} /></div>
                    <div><label style={labelSt}>RUT Proveedor</label><input value={form.rutProveedor} onChange={(e) => setForm(p => ({ ...p, rutProveedor: e.target.value }))} placeholder="76.123.456-7" style={inputSt} /></div>
                    <div><label style={labelSt}>Fecha emisión</label><input type="date" value={form.fechaEmision} onChange={(e) => setForm(p => ({ ...p, fechaEmision: e.target.value }))} required style={inputSt} /></div>
                    <div><label style={labelSt}>Entrega estimada</label><input type="date" value={form.fechaEntregaEstimada} onChange={(e) => setForm(p => ({ ...p, fechaEntregaEstimada: e.target.value }))} style={inputSt} /></div>
                    <div><label style={labelSt}>Estado inicial</label>
                      <select value={form.estado} onChange={(e) => setForm(p => ({ ...p, estado: e.target.value as EstadoOC }))} style={inputSt}>
                        <option value="Borrador">Borrador</option><option value="Enviada">Enviada</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                    <p style={{ ...labelSt, fontSize: 9, color: "var(--primary)", margin: 0 }}>● Items de la orden</p>
                    <button type="button" onClick={() => setLineItems(p => [...p, { descripcion: "", cantidad: 1, unidad: "un", precioUnitario: 0, total: 0 }])}
                      style={{ display: "flex", alignItems: "center", gap: 5, background: "var(--primary-muted)", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 700, color: "var(--primary)", cursor: "pointer" }}>
                      <Plus size={11} />Agregar ítem
                    </button>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "2fr 70px 70px 120px 120px 28px", gap: 6, marginBottom: 6 }}>
                    {["Descripción", "Cant.", "Und.", "P. Unit.", "Total", ""].map((h) => (
                      <div key={h} style={{ fontSize: 9.5, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.07em" }}>{h}</div>
                    ))}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {lineItems.map((it, idx) => (
                      <ItemRow key={idx} item={it} idx={idx} onChange={handleItemChange} onRemove={(i) => setLineItems(p => p.filter((_, ii) => ii !== i))} />
                    ))}
                  </div>
                </div>
                {montoNeto > 0 && (
                  <div style={{ background: "var(--bg-base)", borderRadius: 10, padding: 14, border: "1px solid var(--border-subtle)" }}>
                    {[{ label: "Subtotal Neto", value: fmt(montoNeto), color: "var(--text-primary)" }, { label: "IVA 19%", value: `+${fmt(montoIva)}`, color: "var(--status-warning)" }].map(({ label, value, color }) => (
                      <div key={label} style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                        <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{label}</span>
                        <span style={{ fontSize: 12, fontFamily: "var(--font-mono)", fontWeight: 600, color }}>{value}</span>
                      </div>
                    ))}
                    <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 8, display: "flex", justifyContent: "space-between" }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>TOTAL BRUTO</span>
                      <span style={{ fontSize: 17, fontWeight: 800, fontFamily: "var(--font-mono)", color: "var(--primary)" }}>{fmt(montoTotal)}</span>
                    </div>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8, borderTop: "1px solid var(--border-subtle)", marginTop: "auto" }}>
                  <button type="button" onClick={() => setShowModal(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
                  <button type="submit" disabled={saving} style={{ background: saving ? "var(--text-muted)" : "var(--primary)", color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 700, cursor: saving ? "not-allowed" : "pointer" }}>
                    {saving ? "Guardando…" : "Crear OC"}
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
