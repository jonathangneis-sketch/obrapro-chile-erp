"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { collection, query, where, getDocs, addDoc, doc, updateDoc, serverTimestamp, FieldValue } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, ArrowDownRight, ArrowUpRight, PackageSearch, Search, AlertTriangle, AlertCircle, CheckCircle2, Box } from "lucide-react";

// --- Tipos ---
interface ItemInventario {
  id: string;
  codigo: string;
  descripcion: string;
  unidad: string;
  stockActual: number;
  stockMinimo: number;
  montoUnitario: number;
  ubicacion: string;
  organizationId: string;
  projectId?: string;
}

interface MovimientoBodega {
  tipo: "ENTRADA" | "SALIDA";
  itemId: string;
  cantidad: number;
  proveedor?: string;
  destinatario?: string;
  observacion?: string;
  organizationId: string;
  projectId: string;
  _ts: FieldValue;
}

// --- Helpers ---
const formatCLP = (val: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(val);

// --- Componente Principal ---
export default function BodegaCentralPage() {
  const { user, sesion } = useAuth();
  
  const [items, setItems] = useState<ItemInventario[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");

  const [modalItemOpen, setModalItemOpen] = useState(false);
  const [modalMovOpen, setModalMovOpen] = useState(false);

  const [formItem, setFormItem] = useState<Partial<ItemInventario>>({
    codigo: "", descripcion: "", unidad: "un", stockActual: 0, stockMinimo: 0, montoUnitario: 0, ubicacion: ""
  });
  
  const [formMov, setFormMov] = useState<Partial<MovimientoBodega>>({
    tipo: "ENTRADA", itemId: "", cantidad: 0, proveedor: "", destinatario: "", observacion: ""
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isGuest = user?.isAnonymous || (user?.uid?.startsWith("demo-") ?? false);

  const fetchData = async () => {
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const q = query(
        collection(db, "activos_inventario"),
        where("organizationId", "==", sesion.organizationId),
        where("projectId", "==", "BODEGA_CENTRAL")
      );
      const snap = await getDocs(q);
      const data: ItemInventario[] = snap.docs.map(d => ({ id: d.id, ...d.data() } as ItemInventario));
      setItems(data);
    } catch (e) {
      console.error(e);
      toast.error("Error al cargar inventario");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
  }, [sesion?.organizationId, isGuest]);

  const itemsFiltrados = useMemo(() => {
    if (!busqueda) return items;
    const term = busqueda.toLowerCase();
    return items.filter(
      (it) => it.descripcion.toLowerCase().includes(term) || it.codigo.toLowerCase().includes(term)
    );
  }, [items, busqueda]);

  const kpis = useMemo(() => {
    const totalItems = items.length;
    const valorTotal = items.reduce((acc, it) => acc + (it.montoUnitario * it.stockActual), 0);
    const bajoMinimo = items.filter(it => it.stockActual < it.stockMinimo).length;
    return { totalItems, valorTotal, bajoMinimo };
  }, [items]);

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setIsSubmitting(true);
    try {
      const docData = {
        ...formItem,
        organizationId: sesion.organizationId,
        projectId: "BODEGA_CENTRAL"
      };
      await addDoc(collection(db, "activos_inventario"), docData);
      toast.success("Item creado con éxito");
      setModalItemOpen(false);
      setFormItem({ codigo: "", descripcion: "", unidad: "un", stockActual: 0, stockMinimo: 0, montoUnitario: 0, ubicacion: "" });
      fetchData();
    } catch (err) {
      toast.error("Error al crear item");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateMovimiento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !formMov.itemId) return;
    setIsSubmitting(true);
    try {
      const targetItem = items.find(it => it.id === formMov.itemId);
      if (!targetItem) throw new Error("Item no encontrado");

      const factor = formMov.tipo === "ENTRADA" ? 1 : -1;
      const amount = Number(formMov.cantidad) * factor;

      if (formMov.tipo === "SALIDA" && targetItem.stockActual < Number(formMov.cantidad)) {
        toast.error("Stock insuficiente para la salida");
        setIsSubmitting(false);
        return;
      }

      await addDoc(collection(db, "bodega_movimientos"), {
        ...formMov,
        cantidad: Number(formMov.cantidad),
        organizationId: sesion.organizationId,
        projectId: "BODEGA_CENTRAL",
        _ts: serverTimestamp()
      });

      await updateDoc(doc(db, "activos_inventario", targetItem.id), {
        stockActual: targetItem.stockActual + amount
      });

      toast.success("Movimiento registrado con éxito");
      setModalMovOpen(false);
      setFormMov({ tipo: "ENTRADA", itemId: "", cantidad: 0, proveedor: "", destinatario: "", observacion: "" });
      fetchData();
    } catch (err) {
      toast.error("Error al registrar movimiento");
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "8px 12px", background: "var(--bg-base)",
    border: "1px solid var(--border-default)", borderRadius: 6,
    color: "var(--text-primary)", fontSize: 13, outline: "none"
  };

  const labelStyle: React.CSSProperties = {
    display: "block", marginBottom: 6, fontSize: 11, fontWeight: 600,
    color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.04em"
  };

  if (loading) {
    return (
      <div style={{ padding: 32, display: "flex", justifyContent: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: 14 }}>Cargando inventario...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px 24px", minHeight: "100vh", background: "var(--bg-base)" }}>
      <Toaster position="top-right" />
      
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 32 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, color: "var(--text-primary)", margin: 0, display: "flex", alignItems: "center", gap: 10 }}>
            <Box size={24} /> Bodega Central
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, margin: "4px 0 0" }}>Control de stock global y valorización</p>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button 
            onClick={() => setModalItemOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", color: "var(--text-primary)", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
          >
            <Plus size={16} /> Nuevo Item
          </button>
          <button 
            onClick={() => setModalMovOpen(true)}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 16px", background: "var(--primary)", border: "none", color: "#fff", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer" }}
          >
            <ArrowUpRight size={16} /> Registrar Movimiento
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16, marginBottom: 24 }}>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 20 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>Total Ítems</p>
          <p style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 700, color: "var(--text-primary)" }}>{kpis.totalItems}</p>
        </div>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 20 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>Valor Inventario</p>
          <p style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 700, color: "var(--text-primary)" }}>{formatCLP(kpis.valorTotal)}</p>
        </div>
        <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, padding: 20, borderLeft: kpis.bajoMinimo > 0 ? "4px solid var(--status-error)" : "1px solid var(--border-subtle)" }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>Ítems Bajo Mínimo</p>
          <p style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 700, color: kpis.bajoMinimo > 0 ? "var(--status-error)" : "var(--text-primary)" }}>{kpis.bajoMinimo}</p>
        </div>
      </div>

      {/* Búsqueda y Tabla */}
      <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, overflow: "hidden" }}>
        <div style={{ padding: 16, borderBottom: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", gap: 12 }}>
          <Search size={16} color="var(--text-muted)" />
          <input 
            type="text" 
            placeholder="Buscar por código o descripción..." 
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ flex: 1, border: "none", background: "transparent", color: "var(--text-primary)", fontSize: 14, outline: "none" }}
          />
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border-default)" }}>
                {["Código", "Descripción", "Unidad", "Stock", "Mínimo", "Ubicación", "Estado"].map((h) => (
                  <th key={h} style={{ padding: "12px 16px", fontSize: 11, fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {itemsFiltrados.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 32, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>No hay registros para mostrar.</td>
                </tr>
              ) : (
                itemsFiltrados.map((it) => {
                  const critico = it.stockActual === 0;
                  const bajo = it.stockActual > 0 && it.stockActual <= it.stockMinimo;
                  const ok = it.stockActual > it.stockMinimo;
                  return (
                    <tr key={it.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "var(--text-primary)", fontFamily: "monospace" }}>{it.codigo}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "var(--text-primary)", fontWeight: 500 }}>{it.descripcion}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "var(--text-secondary)" }}>{it.unidad}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, fontWeight: 600, color: critico ? "var(--status-error)" : "var(--text-primary)" }}>{it.stockActual}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "var(--text-secondary)" }}>{it.stockMinimo}</td>
                      <td style={{ padding: "12px 16px", fontSize: 13, color: "var(--text-secondary)" }}>{it.ubicacion || "—"}</td>
                      <td style={{ padding: "12px 16px" }}>
                        {critico ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px", background: "rgba(220,38,38,0.1)", color: "var(--status-error)", fontSize: 11, borderRadius: 4, fontWeight: 600 }}><AlertTriangle size={12} /> CRÍTICO</span>
                        ) : bajo ? (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px", background: "rgba(234,179,8,0.1)", color: "var(--status-warning)", fontSize: 11, borderRadius: 4, fontWeight: 600 }}><AlertCircle size={12} /> BAJO MÍN</span>
                        ) : (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px", background: "rgba(22,163,74,0.1)", color: "var(--status-success)", fontSize: 11, borderRadius: 4, fontWeight: 600 }}><CheckCircle2 size={12} /> OK</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Nuevo Item */}
      <AnimatePresence>
        {modalItemOpen && (
          <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModalItemOpen(false)} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(2px)" }} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ position: "relative", width: 500, background: "var(--bg-surface)", borderRadius: 12, padding: 24, boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
              <h2 style={{ margin: "0 0 20px 0", fontSize: 18, color: "var(--text-primary)" }}>Nuevo Ítem de Inventario</h2>
              <form onSubmit={handleCreateItem} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div><label style={labelStyle}>Código</label><input required style={inputStyle} value={formItem.codigo} onChange={e => setFormItem({...formItem, codigo: e.target.value})} /></div>
                  <div><label style={labelStyle}>Unidad (ej. un, m3, kg)</label><input required style={inputStyle} value={formItem.unidad} onChange={e => setFormItem({...formItem, unidad: e.target.value})} /></div>
                </div>
                <div><label style={labelStyle}>Descripción</label><input required style={inputStyle} value={formItem.descripcion} onChange={e => setFormItem({...formItem, descripcion: e.target.value})} /></div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div><label style={labelStyle}>Stock Inicial</label><input required type="number" min="0" style={inputStyle} value={formItem.stockActual} onChange={e => setFormItem({...formItem, stockActual: Number(e.target.value)})} /></div>
                  <div><label style={labelStyle}>Stock Mínimo</label><input required type="number" min="0" style={inputStyle} value={formItem.stockMinimo} onChange={e => setFormItem({...formItem, stockMinimo: Number(e.target.value)})} /></div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div><label style={labelStyle}>Valor Unitario ($)</label><input required type="number" min="0" style={inputStyle} value={formItem.montoUnitario} onChange={e => setFormItem({...formItem, montoUnitario: Number(e.target.value)})} /></div>
                  <div><label style={labelStyle}>Ubicación (Pasillo/Estante)</label><input style={inputStyle} value={formItem.ubicacion} onChange={e => setFormItem({...formItem, ubicacion: e.target.value})} /></div>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 8 }}>
                  <button type="button" onClick={() => setModalItemOpen(false)} style={{ padding: "8px 16px", background: "transparent", border: "1px solid var(--border-default)", color: "var(--text-secondary)", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>Cancelar</button>
                  <button type="submit" disabled={isSubmitting} style={{ padding: "8px 16px", background: "var(--primary)", border: "none", color: "#fff", borderRadius: 6, cursor: isSubmitting ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600 }}>{isSubmitting ? "Guardando..." : "Crear Ítem"}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal: Nuevo Movimiento */}
      <AnimatePresence>
        {modalMovOpen && (
          <div style={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModalMovOpen(false)} style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(2px)" }} />
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} style={{ position: "relative", width: 450, background: "var(--bg-surface)", borderRadius: 12, padding: 24, boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
              <h2 style={{ margin: "0 0 20px 0", fontSize: 18, color: "var(--text-primary)" }}>Registrar Movimiento</h2>
              <form onSubmit={handleCreateMovimiento} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div>
                  <label style={labelStyle}>Tipo de Movimiento</label>
                  <select required style={inputStyle} value={formMov.tipo} onChange={e => setFormMov({...formMov, tipo: e.target.value as "ENTRADA"|"SALIDA"})}>
                    <option value="ENTRADA">Entrada (+)</option>
                    <option value="SALIDA">Salida (-)</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Seleccionar Ítem</label>
                  <select required style={inputStyle} value={formMov.itemId} onChange={e => setFormMov({...formMov, itemId: e.target.value})}>
                    <option value="">Seleccione...</option>
                    {items.map(it => <option key={it.id} value={it.id}>{it.codigo} - {it.descripcion} (Disp: {it.stockActual})</option>)}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Cantidad</label>
                  <input required type="number" min="0.01" step="0.01" style={inputStyle} value={formMov.cantidad} onChange={e => setFormMov({...formMov, cantidad: Number(e.target.value)})} />
                </div>
                {formMov.tipo === "ENTRADA" && (
                  <div><label style={labelStyle}>Proveedor (Opcional)</label><input style={inputStyle} value={formMov.proveedor} onChange={e => setFormMov({...formMov, proveedor: e.target.value})} /></div>
                )}
                {formMov.tipo === "SALIDA" && (
                  <div><label style={labelStyle}>Destinatario (Opcional)</label><input style={inputStyle} value={formMov.destinatario} onChange={e => setFormMov({...formMov, destinatario: e.target.value})} /></div>
                )}
                <div><label style={labelStyle}>Observación</label><textarea style={{...inputStyle, resize: "none"}} rows={2} value={formMov.observacion} onChange={e => setFormMov({...formMov, observacion: e.target.value})} /></div>
                
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 12, marginTop: 8 }}>
                  <button type="button" onClick={() => setModalMovOpen(false)} style={{ padding: "8px 16px", background: "transparent", border: "1px solid var(--border-default)", color: "var(--text-secondary)", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>Cancelar</button>
                  <button type="submit" disabled={isSubmitting} style={{ padding: "8px 16px", background: "var(--primary)", border: "none", color: "#fff", borderRadius: 6, cursor: isSubmitting ? "not-allowed" : "pointer", fontSize: 13, fontWeight: 600 }}>{isSubmitting ? "Guardando..." : "Confirmar"}</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
