"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect, useCallback } from "react";
import { B2BPanel, B2BButton, B2BBadge } from "@/components/b2b";
import { Plus, CheckCircle2, XCircle, FileText, ExternalLink, Loader2 } from "lucide-react";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { useAuth } from "@/contexts/AuthContext";
import {
  cambiarEstadoAdicionalAction,
  obtenerAdicionalesAction,
} from "@/app/actions/trazabilidadPreciosActions";
import type { AdicionalObra, EstadoAdicional } from "@/lib/domain/precios/trazabilidadPrecios";
import { calcularTotalConAdicionales } from "@/lib/domain/precios/trazabilidadPrecios";
import { ModalNuevoAdicional } from "./ModalNuevoAdicional";
import { toast } from "sonner";

export interface TablaAdicionalesObraProps {
  proyectoId: string;
  /**
   * Precio de CONTRATO en pesos (no el costo directo de las partidas). null o
   * sin dato: no hay precio confiable y «Contrato vigente» muestra «—».
   */
  presupuestoBaseTotal?: number | null;
  puedeAprobar?: boolean;
}

export function TablaAdicionalesObra({
  proyectoId,
  presupuestoBaseTotal = null,
  puedeAprobar = false,
}: TablaAdicionalesObraProps) {
  const { user } = useAuth();
  const [adicionales, setAdicionales] = useState<AdicionalObra[]>([]);
  const [cargando, setCargando] = useState(false);
  const [modalNuevoAbierto, setModalNuevoAbierto] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const cargarAdicionales = useCallback(async () => {
    if (!user || !proyectoId) return;
    setCargando(true);
    try {
      const idToken = await user.getIdToken();
      const res = await obtenerAdicionalesAction(idToken, proyectoId);
      if (res.success) {
        setAdicionales(res.adicionales);
      } else {
        toast.error(res.error || "No se pudieron cargar los adicionales.");
      }
    } catch {
      toast.error("Error al autenticar sesión.");
    } finally {
      setCargando(false);
    }
  }, [user, proyectoId]);

  useEffect(() => {
    void cargarAdicionales();
  }, [cargarAdicionales]);

  const baseContrato =
    typeof presupuestoBaseTotal === "number" && Number.isFinite(presupuestoBaseTotal) && presupuestoBaseTotal > 0
      ? presupuestoBaseTotal
      : null;
  const resumen = calcularTotalConAdicionales(baseContrato ?? 0, adicionales);

  const handleCambiarEstado = async (adicionalId: string, nuevoEstado: EstadoAdicional) => {
    if (!user) return;
    setProcesandoId(adicionalId);
    try {
      const idToken = await user.getIdToken();
      const res = await cambiarEstadoAdicionalAction(idToken, proyectoId, adicionalId, nuevoEstado);
      if (res.success) {
        toast.success(
          nuevoEstado === "aprobado"
            ? "Adicional aprobado con validez para el presupuesto."
            : "Adicional marcado como rechazado.",
        );
        await cargarAdicionales();
      } else {
        toast.error(res.error || "No se pudo actualizar el estado.");
      }
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "Error al procesar solicitud."));
    } finally {
      setProcesandoId(null);
    }
  };

  const siguienteNumero = adicionales.length > 0
    ? Math.max(...adicionales.map((a) => a.numero)) + 1
    : 1;

  return (
    <B2BPanel relleno="amplio" className="space-y-6 border-[var(--border-default)]">
      {/* Cabecera y KPIs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="text-[var(--primary)]" size={20} />
            <h3 className="text-cuerpo font-bold text-[var(--text-primary)]">
              Adicionales de Obra Pactados
            </h3>
          </div>
          <p className="text-caption text-[var(--text-muted)] mt-2">
            Modificaciones de contrato y partidas extraordinarias acordadas con el mandante.
          </p>
        </div>

        <B2BButton
          variant="primary"
          tamano="sm"
          onClick={() => setModalNuevoAbierto(true)}
        >
          <Plus size={14} className="mr-1" /> Registrar Adicional
        </B2BButton>
      </div>

      {/* Resumen numérico */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
        <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)]">
          <span className="text-caption text-[var(--text-muted)] uppercase tracking-wider block">
            Total Aprobados ({resumen.adicionalesAprobadosCount})
          </span>
          <span className="text-titulo font-black text-[var(--status-success)]">
            +{formatCLP(resumen.totalAdicionalesAprobados)}
          </span>
        </div>

        <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)]">
          <span className="text-caption text-[var(--text-muted)] uppercase tracking-wider block">
            En Trámite ({resumen.adicionalesPendientesCount})
          </span>
          <span className="text-titulo font-black text-[var(--status-warning)]">
            {resumen.adicionalesPendientesCount} {resumen.adicionalesPendientesCount === 1 ? "solicitud" : "solicitudes"}
          </span>
        </div>

        <div className="p-4 bg-[var(--bg-base)] border border-[var(--border-default)]">
          <span className="text-caption text-[var(--text-muted)] uppercase tracking-wider block">
            Contrato vigente
          </span>
          <span className="text-titulo font-black text-[var(--text-primary)]">
            {baseContrato === null ? "—" : formatCLP(resumen.totalFinalConAdicionales)}
          </span>
        </div>
      </div>

      {/* Tabla de adicionales */}
      {cargando ? (
        <div className="flex flex-col items-center justify-center py-10 text-[var(--text-muted)] font-mono">
          <Loader2 size={24} className="animate-spin mb-2" />
          <p className="text-caption">Cargando adicionales...</p>
        </div>
      ) : adicionales.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-[var(--border-default)] bg-[var(--bg-base)] text-caption text-[var(--text-muted)] font-mono">
          No hay adicionales pactados ni solicitados para esta obra.
        </div>
      ) : (
        <div className="overflow-x-auto border border-[var(--border-default)]">
          <table className="w-full text-left text-caption">
            <thead className="bg-[var(--bg-base)] border-b border-[var(--border-default)] font-mono text-caption uppercase text-[var(--text-muted)]">
              <tr>
                <th className="p-4 w-16">N°</th>
                <th className="p-4">Descripción</th>
                <th className="p-4">Fecha Pactada</th>
                <th className="p-4">Monto Neto</th>
                <th className="p-4">Estado</th>
                <th className="p-4">Acta / Respaldo</th>
                {puedeAprobar && <th className="p-4 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {adicionales.map((ad) => {
                const badgeTono =
                  ad.estado === "aprobado" ? "ok" : ad.estado === "rechazado" ? "alerta" : "plan";

                return (
                  <tr key={ad.id || ad.numero} className="hover:bg-[var(--bg-base)]">
                    <td className="p-4 font-mono font-bold text-[var(--text-secondary)]">
                      #{ad.numero}
                    </td>
                    <td className="p-4 font-medium text-[var(--text-primary)] max-w-sm break-words">
                      {ad.descripcion}
                    </td>
                    <td className="p-4 font-mono whitespace-nowrap text-[var(--text-secondary)]">
                      {formatFechaCL(ad.fechaPactada)}
                    </td>
                    <td className="p-4 font-mono font-bold whitespace-nowrap text-[var(--text-primary)]">
                      {formatCLP(ad.montoNeto)}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <B2BBadge tono={badgeTono}>{ad.estado}</B2BBadge>
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      {ad.actaPdfUrl ? (
                        <a
                          href={ad.actaPdfUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 text-[var(--primary)] font-mono hover:underline"
                        >
                          Ver Acta <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="text-[var(--text-muted)] font-mono">Sin acta</span>
                      )}
                    </td>
                    {puedeAprobar && (
                      <td className="p-4 text-right whitespace-nowrap">
                        {ad.estado === "solicitado" && ad.id && (
                          <div className="inline-flex gap-2">
                            <B2BButton
                              variant="primary"
                              tamano="sm"
                              disabled={procesandoId === ad.id}
                              onClick={() => handleCambiarEstado(ad.id!, "aprobado")}
                            >
                              <CheckCircle2 size={12} className="mr-1" /> Aprobar
                            </B2BButton>
                            <B2BButton
                              variant="outline"
                              tamano="sm"
                              disabled={procesandoId === ad.id}
                              onClick={() => handleCambiarEstado(ad.id!, "rechazado")}
                            >
                              <XCircle size={12} className="mr-1" /> Rechazar
                            </B2BButton>
                          </div>
                        )}
                        {ad.estado === "aprobado" && ad.aprobadoPor && (
                          <span className="text-caption font-mono text-[var(--text-muted)]">
                            Aprobado
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ModalNuevoAdicional
        abierto={modalNuevoAbierto}
        onCerrar={() => setModalNuevoAbierto(false)}
        proyectoId={proyectoId}
        siguienteNumero={siguienteNumero}
        onAdicionalCreado={() => void cargarAdicionales()}
      />
    </B2BPanel>
  );
}
