/**
 * CHECKLIST RIC 19 — Verificación previa a exportación (Capa 2, motor puro)
 *
 * Construye la lista de verificación que precede a la emisión documental.
 * BLOQUEA la exportación solo cuando:
 *   - una regla DURA no se cumple (incumplida o pendiente de confirmación), o
 *   - falta marcar un ítem requerido del checklist.
 *
 * Las advertencias NO bloquean. Reglas de destino no-duras (esDura=false) se
 * listan como informativas/advertencia y no impiden exportar.
 *
 * Módulo PURO: sin React, sin side-effects. Derivado de ResumenCumplimiento
 * (contrato estrecho) para mantenerlo testeable sin fabricar el motor completo.
 */

import type {
  ChecklistItemRIC19,
  ChecklistRIC19,
  ResumenCumplimiento,
} from "./types";

export function construirChecklistRIC19(
  resumen: ResumenCumplimiento,
): ChecklistRIC19 {
  const items: ChecklistItemRIC19[] = [];

  // ── 1. Validación de entrada (dura) ───────────────────────────────────────
  items.push({
    id: "entrada-valida",
    descripcion:
      "Datos de entrada válidos (sin valores absurdos ni faltantes).",
    requerido: true,
    cumplido: resumen.entradaValida,
    severidad: "error",
  });

  // ── 2. Caída de tensión terminal por circuito (dura) ──────────────────────
  const circTerminalMal = resumen.circuitos.filter((c) => !c.cumpleTerminal);
  items.push({
    id: "dv-terminal",
    descripcion: "Caída de tensión terminal ≤ 3% en todos los circuitos.",
    requerido: true,
    cumplido: circTerminalMal.length === 0,
    severidad: "error",
    detalle:
      circTerminalMal.length > 0
        ? `Incumplen: ${circTerminalMal.map((c) => c.nombre).join(", ")}`
        : undefined,
  });

  // ── 3. Ampacidad suficiente por circuito (dura) ───────────────────────────
  const circAmpMal = resumen.circuitos.filter((c) => !c.cumpleAmpacidad);
  items.push({
    id: "ampacidad",
    descripcion:
      "Ampacidad corregida suficiente (Ib ≤ Iz) en todos los circuitos.",
    requerido: true,
    cumplido: circAmpMal.length === 0,
    severidad: "error",
    detalle:
      circAmpMal.length > 0
        ? `Incumplen: ${circAmpMal.map((c) => c.nombre).join(", ")}`
        : undefined,
  });

  // ── 4. Caída de tensión total (dura) ──────────────────────────────────────
  items.push({
    id: "dv-total",
    descripcion: "Caída de tensión total ≤ 5% (alimentador + terminal).",
    requerido: true,
    cumplido: resumen.caidaTotalMaxPct <= 5,
    severidad: "error",
    detalle: `ΔV total máx: ${resumen.caidaTotalMaxPct.toFixed(2)}%`,
  });

  // ── 5. Balanceo de fases (dura) ───────────────────────────────────────────
  items.push({
    id: "balance-fases",
    descripcion: "Desbalance de fases ≤ 10%.",
    requerido: true,
    cumplido: resumen.balanceCumple,
    severidad: "error",
  });

  // ── 6. Reglas de destino ──────────────────────────────────────────────────
  // Duras: bloquean si cumple !== true (false o null → pendiente de confirmación).
  // No-duras: informativas/advertencia, no bloquean.
  for (const r of resumen.reglasDestino) {
    const esBloqueante = r.esDura;
    const cumplido = r.cumple === true; // null o false ⇒ no cumplido aún
    items.push({
      id: `regla-${r.codigo}-${r.descripcion.slice(0, 16).replace(/\s+/g, "_")}`,
      descripcion: `[${r.pliego} · ${r.trazabilidad}] ${r.descripcion} — ${r.exigencia}`,
      requerido: esBloqueante,
      cumplido,
      severidad: esBloqueante ? "error" : "advertencia",
      detalle:
        r.cumple === null
          ? "Requiere verificación manual del proyectista antes de exportar."
          : undefined,
    });
  }

  // ── Resolución ────────────────────────────────────────────────────────────
  const completo = items.every((i) => !i.requerido || i.cumplido);

  return {
    items,
    completo,
    bloqueaExportacion: !completo,
  };
}
