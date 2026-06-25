"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp, updateDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, FileText, ArrowUpRight, ArrowDownLeft, AlertCircle } from "lucide-react";

interface Factura {
  id: string;
  numeroFactura: string;
  entidad: string;
  tipo: "Emitida (Venta)" | "Recibida (Compra)";
  monto: number;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: "Pendiente" | "Pagada" | "Anulada";
  organizationId: string;
}

export default function FacturacionPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Factura[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState<Partial<Factura>>({
    numeroFactura: "",
    entidad: "",
    tipo: "Emitida (Venta)",
    monto: 0,
    fechaEmision: new Date().toISOString().slice(0, 10),
    fechaVencimiento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), // 30 dias
    estado: "Pendiente"
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const q = query(collection(db, "finanzas_facturacion"), where("organizationId", "==", orgId));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Factura));
        docs.sort((a, b) => new Date(a.fechaVencimiento).getTime() - new Date(b.fechaVencimiento).getTime());
        setItems(docs);
      } catch (error) {
        console.error("Error fetching facturas", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: name === "monto" ? Number(value) : value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "finanzas_facturacion"), {
        ...formData,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp()
      });
      setItems([{ id: docRef.id, ...formData, organizationId: sesion.organizationId } as Factura, ...items]);
      setShowForm(false);
      setFormData({
        numeroFactura: "", entidad: "", tipo: "Emitida (Venta)", monto: 0, fechaEmision: new Date().toISOString().slice(0, 10), fechaVencimiento: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10), estado: "Pendiente"
      });
    } catch (error) {
      console.error("Error guardando factura", error);
    } finally {
      setSaving(false);
    }
  };

  const updateEstado = async (id: string, nuevoEstado: "Pagada" | "Anulada") => {
    if (!sesion?.organizationId) return;
    try {
      await updateDoc(doc(db, "finanzas_facturacion", id), { estado: nuevoEstado });
      setItems(items.map(it => it.id === id ? { ...it, estado: nuevoEstado } : it));
    } catch (error) {
      console.error("Error actualizando", error);
    }
  };

  const filteredItems = items.filter(it => it.numeroFactura.toLowerCase().includes(search.toLowerCase()) || it.entidad.toLowerCase().includes(search.toLowerCase()));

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
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando DTEs y facturación...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Facturación (DTEs)
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px", marginBottom: "16px" }}>
            Control de facturas emitidas (Por Cobrar) y recibidas (Por Pagar) del SII.
          </p>
          
          <div style={{ position: "relative", width: "300px" }}>
            <Search size={14} color="var(--text-muted)" style={{ position: "absolute", left: "10px", top: "10px" }} />
            <input 
              type="text" 
              placeholder="Buscar folio o entidad..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{...inputStyle, paddingLeft: "32px"}}
            />
          </div>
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
          Registrar DTE Manual
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} style={{ 
          background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "12px", padding: "24px", marginBottom: "24px"
        }}>
          <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 20px 0" }}>Nuevo Registro Contable</h2>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Folio (Nº Factura)</label>
              <input type="text" name="numeroFactura" value={formData.numeroFactura} onChange={handleChange} style={inputStyle} required />
            </div>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Cliente / Proveedor</label>
              <input type="text" name="entidad" value={formData.entidad} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Tipo de Factura</label>
              <select name="tipo" value={formData.tipo} onChange={handleChange} style={inputStyle} required>
                <option value="Emitida (Venta)">Emitida (Venta / Por Cobrar)</option>
                <option value="Recibida (Compra)">Recibida (Compra / Por Pagar)</option>
              </select>
            </div>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Fecha Emisión</label>
              <input type="date" name="fechaEmision" value={formData.fechaEmision} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Fecha Vencimiento (Plazo Pago)</label>
              <input type="date" name="fechaVencimiento" value={formData.fechaVencimiento} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Monto Total (CLP)</label>
              <input type="number" name="monto" value={formData.monto} onChange={handleChange} style={inputStyle} required min="1" />
            </div>
            <div>
              <label style={labelStyle}>Estado</label>
              <select name="estado" value={formData.estado} onChange={handleChange} style={inputStyle} required>
                <option value="Pendiente">Pendiente de Pago</option>
                <option value="Pagada">Pagada Totalmente</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
            <button type="submit" disabled={saving} style={{ background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>{saving ? "Registrando..." : "Guardar Factura"}</button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <FileText size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>No hay facturas en el sistema contable.</p>
        </div>
      ) : (
        items.length > 0 && (
          <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {["Folio", "Entidad (Cliente/Prov.)", "Tipo", "Vencimiento", "Monto", "Estado", "Acción"].map(h => (
                    <th key={h} style={{
                      padding: "10px 14px", textAlign: "left",
                      fontSize: "9.5px", fontWeight: 900, color: "#64748B",
                      textTransform: "uppercase", letterSpacing: "0.08em"
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item, i) => {
                  const vencida = item.estado === "Pendiente" && new Date(item.fechaVencimiento) < new Date();
                  return (
                    <tr key={item.id} style={{
                      borderTop: "1px solid var(--border-subtle)",
                      background: vencida ? "rgba(231, 76, 60, 0.05)" : (i % 2 === 0 ? "#FAFBFC" : "#ffffff"),
                      opacity: item.estado === "Anulada" ? 0.5 : 1
                    }}>
                      <td style={{ padding: "10px 14px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 600, fontFamily: "monospace" }}>
                        F-{item.numeroFactura}
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-primary)" }}>
                        {item.entidad}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        {item.tipo.includes("Emitida") ? (
                          <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#2ecc71", fontWeight: 600 }}><ArrowUpRight size={12} /> Emitida (Por Cobrar)</span>
                        ) : (
                          <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "#e74c3c", fontWeight: 600 }}><ArrowDownLeft size={12} /> Recibida (Por Pagar)</span>
                        )}
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: "12px", color: vencida ? "#e74c3c" : "var(--text-secondary)", fontWeight: vencida ? 700 : 400 }}>
                        {vencida && <AlertCircle size={10} style={{ display: "inline", marginBottom: "-2px" }}/>} {new Date(item.fechaVencimiento).toLocaleDateString('es-CL')}
                      </td>
                      <td style={{ padding: "10px 14px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 700 }}>
                        {formatCLP(item.monto)}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        {item.estado === "Pendiente" && <span style={{ padding: "4px 8px", background: "rgba(243, 156, 18, 0.1)", color: "#f39c12", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Pendiente</span>}
                        {item.estado === "Pagada" && <span style={{ padding: "4px 8px", background: "rgba(46, 204, 113, 0.1)", color: "#2ecc71", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Pagada</span>}
                        {item.estado === "Anulada" && <span style={{ padding: "4px 8px", background: "var(--bg-elevated)", color: "var(--text-muted)", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase", border: "1px solid var(--border-subtle)" }}>Anulada</span>}
                      </td>
                      <td style={{ padding: "10px 14px" }}>
                        {item.estado === "Pendiente" ? (
                          <button onClick={() => updateEstado(item.id, "Pagada")} style={{ background: "transparent", border: "1px solid #2ecc71", color: "#2ecc71", borderRadius: "4px", padding: "4px 8px", fontSize: "11px", fontWeight: 600, cursor: "pointer" }}>Liquidar</button>
                        ) : (
                          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Cerrada</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      )}
    </div>
  );
}
