"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useOrdenesCompra } from "@/hooks/useOrdenesCompra";
import { OCSlideOver } from "@/components/abastecimiento/oc/OCSlideOver";
import type { OrdenCompra } from "@/types/abastecimiento";

export default function OCDetalleMobilePage() {
  const params = useParams();
  const router = useRouter();
  const ocId = params?.id as string;
  const { ordenes, loading, actualizarEstado } = useOrdenesCompra();
  
  const [oc, setOc] = useState<OrdenCompra | null>(null);

  useEffect(() => {
    if (ordenes.length > 0 && ocId) {
      const found = ordenes.find((o) => o.id === ocId);
      if (found) setOc(found);
    }
  }, [ordenes, ocId]);

  if (loading || (!oc && ordenes.length === 0)) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="animate-spin text-[var(--primary)]" size={32} />
      </div>
    );
  }

  if (!oc) {
    return (
      <div className="p-6 text-center">
        <p className="text-[var(--text-secondary)] mb-4">Orden de compra no encontrada.</p>
        <button onClick={() => router.push("/dashboard/abastecimiento/ordenes-compra")} className="text-[var(--primary)] font-medium">
          Volver a la lista
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-elevated)] min-h-screen pb-20">
      <div className="sticky top-0 bg-[var(--bg-elevated)] border-b border-[var(--border-default)] p-4 flex items-center gap-3 z-10">
        <button onClick={() => router.push("/dashboard/abastecimiento/ordenes-compra")} className="p-2 -ml-2 rounded-full hover:bg-[var(--bg-subtle)]">
          <ArrowLeft size={20} className="text-[var(--text-primary)]" />
        </button>
        <h1 className="text-lg font-bold text-[var(--text-primary)]">Detalle de OC</h1>
      </div>

      <div className="relative">
        <OCSlideOver
          oc={oc}
          isOpen={true}
          onClose={() => router.push("/dashboard/abastecimiento/ordenes-compra")}
          onAprobar={async (id) => {
            await actualizarEstado(id, "APROBADA");
            router.push("/dashboard/abastecimiento/ordenes-compra");
          }}
          onRechazar={async (id) => {
            await actualizarEstado(id, "ANULADA");
            router.push("/dashboard/abastecimiento/ordenes-compra");
          }}
        />
        {/* CSS override para asegurar que SlideOver ocupe 100% estático en mobile en esta ruta */}
        <style dangerouslySetInnerHTML={{__html: `
          .fixed { position: relative !important; width: 100% !important; height: auto !important; box-shadow: none !important; }
        `}} />
      </div>
    </div>
  );
}
