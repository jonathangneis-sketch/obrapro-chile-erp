"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, Building2, User, Phone, Mail, MapPin } from "lucide-react";

interface Cliente {
  id: string;
  razonSocial: string;
  rut: string;
  tipo: "Persona" | "Empresa";
  email: string;
  telefono: string;
  contactoPrincipal: string;
  comuna: string;
  organizationId: string;
}

export default function ClientesPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<Omit<Cliente, "id" | "organizationId">>({
    razonSocial: "",
    rut: "",
    tipo: "Empresa",
    email: "",
    telefono: "",
    contactoPrincipal: "",
    comuna: ""
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const q = query(
          collection(db, "crm_clientes"),
          where("organizationId", "==", sesion.organizationId),
          orderBy("creadoEn", "desc")
        );
        const snap = await getDocs(q);
        setItems(snap.docs.map(d => ({ id: d.id, ...d.data() } as Cliente)));
      } catch (error: unknown) {
        console.error("Error fetching clientes", error);
        try {
          const fallbackQ = query(
            collection(db, "crm_clientes"),
            where("organizationId", "==", sesion.organizationId)
          );
          const fallbackSnap = await getDocs(fallbackQ);
          setItems(fallbackSnap.docs.map(d => ({ id: d.id, ...d.data() } as Cliente)));
        } catch (_e: unknown) {
          setItems([]);
        }
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "crm_clientes"), {
        ...formData,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp()
      });
      setItems([{ id: docRef.id, ...formData, organizationId: sesion.organizationId }, ...items]);
      setShowForm(false);
      setFormData({
        razonSocial: "", rut: "", tipo: "Empresa", email: "", telefono: "", contactoPrincipal: "", comuna: ""
      });
    } catch (error) {
      console.error("Error guardando cliente", error);
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(it => 
    it.razonSocial.toLowerCase().includes(search.toLowerCase()) ||
    it.rut.includes(search)
  );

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
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando clientes...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Cartera de Clientes
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px", marginBottom: "16px" }}>
            Administra tus clientes y prospectos corporativos.
          </p>
          
          <div style={{ position: "relative", width: "300px" }}>
            <Search size={14} color="var(--text-muted)" style={{ position: "absolute", left: "10px", top: "10px" }} />
            <input 
              type="text" 
              placeholder="Buscar por Nombre o RUT..." 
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
          Nuevo Cliente
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} style={{ 
          background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "12px", padding: "24px", marginBottom: "24px"
        }}>
          <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 20px 0" }}>Registrar Nuevo Cliente</h2>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Tipo de Cliente</label>
              <select name="tipo" value={formData.tipo} onChange={handleChange} style={inputStyle} required>
                <option value="Empresa">Empresa (B2B)</option>
                <option value="Persona">Persona Natural (B2C)</option>
              </select>
            </div>
            <div>
              <label style={labelStyle}>RUT</label>
              <input type="text" name="rut" value={formData.rut} onChange={handleChange} style={inputStyle} required placeholder="ej. 76.123.456-7" />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={labelStyle}>Razón Social o Nombre Completo</label>
              <input type="text" name="razonSocial" value={formData.razonSocial} onChange={handleChange} style={inputStyle} required />
            </div>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Email Comercial</label>
              <input type="email" name="email" value={formData.email} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Teléfono Principal</label>
              <input type="text" name="telefono" value={formData.telefono} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Contacto Principal</label>
              <input type="text" name="contactoPrincipal" value={formData.contactoPrincipal} onChange={handleChange} style={inputStyle} required placeholder="Nombre del contacto" />
            </div>
            <div>
              <label style={labelStyle}>Comuna</label>
              <input type="text" name="comuna" value={formData.comuna} onChange={handleChange} style={inputStyle} required />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
            <button type="submit" disabled={saving} style={{ background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: saving ? "not-allowed" : "pointer", opacity: saving ? 0.7 : 1 }}>{saving ? "Guardando..." : "Guardar Cliente"}</button>
          </div>
        </form>
      )}

      {filteredItems.length === 0 ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <Building2 size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
            {items.length === 0 ? "No tienes clientes registrados." : "No se encontraron resultados para tu búsqueda."}
          </p>
        </div>
      ) : (
        <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {["Cliente / Razón Social", "RUT", "Contacto", "Ubicación"].map(h => (
                  <th key={h} style={{
                    padding: "10px 14px", textAlign: "left",
                    fontSize: "9.5px", fontWeight: 900, color: "var(--text-muted)",
                    textTransform: "uppercase", letterSpacing: "0.08em"
                  }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item, i) => (
                <tr key={item.id} style={{
                  borderTop: "1px solid var(--border-subtle)",
                  background: i % 2 === 0 ? "var(--bg-surface)" : "var(--bg-base)"
                }}>
                  <td style={{ padding: "10px 14px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <div style={{ 
                        width: "24px", height: "24px", borderRadius: "4px", background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)",
                        display: "flex", alignItems: "center", justifyContent: "center"
                      }}>
                        {item.tipo === "Empresa" ? <Building2 size={12} color="var(--text-secondary)" /> : <User size={12} color="var(--text-secondary)" />}
                      </div>
                      <div>
                        <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>{item.razonSocial}</div>
                        <div style={{ fontSize: "11px", color: "var(--text-muted)" }}>{item.tipo}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)", fontFamily: "monospace" }}>
                    {item.rut}
                  </td>
                  <td style={{ padding: "10px 14px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "11px", color: "var(--text-primary)", fontWeight: 500 }}>
                        <User size={10} color="var(--text-muted)" /> {item.contactoPrincipal}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", color: "var(--text-secondary)" }}><Mail size={9} /> {item.email}</span>
                        <span style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", color: "var(--text-secondary)" }}><Phone size={9} /> {item.telefono}</span>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      <MapPin size={12} color="var(--text-muted)" /> {item.comuna}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
