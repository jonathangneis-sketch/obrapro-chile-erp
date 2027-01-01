"use client";

/**
 * PartidaCard — acordeón técnico por partida APU (tabs MAT / MO+LS / HERR).
 * Extraído de proyectos/[id]/presupuesto/apu/page.tsx al dividir ese
 * archivo (backlog P2, ago-2026, 2235 líneas). Sin cambios de comportamiento,
 * solo movimiento de código: mismas props, mismo motor de cálculo.
 *
 * Orquestador tras el split de H4 (auditoría ago-2026, 1286 líneas): la
 * cabecera, la barra de tabs y las tres tablas de recursos viven en sus
 * propios archivos junto con el hook de estado/cálculo — este componente
 * solo los compone. Sin cambios de comportamiento, solo movimiento de
 * código: mismas props, mismos textos, mismos eventos.
 */

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type {
  APUDetallado,
} from "@/lib/engines/apuEngine";
import type { ResourceCategory } from "@/types/apu";
import PartidaCardHeader from "./PartidaCardHeader";
import PartidaCardTabs from "./PartidaCardTabs";
import MaterialesTable from "./MaterialesTable";
import ManoObraTable from "./ManoObraTable";
import HerramientasTable from "./HerramientasTable";
import { usePartidaCardState } from "./usePartidaCardState";
import type { APUTab } from "./partidaCardShared";

// ════════════════════════════════════════════════════════════════════════════
//  PartidaCard — acordeón técnico por partida APU
// ════════════════════════════════════════════════════════════════════════════

export default function PartidaCard({
  partida,
  leyesPct,
  proyectoId,
  onUpdate,
  onRemove,
  onOpenRecursoPicker,
}: {
  partida: APUDetallado;
  leyesPct: number;
  proyectoId: string | null;
  onUpdate: (p: APUDetallado) => void;
  onRemove: () => void;
  onOpenRecursoPicker: (partidaId: string, tipo: ResourceCategory) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<APUTab>("mat");

  const {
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
  } = usePartidaCardState({
    partida,
    leyesPct,
    onUpdate,
    onOpenRecursoPicker,
  });

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderLeft: "3px solid var(--border-strong)",
        marginBottom: "8px",
      }}
    >
      {/* ── Cabecera de la partida ── */}
      <PartidaCardHeader
        partida={partida}
        leyesPct={leyesPct}
        proyectoId={proyectoId}
        expanded={expanded}
        onToggleExpanded={() => setExpanded((v) => !v)}
        pctMat={pctMat}
        pctMO={pctMO}
        pctHerr={pctHerr}
        pu={pu}
        total={total}
        isPuFlash={isPuFlash}
        onUpdateField={updateField}
        onRemove={onRemove}
      />

      {/* ── Acordeón expandido ── */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div className="p-4 space-y-4">
              {/* ── TABS MAT / MO+LS / HERR ── */}
              <PartidaCardTabs
                activeTab={activeTab}
                onChangeTab={setActiveTab}
                matCost={matCost}
                moCost={moCost}
                herrCost={herrCost}
                onAddMat={addMat}
                onAddMO={addMO}
                onAddHerr={addHerr}
              />

              {/* ── TABLA MATERIALES ── */}
              {activeTab === "mat" && (
                <MaterialesTable
                  materiales={calc.materiales ?? partida.materiales}
                  unidad={partida.unidad}
                  matCost={matCost}
                  flashIds={flashIds}
                  onUpdate={updateMat}
                  onRemove={removeMat}
                />
              )}

              {/* ── TABLA MANO DE OBRA + LEYES SOCIALES ── */}
              {activeTab === "mo" && (
                <ManoObraTable
                  manoObra={calc.manoObra ?? partida.manoObra}
                  unidad={partida.unidad}
                  moCost={moCost}
                  leyesPct={leyesPct}
                  flashIds={flashIds}
                  onUpdate={updateMO}
                  onRemove={removeMO}
                />
              )}

              {/* ── TABLA HERRAMIENTAS / EQUIPOS ── */}
              {activeTab === "herr" && (
                <HerramientasTable
                  herramientas={calc.herramientas ?? partida.herramientas}
                  unidad={partida.unidad}
                  herrCost={herrCost}
                  flashIds={flashIds}
                  onUpdate={updateHerr}
                  onRemove={removeHerr}
                />
              )}

              {/* El desglose Mat/MO/Herr y el PU viven en el encabezado de la
                  partida (barra + cifras) — sin duplicar tarjetas aquí. */}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
