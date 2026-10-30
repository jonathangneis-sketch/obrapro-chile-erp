"use client";

import React, { useState, useEffect } from "react";
import { APURepository } from "@/lib/repositories/APURepository";
import { APU } from "@/types/apu";
import APUCanvas from "@/components/apus/APUCanvas";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { B2BButton, B2BModal } from "@/components/b2b";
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
    <B2BModal
      abierto={true}
      onCerrar={onClose}
      titulo={
        <span className="break-words">
          APU: {partida.codigo} - {partida.descripcion}
        </span>
      }
      descripcion="La edición actualiza el catálogo global. Recuerda sincronizar para reflejar el nuevo precio."
      tamano="xl"
      cerrarAlClicFuera={false}
      claseCuerpo="p-0 relative bg-[var(--bg-elevated)]"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={onClose}>
            Cerrar
          </B2BButton>
          <B2BButton
            type="button"
            variant="primary"
            icon={RefreshCw}
            onClick={handleSyncPrice}
            disabled={!apu}
            title="Guardar APU y Sincronizar precio a la partida"
          >
            Sincronizar Presupuesto
          </B2BButton>
        </>
      }
    >
      {/* Contenedor del Editor de APUCanvas */}
      {loading ? (
        <div className="flex items-center justify-center py-16 font-mono text-sm text-[var(--text-muted)] uppercase tracking-widest">
          [ Cargando APU... ]
        </div>
      ) : apu ? (
        <div className="h-full">
          <APUCanvas initialApu={apu} />
        </div>
      ) : null}
    </B2BModal>
  );
}
