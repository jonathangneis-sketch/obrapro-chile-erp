"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, Clock, Calendar, CheckCircle, User } from "lucide-react";

interface AsistenciaRegistro {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  fecha: string;
  horaEntrada: string;
  horaSalida: string;
  horasExtras: number;
  proyectoActual: string;
  organizationId: string;
}

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  proyectoActual: string;
}

export default function AsistenciaGlobalPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<AsistenciaRegistro[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroFecha, setFiltroFecha] = useState(new Date().toISOString().slice(0, 10));
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState<Partial<AsistenciaRegistro>>({
    trabajadorId: "",
    trabajadorNombre: "",
    rut: "",
    fecha: new Date().toISOString().slice(0, 10),
    horaEntrada: "08:00",
    horaSalida: "18:00",
    horasExtras: 0,
    proyectoActual: ""
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const qAsis = query(collection(db, "asistencia"), where("organizationId", "==", orgId));
        const snap = await getDocs(qAsis);
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() } as AsistenciaRegistro));
        docs.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
        setItems(docs);

        const qTrab = query(collection(db, "trabajadores"), where("organizationId", "==", orgId), where("estado", "==", "Activo"));
        const snapTrab = await getDocs(qTrab);
        setTrabajadores(snapTrab.docs.map(d => ({ 
          id: d.id, 
          nombre: d.data().nombre, 
          rut: d.data().rut,
          proyectoActual: d.data().proyectoActual || "Oficina Central"
        })));
      } catch (error) {
        console.error("Error fetching asistencia", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    const trab = trabajadores.find(t => t.id === id);
    if (trab) {
      setFormData(prev => ({
        ...prev,
        trabajadorId: id,
        trabajadorNombre: trab.nombre,
        rut: trab.rut,
        proyectoActual: trab.proyectoActual
      }));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: name === "horasExtras" ? Number(value) : value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "asistencia"), {
        ...formData,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp()
      });
      setItems([{ id: docRef.id, ...formData, organizationId: sesion.organizationId } as AsistenciaRegistro, ...items]);
      setShowForm(false);
      setFormData({
        trabajadorId: "", trabajadorNombre: "", rut: "", fecha: new Date().toISOString().slice(0, 10), horaEntrada: "08:00", horaSalida: "18:00", horasExtras: 0, proyectoActual: ""
      });
    } catch (error) {
      console.error("Error guardando asistencia", error);
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter(it => 
    it.fecha === filtroFecha && 
    (it.trabajadorNombre.toLowerCase().includes(search.toLowerCase()) || it.rut.includes(search))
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
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando libro de asistencia...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Asistencia Global (Libro Remuneraciones)
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px", marginBottom: "16px" }}>
            Control diario de firmas, entradas, salidas y horas extras.
          </p>
          
          <div style={{ display: "flex", gap: "12px" }}>
            <div style={{ position: "relative", width: "250px" }}>
              <Search size={14} color="var(--text-muted)" style={{ position: "absolute", left: "10px", top: "10px" }} />
              <input 
                type="text" 
                placeholder="Buscar trabajador o RUT..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{...inputStyle, paddingLeft: "32px"}}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "0 12px" }}>
              <Calendar size={14} color="var(--text-muted)" />
              <input 
                type="date" 
                value={filtroFecha}
                onChange={(e) => setFiltroFecha(e.target.value)}
                style={{ background: "transparent", border: "none", outline: "none", color: "var(--text-primary)", fontSize: "13px", padding: "8px 0", cursor: "pointer" }}
              />
            </div>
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
          Registrar Asistencia Manual
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} style={{ 
          background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "12px", padding: "24px", marginBottom: "24px"
        }}>
          <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 20px 0" }}>Registro Manual en Libro</h2>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Trabajador Activo</label>
              <select name="trabajadorId" value={formData.trabajadorId} onChange={handleTrabajadorSelect} style={inputStyle} required>
                <option value="" disabled>Seleccione un trabajador...</option>
                {trabajadores.map(t => (
                  <option key={t.id} value={t.id}>{t.nombre} ({t.rut})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Fecha de Marcaje</label>
              <input type="date" name="fecha" value={formData.fecha} onChange={handleChange} style={inputStyle} required />
            </div>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px", marginBottom: "20px" }}>
            <div>
              <label style={labelStyle}>Hora de Entrada</label>
              <input type="time" name="horaEntrada" value={formData.horaEntrada} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Hora de Salida</label>
              <input type="time" name="horaSalida" value={formData.horaSalida} onChange={handleChange} style={inputStyle} required />
            </div>
            <div>
              <label style={labelStyle}>Horas Extras Autorizadas</label>
              <input type="number" name="horasExtras" value={formData.horasExtras} onChange={handleChange} style={inputStyle} required min="0" step="0.5" />
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
            <button type="submit" disabled={saving || !formData.trabajadorId} style={{ background: "var(--primary)", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: (saving || !formData.trabajadorId) ? "not-allowed" : "pointer", opacity: (saving || !formData.trabajadorId) ? 0.7 : 1 }}>{saving ? "Guardando..." : "Ingresar Firma"}</button>
          </div>
        </form>
      )}

      {filteredItems.length === 0 && !showForm ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <Clock size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
            No hay marcajes de asistencia registrados para el {new Date(filtroFecha).toLocaleDateString('es-CL')}.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {["Trabajador", "Fecha", "Entrada - Salida", "Horas Extras", "Proyecto"].map(h => (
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
                    background: i % 2 === 0 ? "#FAFBFC" : "#ffffff"
                  }}>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <User size={14} color="var(--primary)" />
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{item.trabajadorNombre}</div>
                          <div style={{ fontSize: "11px", color: "var(--text-secondary)", fontFamily: "monospace" }}>{item.rut}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <Calendar size={12} color="var(--text-muted)" /> {new Date(item.fecha).toLocaleDateString('es-CL')}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>
                        <Clock size={12} color="#3498db" /> {item.horaEntrada} <span style={{ color: "var(--text-muted)", fontWeight: 400 }}>→</span> {item.horaSalida}
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.horasExtras > 0 ? (
                        <span style={{ padding: "4px 8px", background: "rgba(46, 204, 113, 0.1)", color: "#2ecc71", borderRadius: "4px", fontSize: "11px", fontWeight: 700 }}>
                          +{item.horasExtras} Hrs
                        </span>
                      ) : (
                        <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>Sin Extras</span>
                      )}
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-primary)" }}>
                      {item.proyectoActual}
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
