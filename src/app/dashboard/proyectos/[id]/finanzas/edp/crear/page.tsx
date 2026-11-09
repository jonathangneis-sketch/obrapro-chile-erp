"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useParams, useRouter } from "next/navigation";
import {
  generarBorradorEDP,
  guardarBorradorEDP,
} from "@/lib/services/edpService";
import { EstadoDePago } from "@/types/finanzas";
import { useAuth } from "@/contexts/AuthContext";

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
  CardFooter,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AsistenteCrearEDP() {
  const { id: proyectoId } = useParams() as { id: string };
  const router = useRouter();
  const { user, sesion } = useAuth();

  const [borrador, setBorrador] = useState<Omit<EstadoDePago, "id"> | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const [fechaCorte, setFechaCorte] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [porcentajeRetencion, setPorcentajeRetencion] = useState(10); // 10% por defecto

  const empresaId = sesion?.organizationId ?? "";

  // Llama al motor de cálculo inicial
  useEffect(() => {
    async function fetchBorrador() {
      if (!empresaId || !proyectoId) return;
      try {
        setLoading(true);
        setErrorMsg("");
        const edp = await generarBorradorEDP(
          empresaId,
          proyectoId,
          fechaCorte,
          porcentajeRetencion,
          user?.uid || "unknown",
        );
        setBorrador(edp);
      } catch (err) {
        setErrorMsg(mensajeErrorUsuario(err, "No se pudo preparar el borrador del estado de pago."));
      } finally {
        setLoading(false);
      }
    }
    fetchBorrador();
  }, [empresaId, proyectoId, user?.uid, fechaCorte, porcentajeRetencion]);

  const handleGuardar = async () => {
    if (!borrador) return;
    setSaving(true);
    try {
      await guardarBorradorEDP(borrador);
      router.push(`/dashboard/proyectos/${proyectoId}/finanzas/edp`);
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo guardar el borrador."));
      setSaving(false);
    }
  };

  const formatCurrency = (val: number) => {
    return formatCLPCanonical(val);
  };

  if (loading && !borrador) {
    return (
      <div className="py-20 text-center animate-pulse text-[var(--text-secondary)]">
        Calculando avance mensual...
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="py-20 text-center text-[var(--status-error)] font-medium">
        Error: {errorMsg}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 @md:p-6 @3xl:p-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <EncabezadoPagina
        seccion="Obra"
        titulo={`Generador de estado de pago${borrador ? ` #${borrador.numeroEdp}` : ""}`}
        descripcion="Asistente reactivo de facturación según avance físico"
      />

      <div className="grid grid-cols-1 @4xl:grid-cols-3 gap-6">
        <Card className="@4xl:col-span-2 min-w-0">
          <CardHeader>
            <CardTitle>Partidas con Avance No Cobrado</CardTitle>
            <CardDescription>
              El motor filtró automáticamente las partidas que tienen progreso
              pendiente de facturar.
              {borrador?.respaldoPartesDiarios && (
                <span className="mt-2 block">
                  Respaldo RDO cerrado: {borrador.respaldoPartesDiarios.desde}{" "}
                  al {borrador.respaldoPartesDiarios.hasta} ·{" "}
                  {borrador.respaldoPartesDiarios.cantidad} parte(s)
                  {borrador.respaldoPartesDiarios.referencias.length > 0
                    ? ` · ${borrador.respaldoPartesDiarios.referencias.map((p) => "RDO-" + String(p.numero).padStart(5, "0") + " (" + p.fecha + ")").join(", ")}`
                    : " · Sin partes cerrados registrados en el período"}
                </span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {(borrador?.lineas ?? []).length === 0 ? (
              <div className="text-center py-10 bg-[var(--bg-base)] /50 rounded-lg text-[var(--text-secondary)] border border-dashed border-[var(--border-default)]">
                No hay avances nuevos por cobrar hasta la fecha de corte.
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table className="min-w-[560px]">
                  <TableHeader>
                    <TableRow className="bg-[var(--bg-base)] /50">
                      <TableHead>Partida</TableHead>
                      <TableHead className="text-right">Progreso Mes</TableHead>
                      <TableHead className="text-right">
                        Precio Unitario
                      </TableHead>
                      <TableHead className="text-right font-bold text-[var(--status-success)]">
                        A Cobrar
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(borrador?.lineas ?? []).map((linea) => (
                      <TableRow key={linea.partidaId}>
                        <TableCell>
                          <div className="font-medium text-sm">
                            {linea.codigoPartida}
                          </div>
                          <div className="text-[var(--text-secondary)] text-xs truncate max-w-[250px]">
                            {linea.descripcionPartida}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold text-[var(--status-info)] whitespace-nowrap tabular-nums">
                          {linea.cantidadEjecutadaPeriodo.toFixed(2)}{" "}
                          {linea.unidad}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap tabular-nums">
                          {formatCurrency(linea.precioUnitario)}
                        </TableCell>
                        <TableCell className="text-right font-bold text-[var(--status-success)] whitespace-nowrap tabular-nums">
                          {formatCurrency(linea.montoCobrarPeriodo)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Parámetros Financieros</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fechaCorte">Fecha de Corte</Label>
                <Input
                  id="fechaCorte"
                  type="date"
                  value={fechaCorte}
                  onChange={(e) => setFechaCorte(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="retencion">% Retención (Garantía)</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="retencion"
                    type="number"
                    min="0"
                    max="100"
                    value={porcentajeRetencion}
                    onChange={(e) =>
                      setPorcentajeRetencion(Number(e.target.value))
                    }
                  />
                  <span className="text-[var(--text-secondary)]">%</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-[var(--bg-base)] text-[var(--text-primary)] border-[var(--border-default)]">
            <CardHeader>
              <CardTitle className="text-[var(--text-primary)]">
                Resumen de Pago
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex flex-wrap justify-between gap-x-2 text-sm">
                <span className="text-[var(--text-muted)]">
                  Total Bruto del Mes:
                </span>
                <span>{formatCurrency(borrador?.montoTotalBruto || 0)}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-x-2 text-sm text-[var(--status-error)]">
                <span>Retenciones ({porcentajeRetencion}%):</span>
                <span>
                  -{formatCurrency(borrador?.montoRetencionGarantia || 0)}
                </span>
              </div>
              <div className="border-t border-[var(--border-default)] my-2 pt-2 flex flex-wrap justify-between gap-x-2 font-bold text-lg text-[var(--status-success)]">
                <span>Neto a Pagar:</span>
                <span>{formatCurrency(borrador?.montoLiquidoAPagar || 0)}</span>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                onClick={handleGuardar}
                disabled={saving || (borrador?.lineas ?? []).length === 0}
                className="w-full bg-[var(--status-success)] hover:brightness-110 text-[var(--text-primary)] font-bold h-12"
              >
                {saving ? "Guardando Borrador..." : "Generar Estado de Pago"}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
