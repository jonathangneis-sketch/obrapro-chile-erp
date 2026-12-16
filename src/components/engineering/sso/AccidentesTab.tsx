"use client";

/**
 * Pestaña "Accidentes" del módulo SSO — extraída de
 * proyectos/[id]/sso/page.tsx al dividir ese archivo (backlog P2, ago-2026,
 * 2150 líneas). Sin cambios de comportamiento, solo movimiento de código.
 */

import React from "react";
import { Plus, Trash2, CheckCircle2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { labelGravedad, resumirAccidentes } from "@/lib/engines/sso";
import type {
  AccidenteRegistro,
  GravedadAccidente,
} from "@/lib/engines/sso";
import { ClasifBadge } from "./ssoShared";

interface AccidentesTabProps {
  accidentes: AccidenteRegistro[];
  resumen: ReturnType<typeof resumirAccidentes>;
  showFormAcc: boolean;
  setShowFormAcc: React.Dispatch<React.SetStateAction<boolean>>;
  newAcc: Omit<AccidenteRegistro, "id">;
  setNewAcc: React.Dispatch<React.SetStateAction<Omit<AccidenteRegistro, "id">>>;
  agregarAccidente: () => void;
  resolverAccidente: (id: string) => void;
  eliminarAccidente: (id: string) => void;
}

export default function AccidentesTab({
  accidentes,
  resumen,
  showFormAcc,
  setShowFormAcc,
  newAcc,
  setNewAcc,
  agregarAccidente,
  resolverAccidente,
  eliminarAccidente,
}: AccidentesTabProps) {
  return (
            <motion.div
              key="accidentes"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 14,
                }}
              >
                <div style={{ fontSize: "13px", fontWeight: 700, minWidth: 0 }}>
                  Registro de Accidentes ({accidentes.length})
                  {resumen.fatal && (
                    <span
                      style={{
                        color: "var(--status-error)",
                        fontSize: "11px",
                        marginLeft: 12,
                      }}
                    >
                      ⚠ Accidente fatal — notificar SEREMI e ISL inmediatamente
                      (Ley 16.744 Art. 76)
                    </span>
                  )}
                </div>
                <button
                  onClick={() => setShowFormAcc((v) => !v)}
                  style={{
                    background: "var(--status-error)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 8,
                    padding: "8px 16px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Plus size={13} />
                  Registrar accidente
                </button>
              </div>

              {/* Formulario nuevo accidente */}
              <AnimatePresence>
                {showFormAcc && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--status-error)",
                      borderRadius: 10,
                      padding: 18,
                      marginBottom: 14,
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "12px",
                        fontWeight: 700,
                        marginBottom: 14,
                        color: "var(--status-error)",
                      }}
                    >
                      NUEVO ACCIDENTE — LEY 16.744
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
                        gap: 12,
                        marginBottom: 12,
                      }}
                    >
                      <div>
                        <label htmlFor="accidentes-tab-fecha"
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Fecha
                        </label>
                        <input id="accidentes-tab-fecha"
                          type="date"
                          value={newAcc.fecha}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              fecha: e.target.value,
                            }))
                          }
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="accidentes-tab-gravedad"
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Gravedad
                        </label>
                        <select id="accidentes-tab-gravedad"
                          value={newAcc.tipo}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              tipo: e.target.value as GravedadAccidente,
                            }))
                          }
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        >
                          <option value="leve">Leve</option>
                          <option value="grave">Grave</option>
                          <option value="fatal">Fatal</option>
                          <option value="enfermedad_profesional">
                            Enfermedad Profesional
                          </option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="accidentes-tab-dias-perdidos"
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Días perdidos
                        </label>
                        <input id="accidentes-tab-dias-perdidos"
                          type="number"
                          min={0}
                          value={newAcc.diasPerdidos}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              diasPerdidos: Number(e.target.value),
                            }))
                          }
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
                        gap: 12,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <label htmlFor="accidentes-tab-area-de-obra"
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Área de obra
                        </label>
                        <input id="accidentes-tab-area-de-obra"
                          value={newAcc.area ?? ""}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              area: e.target.value,
                            }))
                          }
                          placeholder="Ej: Moldajes, Estructura..."
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="accidentes-tab-descripcion-del-accidente"
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                            display: "block",
                            marginBottom: 4,
                          }}
                        >
                          Descripción del accidente
                        </label>
                        <input id="accidentes-tab-descripcion-del-accidente"
                          value={newAcc.descripcion}
                          onChange={(e) =>
                            setNewAcc((prev) => ({
                              ...prev,
                              descripcion: e.target.value,
                            }))
                          }
                          placeholder="Describa brevemente el accidente y sus causas..."
                          style={{
                            width: "100%",
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-default)",
                            borderRadius: 6,
                            padding: "7px 10px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            boxSizing: "border-box",
                          }}
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        justifyContent: "flex-end",
                      }}
                    >
                      <button
                        onClick={() => setShowFormAcc(false)}
                        style={{
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          borderRadius: 7,
                          padding: "7px 14px",
                          fontSize: "12px",
                          cursor: "pointer",
                          color: "var(--text-secondary)",
                        }}
                      >
                        Cancelar
                      </button>
                      <button
                        onClick={agregarAccidente}
                        style={{
                          background: "var(--status-error)",
                          color: "#fff",
                          border: "none",
                          borderRadius: 7,
                          padding: "7px 18px",
                          fontSize: "12px",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        Registrar
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Lista accidentes */}
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {accidentes.map((acc) => {
                  const colorGravedad: Record<GravedadAccidente, string> = {
                    leve: "var(--status-success)",
                    grave: "var(--status-warning)",
                    fatal: "var(--status-error)",
                    enfermedad_profesional: "var(--status-info)",
                  };
                  const col = colorGravedad[acc.tipo];
                  return (
                    <div
                      key={acc.id}
                      style={{
                        background: "var(--bg-surface)",
                        border: `1px solid ${acc.resuelto ? "var(--border-subtle)" : `color-mix(in srgb, ${col} 33%, transparent)`}`,
                        borderLeft: `4px solid ${col}`,
                        borderRadius: 10,
                        padding: "14px 18px",
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "flex-start",
                        gap: 16,
                        opacity: acc.resuelto ? 0.6 : 1,
                      }}
                    >
                      <div style={{ minWidth: 90 }}>
                        <ClasifBadge
                          clasificacion={labelGravedad(acc.tipo)}
                          color={col}
                        />
                        <div
                          style={{
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            marginTop: 6,
                          }}
                        >
                          {acc.fecha}
                        </div>
                      </div>
                      <div style={{ flex: "1 1 200px", minWidth: 0, overflowWrap: "anywhere" }}>
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            marginBottom: 4,
                          }}
                        >
                          {acc.descripcion}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "var(--text-secondary)",
                            display: "flex",
                            flexWrap: "wrap",
                            columnGap: 16,
                          }}
                        >
                          {acc.area && <span>Área: {acc.area}</span>}
                          <span>
                            {acc.diasPerdidos} día
                            {acc.diasPerdidos !== 1 ? "s" : ""} perdido
                            {acc.diasPerdidos !== 1 ? "s" : ""}
                          </span>
                          {acc.resuelto && (
                            <span style={{ color: "var(--status-success)", fontWeight: 700 }}>
                              ✓ Resuelto
                            </span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        {!acc.resuelto && (
                          <button
                            onClick={() => resolverAccidente(acc.id)}
                            style={{
                              background: "color-mix(in srgb, var(--status-success) 13%, transparent)",
                              border: "1px solid var(--status-success)",
                              borderRadius: 6,
                              padding: "5px 10px",
                              fontSize: "11px",
                              fontWeight: 700,
                              color: "var(--status-success)",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: 4,
                            }}
                          >
                            <CheckCircle2 size={12} />
                            Resolver
                          </button>
                        )}
                        <button
                          onClick={() => eliminarAccidente(acc.id)}
                          style={{
                            background: "transparent",
                            border: "none",
                            cursor: "pointer",
                            color: "var(--text-muted)",
                            padding: 4,
                            minWidth: 32,
                            minHeight: 32,
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {accidentes.length === 0 && (
                  <div
                    style={{
                      padding: "48px 32px",
                      textAlign: "center",
                      color: "var(--text-muted)",
                      fontSize: "13px",
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 12,
                    }}
                  >
                    Sin accidentes registrados. Mantén este registro actualizado
                    por obligación legal (Ley 16.744 Art. 68).
                  </div>
                )}
              </div>
            </motion.div>
);
}
