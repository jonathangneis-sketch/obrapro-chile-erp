"use client";

import React, { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import {
  EngineeringCard,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { useTopografia } from "./useTopografia";
import {
  Map,
  Pickaxe,
  FileText,
  Upload,
  Copy,
  Trash2,
  Plus,
} from "lucide-react";
import Papa from "papaparse";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from "recharts";

type Tab = "poligono" | "movimiento" | "memoria";

export default function TopografiaPage() {
  const { proyectoId, proyecto } = useProyectoActivo();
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
    resultadosMovimiento,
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
      },
    });
  };

  const copiarTabla = () => {
    const header = "Norte\tEste\tCota\tDescripci\u00f3n\n";
    const body = puntos
      .map((p) => `${p.norte}\t${p.este}\t${p.cota}\t${p.descripcion}`)
      .join("\n");
    navigator.clipboard.writeText(header + body);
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

  // ── Estilos compartidos ────────────────────────────────────────────────────
  const tabBtnSt = (active: boolean): React.CSSProperties => ({
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    padding: "1rem",
    background: "transparent",
    border: "none",
    color: active ? "var(--primary)" : "var(--text-muted)",
    fontWeight: active ? 700 : 500,
    borderBottom: active ? "2px solid var(--primary)" : "2px solid transparent",
    cursor: "pointer",
    transition: "all 0.2s",
  });

  const numInputSt: React.CSSProperties = {
    width: "100px",
    padding: "0.25rem 0.5rem",
    border: "1px solid var(--border-default)",
    borderRadius: "4px",
    background: "var(--bg-surface)",
    color: "var(--text-primary)",
    fontFamily: "var(--font-mono)",
  };

  const bigInputSt: React.CSSProperties = {
    width: "100%",
    padding: "0.75rem",
    border: "1px solid var(--border-default)",
    borderRadius: "8px",
    background: "var(--bg-surface)",
    color: "var(--text-primary)",
    fontFamily: "var(--font-mono)",
    fontSize: "1.1rem",
  };

  const iconBtnSt: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    padding: "0.5rem 1rem",
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "8px",
    color: "var(--text-primary)",
    cursor: "pointer",
  };

  const thSt: React.CSSProperties = {
    padding: "0.75rem 1rem",
    color: "var(--text-muted)",
    fontWeight: 600,
  };

  const tdSt: React.CSSProperties = {
    padding: "0.75rem 1rem",
  };

  const labelSt: React.CSSProperties = {
    display: "block",
    marginBottom: "0.5rem",
    fontSize: "0.875rem",
    color: "var(--text-muted)",
    fontWeight: 600,
  };

  return (
    <EngineeringPageShell
      proyectoId={proyectoId ?? ""}
      titulo="Topografía y Movimiento de Tierras"
      normativa="Manual MOP Vol.5"
      icon={Map}
      accent="#10b981"
      nombreProyecto={proyecto?.nombre}
      tabs={[
        { id: "poligono", label: "Polígono", icon: Map },
        { id: "movimiento", label: "Movimiento de Tierras", icon: Pickaxe },
        { id: "memoria", label: "Memoria de Cálculo", icon: FileText },
      ]}
      activeTab={activeTab}
      onTabChange={(id) => setActiveTab(id as Tab)}
    >
        <AnimatePresence mode="wait">
          {/* ── Tab Polígono ── */}
          {activeTab === "poligono" && (
            <motion.div
              key="poligono"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 300px",
                  gap: "2rem",
                }}
              >
                {/* Tabla de puntos */}
                <EngineeringCard
                  title="Puntos Topogr\u00e1ficos"
                  subtitle="Norte, Este y Cota"
                >
                  <div
                    style={{
                      display: "flex",
                      gap: "1rem",
                      marginBottom: "1.5rem",
                    }}
                  >
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      style={iconBtnSt}
                    >
                      <Upload size={16} /> Importar CSV
                    </button>
                    <input
                      type="file"
                      accept=".csv"
                      ref={fileInputRef}
                      style={{ display: "none" }}
                      onChange={handleFileUpload}
                    />
                    <button onClick={copiarTabla} style={iconBtnSt}>
                      <Copy size={16} /> Copiar Tabla
                    </button>
                    <button
                      onClick={limpiarPuntos}
                      style={{
                        ...iconBtnSt,
                        background: "var(--destructive)",
                        border: "none",
                        color: "white",
                        marginLeft: "auto",
                      }}
                    >
                      <Trash2 size={16} /> Limpiar
                    </button>
                  </div>

                  <div
                    style={{
                      overflowX: "auto",
                      border: "1px solid var(--border-default)",
                      borderRadius: "8px",
                    }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        textAlign: "left",
                      }}
                    >
                      <thead
                        style={{
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-default)",
                        }}
                      >
                        <tr>
                          {["N\u00b0", "Norte", "Este", "Cota", "Acciones"].map(
                            (h) => (
                              <th key={h} style={thSt}>
                                {h}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {puntos.map((p, i) => (
                          <tr
                            key={p.id}
                            style={{
                              borderBottom: "1px solid var(--border-default)",
                            }}
                          >
                            <td
                              style={{
                                ...tdSt,
                                color: "var(--text-primary)",
                              }}
                            >
                              {i + 1}
                            </td>
                            <td style={tdSt}>
                              <input
                                type="number"
                                value={p.norte}
                                onChange={(e) =>
                                  actualizarPunto(p.id, {
                                    norte: parseFloat(e.target.value) || 0,
                                  })
                                }
                                style={numInputSt}
                              />
                            </td>
                            <td style={tdSt}>
                              <input
                                type="number"
                                value={p.este}
                                onChange={(e) =>
                                  actualizarPunto(p.id, {
                                    este: parseFloat(e.target.value) || 0,
                                  })
                                }
                                style={numInputSt}
                              />
                            </td>
                            <td style={tdSt}>
                              <input
                                type="number"
                                value={p.cota}
                                onChange={(e) =>
                                  actualizarPunto(p.id, {
                                    cota: parseFloat(e.target.value) || 0,
                                  })
                                }
                                style={numInputSt}
                              />
                            </td>
                            <td style={tdSt}>
                              <button
                                onClick={() => eliminarPunto(p.id)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  color: "var(--destructive)",
                                  cursor: "pointer",
                                }}
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <button
                    onClick={() =>
                      agregarPunto({
                        norte: 0,
                        este: 0,
                        cota: 0,
                        descripcion: "",
                      })
                    }
                    style={{
                      marginTop: "1rem",
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      padding: "0.75rem",
                      background: "var(--bg-surface)",
                      border: "1px dashed var(--border-default)",
                      borderRadius: "8px",
                      color: "var(--text-muted)",
                      cursor: "pointer",
                      width: "100%",
                      justifyContent: "center",
                    }}
                  >
                    <Plus size={16} /> A\u00f1adir Punto Manual
                  </button>
                </EngineeringCard>

                {/* Resultados r\u00e1pidos */}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "1rem",
                  }}
                >
                  <TelemetryCard
                    label="\u00c1rea Total (Shoelace)"
                    value={`${resultadosPoligono.area.toFixed(2)} m\u00b2`}
                    icon={Map}
                    color="navy"
                  />
                  <TelemetryCard
                    label="Per\u00edmetro"
                    value={`${resultadosPoligono.perimetro.toFixed(2)} m`}
                    icon={Map}
                    color="cyan"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* ── Tab Movimiento de Tierras ── */}
          {activeTab === "movimiento" && (
            <motion.div
              key="movimiento"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "2rem",
                  marginBottom: "2rem",
                }}
              >
                <EngineeringCard title="Par\u00e1metros de Dise\u00f1o">
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "1.5rem",
                    }}
                  >
                    <div>
                      <label style={labelSt}>Cota Rasante (m)</label>
                      <input
                        type="number"
                        value={cotaRasante}
                        onChange={(e) =>
                          setCotaRasante(parseFloat(e.target.value) || 0)
                        }
                        style={bigInputSt}
                      />
                    </div>
                    <div>
                      <label style={labelSt}>Factor de Esponjamiento (%)</label>
                      <input
                        type="number"
                        value={esponjamientoPct}
                        onChange={(e) =>
                          setEsponjamientoPct(parseFloat(e.target.value) || 0)
                        }
                        style={bigInputSt}
                      />
                    </div>
                  </div>
                </EngineeringCard>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "1rem",
                  }}
                >
                  <TelemetryCard
                    label="Volumen de Corte"
                    value={`${resultadosMovimiento.volumenCorteM3} m\u00b3`}
                    icon={Pickaxe}
                    color="red"
                  />
                  <TelemetryCard
                    label="Volumen de Terraplen"
                    value={`${resultadosMovimiento.volumenTerraplenM3} m\u00b3`}
                    icon={Pickaxe}
                    color="cyan"
                  />
                  <TelemetryCard
                    label="Volumen Neto"
                    value={`${resultadosMovimiento.volumenNetoM3} m\u00b3`}
                    icon={Pickaxe}
                    color="navy"
                  />
                  <TelemetryCard
                    label="Vol. a Botadero"
                    value={`${resultadosMovimiento.volumenTransportarM3} m\u00b3`}
                    icon={Pickaxe}
                    color="orange"
                  />
                </div>
              </div>

              <EngineeringCard
                title="An\u00e1lisis de Corte vs Terraplen"
                subtitle="Diferencia de Cota por Punto respecto a Rasante"
              >
                <div style={{ height: "400px", width: "100%" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                    >
                      <XAxis dataKey="name" stroke="var(--text-muted)" />
                      <YAxis stroke="var(--text-muted)" />
                      <Tooltip
                        contentStyle={{
                          background: "var(--bg-surface)",
                          border: "1px solid var(--border-default)",
                          borderRadius: "8px",
                        }}
                        itemStyle={{ fontFamily: "var(--font-mono)" }}
                      />
                      <Legend />
                      <ReferenceLine y={0} stroke="var(--border-default)" />
                      <Bar dataKey="corte" name="Corte (m)" fill="#e20613" />
                      <Bar
                        dataKey="terraplen"
                        name="Terraplen (m)"
                        fill="#0e7490"
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </EngineeringCard>
            </motion.div>
          )}

          {/* ── Tab Memoria ── */}
          {activeTab === "memoria" && (
            <motion.div
              key="memoria"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              <EngineeringCard title="Memoria de C\u00e1lculo Topogr\u00e1fico">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    marginBottom: "1.5rem",
                  }}
                >
                  <button
                    onClick={() => window.print()}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.5rem",
                      padding: "0.5rem 1rem",
                      background: "var(--primary)",
                      border: "none",
                      borderRadius: "8px",
                      color: "white",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    <FileText size={16} /> Exportar / Imprimir PDF
                  </button>
                </div>

                <div
                  style={{
                    background: "var(--bg-elevated)",
                    padding: "2rem",
                    borderRadius: "8px",
                    border: "1px solid var(--border-default)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.875rem",
                    color: "var(--text-primary)",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {[
                    "MEMORIA DE C\u00c1LCULO TOPOGR\u00c1FICO Y VOLUMETR\u00cdA",
                    "============================================",
                    "",
                    "1. PAR\u00c1METROS GENERALES",
                    "--------------------------------------------",
                    `Cota Rasante de Proyecto    : ${cotaRasante.toFixed(2)} m`,
                    `Factor de Esponjamiento     : ${esponjamientoPct.toFixed(2)} %`,
                    `Cantidad de Puntos Base     : ${puntos.length}`,
                    "",
                    "2. RESULTADOS GEOM\u00c9TRICOS (2D)",
                    "--------------------------------------------",
                    `\u00c1rea Superficial (Shoelace) : ${resultadosPoligono.area.toFixed(2)} m\u00b2`,
                    `Per\u00edmetro del Pol\u00edgono      : ${resultadosPoligono.perimetro.toFixed(2)} m`,
                    "",
                    "3. AN\u00c1LISIS DE VOLUMETR\u00cdA",
                    "--------------------------------------------",
                    `Volumen de Corte Estimado   : ${resultadosMovimiento.volumenCorteM3.toFixed(2)} m\u00b3`,
                    `Volumen de Terraplen Est.   : ${resultadosMovimiento.volumenTerraplenM3.toFixed(2)} m\u00b3`,
                    "--------------------------------------------",
                    `VOLUMEN NETO COMPENSADO     : ${resultadosMovimiento.volumenNetoM3.toFixed(2)} m\u00b3`,
                    "",
                    "4. TRANSPORTE Y BOTADERO",
                    "--------------------------------------------",
                    `Vol. Corte Esponjado        : ${resultadosMovimiento.volumenTransportarM3.toFixed(2)} m\u00b3`,
                    "(Aplica solo si el corte supera al terraplen)",
                    "",
                    "--------------------------------------------",
                    "* Nota: El c\u00e1lculo de volum\u00e9tria se ha realizado asumiendo una",
                    "  cota promedio del terreno natural en el \u00e1rea delimitada.",
                    "  Para mayor precisi\u00f3n se recomienda un c\u00e1lculo por",
                    "  cuadr\u00edculas o perfiles transversales.",
                  ].join("\n")}
                </div>
              </EngineeringCard>
            </motion.div>
          )}
        </AnimatePresence>
    </EngineeringPageShell>
  );
}
