"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Box,
  Layers,
  Search,
  Filter,
  Eye,
  EyeOff,
  Link as LinkIcon,
  Database,
  CheckCircle2,
  Maximize,
  Activity,
  Check,
  ChevronRight,
  Cuboid,
  Hexagon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Partida,
  presupuestoMaestroService,
} from "@/lib/services/presupuestoMaestroService";

const formatCLP = (val: number) => {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
  }).format(val);
};

interface IFCNode {
  guid: string;
  name: string;
  type: string; // IfcWall, IfcSlab, IfcColumn
  volume: number;
  partidaId?: string;
  status: "PENDING" | "INSTALLED";
}


export function PanelBIM5D({ proyectoId }: { proyectoId: string }) {
  // ⚠ Barrido #4 (21-jul): antes iniciaba con MOCK_IFC_MODEL (muros/volúmenes
  // inventados) que se mostraban como un modelo IFC real cargado. No existe
  // aún carga/parseo de IFC real, así que arranca vacío y se muestra estado
  // honesto en desarrollo — nunca un modelo BIM fabricado.
  const [model, setModel] = useState<IFCNode[]>([]);
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [selectedNode, setSelectedNode] = useState<IFCNode | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isLinking, setIsLinking] = useState(false);

  useEffect(() => {
    if (!proyectoId) return;
    const unsub = presupuestoMaestroService.subscribeToPartidas(
      proyectoId,
      (data: Partida[]) => {
        setPartidas(data);
      },
    );
    return () => unsub();
  }, [proyectoId]);

  const handleLinkPartida = (partidaId: string) => {
    if (!selectedNode) return;
    setModel((prev) =>
      prev.map((n) => (n.guid === selectedNode.guid ? { ...n, partidaId } : n)),
    );
    setSelectedNode((prev) => (prev ? { ...prev, partidaId } : null));
    setIsLinking(false);
  };

  const filteredModel = model.filter((n) =>
    n.name.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const installedVol = model
    .filter((m) => m.status === "INSTALLED")
    .reduce((acc, curr) => acc + curr.volume, 0);
  const totalVol = model.reduce((acc, curr) => acc + curr.volume, 0);
  const progress = totalVol > 0 ? (installedVol / totalVol) * 100 : 0;

  // Sin modelo IFC cargado → estado honesto (BIM 5D en desarrollo), nunca un
  // modelo fabricado. Cuando exista carga real de IFC, este guard desaparece.
  if (model.length === 0) {
    return (
      <div className="h-[700px] border border-[var(--border-default)] rounded-2xl overflow-hidden bg-[var(--bg-surface)] flex flex-col items-center justify-center text-center px-8">
        <Box className="text-[var(--text-muted)] mb-5" size={48} strokeWidth={1.2} />
        <h3 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
          Sin modelo IFC cargado
        </h3>
        <p className="text-sm mt-2 max-w-md leading-relaxed" style={{ color: "var(--text-secondary)" }}>
          El visor BIM 5D (modelo IFC vinculado a partidas y costos) está en
          desarrollo. Cuando esté disponible podrás cargar tu modelo y ver aquí
          el avance físico real por elemento.
        </p>
        <span className="mt-5 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-[var(--bg-base)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
          En desarrollo
        </span>
      </div>
    );
  }

  return (
    <div className="h-[700px] border border-[var(--border-default)] rounded-2xl overflow-hidden bg-[var(--bg-surface)] flex shadow-2xl relative">
      {/* LEFT SIDEBAR: Model Tree */}
      <div className="w-80 border-r border-[var(--border-default)] flex flex-col bg-[var(--bg-base)]/50 relative z-10">
        <div className="p-4 border-b border-[var(--border-default)] backdrop-blur-md">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-3 flex items-center gap-2">
            <Layers size={14} /> Árbol del Modelo IFC
          </h3>
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar elementos..."
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl pl-9 pr-4 py-2 text-xs outline-none focus:border-blue-500 transition-all text-[var(--text-primary)] dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredModel.map((node) => {
            const isSelected = selectedNode?.guid === node.guid;
            return (
              <button
                key={node.guid}
                onClick={() => setSelectedNode(node)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-all",
                  isSelected
                    ? "bg-blue-600/10 border-blue-500/20 text-blue-500 dark:text-blue-400 border"
                    : "hover:bg-[var(--bg-elevated)] dark:hover:bg-zinc-800/50 text-[var(--text-secondary)] dark:text-[var(--text-muted)] border border-transparent",
                )}
              >
                <div
                  className={cn(
                    "w-2 h-2 rounded-full",
                    node.status === "INSTALLED"
                      ? "bg-emerald-500"
                      : "bg-amber-500",
                  )}
                />
                <div className="flex-1 overflow-hidden">
                  <p className="text-xs font-bold truncate">{node.name}</p>
                  <p className="text-[9px] font-mono opacity-60 uppercase">
                    {node.type}
                  </p>
                </div>
                {node.partidaId && (
                  <LinkIcon size={12} className="text-blue-500" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* CENTER: 3D VIEWER SIMULATION */}
      <div className="flex-1 relative bg-[var(--bg-elevated)] dark:bg-[var(--bg-base)] overflow-hidden flex flex-col">
        {/* Top bar controls */}
        <div className="absolute top-4 left-4 right-4 flex justify-between z-20 pointer-events-none">
          <div className="flex gap-2 pointer-events-auto">
            <button className="p-2.5 bg-[var(--bg-surface)]/80/80 backdrop-blur-md border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)] dark:text-zinc-300 hover:bg-[var(--bg-elevated)] dark:hover:bg-zinc-800 shadow-sm transition-colors">
              <Eye size={16} />
            </button>
            <button className="p-2.5 bg-[var(--bg-surface)]/80/80 backdrop-blur-md border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)] dark:text-zinc-300 hover:bg-[var(--bg-elevated)] dark:hover:bg-zinc-800 shadow-sm transition-colors">
              <Filter size={16} />
            </button>
          </div>
          <div className="flex gap-2 pointer-events-auto">
            <button className="p-2.5 bg-[var(--bg-surface)]/80/80 backdrop-blur-md border border-[var(--border-default)] rounded-xl text-[var(--text-secondary)] dark:text-zinc-300 hover:bg-[var(--bg-elevated)] dark:hover:bg-zinc-800 shadow-sm transition-colors">
              <Maximize size={16} />
            </button>
          </div>
        </div>

        {/* 3D Canvas Mock */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {/* Grids and ambient glow for that premium tech feel */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_20%,transparent_100%)]" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-500/10 blur-[100px] rounded-full" />

          <motion.div
            animate={{ rotateY: 360, rotateX: 20 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="relative w-64 h-64 perspective-1000 transform-style-3d opacity-80"
          >
            <div className="absolute inset-0 border-2 border-blue-500/30 rounded-xl shadow-[0_0_30px_rgba(59,130,246,0.2)] flex items-center justify-center bg-blue-500/5 backdrop-blur-sm">
              <Cuboid size={80} className="text-blue-500/50" strokeWidth={1} />
            </div>
            {selectedNode && (
              <motion.div
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="absolute -top-10 -right-10 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-bold shadow-xl shadow-blue-900/50 border border-blue-400"
              >
                {selectedNode.name}
              </motion.div>
            )}
          </motion.div>
        </div>

        {/* Bottom Progress HUD */}
        <div className="absolute bottom-4 left-4 right-4 z-20">
          <div className="bg-[var(--bg-surface)]/90/90 backdrop-blur-xl border border-[var(--border-default)] rounded-2xl p-4 shadow-2xl flex items-center gap-6">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0">
              <Activity size={20} className="text-emerald-500" />
            </div>
            <div className="flex-1">
              <div className="flex justify-between items-end mb-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
                  Avance Físico del Modelo
                </span>
                <span className="text-lg font-black text-emerald-500 font-mono">
                  {progress.toFixed(1)}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bg-elevated)] dark:bg-zinc-800 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="h-full bg-emerald-500 rounded-full relative overflow-hidden"
                >
                  <div
                    className="absolute inset-0 bg-[var(--bg-surface)]/20 w-full h-full"
                    style={{
                      backgroundImage:
                        "linear-gradient(45deg, rgba(255,255,255,0.15) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.15) 50%, rgba(255,255,255,0.15) 75%, transparent 75%, transparent)",
                      backgroundSize: "1rem 1rem",
                    }}
                  />
                </motion.div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase">
                Volumen Instalado
              </p>
              <p className="text-sm font-mono font-bold text-[var(--text-primary)] dark:text-zinc-100">
                {installedVol.toFixed(1)}{" "}
                <span className="text-[10px] text-[var(--text-secondary)]">m³</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT SIDEBAR: Properties & 5D Link */}
      <AnimatePresence>
        {selectedNode && (
          <motion.div
            initial={{ x: 320 }}
            animate={{ x: 0 }}
            exit={{ x: 320 }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            className="w-80 border-l border-[var(--border-default)] bg-[var(--bg-base)]/80 backdrop-blur-xl flex flex-col z-30"
          >
            <div className="p-5 border-b border-[var(--border-default)]">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-blue-600/10 border border-blue-500/20 flex items-center justify-center">
                  <Database size={18} className="text-blue-500" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[var(--text-primary)] dark:text-zinc-100 leading-tight">
                    Propiedades IFC
                  </h3>
                  <p className="text-[10px] font-mono text-[var(--text-secondary)] mt-0.5">
                    {selectedNode.guid.substring(0, 12)}...
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3">
                  <p className="text-[9px] font-black uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                    Nombre
                  </p>
                  <p className="text-xs font-medium text-[var(--text-primary)] dark:text-zinc-100">
                    {selectedNode.name}
                  </p>
                </div>
                <div className="flex gap-3">
                  <div className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3">
                    <p className="text-[9px] font-black uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Clase
                    </p>
                    <p className="text-xs font-mono text-[var(--text-primary)] dark:text-zinc-100">
                      {selectedNode.type}
                    </p>
                  </div>
                  <div className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg p-3">
                    <p className="text-[9px] font-black uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      Volumen
                    </p>
                    <p className="text-xs font-mono font-bold text-blue-500">
                      {selectedNode.volume.toFixed(2)} m³
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 p-5 overflow-y-auto">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-[var(--text-secondary)] mb-4 flex items-center gap-2">
                <LinkIcon size={12} /> Integración 5D (Presupuesto)
              </h4>

              {selectedNode.partidaId ? (
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-2 opacity-20">
                    <Hexagon size={40} className="text-emerald-500" />
                  </div>
                  <div className="flex items-center gap-2 mb-2 relative z-10">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span className="text-xs font-bold text-emerald-500 uppercase">
                      Vinculado a Partida
                    </span>
                  </div>

                  {(() => {
                    const linked = partidas.find(
                      (p) => p.id === selectedNode.partidaId,
                    );
                    return linked ? (
                      <div className="mt-3 relative z-10">
                        <p className="text-[10px] font-mono text-emerald-400/70">
                          {linked.codigo}
                        </p>
                        <p className="text-xs font-bold text-emerald-100 line-clamp-2 mt-0.5">
                          {linked.descripcion}
                        </p>
                        <div className="mt-3 pt-3 border-t border-emerald-500/20 flex justify-between items-center">
                          <span className="text-[10px] font-bold text-emerald-500/70 uppercase">
                            Costo Incurrido
                          </span>
                          <span className="text-xs font-mono font-bold text-emerald-400">
                            {formatCLP(linked.costoIncurridoTotal || 0)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-emerald-400/50">
                        Partida no encontrada
                      </p>
                    );
                  })()}

                  <button
                    onClick={() => handleLinkPartida("")}
                    className="mt-4 w-full py-2 bg-[var(--bg-surface)]/50 hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-white rounded-lg text-[10px] font-black uppercase tracking-widest transition-colors border border-transparent hover:border-zinc-700"
                  >
                    Desvincular
                  </button>
                </div>
              ) : (
                <div>
                  <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-4">
                    <p className="text-[11px] font-bold text-amber-500 leading-relaxed">
                      Elemento no vinculado al Presupuesto Maestro. Seleccione
                      una partida para habilitar el control 5D.
                    </p>
                  </div>

                  {!isLinking ? (
                    <button
                      onClick={() => setIsLinking(true)}
                      className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-blue-900/20 transition-all flex items-center justify-center gap-2"
                    >
                      <LinkIcon size={14} /> Vincular Partida
                    </button>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest mb-2">
                        Seleccione una Partida:
                      </p>
                      {partidas.length === 0 ? (
                        <p className="text-xs text-[var(--text-secondary)] italic text-center py-4">
                          No hay partidas en el presupuesto.
                        </p>
                      ) : (
                        partidas.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => handleLinkPartida(p.id)}
                            className="w-full flex items-center gap-3 p-3 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl hover:border-blue-500 transition-colors text-left group"
                          >
                            <div className="w-6 h-6 rounded-lg bg-[var(--bg-elevated)] flex items-center justify-center shrink-0 group-hover:bg-blue-500/10 group-hover:text-blue-500">
                              <ChevronRight size={12} />
                            </div>
                            <div className="flex-1 overflow-hidden">
                              <p className="text-[9px] font-mono text-[var(--text-secondary)]">
                                {p.codigo}
                              </p>
                              <p className="text-[11px] font-bold text-[var(--text-primary)] dark:text-zinc-100 truncate">
                                {p.descripcion}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                      <button
                        onClick={() => setIsLinking(false)}
                        className="w-full py-2 mt-2 text-[10px] font-bold text-[var(--text-secondary)] hover:text-zinc-300 uppercase tracking-widest"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
