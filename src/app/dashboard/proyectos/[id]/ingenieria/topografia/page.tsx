"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DashboardShell } from "@/components/kernel/DashboardShell";
import { EngineeringCard, TelemetryCard } from "@/components/kernel/BaseElements";
import { useTopografia } from "./useTopografia";
import { Map, Pickaxe, FileText, Upload, Copy, Trash2, Plus } from "lucide-react";
import Papa from "papaparse";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine
} from "recharts";

type Tab = "poligono" | "movimiento" | "memoria";

export default function TopografiaPage() {
  const [activeTab, setActiveTab] = useState<Tab>("poligono");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    puntos,
    cotaRasante,
    setCotaRasante,
    esponjamientoPct,
    setEsponjamientoPct,
    agregarPunto,
    actualizarPunto,
    eliminarPunto,
    limpiarPuntos,
    importarPuntos,
    resultadosPoligono,
    resultadosMovimiento
  } = useTopografia();

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsed = results.data.map((row: any, i) => ({
          id: crypto.randomUUID(),
          norte: parseFloat(row.norte || row.Norte || 0),
          este: parseFloat(row.este || row.Este || 0),
          cota: parseFloat(row.cota || row.Cota || 0),
          descripcion: row.descripcion || row.Descripcion || `Punto ${i + 1}`,
        }));
        importarPuntos(parsed);
      }
    });
  };

  const copiarTabla = () => {
    const text = puntos.map(p => `${p.norte}\t${p.este}\t${p.cota}\t${p.descripcion}`).join("\n");
    navigator.clipboard.writeText("Norte\tEste\tCota\tDescripción\n" + text);
    alert("Tabla copiada al portapapeles");
  };

  const chartData = puntos.map((p, i) => {
    const dif = p.cota - cotaRasante;
    return {
      name: `P${i + 1}`,
      corte: dif > 0 ? dif : 0,
      terraplen: dif < 0 ? Math.abs(dif) : 0,
    };
  });

  return (
    <DashboardShell>
      <div style={{ padding: "2rem", maxWidth: "1200px", margin: "0 auto", background: "var(--bg-base)", minHeight: "100vh" }}>
        
        <header style={{ marginBottom: "2rem" }}>
          <h1 style={{ fontFamily: "var(--font-sora)", fontSize: "2rem", fontWeight: 800, color: "var(--text-primary)" }}>
            Topografía y Movimiento de Tierras
          </h1>
          <p style={{ color: "var(--text-muted)", marginTop: "0.5rem" }}>
            Cálculo de áreas, perímetros y volumetría (Corte y Terraplén).
          </p>
        </header>

        {/* Custom Tabs */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "2rem", borderBottom: "1px solid var(--border-default)" }}>
          {(
            [
              { id: "poligono", label: "Polígono", icon: Map },
              { id: "movimiento", label: "Movimiento de Tierras", icon: Pickaxe },
              { id: "memoria", label: "Memoria de Cálculo", icon: FileText }
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: "flex", alignItems: "center", gap: "0.5rem",
                padding: "1rem",
                background: "transparent",
                border: "none",
                color: activeTab === tab.id ? "var(--primary)" : "var(--text-muted)",
                fontWeight: activeTab === tab.id ? 700 : 500,
                borderBottom: activeTab === tab.id ? "2px solid var(--primary)" : "2px solid transparent",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {activeTab === "poligono" && (
            <motion.div
              key="poligono"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: "2rem" }}>
                {/* Panel Izquierdo: Tabla */}
                <EngineeringCard title="Puntos Topográficos" subtitle="Norte, Este y Cota">
                  <div style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem" }}>
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "8px", color: "var(--text-primary)", cursor: "pointer" }}
                    >
                      <Upload size={16} /> Importar CSV
                    </button>
                    <input type="file" accept=".csv" ref={fileInputRef} style={{ display: "none" }} onChange={handleFileUpload} />
                    
                    <button 
                      onClick={copiarTabla}
                      style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "8px", color: "var(--text-primary)", cursor: "pointer" }}
                    >
                      <Copy size={16} /> Copiar Tabla
                    </button>

                    <button 
                      onClick={limpiarPuntos}
                      style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", background: "var(--destructive)", border: "none", borderRadius: "8px", color: "white", cursor: "pointer", marginLeft: "auto" }}
                    >
                      <Trash2 size={16} /> Limpiar
                    </button>
                  </div>

                  <div style={{ overflowX: "auto", border: "1px solid var(--border-default)", borderRadius: "8px" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
                      <thead style={{ background: "var(--bg-muted)", borderBottom: "1px solid var(--border-default)" }}>
                        <tr>
                          <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>N°</th>
                          <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Norte</th>
                          <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Este</th>
                          <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Cota</th>
                          <th style={{ padding: "0.75rem 1rem", color: "var(--text-muted)", fontWeight: 600 }}>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {puntos.map((p, i) => (
                          <tr key={p.id} style={{ borderBottom: "1px solid var(--border-default)" }}>
                            <td style={{ padding: "0.75rem 1rem", color: "var(--text-primary)" }}>{i + 1}</td>
                            <td style={{ padding: "0.75rem 1rem" }}>
                              <input 
                                type="number" 
                                value={p.norte} 
                                onChange={(e) => actualizarPunto(p.id, { norte: parseFloat(e.target.value) || 0 })}
                                style={{ width: "100px", padding: "0.25rem 0.5rem", border: "1px solid var(--border-default)", borderRadius: "4px", background: "var(--bg-surface)", color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}
                              />
                            </td>
                            <td style={{ padding: "0.75rem 1rem" }}>
                              <input 
                                type="number" 
                                value={p.este} 
                                onChange={(e) => actualizarPunto(p.id, { este: parseFloat(e.target.value) || 0 })}
                                style={{ width: "100px", padding: "0.25rem 0.5rem", border: "1px solid var(--border-default)", borderRadius: "4px", background: "var(--bg-surface)", color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}
                              />
                            </td>
                            <td style={{ padding: "0.75rem 1rem" }}>
                              <input 
                                type="number" 
                                value={p.cota} 
                                onChange={(e) => actualizarPunto(p.id, { cota: parseFloat(e.target.value) || 0 })}
                                style={{ width: "100px", padding: "0.25rem 0.5rem", border: "1px solid var(--border-default)", borderRadius: "4px", background: "var(--bg-surface)", color: "var(--text-primary)", fontFamily: "var(--font-mono)" }}
                              />
                            </td>
                            <td style={{ padding: "0.75rem 1rem" }}>
                              <button onClick={() => eliminarPunto(p.id)} style={{ background: "none", border: "none", color: "var(--destructive)", cursor: "pointer" }}>
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  
                  <button 
                    onClick={() => agregarPunto({ norte: 0, este: 0, cota: 0, descripcion: '' })}
                    style={{ marginTop: "1rem", display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem", background: "var(--bg-surface)", border: "1px dashed var(--border-default)", borderRadius: "8px", color: "var(--text-muted)", cursor: "pointer", width: "100%", justifyContent: "center" }}
                  >
                    <Plus size={16} /> Añadir Punto Manual
                  </button>
                </EngineeringCard>

                {/* Panel Derecho: Resultados Rápidos */}
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <TelemetryCard label="Área Total (Shoelace)" value={`${resultadosPoligono.area.toFixed(2)} m²`} icon={Map} color="navy" />
                  <TelemetryCard label="Perímetro" value={`${resultadosPoligono.perimetro.toFixed(2)} m`} icon={Map} color="cyan" />
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "movimiento" && (
            <motion.div
              key="movimiento"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem", marginBottom: "2rem" }}>
                <EngineeringCard title="Parámetros de Diseño">
                  <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
                    <div>
                      <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.875rem", color: "var(--text-muted)", fontWeight: 600 }}>Cota Rasante (m)</label>
                      <input 
                        type="number" 
                        value={cotaRasante}
                        onChange={(e) => setCotaRasante(parseFloat(e.target.value) || 0)}
                        style={{ width: "100%", padding: "0.75rem", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--bg-surface)", color: "var(--text-primary)", fontFamily: "var(--font-mono)", fontSize: "1.1rem" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", marginBottom: "0.5rem", fontSize: "0.875rem", color: "var(--text-muted)", fontWeight: 600 }}>Factor de Esponjamiento (%)</label>
                      <input 
                        type="number" 
                        value={esponjamientoPct}
                        onChange={(e) => setEsponjamientoPct(parseFloat(e.target.value) || 0)}
                        style={{ width: "100%", padding: "0.75rem", border: "1px solid var(--border-default)", borderRadius: "8px", background: "var(--bg-surface)", color: "var(--text-primary)", fontFamily: "var(--font-mono)", fontSize: "1.1rem" }}
                      />
                    </div>
                  </div>
                </EngineeringCard>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
                  <TelemetryCard label="Volumen de Corte" value={`${resultadosMovimiento.volumenCorteM3} m³`} icon={Pickaxe} color="red" />
                  <TelemetryCard label="Volumen de Terraplén" value={`${resultadosMovimiento.volumenTerraplenM3} m³`} icon={Pickaxe} color="cyan" />
                  <TelemetryCard label="Volumen Neto" value={`${resultadosMovimiento.volumenNetoM3} m³`} icon={Pickaxe} color="navy" />
                  <TelemetryCard label="Volumen a Botadero" value={`${resultadosMovimiento.volumenTransportarM3} m³`} icon={Pickaxe} color="orange" />
                </div>
              </div>

              <EngineeringCard title="Análisis de Corte vs Terraplén" subtitle="Diferencia de Cota por Punto respecto a Rasante">
                <div style={{ height: "400px", width: "100%" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                      <XAxis dataKey="name" stroke="var(--text-muted)" />
                      <YAxis stroke="var(--text-muted)" />
                      <Tooltip 
                        contentStyle={{ background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: "8px" }}
                        itemStyle={{ fontFamily: "var(--font-mono)" }}
                      />
                      <Legend />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Bar dataKey="corte" name="Corte (m)" fill="#e20613" />
                      <Bar dataKey="terraplen" name="Terraplén (m)" fill="#0e7490" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </EngineeringCard>
            </motion.div>
          )}

          {activeTab === "memoria" && (
            <motion.div
              key="memoria"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <EngineeringCard title="Memoria de Cálculo Topográfico">
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1.5rem" }}>
                  <button 
                    onClick={() => window.print()}
                    style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.5rem 1rem", background: "var(--primary)", border: "none", borderRadius: "8px", color: "white", cursor: "pointer", fontWeight: 600 }}
                  >
                    <FileText size={16} /> Exportar / Imprimir PDF
                  </button>
                </div>
                
                <div style={{ 
                  background: "var(--bg-surface)", 
                  padding: "2rem", 
                  borderRadius: "8px", 
                  border: "1px solid var(--border-default)",
                  fontFamily: "var(--font-mono)",
                  fontSize: "0.875rem",
                  color: "var(--text-primary)",
                  whiteSpace: "pre-wrap"
                }}>
                  {`MEMORIA DE CÁLCULO TOPOGRÁFICO Y VOLUMETRÍA
============================================

1. PARÁMETROS GENERALES
--------------------------------------------
Cota Rasante de Proyecto    : ${cotaRasante.toFixed(2)} m
Factor de Esponjamiento     : ${esponjamientoPct.toFixed(2)} %
Cantidad de Puntos Base     : ${puntos.length}

2. RESULTADOS GEOMÉTRICOS (2D)
--------------------------------------------
Área Superficial (Shoelace) : ${resultadosPoligono.area.toFixed(2)} m²
Perímetro del Polígono      : ${resultadosPoligono.perimetro.toFixed(2)} m

3. ANÁLISIS DE VOLUMETRÍA
--------------------------------------------
Volumen de Corte Estimado   : ${resultadosMovimiento.volumenCorteM3.toFixed(2)} m³
Volumen de Terraplén Est.   : ${resultadosMovimiento.volumenTerraplenM3.toFixed(2)} m³
--------------------------------------------
VOLUMEN NETO COMPENSADO     : ${resultadosMovimiento.volumenNetoM3.toFixed(2)} m³

4. TRANSPORTE Y BOTADERO
--------------------------------------------
Vol. Corte Esponjado        : ${resultadosMovimiento.volumenTransportarM3.toFixed(2)} m³
(Aplica solo si el corte supera al terraplén)

--------------------------------------------
* Nota: El cálculo de volumetría se ha realizado asumiendo una cota promedio del terreno natural en el área delimitada. Para mayor precisión se recomienda un cálculo por cuadrículas o perfiles transversales.
`}
                </div>
              </EngineeringCard>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </DashboardShell>
  );
}
