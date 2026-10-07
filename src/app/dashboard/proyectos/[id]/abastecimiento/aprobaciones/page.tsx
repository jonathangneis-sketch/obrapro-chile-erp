"use client";

import React, { useEffect, useState } from "react";
import { OrdenCompra } from "@/types/abastecimiento";
import {
  AlertTriangle,
  CheckCircle,
  XCircle,
  FileText,
  ChevronRight,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { subscribeOrdenesCompraPendientes } from "@/lib/repositories/abastecimientoRepository";
import { abastecimientoApplicationService } from "@/lib/services/abastecimientoApplicationService";
import { formatearMonto } from "@/lib/services/abastecimientoService";

export default function BandejaAprobacionesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: proyectoId } = React.use(params);
  const authContext = useAuth();
  const sesion = authContext?.sesion;
  const empresaId = sesion?.organizationId || "";
  const { canWrite } = usePermissions();

  const [ordenes, setOrdenes] = useState<OrdenCompra[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [ocSeleccionada, setOcSeleccionada] = useState<OrdenCompra | null>(
    null,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [mutando, setMutando] = useState(false);

  // RBAC — antes comparaba `sesion.rol` (alias deprecado de rolTenancy:
  // owner/editor/lector) contra valores de RolObrasPro ("SUPER_ADMIN",
  // "ADMIN", "ADMIN_EMPRESA" — este último ni siquiera es un rol válido).
  // Esa comparación nunca coincidía: los botones Aprobar/Rechazar quedaban
  // ocultos para cualquier usuario. `canWrite("abastecimiento")` es el mismo
  // check que ya usa OCSlideOver para gatear esta acción.
  const esGerencia = canWrite("abastecimiento");

  useEffect(() => {
    if (!empresaId) return;

    setErrorCarga(null);
    const unsub = subscribeOrdenesCompraPendientes(
      empresaId,
      proyectoId,
      (data) => {
        setOrdenes(data);
        setLoading(false);
      },
      // Sin este callback un error de permisos/red dejaba "Cargando bandeja..." para siempre.
      (e) => {
        setErrorCarga(e.message || "No se pudo cargar la bandeja de aprobaciones");
        setLoading(false);
      },
    );

    return () => unsub();
  }, [empresaId, proyectoId]);

  const handleVerDetalle = (oc: OrdenCompra) => {
    setOcSeleccionada(oc);
    setModalOpen(true);
  };

  const procesarAccion = async (accion: "APROBADA" | "ANULADA") => {
    if (!ocSeleccionada || !empresaId || !sesion?.uid) return;

    setMutando(true);
    const toastId = toast.loading(
      accion === "APROBADA" ? "Aprobando OC..." : "Rechazando OC...",
    );

    try {
      // Nunca escribir el estado directo a Firestore: `transicionarEstadoOC`
      // es el único punto de entrada permitido. Además de validar la máquina
      // de estados (TRANSICIONES_OC), al aprobar compromete el monto en el
      // presupuesto (Cost Ledger + rollup) vía `procesarAprobacionCascade` —
      // un `updateOrdenCompra` directo aquí dejaba la OC "aprobada" sin que
      // el presupuesto se enterara (bug real detectado en auditoría 2026-08-19).
      await abastecimientoApplicationService.transicionarEstadoOC(
        ocSeleccionada,
        accion,
        sesion.uid,
      );

      toast.success(
        accion === "APROBADA"
          ? "Orden de Compra Aprobada"
          : "Orden de Compra Rechazada",
        { id: toastId },
      );
      setModalOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Error al procesar la OC",
        { id: toastId },
      );
    } finally {
      setMutando(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 text-sm text-[var(--text-secondary)]">
        Cargando bandeja...
      </div>
    );
  }

  // Solo OC en CLP: sumar UF/USD como pesos falsea el KPI.
  const montoEnAlerta = ordenes
    .filter((o) => o.tieneDesviacion && (o.moneda ?? "CLP") === "CLP")
    .reduce((acc, curr) => acc + curr.total, 0);

  return (
    <div className="p-4 @xl:p-6 space-y-6">
      {errorCarga && (
        <div className="p-3 rounded-lg border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-sm text-[var(--status-error)]">
          {errorCarga}
        </div>
      )}
      {/* Header & KPI */}
      <div className="flex flex-col @2xl:flex-row @2xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            Bandeja de Aprobaciones
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Auditoría y control de Órdenes de Compra retenidas por el Escudo
            Financiero.
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Card className="px-4 py-2 bg-[var(--bg-elevated)] border-[var(--border-subtle)]">
            <div className="text-xs text-[var(--text-muted)] uppercase font-semibold">
              Pendientes
            </div>
            <div className="text-xl font-bold">{ordenes.length}</div>
          </Card>
          <Card className="px-4 py-2 border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)]">
            <div className="text-xs text-[var(--status-error)] uppercase font-semibold flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Monto en Alerta
            </div>
            <div className="text-xl font-bold text-[var(--status-error)]">
              {formatearMonto(montoEnAlerta)}
            </div>
          </Card>
        </div>
      </div>

      {/* Listado de OCs */}
      {ordenes.length === 0 ? (
        <Card className="p-12 flex flex-col items-center justify-center text-center border-dashed border-[var(--border-subtle)]">
          <CheckCircle className="w-12 h-12 text-[var(--status-success)] mb-4 opacity-50" />
          <h3 className="text-lg font-medium text-[var(--text-primary)]">
            Bandeja limpia
          </h3>
          <p className="text-sm text-[var(--text-secondary)]">
            No hay órdenes de compra pendientes de aprobación.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-4">
          {ordenes.map((oc) => (
            <Card
              key={oc.id}
              className={`cursor-pointer transition-all hover:bg-[var(--bg-elevated)] ${
                oc.tieneDesviacion
                  ? "border-[color-mix(in_srgb,var(--status-error)_50%,transparent)] shadow-sm shadow-[color:color-mix(in_srgb,var(--status-error)_10%,transparent)]"
                  : "border-[var(--border-subtle)]"
              }`}
              onClick={() => handleVerDetalle(oc)}
            >
              <CardContent className="p-4 flex items-start gap-4">
                <div
                  className={`p-2 rounded-full ${oc.tieneDesviacion ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]" : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]"}`}
                >
                  {oc.tieneDesviacion ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <FileText className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-sm font-semibold truncate">
                      {oc.proveedorNombre}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        oc.tieneDesviacion
                          ? "border-[var(--status-error)] text-[var(--status-error)]"
                          : "border-[var(--status-warning)] text-[var(--status-warning)]"
                      }
                    >
                      {oc.numero}
                    </Badge>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mb-2">
                    {oc.items.length} ítems • {formatearMonto(oc.total, oc.moneda)}
                  </div>
                  {oc.tieneDesviacion && (
                    <div className="text-xs text-[var(--status-error)] font-medium truncate">
                      Desviación financiera detectada
                    </div>
                  )}
                </div>
                <ChevronRight className="w-5 h-5 text-[var(--text-muted)] self-center" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal de Auditoría */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-2xl sm:max-w-2xl max-h-[90dvh] overflow-y-auto bg-[var(--bg-surface)] border-[var(--border-subtle)]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg">
              Auditoría de Orden de Compra {ocSeleccionada?.numero}
            </DialogTitle>
            <DialogDescription>
              Proveedor: {ocSeleccionada?.proveedorNombre}
            </DialogDescription>
          </DialogHeader>

          {ocSeleccionada && (
            <div className="space-y-4 py-4">
              {ocSeleccionada.tieneDesviacion && (
                <div className="p-4 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-lg text-sm text-[var(--status-error)]">
                  <div className="font-bold flex items-center gap-2 mb-2">
                    <AlertTriangle className="w-4 h-4" />
                    Alerta de Escudo Financiero
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">
                    {ocSeleccionada.mensajeDesviacion}
                  </p>
                </div>
              )}

              <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm text-left">
                    <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="px-4 py-2 font-medium">Descripción</th>
                        <th className="px-4 py-2 font-medium">Cant.</th>
                        <th className="px-4 py-2 font-medium">P. Unitario</th>
                        <th className="px-4 py-2 font-medium text-right">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {ocSeleccionada.items.map((item, idx) => (
                        <tr
                          key={idx}
                          className="hover:bg-[var(--bg-subtle)] transition-colors"
                        >
                          <td className="px-4 py-2 text-[var(--text-primary)]">
                            {item.descripcion}
                          </td>
                          <td className="px-4 py-2 text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                            {item.cantidad} {item.unidad}
                          </td>
                          <td className="px-4 py-2 text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                            {formatearMonto(item.precioUnitario, ocSeleccionada.moneda)}
                          </td>
                          <td className="px-4 py-2 text-right font-medium text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                            {formatearMonto(item.total, ocSeleccionada.moneda)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-x-2 text-lg font-bold">
                Total OC: {formatearMonto(ocSeleccionada.total, ocSeleccionada.moneda)}
              </div>
            </div>
          )}

          <DialogFooter className="sm:justify-between items-center border-t border-[var(--border-subtle)] pt-4">
            {!esGerencia ? (
              <p className="text-xs text-[var(--text-muted)] italic flex-1">
                Requiere permisos de administrador para aprobar.
              </p>
            ) : (
              <div className="flex flex-wrap w-full justify-between items-center gap-2">
                <Button
                  variant="destructive"
                  onClick={() => procesarAccion("ANULADA")}
                  disabled={mutando}
                  className="flex items-center gap-2"
                >
                  <XCircle className="w-4 h-4" /> Rechazar OC
                </Button>
                <Button
                  onClick={() => procesarAccion("APROBADA")}
                  disabled={mutando}
                  className={`flex items-center gap-2 ${ocSeleccionada?.tieneDesviacion ? "bg-[var(--status-success)] hover:brightness-110 text-[var(--text-inverse)]" : ""}`}
                >
                  <CheckCircle className="w-4 h-4" />{" "}
                  {ocSeleccionada?.tieneDesviacion
                    ? "Aprobar con Sobrecosto"
                    : "Aprobar OC"}
                </Button>
              </div>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
