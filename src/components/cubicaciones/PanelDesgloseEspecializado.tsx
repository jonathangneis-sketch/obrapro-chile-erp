"use client";

/**
 * OBRAPRO CHILE — Panel de Desgloses Especializados
 *
 * Panel lateral de cubicaciones sin modales: acceso rápido por especialidad,
 * tabla dinámica con columnas adaptadas a cada plantilla, navegación
 * ultra-rápida por teclado (Tab/Enter) y footer financiero reactivo.
 *
 * Props:
 *   proyectoId        → ID del proyecto activo (para guardar en Firestore)
 *   onGuardar         → callback cuando se presiona "Guardar y Actualizar Presupuesto"
 *   especialidadInicial → especialidad seleccionada al montar (default: "excavacion")
 *   className         → clase extra para el contenedor raíz
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  PackageOpen,
} from "lucide-react";
import {
  type EspecialidadId,
  type LineaCubicacion,
  type TotalCubicacion,
  type CampoPlantilla,
  PLANTILLAS,
  ESPECIALIDADES_ORDEN,
  calcularLineaEspecializada,
  calcularTotalCubicacion,
  crearLineaVacia,
} from "@/lib/engines/cubicacionEngine";

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface Props {
  proyectoId: string | null;
  onGuardar?: (
    especialidad: EspecialidadId,
    total: TotalCubicacion,
  ) => Promise<void> | void;
  especialidadInicial?: EspecialidadId;
  className?: string;
}

// ── Ancho de columna por tamaño declarado ─────────────────────────────────────
const ANCHO_COL: Record<string, string> = {
  xs: "64px",
  sm: "88px",
  md: "110px",
  lg: "160px",
};

// ── Helpers de estilo ─────────────────────────────────────────────────────────

const SX = {
  cell: {
    background: "var(--bg-base)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-primary)",
    borderRadius: "3px",
    padding: "2px 5px",
    fontSize: "11px",
    fontFamily: "var(--font-mono, 'JetBrains Mono', monospace)",
    width: "100%",
    outline: "none",
    transition: "border-color 100ms",
  } as React.CSSProperties,
  cellDescripcion: {
    background: "var(--bg-base)",
    border: "1px solid var(--border-subtle)",
    color: "var(--text-primary)",
    borderRadius: "3px",
    padding: "2px 6px",
    fontSize: "11px",
    width: "100%",
    outline: "none",
    transition: "border-color 100ms",
  } as React.CSSProperties,
} as const;

function focusBorder(
  el: HTMLInputElement | HTMLSelectElement,
  active: boolean,
) {
  el.style.borderColor = active ? "var(--primary)" : "var(--border-subtle)";
}

// ── Componente principal ──────────────────────────────────────────────────────

export function PanelDesgloseEspecializado({
  proyectoId,
  onGuardar,
  especialidadInicial = "excavacion",
  className = "",
}: Props) {
  const [activa, setActiva] = useState<EspecialidadId>(especialidadInicial);
  // lineas por especialidad → al cambiar de tab, el trabajo se conserva
  const [lineasMap, setLineasMap] = useState<
    Partial<Record<EspecialidadId, LineaCubicacion[]>>
  >({});
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);

  const plantilla = PLANTILLAS[activa];
  const lineas = lineasMap[activa] ?? [];
  const total = useMemo(() => calcularTotalCubicacion(lineas), [lineas]);

  // refs para navegación por teclado: [rowIdx][colIdx]
  const cellRefs = useRef<(HTMLInputElement | HTMLSelectElement | null)[][]>(
    [],
  );

  // Sincronizar refs cuando cambia el nro de filas o campos
  useEffect(() => {
    cellRefs.current = lineas.map(
      (_, ri) =>
        cellRefs.current[ri] ?? Array(plantilla.campos.length + 1).fill(null),
    );
  }, [lineas.length, plantilla.campos.length]);

  // ── Cambio de especialidad ──────────────────────────────────────────────
  const handleSelectEspecialidad = useCallback((id: EspecialidadId) => {
    setActiva(id);
    setGuardadoOk(false);
  }, []);

  // ── Agregar fila ────────────────────────────────────────────────────────
  const agregarFila = useCallback(() => {
    const nueva = crearLineaVacia(activa);
    setLineasMap((prev) => ({
      ...prev,
      [activa]: [...(prev[activa] ?? []), nueva],
    }));
    // foco a descripcion de la fila nueva en siguiente tick
    setTimeout(() => {
      const rows = cellRefs.current;
      const last = rows[rows.length - 1];
      last?.[0]?.focus();
    }, 30);
  }, [activa]);

  // ── Eliminar fila ───────────────────────────────────────────────────────
  const eliminarFila = useCallback(
    (id: string) => {
      setLineasMap((prev) => ({
        ...prev,
        [activa]: (prev[activa] ?? []).filter((l) => l.id !== id),
      }));
    },
    [activa],
  );

  // ── Cambio de campo (recalcula inline) ─────────────────────────────────
  const handleCampoChange = useCallback(
    (lineaId: string, key: string, valor: string | number) => {
      setLineasMap((prev) => {
        const list = prev[activa] ?? [];
        const idx = list.findIndex((l) => l.id === lineaId);
        if (idx === -1) return prev;
        const linea = list[idx];
        const campos = { ...linea.campos, [key]: valor };
        const recalc = calcularLineaEspecializada(
          linea.especialidad,
          campos,
          linea.descripcion,
          linea.id,
        );
        const updated = [...list];
        updated[idx] = recalc;
        return { ...prev, [activa]: updated };
      });
    },
    [activa],
  );

  // ── Cambio de descripción ───────────────────────────────────────────────
  const handleDescChange = useCallback(
    (lineaId: string, desc: string) => {
      setLineasMap((prev) => {
        const list = prev[activa] ?? [];
        return {
          ...prev,
          [activa]: list.map((l) =>
            l.id === lineaId ? { ...l, descripcion: desc } : l,
          ),
        };
      });
    },
    [activa],
  );

  // ── Navegación por teclado ──────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, rowIdx: number, colIdx: number) => {
      const nCols = plantilla.campos.length + 1; // +1 por descripcion
      const isLast = colIdx === nCols - 1;
      const isDesc = colIdx === 0;

      if (e.key === "Enter") {
        e.preventDefault();
        if (isLast) {
          // última columna → nueva fila
          agregarFila();
        } else {
          // avanzar a siguiente celda
          cellRefs.current[rowIdx]?.[colIdx + 1]?.focus();
        }
        return;
      }

      if (e.key === "Tab" && !e.shiftKey && isLast) {
        e.preventDefault();
        // saltar a descripcion de la siguiente fila (o nueva)
        if (rowIdx + 1 < lineas.length) {
          cellRefs.current[rowIdx + 1]?.[0]?.focus();
        } else {
          agregarFila();
        }
        return;
      }

      if (e.key === "Tab" && e.shiftKey && isDesc && rowIdx > 0) {
        e.preventDefault();
        cellRefs.current[rowIdx - 1]?.[nCols - 1]?.focus();
        return;
      }

      if (e.key === "ArrowDown" && rowIdx + 1 < lineas.length) {
        e.preventDefault();
        cellRefs.current[rowIdx + 1]?.[colIdx]?.focus();
        return;
      }

      if (e.key === "ArrowUp" && rowIdx > 0) {
        e.preventDefault();
        cellRefs.current[rowIdx - 1]?.[colIdx]?.focus();
        return;
      }
    },
    [plantilla.campos.length, lineas.length, agregarFila],
  );

  // ── Guardar y sincronizar ───────────────────────────────────────────────
  const handleGuardar = useCallback(async () => {
    if (!onGuardar || lineas.length === 0) return;
    setGuardando(true);
    try {
      await onGuardar(activa, total);
      setGuardadoOk(true);
      setTimeout(() => setGuardadoOk(false), 3000);
    } finally {
      setGuardando(false);
    }
  }, [onGuardar, activa, total, lineas.length]);

  // ── Formateo ────────────────────────────────────────────────────────────
  const fmt = (n: number) =>
    n.toLocaleString("es-CL", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const badgeCount = (id: EspecialidadId) => {
    const n = lineasMap[id]?.length ?? 0;
    return n > 0 ? n : null;
  };

  // ── Render de una celda de campo ────────────────────────────────────────
  function renderCelda(
    linea: LineaCubicacion,
    campo: CampoPlantilla,
    rowIdx: number,
    colIdx: number,
  ) {
    const val = linea.campos[campo.key];

    if (campo.tipo === "enum" && campo.opciones) {
      return (
        <select
          ref={(el) => {
            if (!cellRefs.current[rowIdx]) {
              cellRefs.current[rowIdx] = [];
            }
            cellRefs.current[rowIdx][colIdx + 1] = el;
          }}
          value={String(val ?? campo.opciones[0]?.value ?? "")}
          onChange={(e) =>
            handleCampoChange(linea.id, campo.key, e.target.value)
          }
          onFocus={(e) => focusBorder(e.currentTarget, true)}
          onBlur={(e) => focusBorder(e.currentTarget, false)}
          onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx + 1)}
          style={{ ...SX.cell, cursor: "pointer" }}
        >
          {campo.opciones.map((op) => (
            <option key={op.value} value={op.value}>
              {op.label}
            </option>
          ))}
        </select>
      );
    }

    return (
      <input
        ref={(el) => {
          if (!cellRefs.current[rowIdx]) {
            cellRefs.current[rowIdx] = [];
          }
          cellRefs.current[rowIdx][colIdx + 1] = el;
        }}
        type="number"
        value={val === 0 && campo.tipo === "numero" ? "" : String(val ?? "")}
        placeholder={
          campo.defaultValue !== undefined ? String(campo.defaultValue) : "0"
        }
        min={campo.min ?? 0}
        step={campo.paso ?? 0.01}
        onChange={(e) =>
          handleCampoChange(
            linea.id,
            campo.key,
            parseFloat(e.target.value) || 0,
          )
        }
        onFocus={(e) => {
          e.currentTarget.select();
          focusBorder(e.currentTarget, true);
        }}
        onBlur={(e) => focusBorder(e.currentTarget, false)}
        onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx + 1)}
        style={{ ...SX.cell, textAlign: "right" }}
      />
    );
  }

  // ── JSX ───────────────────────────────────────────────────────────────────

  return (
    <div
      className={`flex flex-col ${className}`}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: "8px",
        overflow: "hidden",
        minHeight: 0,
      }}
    >
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div
        style={{
          background: "var(--bg-elevated)",
          borderBottom: "1px solid var(--border-default)",
          padding: "10px 14px 8px",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <PackageOpen
          size={14}
          style={{ color: "var(--primary)", flexShrink: 0 }}
        />
        <span
          style={{
            fontSize: "12px",
            fontWeight: 700,
            color: "var(--text-primary)",
            letterSpacing: "0.04em",
          }}
        >
          DESGLOSE DE CUBICACIONES
        </span>
        <ChevronRight size={12} style={{ color: "var(--text-muted)" }} />
        <motion.span
          key={activa}
          initial={{ opacity: 0, x: 4 }}
          animate={{ opacity: 1, x: 0 }}
          style={{ fontSize: "11px", color: "var(--primary)", fontWeight: 600 }}
        >
          {plantilla.icono} {plantilla.nombre}
        </motion.span>
      </div>

      {/* ── Botonera de especialidades ───────────────────────────────────── */}
      <div
        style={{
          padding: "8px 10px",
          borderBottom: "1px solid var(--border-subtle)",
          display: "flex",
          flexWrap: "wrap",
          gap: "4px",
        }}
      >
        {ESPECIALIDADES_ORDEN.map((id) => {
          const p = PLANTILLAS[id];
          const isAct = id === activa;
          const count = badgeCount(id);
          return (
            <button
              key={id}
              onClick={() => handleSelectEspecialidad(id)}
              title={p.nombre}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "3px 8px",
                borderRadius: "4px",
                fontSize: "10px",
                fontWeight: isAct ? 700 : 500,
                cursor: "pointer",
                border: isAct
                  ? "1px solid var(--primary)"
                  : "1px solid var(--border-default)",
                background: isAct ? "var(--primary)" : "var(--bg-base)",
                color: isAct ? "#fff" : "var(--text-secondary)",
                transition: "all 120ms",
                position: "relative",
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ fontSize: "12px" }}>{p.icono}</span>
              <span>{p.nombre}</span>
              {count !== null && (
                <span
                  style={{
                    background: isAct
                      ? "rgba(255,255,255,0.25)"
                      : "var(--primary)",
                    color: "#fff",
                    borderRadius: "8px",
                    fontSize: "9px",
                    padding: "0 4px",
                    fontWeight: 700,
                    lineHeight: "14px",
                  }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Tabla de desgloses ───────────────────────────────────────────── */}
      <div style={{ flex: 1, overflow: "auto", minHeight: 0 }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "11px",
            tableLayout: "fixed",
          }}
        >
          {/* Cabecera dinámica */}
          <colgroup>
            <col style={{ width: "140px" }} />
            {plantilla.campos.map((c) => (
              <col key={c.key} style={{ width: ANCHO_COL[c.ancho ?? "sm"] }} />
            ))}
            <col style={{ width: "90px" }} />
            <col style={{ width: "28px" }} />
          </colgroup>
          <thead>
            <tr
              style={{
                background: "var(--bg-elevated)",
                position: "sticky",
                top: 0,
                zIndex: 2,
              }}
            >
              <th
                style={{
                  textAlign: "left",
                  padding: "5px 8px",
                  fontSize: "9.5px",
                  fontWeight: 600,
                  color: "var(--text-muted)",
                  letterSpacing: "0.06em",
                  borderBottom: "1px solid var(--border-default)",
                  textTransform: "uppercase",
                }}
              >
                Descripción
              </th>
              {plantilla.campos.map((c) => (
                <th
                  key={c.key}
                  style={{
                    textAlign: "right",
                    padding: "5px 6px",
                    fontSize: "9.5px",
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    letterSpacing: "0.06em",
                    borderBottom: "1px solid var(--border-default)",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                  }}
                >
                  {c.label}
                  {c.unidad && (
                    <span
                      style={{
                        color: "var(--text-muted)",
                        opacity: 0.6,
                        marginLeft: 2,
                      }}
                    >
                      [{c.unidad}]
                    </span>
                  )}
                </th>
              ))}
              <th
                style={{
                  textAlign: "right",
                  padding: "5px 6px",
                  fontSize: "9.5px",
                  fontWeight: 700,
                  color: "var(--primary)",
                  letterSpacing: "0.06em",
                  borderBottom: "1px solid var(--border-default)",
                  textTransform: "uppercase",
                }}
              >
                Resultado
              </th>
              <th style={{ borderBottom: "1px solid var(--border-default)" }} />
            </tr>
          </thead>

          <tbody>
            <AnimatePresence initial={false}>
              {lineas.map((linea, rowIdx) => (
                <motion.tr
                  key={linea.id}
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.12 }}
                  style={{
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                >
                  {/* Descripción */}
                  <td style={{ padding: "3px 4px" }}>
                    <input
                      ref={(el) => {
                        if (!cellRefs.current[rowIdx]) {
                          cellRefs.current[rowIdx] = [];
                        }
                        cellRefs.current[rowIdx][0] = el;
                      }}
                      type="text"
                      value={linea.descripcion}
                      placeholder="Descripción…"
                      onChange={(e) =>
                        handleDescChange(linea.id, e.target.value)
                      }
                      onFocus={(e) => focusBorder(e.currentTarget, true)}
                      onBlur={(e) => focusBorder(e.currentTarget, false)}
                      onKeyDown={(e) => handleKeyDown(e, rowIdx, 0)}
                      style={SX.cellDescripcion}
                    />
                  </td>

                  {/* Campos dinámicos */}
                  {plantilla.campos.map((campo, colIdx) => (
                    <td key={campo.key} style={{ padding: "3px 4px" }}>
                      {renderCelda(linea, campo, rowIdx, colIdx)}
                    </td>
                  ))}

                  {/* Resultado */}
                  <td
                    style={{
                      padding: "3px 6px",
                      textAlign: "right",
                      fontFamily:
                        "var(--font-mono, 'JetBrains Mono', monospace)",
                      fontSize: "11px",
                      fontWeight: 700,
                      color:
                        linea.resultado.cantidadNeta > 0
                          ? "var(--primary)"
                          : "var(--text-muted)",
                      whiteSpace: "nowrap",
                    }}
                    title={linea.resultado.nota}
                  >
                    {fmt(linea.resultado.cantidadNeta)}
                    <span
                      style={{
                        fontSize: "9px",
                        marginLeft: 3,
                        color: "var(--text-muted)",
                        fontWeight: 400,
                      }}
                    >
                      {linea.resultado.unidad}
                    </span>
                  </td>

                  {/* Eliminar */}
                  <td style={{ padding: "3px 4px", textAlign: "center" }}>
                    <button
                      onClick={() => eliminarFila(linea.id)}
                      title="Eliminar fila"
                      style={{
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--text-muted)",
                        padding: "2px",
                        borderRadius: "3px",
                        display: "inline-flex",
                        alignItems: "center",
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>

            {/* Fila vacía placeholder */}
            {lineas.length === 0 && (
              <tr>
                <td
                  colSpan={plantilla.campos.length + 3}
                  style={{
                    textAlign: "center",
                    padding: "24px 0",
                    color: "var(--text-muted)",
                    fontSize: "11px",
                  }}
                >
                  Sin filas — presiona{" "}
                  <kbd
                    style={{
                      background: "var(--bg-elevated)",
                      border: "1px solid var(--border-default)",
                      borderRadius: "3px",
                      padding: "1px 5px",
                      fontSize: "10px",
                      fontFamily: "monospace",
                    }}
                  >
                    + Agregar fila
                  </kbd>{" "}
                  o haz clic en la plantilla para comenzar
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── Botón agregar fila ────────────────────────────────────────────── */}
      <div
        style={{
          padding: "4px 10px",
          borderTop: "1px solid var(--border-subtle)",
          borderBottom: "1px solid var(--border-default)",
        }}
      >
        <button
          onClick={agregarFila}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: "transparent",
            border: "1px dashed var(--border-default)",
            borderRadius: "4px",
            padding: "3px 10px",
            fontSize: "10px",
            color: "var(--text-secondary)",
            cursor: "pointer",
            transition: "all 120ms",
          }}
        >
          <Plus size={10} />
          Agregar fila {plantilla.icono}
          <span style={{ color: "var(--text-muted)", fontSize: "9px" }}>
            (o Enter en última celda)
          </span>
        </button>
      </div>

      {/* ── Footer financiero ────────────────────────────────────────────── */}
      <div
        style={{
          background: "var(--bg-elevated)",
          padding: "10px 14px",
          borderTop: "1px solid var(--border-default)",
        }}
      >
        {/* Tabla de totales */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto auto",
            gap: "2px 12px",
            marginBottom: "10px",
          }}
        >
          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
            Subtotal neto
          </span>
          <span
            style={{
              fontSize: "13px",
              fontWeight: 700,
              fontFamily: "var(--font-mono, monospace)",
              color: "var(--text-primary)",
              textAlign: "right",
            }}
          >
            {fmt(total.subtotalNeto)}
          </span>
          <span
            style={{
              fontSize: "10px",
              color: "var(--text-muted)",
              alignSelf: "center",
            }}
          >
            {total.unidad}
          </span>

          <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
            Merma / esponjamiento
          </span>
          <span
            style={{
              fontSize: "11px",
              fontFamily: "var(--font-mono, monospace)",
              color:
                total.mermaPromedio > 0 ? "var(--accent)" : "var(--text-muted)",
              textAlign: "right",
            }}
          >
            {total.mermaPromedio > 0 ? `+${total.mermaPromedio}%` : "—"}
          </span>
          <span
            style={{
              fontSize: "10px",
              color: "var(--text-muted)",
              alignSelf: "center",
            }}
          >
            {total.unidad}
          </span>

          {/* Divisor */}
          <div
            style={{
              gridColumn: "1 / -1",
              height: "1px",
              background: "var(--border-default)",
              margin: "4px 0",
            }}
          />

          <span
            style={{
              fontSize: "10px",
              fontWeight: 700,
              color: "var(--text-primary)",
            }}
          >
            Total insumo a presupuesto
          </span>
          <span
            style={{
              fontSize: "15px",
              fontWeight: 800,
              fontFamily: "var(--font-mono, monospace)",
              color: "var(--primary)",
              textAlign: "right",
            }}
          >
            {fmt(total.totalConMerma)}
          </span>
          <span
            style={{
              fontSize: "11px",
              fontWeight: 600,
              color: "var(--primary)",
              alignSelf: "center",
            }}
          >
            {total.unidad}
          </span>
        </div>

        {/* Insumos desglosados (mezclas, camiones, etc.) */}
        {total.insumosTotales.length > 0 && (
          <div
            style={{
              borderTop: "1px solid var(--border-subtle)",
              paddingTop: "6px",
              marginBottom: "8px",
            }}
          >
            <div
              style={{
                fontSize: "9px",
                color: "var(--text-muted)",
                marginBottom: "4px",
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              Insumos de compra
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
              {total.insumosTotales.map((ins, i) => (
                <div
                  key={i}
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: "4px",
                    padding: "3px 8px",
                    fontSize: "10px",
                    display: "flex",
                    gap: "5px",
                    alignItems: "center",
                  }}
                >
                  <span style={{ color: "var(--text-muted)" }}>
                    {ins.material}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-mono, monospace)",
                      fontWeight: 700,
                      color: "var(--text-primary)",
                    }}
                  >
                    {ins.cantidad.toLocaleString("es-CL", {
                      maximumFractionDigits: 2,
                    })}
                  </span>
                  <span style={{ color: "var(--text-muted)", fontSize: "9px" }}>
                    {ins.unidad}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Botón de guardado */}
        <button
          onClick={handleGuardar}
          disabled={guardando || lineas.length === 0 || !onGuardar}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "6px",
            padding: "8px 0",
            borderRadius: "5px",
            border: "none",
            background: guardadoOk
              ? "var(--specialty-sanitario, #22c55e)"
              : lineas.length === 0
                ? "var(--bg-base)"
                : "var(--primary)",
            color: lineas.length === 0 ? "var(--text-muted)" : "#fff",
            fontSize: "11px",
            fontWeight: 700,
            cursor: lineas.length === 0 ? "not-allowed" : "pointer",
            letterSpacing: "0.04em",
            transition: "background 200ms",
          }}
        >
          {guardando ? (
            <>
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }}
                style={{ display: "inline-block" }}
              >
                ⏳
              </motion.span>
              Guardando…
            </>
          ) : guardadoOk ? (
            <>✅ Presupuesto actualizado</>
          ) : (
            <>
              <Save size={12} />
              Guardar y Actualizar Presupuesto Maestro
              <ChevronRight size={12} />
            </>
          )}
        </button>

        {/* Nota normativa */}
        <div
          style={{
            display: "flex",
            gap: "4px",
            alignItems: "flex-start",
            marginTop: "6px",
          }}
        >
          <AlertCircle
            size={9}
            style={{ color: "var(--text-muted)", flexShrink: 0, marginTop: 1 }}
          />
          <span
            style={{
              fontSize: "9px",
              color: "var(--text-muted)",
              lineHeight: 1.4,
            }}
          >
            {plantilla.descripcionResultado} — Verifica contra planos con
            profesional responsable.
          </span>
        </div>
      </div>
    </div>
  );
}

export default PanelDesgloseEspecializado;
