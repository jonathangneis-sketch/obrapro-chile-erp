"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useOrdenesCompra } from "@/hooks/useOrdenesCompra";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import { useAuth } from "@/contexts/AuthContext";
import { OCSlideOver } from "@/components/abastecimiento/oc/OCSlideOver";
import RecepcionOCModal from "@/components/finanzas/RecepcionOCModal";
import type { OrdenCompra } from "@/types/abastecimiento";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { BackLink } from "@/components/kernel/BackLink";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";

const RUTA_LISTA = "/dashboard/abastecimiento/ordenes-compra";

export default function OCDetalleMobilePage() {
  const params = useParams();
  const router = useRouter();
  const ocId = params?.id as string;
  const { ordenes, loading, error, actualizarEstado, recargar } = useOrdenesCompra();
  const { nombrePorId } = useProyectosOrg();
  const { user, sesion } = useAuth();

  const [ocRecibiendo, setOcRecibiendo] = useState<OrdenCompra | null>(null);
  const [confirmacionOC, setConfirmacionOC] = useState<{
    id: string;
    tipo: "rechazar" | "anular";
  } | null>(null);
  const [anulando, setAnulando] = useState(false);

  const confirmarAnulacion = async () => {
    if (!confirmacionOC) return;
    setAnulando(true);
    try {
      await actualizarEstado(confirmacionOC.id, "ANULADA");
      toast.success("Orden de compra anulada");
      setConfirmacionOC(null);
      router.push(RUTA_LISTA);
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo anular la orden de compra"));
    } finally {
      setAnulando(false);
    }
  };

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
      <div className="p-4 flex flex-col gap-2" style={{ background: "var(--bg-surface)", borderBottom: "1px solid var(--border-default)" }}>
        <BackLink href={RUTA_LISTA} label="Volver a lista de OC" />
        <EncabezadoPagina
          seccion="Abastecimiento"
          icono={ShoppingCart}
          titulo={oc.numero ? `Orden de Compra #${oc.numero}` : "Detalle de Orden de Compra"}
          descripcion={`Proyecto: ${nombrePorId[oc.proyectoId] || "Sin proyecto asignado"}`}
        />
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
        onRechazar={(id) => setConfirmacionOC({ id, tipo: "rechazar" })}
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
        onAnular={(id) => setConfirmacionOC({ id, tipo: "anular" })}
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

      <B2BConfirmModal
        abierto={confirmacionOC !== null}
        onCerrar={() => setConfirmacionOC(null)}
        onConfirmar={confirmarAnulacion}
        titulo={
          confirmacionOC?.tipo === "rechazar"
            ? "Rechazar y anular orden de compra"
            : "Anular orden de compra"
        }
        mensaje={
          confirmacionOC?.tipo === "rechazar"
            ? "¿Rechazar y anular esta orden de compra? No se puede deshacer."
            : "¿Anular esta orden de compra? Se libera el compromiso presupuestario y no se puede deshacer."
        }
        textoConfirmar={confirmacionOC?.tipo === "rechazar" ? "Rechazar y anular" : "Anular orden"}
        cargando={anulando}
      />
    </div>
  );
}
