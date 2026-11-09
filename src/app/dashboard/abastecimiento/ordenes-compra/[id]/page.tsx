"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useOrdenesCompra } from "@/hooks/useOrdenesCompra";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import { useAuth } from "@/contexts/AuthContext";
import { OCSlideOver } from "@/components/abastecimiento/oc/OCSlideOver";
import RecepcionOCModal from "@/components/finanzas/RecepcionOCModal";
import type { OrdenCompra } from "@/types/abastecimiento";

const RUTA_LISTA = "/dashboard/abastecimiento/ordenes-compra";

export default function OCDetalleMobilePage() {
  const params = useParams();
  const router = useRouter();
  const ocId = params?.id as string;
  const { ordenes, loading, error, actualizarEstado, recargar } = useOrdenesCompra();
  const { nombrePorId } = useProyectosOrg();
  const { user, sesion } = useAuth();

  const [ocRecibiendo, setOcRecibiendo] = useState<OrdenCompra | null>(null);

  // La OC se deriva de la lista (se refresca sola al recargar tras recepcionar).
  const oc = ordenes.find((o) => o.id === ocId) ?? null;

  // Si la lista ya cargó y la OC no está, se deja de mostrar el spinner.
  const [listaCargada, setListaCargada] = useState(false);
  useEffect(() => {
    if (!loading) setListaCargada(true);
  }, [loading]);

  if (!oc && (!listaCargada || loading)) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="animate-spin text-[var(--primary)]" size={32} aria-hidden />
      </div>
    );
  }

  if (!oc) {
    return (
      <div className="p-6 text-center">
        <p className="text-[var(--text-secondary)] mb-4">
          {error ? `No se pudo cargar la orden de compra: ${error}` : "Orden de compra no encontrada."}
        </p>
        <button onClick={() => router.push(RUTA_LISTA)} className="text-[var(--primary)] font-medium">
          Volver a la lista
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-elevated)] min-h-full pb-20">
      <div className="sticky top-0 bg-[var(--bg-elevated)] border-b border-[var(--border-default)] p-4 flex items-center gap-3 z-10">
        <button
          onClick={() => router.push(RUTA_LISTA)}
          aria-label="Volver a la lista de órdenes de compra"
          className="p-2 -ml-2 shrink-0 rounded-full hover:bg-[var(--bg-subtle)]"
        >
          <ArrowLeft size={20} className="text-[var(--text-primary)]" aria-hidden />
        </button>
        <h1 className="text-lg font-bold text-[var(--text-primary)]">Detalle de OC</h1>
      </div>

      <OCSlideOver
        oc={oc}
        isOpen={true}
        nombreProyecto={nombrePorId[oc.proyectoId]}
        onClose={() => router.push(RUTA_LISTA)}
        onAprobar={async (id) => {
          try {
            await actualizarEstado(id, "APROBADA");
            toast.success("Orden de compra aprobada");
            router.push(RUTA_LISTA);
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo aprobar la orden de compra"));
          }
        }}
        onRechazar={async (id) => {
          if (!window.confirm("¿Rechazar y anular esta orden de compra? No se puede deshacer.")) return;
          try {
            await actualizarEstado(id, "ANULADA");
            toast.success("Orden de compra anulada");
            router.push(RUTA_LISTA);
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo anular la orden de compra"));
          }
        }}
        onRecepcionar={(o) => setOcRecibiendo(o)}
        onEnviarAprobacion={async (id) => {
          try {
            await actualizarEstado(id, "PENDIENTE_APROBACION");
            toast.success("Orden de compra enviada a aprobación");
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo enviar a aprobación"));
          }
        }}
        onMarcarEnviada={async (id) => {
          try {
            await actualizarEstado(id, "ENVIADA");
            toast.success("Orden de compra marcada como enviada al proveedor");
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo actualizar la orden de compra"));
          }
        }}
        onAnular={async (id) => {
          if (!window.confirm("¿Anular esta orden de compra? Se libera el compromiso presupuestario y no se puede deshacer.")) return;
          try {
            await actualizarEstado(id, "ANULADA");
            toast.success("Orden de compra anulada");
            router.push(RUTA_LISTA);
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo anular la orden de compra"));
          }
        }}
      />

      {/* Recepción conforme: antes el botón "Recepcionar" de esta pantalla no hacía nada. */}
      <RecepcionOCModal
        oc={ocRecibiendo}
        organizationId={sesion?.organizationId ?? ""}
        responsableUid={user?.uid ?? ""}
        responsableNombre={user?.displayName ?? user?.email ?? "Usuario sin nombre"}
        onClose={() => setOcRecibiendo(null)}
        onRecibida={recargar}
      />
    </div>
  );
}
