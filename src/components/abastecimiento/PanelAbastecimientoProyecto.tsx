"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  Box,
  CheckCircle,
  Clock,
  Plus,
  ClipboardList,
} from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import { getSolicitudes } from "@/lib/repositories/solicitudesRepository";
import type { OrdenCompra, SolicitudMaterial } from "@/types/abastecimiento";
import { B2BPanel } from "@/components/b2b/B2BPanel";

interface Contadores {
  solicitudesPendientes: number;
  ocEnAprobacion: number;
  ocEmitidas: number;
  ocPorRecibir: number;
  ocRecepcionadas: number;
}

function contar(ocs: OrdenCompra[], sols: SolicitudMaterial[]): Contadores {
  return {
    solicitudesPendientes: sols.filter((s) => s.estado === "PENDIENTE_APROBACION").length,
    ocEnAprobacion: ocs.filter((o) => o.estado === "PENDIENTE_APROBACION").length,
    ocEmitidas: ocs.filter((o) => o.estado === "APROBADA" || o.estado === "ENVIADA").length,
    ocPorRecibir: ocs.filter((o) => o.estado === "RECEPCIONADA_PARCIAL").length,
    ocRecepcionadas: ocs.filter((o) => o.estado === "RECEPCIONADA").length,
  };
}

export default function PanelAbastecimientoProyecto({ proyectoId }: { proyectoId: string }) {
  const { sesion } = useAuth();
  const { puedeIrA } = usePermissions();
  const orgId = sesion?.organizationId ?? "";

  const [contadores, setContadores] = useState<Contadores | null>(null);
  const [errorCompras, setErrorCompras] = useState<string | null>(null);

  // Estado real de las compras del proyecto (antes eran tres "0" fijos).
  useEffect(() => {
    if (!orgId) return;
    let cancelado = false;
    Promise.all([
      getOrdenesCompra(orgId, { proyectoId }),
      getSolicitudes(orgId, { proyectoId }),
    ])
      .then(([ocs, sols]) => {
        if (!cancelado) {
          setErrorCompras(null);
          setContadores(contar(ocs, sols));
        }
      })
      .catch((e) => {
        console.error("Error al cargar el estado de compras:", e);
        if (!cancelado) setErrorCompras("No se pudo cargar el estado de las compras.");
      });
    return () => {
      cancelado = true;
    };
  }, [orgId, proyectoId]);

  const filas: { icono: React.ReactNode; label: string; valor: number | undefined; href?: string }[] = [
    {
      icono: <ClipboardList className="text-[var(--status-warning)]" size={16} />,
      label: "Solicitudes por aprobar",
      valor: contadores?.solicitudesPendientes,
      href: "/dashboard/abastecimiento/solicitudes",
    },
    {
      icono: <Clock className="text-[var(--status-warning)]" size={16} />,
      label: "OC en aprobación",
      valor: contadores?.ocEnAprobacion,
      href: `/dashboard/proyectos/${proyectoId}/abastecimiento/aprobaciones`,
    },
    {
      icono: <ShoppingCart className="text-[var(--status-info)]" size={16} />,
      label: "OC emitidas (por recibir)",
      valor: contadores?.ocEmitidas,
      href: "/dashboard/abastecimiento/ordenes-compra?tab=porrecibir",
    },
    {
      icono: <Box className="text-[var(--status-info)]" size={16} />,
      label: "Recepciones parciales",
      valor: contadores?.ocPorRecibir,
      href: "/dashboard/abastecimiento/ordenes-compra?tab=porrecibir",
    },
    {
      icono: <CheckCircle className="text-[var(--status-success)]" size={16} />,
      label: "OC recepcionadas",
      valor: contadores?.ocRecepcionadas,
      href: "/dashboard/abastecimiento/ordenes-compra?tab=recibidas",
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in">
      <EncabezadoPagina
        icono={ShoppingCart}
        seccion="Obra"
        titulo="Abastecimiento de obra"
        descripcion="Solicitudes y órdenes de compra de esta obra, según su estado."
        acciones={
          puedeIrA("/dashboard/abastecimiento/solicitudes") ? (
          <Link
            href="/dashboard/abastecimiento/solicitudes"
            className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--bg-surface)] transition-opacity hover:opacity-90"
          >
            <Plus size={14} aria-hidden /> Nueva solicitud de compra
          </Link>
          ) : undefined
        }
      />

      <B2BPanel relleno="normal">
        <h3 className="text-caption font-bold text-[var(--text-muted)] uppercase tracking-widest mb-4">
          Estado de Compras
        </h3>

        {errorCompras && (
          <p className="text-caption text-[var(--status-error)] mb-4">{errorCompras}</p>
        )}

        <div className="space-y-4">
          {filas.map((f) => {
            const clases =
              "p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] flex items-center justify-between gap-4";
            const contenido = (
              <>
                <div className="flex items-center gap-4 text-cuerpo text-[var(--text-secondary)] min-w-0">
                  {f.icono} {f.label}
                </div>
                <div className="font-mono font-bold text-[var(--text-primary)] shrink-0 tabular-nums">
                  {f.valor === undefined ? "…" : f.valor}
                </div>
              </>
            );
            // Un rol sin acceso al módulo ve la cifra, pero no un enlace
            // que lo expulsaría al inicio.
            return f.href && puedeIrA(f.href) ? (
              <Link key={f.label} href={f.href} className={`${clases} hover:border-[var(--border-strong)] transition-colors`}>
                {contenido}
              </Link>
            ) : (
              <div key={f.label} className={clases}>
                {contenido}
              </div>
            );
          })}
        </div>
      </B2BPanel>
    </div>
  );
}
