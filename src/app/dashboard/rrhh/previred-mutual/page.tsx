"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Download, ShieldAlert, TrendingUp, AlertCircle, Calendar } from "lucide-react";

interface TrabajadorDetalle {
  id: string;
  rut: string;
  nombre: string;
  apellidoPat: string;
  apellidoMat: string;
  dias: number;
  rentaImponible: number;
  afp: number;
  salud: number;
  cesantiaTrab: number;
  cesantiaEmp: number;
  mutual: number;
  totalDescuentos: number;
  liquido: number;
}

interface PreviredSummary {
  totalTrabajadores: number;
  totalImponible: number;
  totalAFP: number;
  totalSalud: number;
  totalCesantia: number;
  totalMutual: number;
  totalAPagar: number;
}

export default function PreviredMutualPage() {
  const { user, sesion } = useAuth();
  const [loading, setLoading] = useState(true);
  const [periodo, setPeriodo] = useState(() => new Date().toISOString().slice(0, 7)); // AAAA-MM
  const [detalles, setDetalles] = useState<TrabajadorDetalle[]>([]);
  const [summary, setSummary] = useState<PreviredSummary | null>(null);

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    
    const fetchData = async () => {
      try {
        setLoading(true);
        const orgId = sesion.organizationId;
        
        const qTrab = query(
          collection(db, "trabajadores"),
          where("organizationId", "==", orgId),
          where("estado", "==", "Activo")
        );
        const snapTrab = await getDocs(qTrab);
        
        let tImponible = 0;
        let tAFP = 0;
        let tSalud = 0;
        let tCesantia = 0;
        let tMutual = 0;
        const list: TrabajadorDetalle[] = [];

        snapTrab.docs.forEach((doc) => {
          const data = doc.data();
          const base = data.sueldo_base || 0;
          
          const afp = base * 0.10;
          const salud = base * 0.07;
          const cesantiaTrab = base * 0.006;
          const cesantiaEmp = base * 0.024;
          const mutual = base * 0.0093;
          
          const totalDescuentos = afp + salud + cesantiaTrab;
          const liquido = base - totalDescuentos;

          list.push({
            id: doc.id,
            rut: data.rut || "",
            nombre: data.nombres || data.nombre || "",
            apellidoPat: data.apellidoPaterno || data.apellidos?.split(" ")[0] || "",
            apellidoMat: data.apellidoMaterno || data.apellidos?.split(" ")[1] || "",
            dias: 30, // asumiendo mes completo por defecto
            rentaImponible: base,
            afp,
            salud,
            cesantiaTrab,
            cesantiaEmp,
            mutual,
            totalDescuentos,
            liquido
          });

          tImponible += base;
          tAFP += afp;
          tSalud += salud;
          tCesantia += (cesantiaTrab + cesantiaEmp);
          tMutual += mutual;
        });

        setDetalles(list);
        setSummary({
          totalTrabajadores: list.length,
          totalImponible: tImponible,
          totalAFP: tAFP,
          totalSalud: tSalud,
          totalCesantia: tCesantia,
          totalMutual: tMutual,
          totalAPagar: tAFP + tSalud + tCesantia + tMutual
        });
      } catch (error) {
        console.error("Error fetching previred data", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion, periodo]);

  const formatCLP = (val: number) => Math.round(val).toLocaleString("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });

  const handleDownloadCSV = () => {
    if (detalles.length === 0) return;
    
    // Columnas: RUT_TRABAJADOR, NOMBRE, APELLIDO_PAT, APELLIDO_MAT, DIAS_TRABAJADOS, RENTA_IMPONIBLE, 
    // AFP_TRABAJADOR, SALUD_TRABAJADOR, CESANTIA_TRABAJADOR, CESANTIA_EMPLEADOR, MUTUAL_EMPLEADOR, TOTAL_DESCUENTOS, LIQUIDO_PAGAR
    const headers = [
      "RUT_TRABAJADOR", "NOMBRE", "APELLIDO_PAT", "APELLIDO_MAT", "DIAS_TRABAJADOS", "RENTA_IMPONIBLE",
      "AFP_TRABAJADOR", "SALUD_TRABAJADOR", "CESANTIA_TRABAJADOR", "CESANTIA_EMPLEADOR", "MUTUAL_EMPLEADOR",
      "TOTAL_DESCUENTOS", "LIQUIDO_PAGAR"
    ].join(";");

    const rows = detalles.map(t => [
      t.rut,
      t.nombre,
      t.apellidoPat,
      t.apellidoMat,
      t.dias,
      Math.round(t.rentaImponible),
      Math.round(t.afp),
      Math.round(t.salud),
      Math.round(t.cesantiaTrab),
      Math.round(t.cesantiaEmp),
      Math.round(t.mutual),
      Math.round(t.totalDescuentos),
      Math.round(t.liquido)
    ].join(";"));

    const csvContent = [headers, ...rows].join("\n");
    
    // Generar Blob
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `previred_${periodo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: "14px" }}>Calculando obligaciones previsionales...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: "40px 48px 80px", minHeight: "100vh" }}>
      <div style={{ marginBottom: "40px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: "20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{
              width: "48px", height: "48px", borderRadius: "16px",
              background: "rgba(139,92,246,0.1)", border: "1px solid rgba(139,92,246,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <ShieldCheck size={22} color="#8b5cf6" />
          </div>
          <div>
            <h1 style={{ fontSize: "30px", fontWeight: 900, color: "var(--text-primary)", letterSpacing: "-0.03em", margin: 0 }}>
              Previred y Mutual
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "4px 0 0 0" }}>
              Cotizaciones AFP/ISAPRE · Acreditación F30-1 · Ley 20.123
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "6px", padding: "4px 12px" }}>
            <Calendar size={16} color="var(--text-secondary)" />
            <input 
              type="month" 
              value={periodo} 
              onChange={(e) => setPeriodo(e.target.value)}
              style={{ border: "none", background: "transparent", color: "var(--text-primary)", outline: "none", fontSize: "13px", fontWeight: 500 }}
            />
          </div>
          <button 
            onClick={handleDownloadCSV}
            disabled={detalles.length === 0}
            style={{ 
              display: "flex", alignItems: "center", gap: "8px", background: "var(--primary)", 
              color: "#ffffff", border: "none", borderRadius: "6px", padding: "8px 16px",
              fontSize: "13px", fontWeight: 600, cursor: detalles.length > 0 ? "pointer" : "not-allowed",
              opacity: detalles.length > 0 ? 1 : 0.6
            }}
          >
            <Download size={16} />
            Descargar Planilla Previred
          </button>
        </div>
      </div>

      {!summary || summary.totalTrabajadores === 0 ? (
        <div style={{ padding: "64px", textAlign: "center", background: "var(--bg-surface)", border: `1px dashed var(--border-default)`, borderRadius: "12px" }}>
          <ShieldAlert size={32} color="var(--text-muted)" style={{ margin: "0 auto 12px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: "13px", margin: 0 }}>
            No hay trabajadores activos registrados.
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              {/* Panel Principal */}
              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
                  <h2 style={{ fontSize: "16px", fontWeight: 600, color: "var(--text-primary)", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                    <TrendingUp size={18} color="var(--primary)" /> Resumen Periodo
                  </h2>
                  <span style={{ background: "rgba(22, 163, 74, 0.1)", color: "var(--status-success)", padding: "4px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}>
                    Cálculo Exitoso
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "24px" }}>
                  <div style={{ padding: "16px", background: "var(--bg-base)", borderRadius: "8px", border: "1px solid var(--border-subtle)" }}>
                    <div style={{ fontSize: "11px", color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>Trabajadores Informados</div>
                    <div style={{ fontSize: "24px", color: "var(--text-primary)", fontWeight: 700 }}>{summary.totalTrabajadores}</div>
                  </div>
                  <div style={{ padding: "16px", background: "var(--bg-base)", borderRadius: "8px", border: "1px solid var(--border-subtle)" }}>
                    <div style={{ fontSize: "11px", color: "var(--text-secondary)", textTransform: "uppercase", fontWeight: 600, marginBottom: "4px" }}>Renta Imponible Total</div>
                    <div style={{ fontSize: "24px", color: "var(--text-primary)", fontWeight: 700 }}>{formatCLP(summary.totalImponible)}</div>
                  </div>
                </div>

                <div style={{ background: "var(--bg-elevated)", borderRadius: "8px", border: "1px solid var(--border-subtle)", overflow: "hidden" }}>
                  <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border-subtle)" }}>
                    <span style={{ fontSize: "13px", color: "var(--text-secondary)", fontWeight: 500 }}>Fondo de Pensiones (AFP)</span>
                    <span style={{ fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>{formatCLP(summary.totalAFP)}</span>
                  </div>
                  <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border-subtle)" }}>
                    <span style={{ fontSize: "13px", color: "var(--text-secondary)", fontWeight: 500 }}>Instituciones de Salud (Salud 7%)</span>
                    <span style={{ fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>{formatCLP(summary.totalSalud)}</span>
                  </div>
                  <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border-subtle)" }}>
                    <span style={{ fontSize: "13px", color: "var(--text-secondary)", fontWeight: 500 }}>Seguro Cesantía (AFC Trab. + Empleador)</span>
                    <span style={{ fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>{formatCLP(summary.totalCesantia)}</span>
                  </div>
                  <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border-subtle)" }}>
                    <span style={{ fontSize: "13px", color: "var(--text-secondary)", fontWeight: 500 }}>Seguro Accidentes (Mutual 0.93%)</span>
                    <span style={{ fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>{formatCLP(summary.totalMutual)}</span>
                  </div>
                  <div style={{ padding: "16px", background: "var(--primary)", display: "flex", justifyContent: "space-between", color: "#fff" }}>
                    <span style={{ fontSize: "14px", fontWeight: 600, textTransform: "uppercase" }}>Total a Pagar en Previred</span>
                    <span style={{ fontSize: "18px", fontWeight: 800 }}>{formatCLP(summary.totalAPagar)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              {/* Mutual Card */}
              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "24px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 16px 0", display: "flex", alignItems: "center", gap: "8px" }}>
                  <ShieldAlert size={16} color="var(--status-warning)" /> Detalle Mutual de Seguridad
                </h3>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.5, marginBottom: "16px", margin: 0 }}>
                  La Tasa de Cotización Básica es del 0.93% de las remuneraciones imponibles. La cotización adicional dependerá de la siniestralidad.
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "rgba(234, 179, 8, 0.1)", padding: "12px", borderRadius: "8px", border: "1px solid rgba(234, 179, 8, 0.2)" }}>
                  <AlertCircle size={16} color="var(--status-warning)" />
                  <span style={{ fontSize: "12px", color: "var(--status-warning)", fontWeight: 600 }}>Tasa actual: 0.93% + 0.00% (Adicional).</span>
                </div>
              </div>

              {/* Pasos Card */}
              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", padding: "24px" }}>
                <h3 style={{ fontSize: "14px", fontWeight: 600, color: "var(--text-primary)", margin: "0 0 16px 0" }}>
                  Instrucciones
                </h3>
                <ol style={{ padding: "0 0 0 16px", margin: 0, fontSize: "13px", color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <li>Selecciona el mes y año correspondiente.</li>
                  <li>Haz clic en <strong>Descargar Planilla</strong> para obtener el CSV.</li>
                  <li>Ingresa a <a href="https://www.previred.com" target="_blank" rel="noreferrer" style={{ color: "var(--primary)", textDecoration: "none" }}>previred.com</a>.</li>
                  <li>Sube el archivo en la opción "Subir Archivo de Remuneraciones".</li>
                </ol>
              </div>
            </div>
          </div>

          {/* Tabla de Detalle de Trabajadores */}
          <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "12px", overflow: "hidden" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", margin: 0 }}>Detalle por Trabajador</h3>
              <span style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 500 }}>{detalles.length} registros</span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)", borderBottom: "1px solid var(--border-default)" }}>
                    {["Nombre", "RUT", "Días", "Imponible", "AFP", "Salud", "Cesantía", "Mutual", "Líquido"].map((h) => (
                      <th key={h} style={{ padding: "12px 16px", fontSize: "11px", fontWeight: 600, color: "var(--text-muted)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detalles.map((t) => (
                    <tr key={t.id}
              style={{ borderBottom: "1px solid var(--border-subtle)", background: "transparent", transition: "background 0.1s" }}
              onMouseEnter={e => (e.currentTarget as HTMLTableRowElement).style.background = "var(--bg-elevated)"}
              onMouseLeave={e => (e.currentTarget as HTMLTableRowElement).style.background = "transparent"}
            >
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 500, whiteSpace: "nowrap" }}>{t.nombre} {t.apellidoPat}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)", fontFamily: "monospace" }}>{t.rut}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>{t.dias}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>{formatCLP(t.rentaImponible)}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>{formatCLP(t.afp)}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>{formatCLP(t.salud)}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>{formatCLP(t.cesantiaTrab + t.cesantiaEmp)}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>{formatCLP(t.mutual)}</td>
                      <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>{formatCLP(t.liquido)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
