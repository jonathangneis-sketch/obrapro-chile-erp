"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect, useCallback } from "react";
import { B2BModal, B2BButton } from "@/components/b2b";
import { History, TrendingUp, TrendingDown, Plus, ExternalLink, Loader2, AlertCircle } from "lucide-react";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { useAuth } from "@/contexts/AuthContext";
import {
  obtenerHistorialPreciosAction,
  registrarCambioPrecioAction,
} from "@/app/actions/trazabilidadPreciosActions";
import type { HistorialPrecioItem } from "@/lib/domain/precios/trazabilidadPrecios";
import { toast } from "sonner";

export interface ModalHistorialPreciosProps {
  abierto: boolean;
  onCerrar: () => void;
  presupuestoId: string;
  partidaId: string;
  partidaCodigo: string;
  partidaDescripcion: string;
  precioActual: number;
  onPrecioActualizado?: (nuevoPrecio: number) => void;
}

export function ModalHistorialPrecios({
  abierto,
  onCerrar,
  presupuestoId,
  partidaId,
  partidaCodigo,
  partidaDescripcion,
  precioActual,
  onPrecioActualizado,
}: ModalHistorialPreciosProps) {
  const { user } = useAuth();
  const [historial, setHistorial] = useState<HistorialPrecioItem[]>([]);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [mostrandoFormulario, setMostrandoFormulario] = useState(false);

  // Form state
  const [nuevoPrecio, setNuevoPrecio] = useState<string>("");
  const [motivo, setMotivo] = useState("");
  const [respaldoUrl, setRespaldoUrl] = useState("");
  const [errorForm, setErrorForm] = useState<string | null>(null);

  const cargarHistorial = useCallback(async () => {
    if (!user || !presupuestoId || !partidaId) return;
    setCargando(true);
    try {
      const idToken = await user.getIdToken();
      const res = await obtenerHistorialPreciosAction(idToken, presupuestoId, partidaId);
      if (res.success) {
        setHistorial(res.historial);
      } else {
        toast.error(res.error || "No se pudo cargar el historial.");
      }
    } catch {
      toast.error("Error al obtener token de autenticación.");
    } finally {
      setCargando(false);
    }
  }, [user, presupuestoId, partidaId]);

  useEffect(() => {
    if (abierto) {
      void cargarHistorial();
      setMostrandoFormulario(false);
      setNuevoPrecio("");
      setMotivo("");
      setRespaldoUrl("");
      setErrorForm(null);
    }
  }, [abierto, cargarHistorial]);

  const handleGuardarCambio = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);

    const precioNum = Number(nuevoPrecio.replaceAll(".", "").trim());
    if (isNaN(precioNum) || precioNum < 0) {
      setErrorForm("Ingresa un precio válido mayor o igual a cero.");
      return;
    }
    if (precioNum === precioActual) {
      setErrorForm("El nuevo precio debe ser distinto al precio actual.");
      return;
    }
    if (!motivo.trim() || motivo.trim().length < 5) {
      setErrorForm("El motivo debe tener al menos 5 caracteres justificatorios.");
      return;
    }

    if (!user) {
      setErrorForm("Debes tener una sesión activa.");
      return;
    }

    setGuardando(true);
    try {
      const idToken = await user.getIdToken();
      const res = await registrarCambioPrecioAction(idToken, presupuestoId, {
        partidaId,
        precioAnterior: precioActual,
        precioNuevo: precioNum,
        fecha: new Date().toISOString(),
        motivo: motivo.trim(),
        respaldoUrl: respaldoUrl.trim() || undefined,
      });

      if (res.success) {
        toast.success("Precio unitario actualizado con trazabilidad.");
        setMostrandoFormulario(false);
        setNuevoPrecio("");
        setMotivo("");
        setRespaldoUrl("");
        if (onPrecioActualizado) {
          onPrecioActualizado(precioNum);
        }
        await cargarHistorial();
      } else {
        setErrorForm(res.error || "No se pudo guardar el cambio.");
      }
    } catch (err) {
      setErrorForm(mensajeErrorUsuario(err, "Error inesperado."));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <B2BModal
      abierto={abierto}
      onCerrar={onCerrar}
      icono={History}
      tamano="lg"
      titulo={
        <span>
          Trazabilidad de Precio — <span className="font-mono">{partidaCodigo}</span>
        </span>
      }
      descripcion={partidaDescripcion}
      pie={
        <div className="flex items-center justify-between w-full">
          <p className="text-xs text-[var(--text-muted)] font-mono">
            Registros inmutables auditables para mandante y dirección de obra.
          </p>
          <B2BButton variant="outline" tamano="sm" onClick={onCerrar}>
            Cerrar
          </B2BButton>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Cabecera con precio vigente */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-[var(--bg-base)] border border-[var(--border-default)]">
          <div>
            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-muted)] block">
              Precio Unitario Vigente
            </span>
            <span className="text-2xl font-mono font-black text-[var(--text-primary)]">
              {formatCLP(precioActual)}
            </span>
          </div>

          {!mostrandoFormulario && (
            <B2BButton
              variant="primary"
              tamano="sm"
              onClick={() => setMostrandoFormulario(true)}
            >
              <Plus size={14} className="mr-1" /> Reajustar Precio
            </B2BButton>
          )}
        </div>

        {/* Formulario desplegable para registrar cambio */}
        {mostrandoFormulario && (
          <form
            onSubmit={handleGuardarCambio}
            className="p-4 bg-[var(--bg-base)] border border-[var(--primary)]/40 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--primary)]">
                Nuevo Reajuste de Precio
              </h4>
              <B2BButton
                type="button"
                variant="ghost"
                tamano="sm"
                onClick={() => setMostrandoFormulario(false)}
              >
                Cancelar
              </B2BButton>
            </div>

            {errorForm && (
              <div className="flex items-center gap-2 p-3 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[var(--status-error)] text-[var(--status-error)] text-xs">
                <AlertCircle size={14} className="shrink-0" />
                <span>{errorForm}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="modal-historial-precios-nuevo-precio-unitario-clp" className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  Nuevo Precio Unitario ($ CLP) *
                </label>
                <input id="modal-historial-precios-nuevo-precio-unitario-clp"
                  type="number"
                  min="0"
                  step="1"
                  required
                  placeholder="ej: 95000"
                  value={nuevoPrecio}
                  onChange={(e) => setNuevoPrecio(e.target.value)}
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label htmlFor="modal-historial-precios-enlace-de-respaldo-adenda-opcional" className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                  Enlace de Respaldo / Adenda (Opcional)
                </label>
                <input id="modal-historial-precios-enlace-de-respaldo-adenda-opcional"
                  type="url"
                  placeholder="https://..."
                  value={respaldoUrl}
                  onChange={(e) => setRespaldoUrl(e.target.value)}
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="modal-historial-precios-motivo-justificacion-contractual" className="block text-[11px] font-mono text-[var(--text-secondary)] mb-1">
                Motivo / Justificación Contractual *
              </label>
              <textarea id="modal-historial-precios-motivo-justificacion-contractual"
                required
                rows={2}
                placeholder="Indica la justificación (ej: Alza de flete según adenda N°2 con mandante)..."
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-3 py-2 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <B2BButton
                type="button"
                variant="outline"
                tamano="sm"
                onClick={() => setMostrandoFormulario(false)}
                disabled={guardando}
              >
                Cancelar
              </B2BButton>
              <B2BButton
                type="submit"
                variant="primary"
                tamano="sm"
                disabled={guardando}
              >
                {guardando ? (
                  <>
                    <Loader2 size={14} className="animate-spin mr-1" /> Guardando...
                  </>
                ) : (
                  "Confirmar y Registrar"
                )}
              </B2BButton>
            </div>
          </form>
        )}

        {/* Tabla / Lista de Historial */}
        <div>
          <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3">
            Bitácora de Modificaciones ({historial.length})
          </h4>

          {cargando ? (
            <div className="flex flex-col items-center justify-center py-10 text-[var(--text-muted)]">
              <Loader2 size={24} className="animate-spin mb-2" />
              <p className="text-xs font-mono">Cargando trazabilidad...</p>
            </div>
          ) : historial.length === 0 ? (
            <div className="p-6 text-center border border-dashed border-[var(--border-default)] bg-[var(--bg-base)] text-xs text-[var(--text-muted)] font-mono">
              Sin modificaciones registradas. Se utiliza el precio base original del presupuesto.
            </div>
          ) : (
            <div className="overflow-x-auto border border-[var(--border-default)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-base)] border-b border-[var(--border-default)] font-mono text-[10px] uppercase text-[var(--text-muted)]">
                  <tr>
                    <th className="p-3">Fecha</th>
                    <th className="p-3">Precio Anterior</th>
                    <th className="p-3">Precio Nuevo</th>
                    <th className="p-3">Variación</th>
                    <th className="p-3">Motivo</th>
                    <th className="p-3 text-right">Respaldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono">
                  {historial.map((item, idx) => {
                    const diff = item.precioNuevo - item.precioAnterior;
                    const pct = item.precioAnterior > 0 ? (diff / item.precioAnterior) * 100 : 0;
                    const esAlza = diff > 0;

                    return (
                      <tr key={item.id || idx} className="hover:bg-[var(--bg-base)]">
                        <td className="p-3 whitespace-nowrap text-[var(--text-secondary)]">
                          {formatFechaCL(item.fecha)}
                        </td>
                        <td className="p-3 whitespace-nowrap text-[var(--text-muted)] line-through">
                          {formatCLP(item.precioAnterior)}
                        </td>
                        <td className="p-3 whitespace-nowrap font-bold text-[var(--text-primary)]">
                          {formatCLP(item.precioNuevo)}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              esAlza ? "text-[var(--status-error)]" : "text-[var(--status-success)]"
                            }`}
                          >
                            {esAlza ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {diff > 0 ? `+${formatCLP(diff)}` : formatCLP(diff)} ({pct > 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`})
                          </span>
                        </td>
                        <td className="p-3 font-sans max-w-xs break-words text-[var(--text-secondary)]">
                          {item.motivo}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          {item.respaldoUrl ? (
                            <a
                              href={item.respaldoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--primary)] hover:underline"
                            >
                              Ver <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </B2BModal>
  );
}
