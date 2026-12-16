"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Trash2, ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DataGridColumn {
  key: string;
  label: string;
  type: "text" | "number" | "select" | "boolean";
  options?: string[];
  readOnly?: boolean;
  width?: string | number;
  cellClassName?: (value: unknown, row: Record<string, unknown>) => string;
  renderCell?: (
    value: unknown,
    row: Record<string, unknown>,
  ) => React.ReactNode;
}

interface EnterpriseDataGridProps {
  columns: DataGridColumn[];
  data: Record<string, unknown>[];
  onChange: (newData: Record<string, unknown>[]) => void;
  onAddRow?: () => void;
  onDeleteRow?: (index: number) => void;
  className?: string;
  emptyMessage?: string;
  groupBy?: string;
  rowClassName?: (row: Record<string, unknown>) => string;
  /** Ancho mínimo (px) de la tabla; por debajo se desplaza en horizontal. Por defecto ~96 px por columna. */
  minWidth?: number | string;
}

export default function EnterpriseDataGrid({
  columns,
  data,
  onChange,
  onDeleteRow,
  className = "",
  emptyMessage = "No hay registros disponibles.",
  groupBy,
  rowClassName,
  minWidth,
}: EnterpriseDataGridProps) {
  const [editingCell, setEditingCell] = useState<{
    rowIndex: number;
    colIndex: number;
  } | null>(null);
  const [editValue, setEditValue] = useState<string>("");
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement>(null);

  // Auto-focus when entering edit mode
  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      if (
        inputRef.current instanceof HTMLInputElement &&
        inputRef.current.type !== "number"
      ) {
        try {
          (inputRef.current as HTMLInputElement).select();
        } catch {}
      }
    }
  }, [editingCell]);

  const startEdit = (
    rowIndex: number,
    colIndex: number,
    col: DataGridColumn,
  ) => {
    if (col.readOnly) return;
    setEditingCell({ rowIndex, colIndex });
    setEditValue(String(data[rowIndex][col.key] ?? ""));
  };

  const commitEdit = (rowIndex: number, key: string, rawValue: string) => {
    const column = columns.find((c) => c.key === key);
    let finalValue: string | number = rawValue;
    if (column?.type === "number") {
      finalValue = Number(rawValue);
      if (isNaN(finalValue)) finalValue = 0;
    }
    const updated = [...data];
    updated[rowIndex] = { ...updated[rowIndex], [key]: finalValue };
    onChange(updated);
    setEditingCell(null);
  };

  const cancelEdit = () => setEditingCell(null);

  const toggleGroup = (key: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));

  // Row grouping
  const groupedData = useMemo(() => {
    if (!groupBy) return null;
    const groups: Record<
      string,
      { rows: Record<string, unknown>[]; indices: number[] }
    > = {};
    data.forEach((row, idx) => {
      const key = String(row[groupBy] || "Sin Grupo");
      if (!groups[key]) groups[key] = { rows: [], indices: [] };
      groups[key].rows.push(row);
      groups[key].indices.push(idx);
    });
    return groups;
  }, [data, groupBy]);

  // ── Cell renderer ────────────────────────────────────────────────────────
  const renderCellContent = (
    row: Record<string, unknown>,
    originalIndex: number,
    col: DataGridColumn,
    cIdx: number,
  ) => {
    const isEditing =
      editingCell?.rowIndex === originalIndex && editingCell?.colIndex === cIdx;

    const tdClass = cn(
      "px-1.5 py-0.5 text-[10px] md:text-xs relative transition-colors overflow-hidden",
      col.readOnly
        ? "text-[var(--text-muted)] dark:text-[var(--text-secondary)] cursor-default bg-[var(--bg-base)]/80"
        : "cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-base)] dark:hover:bg-[var(--bg-surface)]/5",
      isEditing &&
        "ring-2 ring-inset ring-[color-mix(in_srgb,var(--status-info)_50%,transparent)] bg-[var(--bg-surface)] z-20",
      col.cellClassName ? col.cellClassName(row[col.key], row) : "",
    );

    // ── EDIT MODE ───────────────────────────────────────────────────
    if (isEditing) {
      if (col.type === "select" && col.options) {
        return (
          <td
            key={col.key}
            style={{ width: col.width }}
            className={tdClass}
            onClick={() => startEdit(originalIndex, cIdx, col)}
          >
            {/* Native <select> — reliable inside <td>, no portal/z-index issues */}
            <select
              ref={inputRef as React.RefObject<HTMLSelectElement>}
              value={editValue}
              autoFocus
              onChange={(e) => {
                const v = e.target.value;
                setEditValue(v);
                commitEdit(originalIndex, col.key, v);
              }}
              onBlur={() => commitEdit(originalIndex, col.key, editValue)}
              onKeyDown={(e) => {
                if (e.key === "Escape") cancelEdit();
              }}
              aria-label={col.label}
              className="absolute inset-0 w-full h-full border-0 outline-none foco-visible-interno bg-[var(--bg-surface)] text-[10px] font-bold text-[var(--text-primary)] dark:text-[var(--text-primary)] px-1.5 z-30 cursor-pointer"
            >
              {col.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </td>
        );
      }

      // Number / text input
      return (
        <td
          key={col.key}
          style={{ width: col.width }}
          className={tdClass}
          onClick={() => startEdit(originalIndex, cIdx, col)}
        >
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type={col.type === "number" ? "number" : "text"}
            value={editValue}
            autoFocus
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={() => commitEdit(originalIndex, col.key, editValue)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitEdit(originalIndex, col.key, editValue);
              }
              if (e.key === "Escape") cancelEdit();
            }}
            aria-label={col.label}
            className="absolute inset-0 w-full h-full bg-[var(--bg-surface)] border-0 outline-none foco-visible-interno px-1.5 text-[10px] font-bold text-[var(--text-primary)] dark:text-[var(--text-primary)]"
          />
        </td>
      );
    }

    // ── DISPLAY MODE ────────────────────────────────────────────────
    const rawVal = row[col.key];
    const displayVal =
      col.type === "number" && typeof rawVal === "number"
        ? Number(rawVal).toLocaleString("es-CL", { maximumFractionDigits: 2 })
        : String(rawVal ?? "");

    return (
      <td
        key={col.key}
        style={{ width: col.width }}
        className={tdClass}
        onClick={() => startEdit(originalIndex, cIdx, col)}
      >
        {col.renderCell ? (
          <div className="flex items-center h-full min-h-[28px]">
            {col.renderCell(rawVal, row)}
          </div>
        ) : (
          <span
            className="block truncate font-mono text-[11px]"
            style={{
              fontVariantNumeric:
                col.type === "number" ? "tabular-nums" : "normal",
              fontFamily:
                col.type === "number"
                  ? "var(--font-mono)"
                  : "Inter, sans-serif",
              color: "var(--text-secondary)",
            }}
          >
            {displayVal}
          </span>
        )}
      </td>
    );
  };

  // ── Row renderer ─────────────────────────────────────────────────────────
  const renderRow = (row: Record<string, unknown>, originalIndex: number) => (
    <tr
      key={originalIndex}
      style={{ height: "36px", borderColor: "var(--border-subtle)" }}
      className={cn(
        "border-b group transition-colors",
        rowClassName ? rowClassName(row) : "",
      )}
    >
      {/* Row number */}
      <td className="px-1.5 py-0.5 text-center text-[9.5px] font-black text-[var(--text-secondary)] w-6 shrink-0 select-none">
        {originalIndex + 1}
      </td>

      {columns.map((col, cIdx) =>
        renderCellContent(row, originalIndex, col, cIdx),
      )}

      {onDeleteRow && (
        <td className="px-2 py-0.5 text-center w-8">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDeleteRow(originalIndex);
            }}
            title="Eliminar fila"
            className="p-1 text-[var(--text-secondary)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] rounded-lg transition-opacity opacity-0 group-hover:opacity-100"
          >
            <Trash2 size={13} />
          </button>
        </td>
      )}
    </tr>
  );

  const tableMinWidth =
    minWidth ?? columns.length * 96 + 32 + (onDeleteRow ? 32 : 0);

  // ── Empty state ──────────────────────────────────────────────────────────
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-[var(--text-muted)] text-xs font-bold uppercase tracking-widest">
        <div className="w-10 h-10 rounded-2xl bg-[var(--bg-elevated)] flex items-center justify-center mb-3">
          <Trash2 size={16} className="opacity-40" />
        </div>
        {emptyMessage}
      </div>
    );
  }

  // ── Header ───────────────────────────────────────────────────────────────
  const headerRow = (
    <thead>
      <tr style={{ background: "var(--bg-elevated)" }}>
        <th
          className="px-1.5 py-2 text-center text-[9.5px] font-black uppercase tracking-widest w-6 sticky top-0 z-10"
          style={{
            color: "var(--text-muted)",
            background: "var(--bg-elevated)",
            borderBottom: "1px solid var(--border-subtle)",
          }}
        >
          #
        </th>
        {columns.map((col) => (
          <th
            key={col.key}
            style={{
              width: col.width,
              color: "var(--text-muted)",
              background: "var(--bg-elevated)",
              borderBottom: "1px solid var(--border-subtle)",
            }}
            className="px-1.5 py-2 text-left align-bottom font-mono text-[9.5px] font-black uppercase leading-tight tracking-wider sticky top-0 z-10"
          >
            {/* El encabezado puede saltar de línea: la columna es angosta
                (table-fixed) y el chip «auto» baja si no cabe al lado. */}
            <span className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-0.5">
              <span className="min-w-0 whitespace-normal break-words">{col.label}</span>
              {col.readOnly && (
                <span className="shrink-0 bg-[color-mix(in_srgb,var(--status-info)_40%,transparent)] px-1 py-0.5 text-[9.5px] font-black uppercase leading-none text-[var(--status-info)]">
                  auto
                </span>
              )}
            </span>
          </th>
        ))}
        {onDeleteRow && (
          <th className="px-2 py-2 w-8 text-[9.5px] font-black text-[var(--text-secondary)] uppercase tracking-widest text-center">
            ✕
          </th>
        )}
      </tr>
    </thead>
  );

  // ── Grouped render ───────────────────────────────────────────────────────
  if (groupedData) {
    return (
      <div
        className={cn(
          "relative overflow-x-auto w-full custom-scrollbar",
          className,
        )}
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {/* Scroll shadow indicator — mobile */}
        <div className="absolute right-0 top-0 bottom-0 w-8 pointer-events-none bg-gradient-to-l from-[var(--bg-surface)] to-transparent z-20 lg:hidden" />
        <table
          className="table-enterprise w-full border-collapse text-left table-fixed"
          style={{ minWidth: tableMinWidth }}
        >
          {headerRow}
          <tbody>
            {Object.entries(groupedData).map(
              ([groupKey, { rows, indices }]) => {
                const isCollapsed = collapsedGroups[groupKey];
                return (
                  <React.Fragment key={groupKey}>
                    <tr
                      onClick={() => toggleGroup(groupKey)}
                      className="bg-[var(--bg-surface)]/60 cursor-pointer hover:brightness-110/60 transition-colors"
                    >
                      <td
                        colSpan={columns.length + (onDeleteRow ? 2 : 1)}
                        className="px-3 py-1.5"
                      >
                        <div className="flex items-center gap-2">
                          {isCollapsed ? (
                            <ChevronRight
                              size={12}
                              className="text-[var(--text-muted)]"
                            />
                          ) : (
                            <ChevronDown size={12} className="text-[var(--text-muted)]" />
                          )}
                          <span className="text-[9.5px] font-black text-[var(--text-secondary)] uppercase tracking-widest">
                            {groupKey}
                          </span>
                          <span className="ml-2 text-[9.5px] font-bold text-[var(--text-secondary)]">
                            {rows.length} filas
                          </span>
                        </div>
                      </td>
                    </tr>
                    {!isCollapsed &&
                      rows.map((row, i) => renderRow(row, indices[i]))}
                  </React.Fragment>
                );
              },
            )}
          </tbody>
        </table>
      </div>
    );
  }

  // ── Flat render ──────────────────────────────────────────────────────────
  return (
    <div
      className={cn(
        "relative overflow-x-auto w-full custom-scrollbar",
        className,
      )}
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {/* Scroll shadow indicator — mobile */}
      <div className="absolute right-0 top-0 bottom-0 w-8 pointer-events-none bg-gradient-to-l from-[var(--bg-surface)] to-transparent z-20 lg:hidden" />
      <table
          className="table-enterprise w-full border-collapse text-left table-fixed"
          style={{ minWidth: tableMinWidth }}
        >
        {headerRow}
        <tbody>{data.map((row, idx) => renderRow(row, idx))}</tbody>
      </table>
    </div>
  );
}
