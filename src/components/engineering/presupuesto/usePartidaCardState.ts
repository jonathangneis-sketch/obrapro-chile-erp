"use client";

/**
 * usePartidaCardState — cálculo APU + estado de flash + handlers de
 * edición de recursos (materiales / mano de obra / herramientas) de una
 * partida. Extraído de PartidaCard.tsx al dividir ese archivo (backlog H4
 * auditoría ago-2026, 1286 líneas). Sin cambios de comportamiento, solo
 * movimiento de código: mismo motor de cálculo, mismos handlers.
 */

import { useMemo, useState } from "react";
import {
  APUEngine,
  type APUDetallado,
  type MaterialAPU,
  type ManoObraAPU,
  type HerramientaAPU,
} from "@/lib/engines/apuEngine";
import type { ResourceCategory } from "@/types/apu";

export function usePartidaCardState({
  partida,
  leyesPct,
  onUpdate,
  onOpenRecursoPicker,
}: {
  partida: APUDetallado;
  leyesPct: number;
  onUpdate: (p: APUDetallado) => void;
  onOpenRecursoPicker: (partidaId: string, tipo: ResourceCategory) => void;
}) {
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());

  const calc = useMemo(
    () => APUEngine.calcularAPUDetallado(partida, leyesPct),
    [partida, leyesPct],
  );

  const matCost = calc.costoMateriales ?? 0;
  const moCost = calc.costoManoObra ?? 0;
  const herrCost = calc.costoHerramientas ?? 0;
  const pu = calc.precioUnitario ?? 0;
  const total = calc.totalNeto ?? 0;
  const pctMat = pu > 0 ? (matCost / pu) * 100 : 0;
  const pctMO = pu > 0 ? (moCost / pu) * 100 : 0;
  const pctHerr = pu > 0 ? (herrCost / pu) * 100 : 0;

  function flash(id: string) {
    setFlashIds((p) => new Set(p).add(id));
    setTimeout(
      () =>
        setFlashIds((p) => {
          const n = new Set(p);
          n.delete(id);
          return n;
        }),
      420,
    );
  }

  // ── CAMPO FLASH KEY — usado para flash del PU total ──────────────────────
  const PU_KEY = `pu_${partida.id}`;

  function flashPU() {
    flash(PU_KEY);
  }

  // ── Helpers de update ────────────────────────────────────────────────────
  function updateField(key: keyof APUDetallado, val: string | number) {
    onUpdate({ ...partida, [key]: val });
  }

  function updateMat(id: string, patch: Partial<MaterialAPU>) {
    onUpdate({
      ...partida,
      materiales: partida.materiales.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
    flash(id);
    flashPU();
  }
  function removeMat(id: string) {
    onUpdate({
      ...partida,
      materiales: partida.materiales.filter((m) => m.id !== id),
    });
    flashPU();
  }
  function addMat() {
    onOpenRecursoPicker(partida.id, "MATERIAL");
  }

  function updateMO(id: string, patch: Partial<ManoObraAPU>) {
    onUpdate({
      ...partida,
      manoObra: partida.manoObra.map((m) =>
        m.id === id ? { ...m, ...patch } : m,
      ),
    });
    flash(id);
    flashPU();
  }
  function removeMO(id: string) {
    onUpdate({
      ...partida,
      manoObra: partida.manoObra.filter((m) => m.id !== id),
    });
    flashPU();
  }
  function addMO() {
    onOpenRecursoPicker(partida.id, "MANO_OBRA");
  }

  function updateHerr(id: string, patch: Partial<HerramientaAPU>) {
    onUpdate({
      ...partida,
      herramientas: partida.herramientas.map((h) =>
        h.id === id ? { ...h, ...patch } : h,
      ),
    });
    flash(id);
    flashPU();
  }
  function removeHerr(id: string) {
    onUpdate({
      ...partida,
      herramientas: partida.herramientas.filter((h) => h.id !== id),
    });
    flashPU();
  }
  function addHerr() {
    onOpenRecursoPicker(partida.id, "EQUIPO");
  }

  const isPuFlash = flashIds.has(PU_KEY);

  return {
    calc,
    matCost,
    moCost,
    herrCost,
    pu,
    total,
    pctMat,
    pctMO,
    pctHerr,
    flashIds,
    isPuFlash,
    updateField,
    updateMat,
    removeMat,
    addMat,
    updateMO,
    removeMO,
    addMO,
    updateHerr,
    removeHerr,
    addHerr,
  };
}
