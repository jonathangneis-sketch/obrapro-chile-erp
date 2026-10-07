"use client";

import React, { useState, useEffect } from "react";
import { APURepository } from "@/lib/repositories/APURepository";
import { APU } from "@/types/apu";
import APUCanvas from "@/components/apus/APUCanvas";
import { X, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  presupuestoMaestroService,
  Partida,
} from "@/lib/services/presupuestoMaestroService";

interface Props {
  proyectoId: string;
  partida: Partida;
  onClose: () => void;
}

export default function EditarPartidaAPUModal({ proyectoId, partida, onClose }: Props) {
  const [apu, setApu] = useState<APU | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!partida.itemId) {
        toast.error("Esta partida no fue creada a partir de un APU estructurado.");
        onClose();
        return;
      }
      const repo = new APURepository();
      try {
        const data = await repo.getById(partida.itemId);
        if (data) {
          setApu(data);
        } else {
          toast.error("El APU vinculado ya no existe en el catálogo.");
          onClose();
        }
      } catch (e) {
        toast.error("Error al cargar el APU.");
        onClose();
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [partida.itemId, onClose]);

  const handleSyncPrice = async () => {
    if (!apu) return;
    try {
      const repo = new APURepository();
      const freshApu = await repo.getById(apu.id);
      if (freshApu) {
        const nuevaPartida = {
          ...partida,
          precioUnitario: freshApu.costoDirecto,
          subtotal: freshApu.costoDirecto * partida.cantidad,
        };
        await presupuestoMaestroService.savePartida(proyectoId, nuevaPartida);
        toast.success("Precio unitario actualizado en el Presupuesto.");
        onClose();
      }
    } catch (e) {
      toast.error("Error al sincronizar");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-sm">
      <div className="bg-[var(--bg-surface)] border-2 border-[var(--text-primary)] w-full max-w-7xl h-[95dvh] overflow-hidden flex flex-col shadow-[8px_8px_0_0_#111827] dark:shadow-[8px_8px_0_0_#F97316]">
        {/* Cabecera Brutalista */}
        <div className="shrink-0 flex items-start sm:items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b-2 border-[var(--text-primary)] bg-[var(--primary)] text-[var(--bg-surface)]">
          <div className="flex flex-col min-w-0">
            <h3 className="font-mono text-sm font-black uppercase tracking-widest break-words">
              APU: {partida.codigo} - {partida.descripcion}
            </h3>
            <span className="text-[10px] uppercase">
              (La edición actualiza el catálogo global. Recuerda SINCRONIZAR para reflejar el nuevo precio).
            </span>
          </div>
          <div className="flex flex-wrap justify-end gap-2 shrink-0">
            <button
              onClick={handleSyncPrice}
              className="flex items-center gap-2 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-widest bg-[var(--text-primary)] text-[var(--bg-surface)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] border-2 border-transparent transition-colors"
              title="Guardar APU y Sincronizar precio a la partida"
            >
              <RefreshCw size={14} />
              Sincronizar Presupuesto
            </button>
            <button
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--text-primary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] border-2 border-transparent transition-colors text-[var(--bg-surface)]"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Contenedor del Editor de APUCanvas */}
        <div className="flex-1 min-h-0 overflow-auto bg-[var(--bg-elevated)] relative">
          {loading ? (
            <div className="flex items-center justify-center h-full font-mono text-sm text-[var(--text-muted)] uppercase tracking-widest">
              [ Cargando APU... ]
            </div>
          ) : apu ? (
            <div className="h-full">
               <APUCanvas initialApu={apu} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
