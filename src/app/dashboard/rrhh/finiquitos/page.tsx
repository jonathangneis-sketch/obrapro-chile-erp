"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs, addDoc, serverTimestamp, updateDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Plus, Search, FileX, DollarSign, User, AlertTriangle } from "lucide-react";

interface Finiquito {
  id: string;
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  fechaFiniquito: string;
  causal: string;
  montoTotal: number;
  estado: "Generado" | "Firmado" | "Pagado";
  organizationId: string;
}

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  sueldo_base: number;
}

export default function FiniquitosPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Finiquito[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Cálculo temporal para la vista
  const [indemnizacionMesAviso, setIndemnizacionMesAviso] = useState(0);
  const [indemnizacionAnos, setIndemnizacionAnos] = useState(0);
  const [feriadoProporcional, setFeriadoProporcional] = useState(0);

  const [formData, setFormData] = useState<Partial<Finiquito>>({
    trabajadorId: "",
    trabajadorNombre: "",
    rut: "",
    fechaFiniquito: new Date().toISOString().slice(0, 10),
    causal: "Art. 159 N°5 (Conclusión de trabajo o servicio que dio origen al contrato)",
    montoTotal: 0,
    estado: "Generado"
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith('demo-');
    if (isGuest || !sesion?.organizationId) { setLoading(false); return; }
    
    const fetchData = async () => {
      try {
        const orgId = sesion.organizationId;
        const qFin = query(collection(db, "finiquitos"), where("organizationId", "==", orgId));
        const snapFin = await getDocs(qFin);
        const docs = snapFin.docs.map(d => ({ id: d.id, ...d.data() } as Finiquito));
        docs.sort((a, b) => new Date(b.fechaFiniquito).getTime() - new Date(a.fechaFiniquito).getTime());
        setItems(docs);

        // Solo listar trabajadores activos para finiquitar
        const qTrab = query(collection(db, "trabajadores"), where("organizationId", "==", orgId), where("estado", "==", "Activo"));
        const snapTrab = await getDocs(qTrab);
        setTrabajadores(snapTrab.docs.map(d => ({ 
          id: d.id, 
          nombre: d.data().nombre, 
          rut: d.data().rut,
          sueldo_base: d.data().sueldo_base
        })));
      } catch (error) {
        console.error("Error fetching finiquitos", error);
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
        rut: trab.rut
      }));
      // Auto-calcular base para Art 161
      if (formData.causal?.includes("161")) {
        setIndemnizacionMesAviso(trab.sueldo_base);
        setIndemnizacionAnos(trab.sueldo_base);
      } else {
        setIndemnizacionMesAviso(0);
        setIndemnizacionAnos(0);
      }
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === "causal") {
      const trab = trabajadores.find(t => t.id === formData.trabajadorId);
      if (value.includes("161") && trab) {
        setIndemnizacionMesAviso(trab.sueldo_base);
        setIndemnizacionAnos(trab.sueldo_base);
      } else {
        setIndemnizacionMesAviso(0);
        setIndemnizacionAnos(0);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !formData.trabajadorId) return;

    const totalCalculado = indemnizacionMesAviso + indemnizacionAnos + feriadoProporcional;

    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "finiquitos"), {
        ...formData,
        montoTotal: totalCalculado,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp()
      });

      // Actualizar estado del trabajador a Inactivo
      await updateDoc(doc(db, "trabajadores", formData.trabajadorId), { estado: "Inactivo" });

      setItems([{ id: docRef.id, ...formData, montoTotal: totalCalculado, organizationId: sesion.organizationId } as Finiquito, ...items]);
      setShowForm(false);
      setFormData({
        trabajadorId: "", trabajadorNombre: "", rut: "", fechaFiniquito: new Date().toISOString().slice(0, 10),
        causal: "Art. 159 N°5 (Conclusión de trabajo o servicio que dio origen al contrato)", montoTotal: 0, estado: "Generado"
      });
      setTrabajadores(trabajadores.filter(t => t.id !== formData.trabajadorId)); // Remove from active list
      
    } catch (error) {
      console.error("Error guardando finiquito", error);
    } finally {
      setSaving(false);
    }
  };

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
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Cargando finiquitos...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "24px", background: "var(--bg-base)", minHeight: "100vh" }}>
      <div style={{ marginBottom: "24px", display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontFamily: "Sora, sans-serif", fontSize: "24px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>
            Finiquitos y Desvinculaciones
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px", marginTop: "4px" }}>
            Generación de finiquitos y cálculo de indemnizaciones y feriado legal.
          </p>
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
          Nuevo Finiquito
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} style={{ 
          background: "var(--bg-surface)", border: "1px solid var(--border-default)",
          borderRadius: "12px", padding: "24px", marginBottom: "24px"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
            <AlertTriangle size={20} color="#e74c3c" />
            <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>Proceso de Desvinculación</h2>
          </div>
          
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "20px", marginBottom: "24px" }}>
            <div style={{ gridColumn: "span 2" }}>
              <label style={labelStyle}>Trabajador Activo</label>
              <select name="trabajadorId" value={formData.trabajadorId} onChange={handleTrabajadorSelect} style={inputStyle} required>
                <option value="" disabled>Seleccione un trabajador para finiquitar...</option>
                {trabajadores.map(t => (
                  <option key={t.id} value={t.id}>{t.nombre} ({t.rut})</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Fecha de Desvinculación</label>
              <input type="date" name="fechaFiniquito" value={formData.fechaFiniquito} onChange={handleChange} style={inputStyle} required />
            </div>
          </div>
          
          <div style={{ marginBottom: "24px" }}>
            <label style={labelStyle}>Causal de Término (Código del Trabajo)</label>
            <select name="causal" value={formData.causal} onChange={handleChange} style={inputStyle} required>
              <option value="Art. 159 N°1 (Mutuo acuerdo de las partes)">Art. 159 N°1 (Mutuo acuerdo)</option>
              <option value="Art. 159 N°2 (Renuncia voluntaria)">Art. 159 N°2 (Renuncia voluntaria)</option>
              <option value="Art. 159 N°4 (Vencimiento del plazo)">Art. 159 N°4 (Vencimiento del plazo)</option>
              <option value="Art. 159 N°5 (Conclusión de trabajo o servicio)">Art. 159 N°5 (Conclusión de trabajo o servicio - FAENA)</option>
              <option value="Art. 161 (Necesidades de la empresa)">Art. 161 (Necesidades de la empresa)</option>
              <option value="Art. 160 (Falta grave / Sin derecho a indemnización)">Art. 160 (Falta grave - Sin derecho a indemnización por años)</option>
            </select>
          </div>

          <div style={{ background: "var(--bg-base)", padding: "20px", borderRadius: "8px", border: "1px solid var(--border-subtle)", marginBottom: "24px" }}>
            <h3 style={{ fontSize: "13px", fontWeight: 700, color: "var(--text-primary)", textTransform: "uppercase", marginBottom: "16px" }}>Desglose de Pago</h3>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "20px" }}>
              <div>
                <label style={labelStyle}>Indemnización Sustitutiva Mes de Aviso</label>
                <input type="number" value={indemnizacionMesAviso} onChange={(e) => setIndemnizacionMesAviso(Number(e.target.value))} style={inputStyle} disabled={!formData.causal?.includes("161")} />
              </div>
              <div>
                <label style={labelStyle}>Indemnización por Años de Servicio</label>
                <input type="number" value={indemnizacionAnos} onChange={(e) => setIndemnizacionAnos(Number(e.target.value))} style={inputStyle} disabled={!formData.causal?.includes("161")} />
              </div>
              <div>
                <label style={labelStyle}>Feriado Proporcional (Vacaciones no tomadas)</label>
                <input type="number" value={feriadoProporcional} onChange={(e) => setFeriadoProporcional(Number(e.target.value))} style={inputStyle} />
              </div>
            </div>
            <div style={{ marginTop: "16px", padding: "16px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "6px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-primary)" }}>Monto Total a Pagar en Finiquito:</span>
              <span style={{ fontSize: "20px", fontWeight: 800, color: "#e74c3c" }}>{formatCLP(indemnizacionMesAviso + indemnizacionAnos + feriadoProporcional)}</span>
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button type="button" onClick={() => setShowForm(false)} style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: "pointer" }}>Cancelar</button>
            <button type="submit" disabled={saving || !formData.trabajadorId} style={{ background: "#e74c3c", color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px", fontSize: "13px", fontWeight: 600, cursor: (saving || !formData.trabajadorId) ? "not-allowed" : "pointer", opacity: (saving || !formData.trabajadorId) ? 0.7 : 1 }}>{saving ? "Procesando..." : "Emitir Finiquito"}</button>
          </div>
        </form>
      )}

      {items.length === 0 && !showForm ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <FileX size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>No hay finiquitos emitidos.</p>
        </div>
      ) : (
        items.length > 0 && (
          <div style={{ background: "var(--bg-surface)", borderRadius: "12px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "#0F172A" }}>
                  {["Trabajador", "Causal Legal", "Fecha Finiquito", "Monto Total", "Estado"].map(h => (
                    <th key={h} style={{
                      padding: "10px 14px", textAlign: "left",
                      fontSize: "9.5px", fontWeight: 900, color: "#64748B",
                      textTransform: "uppercase", letterSpacing: "0.08em"
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={item.id} style={{
                    borderTop: "1px solid var(--border-subtle)",
                    background: i % 2 === 0 ? "#FAFBFC" : "#ffffff"
                  }}>
                    <td style={{ padding: "10px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <User size={14} color="var(--text-muted)" />
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-primary)" }}>{item.trabajadorNombre}</div>
                          <div style={{ fontSize: "11px", color: "var(--text-secondary)", fontFamily: "monospace" }}>{item.rut}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "11px", color: "var(--text-primary)", fontWeight: 500 }}>
                      {item.causal}
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "12px", color: "var(--text-secondary)" }}>
                      {new Date(item.fechaFiniquito).toLocaleDateString('es-CL')}
                    </td>
                    <td style={{ padding: "10px 14px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 700 }}>
                      {formatCLP(item.montoTotal)}
                    </td>
                    <td style={{ padding: "10px 14px" }}>
                      {item.estado === "Generado" && <span style={{ padding: "4px 8px", background: "rgba(243, 156, 18, 0.1)", color: "#f39c12", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Por Firmar</span>}
                      {item.estado === "Firmado" && <span style={{ padding: "4px 8px", background: "rgba(52, 152, 219, 0.1)", color: "#3498db", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Firmado (Notaría)</span>}
                      {item.estado === "Pagado" && <span style={{ padding: "4px 8px", background: "rgba(46, 204, 113, 0.1)", color: "#2ecc71", borderRadius: "4px", fontSize: "10px", fontWeight: 700, textTransform: "uppercase" }}>Pagado</span>}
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
