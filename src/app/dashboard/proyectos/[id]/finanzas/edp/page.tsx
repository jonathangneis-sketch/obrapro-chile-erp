"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { EstadoPago, EstadoEDP } from "@/types/edp";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { aprobarEDP } from "@/lib/services/edpService";
import { useAuth } from "@/contexts/AuthContext";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const colorPorEstado: Record<EstadoEDP, string> = {
  BORRADOR: "bg-[var(--bg-surface)] text-[var(--text-primary)]  ",
  EN_REVISION:
    "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300",
  APROBADO:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300",
  FACTURADO:
    "bg-[var(--bg-base)] text-[var(--text-muted)] dark:bg-[var(--bg-elevated)] dark:text-[var(--text-secondary)]",
};

export default function BandejaEDP() {
  const { id: proyectoId } = useParams() as { id: string };
  const router = useRouter();
  const { user, sesion } = useAuth();

  const [edps, setEdps] = useState<EstadoPago[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const empresaId = sesion?.organizationId ?? "";
  const esAdmin =
    sesion?.rol === "ADMIN" ||
    sesion?.rol === "SUPER_ADMIN" ||
    sesion?.rol === "admin";

  useEffect(() => {
    if (!empresaId || !proyectoId) return;

    const unsub = FinanzasRepository.subscribeEstadosPago(
      empresaId,
      proyectoId,
      (data) => {
        setEdps(data);
        setLoading(false);
      },
    );

    return () => unsub();
  }, [empresaId, proyectoId]);

  const handleAprobar = async (edpId: string) => {
    if (!empresaId) return;
    if (
      !confirm(
        "¿Está seguro de Aprobar este Estado de Pago? Esta acción es irreversible y sellará los montos.",
      )
    )
      return;

    setProcessingId(edpId);
    try {
      await aprobarEDP(empresaId, proyectoId, edpId, user?.uid || "unknown");
    } catch (err: any) {
      alert("Error al aprobar EDP: " + err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CL", {
      style: "currency",
      currency: "CLP",
    }).format(val);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black uppercase text-[var(--text-primary)]">
            Bandeja de Estados de Pago
          </h1>
          <p className="text-[var(--text-secondary)] text-sm">
            Gestiona la facturación mensual del proyecto (EDP)
          </p>
        </div>
        <Button
          onClick={() =>
            router.push(`/dashboard/proyectos/${proyectoId}/finanzas/edp/crear`)
          }
          className="bg-blue-600 hover:bg-blue-700 text-[var(--text-primary)]"
        >
          Generar Nuevo EDP
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de Pagos</CardTitle>
          <CardDescription>
            Visualiza el flujo de caja aprobado y en revisión.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-[var(--text-secondary)] animate-pulse">
              Cargando bandeja...
            </div>
          ) : edps.length === 0 ? (
            <div className="py-8 text-center text-[var(--text-secondary)] bg-[var(--bg-base)] /50 rounded-lg">
              No hay Estados de Pago registrados.
            </div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[var(--bg-base)] /50">
                    <TableHead>N° EDP</TableHead>
                    <TableHead>Fecha de Corte</TableHead>
                    <TableHead className="text-right">Monto Bruto</TableHead>
                    <TableHead className="text-right">Retenciones</TableHead>
                    <TableHead className="text-right text-emerald-600 dark:text-emerald-400 font-bold">
                      Líquido a Pagar
                    </TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {edps.map((edp) => (
                    <TableRow key={edp.id}>
                      <TableCell className="font-bold">
                        #{edp.numeroEDP}
                      </TableCell>
                      <TableCell>{edp.fechaCorte}</TableCell>
                      <TableCell className="text-right">
                        {formatCurrency(edp.montoTotalBruto)}
                      </TableCell>
                      <TableCell className="text-right text-red-500">
                        -{formatCurrency(edp.montoRetencion)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(edp.montoLiquidoAPagar)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={`border-none ${colorPorEstado[edp.estado]}`}
                        >
                          {edp.estado}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        {/* Modal de Detalle */}
                        <Dialog>
                          <DialogTrigger className="text-sm font-medium h-9 px-3 rounded-md text-blue-600 hover:text-blue-800 hover:bg-[var(--bg-base)] dark:hover:bg-[var(--bg-base)]">
                            Ver Detalle
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>
                                Detalle Estado de Pago N° {edp.numeroEDP}
                              </DialogTitle>
                            </DialogHeader>
                            <div className="mt-4">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Partida</TableHead>
                                    <TableHead className="text-right">
                                      Avance Anterior
                                    </TableHead>
                                    <TableHead className="text-right font-bold">
                                      Avance Mes
                                    </TableHead>
                                    <TableHead className="text-right">
                                      Precio Unit.
                                    </TableHead>
                                    <TableHead className="text-right">
                                      A Cobrar
                                    </TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {edp.lineas.map((linea) => (
                                    <TableRow key={linea.partidaId}>
                                      <TableCell>
                                        <div className="font-medium text-xs">
                                          {linea.codigoPartida}
                                        </div>
                                        <div className="text-[var(--text-secondary)] text-xs truncate max-w-[200px]">
                                          {linea.descripcionPartida}
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-right text-xs text-[var(--text-secondary)]">
                                        {linea.cantidadEjecutadaAnterior.toFixed(
                                          2,
                                        )}{" "}
                                        {linea.unidad}
                                      </TableCell>
                                      <TableCell className="text-right text-xs font-bold text-blue-600 dark:text-blue-400">
                                        {linea.cantidadEjecutadaPeriodo.toFixed(
                                          2,
                                        )}{" "}
                                        {linea.unidad}
                                      </TableCell>
                                      <TableCell className="text-right text-xs">
                                        {formatCurrency(linea.precioUnitario)}
                                      </TableCell>
                                      <TableCell className="text-right text-xs font-bold text-emerald-600">
                                        {formatCurrency(
                                          linea.montoCobrarPeriodo,
                                        )}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </DialogContent>
                        </Dialog>

                        {/* Botón Aprobar solo para ADMIN y si está en Borrador o Revisión */}
                        {(edp.estado === "BORRADOR" ||
                          edp.estado === "EN_REVISION") &&
                          esAdmin && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200"
                              onClick={() => handleAprobar(edp.id)}
                              disabled={processingId === edp.id}
                            >
                              {processingId === edp.id
                                ? "Aprobando..."
                                : "Aprobar EDP"}
                            </Button>
                          )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
