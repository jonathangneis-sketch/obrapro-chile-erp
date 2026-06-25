"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, Truck, Phone, Mail, Star, Building } from "lucide-react";

interface Proveedor {
  id: string;
  razonSocial: string;
  rut: string;
  giro: string;
  email: string;
  telefono: string;
  evaluacion: "Aprobado" | "Condicional" | "Rechazado";
  organizationId: string;
}

export default function ProveedoresPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Proveedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState<Partial<Proveedor>>({
    razonSocial: "",
    rut: "",
    giro: "",
    email: "",
    telefono: "",
    evaluacion: "Aprobado"
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const q = query(collection(db, "abastecimiento_proveedores"), where("organizationId", "==", orgId));
        const snap = await getDocs(q);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as Proveedor));
        docs.sort((a, b) => a.razonSocial.localeCompare(b.razonSocial));
        setItems(docs);
      } catch (error) {
        console.error("Error fetching proveedores", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "abastecimiento_proveedores"), {
        ...formData,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp()
      });
      setItems([{ id: docRef.id, ...formData, organizationId: sesion.organizationId } as Proveedor, ...items].sort((a,b) => a.razonSocial.localeCompare(b.razonSocial)));
      setShowForm(false);
      setFormData({
        razonSocial: "", rut: "", giro: "", email: "", telefono: "", evaluacion: "Aprobado"
      });
    } catch (error) {
      console.error("Error guardando proveedor", error);
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(it => it.razonSocial.toLowerCase().includes(search.toLowerCase()) || it.rut.includes(search));

  const inputStyle = {
    width: "100%", padding: "8px 12px", background: "var(--bg-base)",
    border: "1px solid var(--border-default)", borderRadius: "6px",
    color: "var(--text-primary)", fontSize: "13px", outline: "none"
  };

  const labelStyle = {
    display: "block", marginBottom: "6px", fontSize: "11px", fontWeight: 600,
    color: "var(--text-secondary)", textTransform: "uppercase" as const, letterSpacing: "0.05em"
  };

  if (loading) {
    return (
      <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando directorio de proveedores...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Directorio de Proveedores
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px", marginBottom: "16px" }}>
            Base de datos de proveedores de materiales, servicios y maquinarias.
          </p>
          
          <div style={{ position: "relative", width: "300px" }}>
            <Search size={14} color="var(--text-muted)" style={{ position: "absolute", left: "10px", top: "10px" }} />
            <input 
              type="text" 
              placeholder="Buscar por Razón Social o RUT..." 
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
          Nuevo Proveedor
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} style={{ 
          background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "12px", padding: "24px", marginBottom: "24px"
        }}>
          <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 20px 0" }}>Registrar Proveedor</h2>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Razón Social</label>
              <input type="text" name="razonSocial" value={formData.razonSocial} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>RUT</label>
              <input type="text" name="rut" value={formData.rut} onChange={handleChange} style={inputStyle} required placeholder="76.000.000-K" />
            </div>
            <div>
              <label style={labelStyle}>Giro Principal</label>
              <input type="text" name="giro" value={formData.giro} onChange={handleChange} style={inputStyle} required />
            </div>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Correo Electrónico (Ventas)</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Teléfono Comercial</label>
              <input type="tel" name="telefono" value={formData.telefono} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Evaluación de Calidad ISO</label>
              <select name="evaluacion" value={formData.evaluacion} onChange={handleChange} style={inputStyle} required>
                <option value="Aprobado">Aprobado / Confiable</option>
                <option value="Condicional">Condicional (En Observación)</option>
                <option value="Rechazado">Rechazado / Bloqueado</option>
              </select>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
            <button type="submit" disabled={saving} style={{ background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>{saving ? "Guardando..." : "Crear Proveedor"}</button>
          </div>
        </form>
      )}

      {filteredItems.length === 0 && !showForm ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <Truck size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>No hay proveedores registrados en la base de datos.</p>
        </div>
      ) : (
        items.length > 0 && (
          <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {["Proveedor & RUT", "Giro", "Contacto", "Evaluación ISO"].map(h => (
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
                    background: i % 2 === 0 ? "#FAFBFC" : "#ffffff",
                    opacity: item.evaluacion === "Rechazado" ? 0.6 : 1
                  }}>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: "8px" }}>
                        <Building size={14} color="var(--primary)" style={{ marginTop: "2px" }} />
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{item.razonSocial}</div>
                          <div style={{ fontSize: "11px", color: "var(--text-secondary)", fontFamily: "monospace" }}>{item.rut}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>
                      {item.giro}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px", fontSize: "12px", color: "var(--text-primary)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}><Mail size={12} color="var(--text-muted)" /> {item.email}</div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}><Phone size={12} color="var(--text-muted)" /> {item.telefono}</div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.evaluacion === "Aprobado" && <span style={{ padding: "4px 8px", background: "rgba(46, 204, 113, 0.1)", color: "#2ecc71", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}><Star size={10} style={{ display: "inline", marginBottom: "-2px" }}/> Aprobado</span>}
                      {item.evaluacion === "Condicional" && <span style={{ padding: "4px 8px", background: "rgba(243, 156, 18, 0.1)", color: "#f39c12", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Condicional</span>}
                      {item.evaluacion === "Rechazado" && <span style={{ padding: "4px 8px", background: "rgba(231, 76, 60, 0.1)", color: "#e74c3c", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Bloqueado</span>}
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
