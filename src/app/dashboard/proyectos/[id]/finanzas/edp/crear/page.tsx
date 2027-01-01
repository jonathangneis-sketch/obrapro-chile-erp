"use client";

/**
 * Generador de estado de pago desde el avance físico.
 *
 * Las partidas se valorizan a su precio unitario (costo directo del APU) y el
 * cobro al mandante se hace a PRECIO: costo directo más la parte proporcional
 * de costos indirectos, gastos generales, imprevistos y utilidad del
 * presupuesto (`valorizarAvance`). El resumen muestra ese desglose para que
 * cada monto se pueda explicar.
 */

import { fechaISOChile } from "@/lib/utils/fechaChile";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useParams, useRouter } from "next/navigation";
import { FileText } from "lucide-react";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP, formatNumeroDecimal } from "@/lib/formato";
import { parseNumeroChile } from "@/lib/utils/numeroChile";
import { generarBorradorEDP, obtenerRetencionPactada } from "@/lib/services/edpService";
import { crearEdpAction } from "@/app/actions/edpActions";
import { useAuthToken } from "@/hooks/useAuthToken";
import type { EstadoDePago } from "@/types/finanzas";
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BInput } from "@/components/b2b/B2BInput";
import { B2BEmptyState, B2BLoadingState } from "@/components/b2b/B2BStates";

const ETIQUETA =
  "mb-2 block font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]";

function Fila({
  concepto,
  monto,
  fuerte = false,
  negativo = false,
}: {
  concepto: string;
  monto: number;
  fuerte?: boolean;
  negativo?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 py-1 font-mono text-caption ${
        fuerte ? "font-bold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"
      }`}
    >
      <span className="min-w-0">{concepto}</span>
      <span className="shrink-0 tabular-nums">
        {negativo ? "−" : ""}
        {formatCLP(monto)}
      </span>
    </div>
  );
}

export default function AsistenteCrearEDP() {
  const { id: proyectoId } = useParams() as { id: string };
  const router = useRouter();
  const { user, sesion } = useAuth();
  const getAuthToken = useAuthToken();

  const [borrador, setBorrador] = useState<Omit<EstadoDePago, "id"> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  // Aviso del servidor: hay partes diarios del período sin cerrar con avance.
  const [avisoBorradores, setAvisoBorradores] = useState("");
  const [fechaCorte, setFechaCorte] = useState(fechaISOChile());
  // La retención es contractual: se toma del último EDP de la obra. En el
  // primero se pide (vacía y obligatoria), sin suponer un 10 % que nadie pactó.
  const [retencionTexto, setRetencionTexto] = useState("");
  const [retencionDeEDPAnterior, setRetencionDeEDPAnterior] = useState(false);
  const retencionDeclarada = parseNumeroChile(retencionTexto);
  const retencionValida = retencionDeclarada !== null && retencionDeclarada >= 0 && retencionDeclarada <= 100;
  const porcentajeRetencion = retencionValida ? retencionDeclarada : 0;

  const empresaId = sesion?.organizationId ?? "";

  useEffect(() => {
    let activo = true;
    obtenerRetencionPactada(proyectoId)
      .then((pct) => {
        if (!activo || pct === null) return;
        setRetencionTexto((actual) => (actual === "" ? formatNumeroDecimal(pct, pct % 1 === 0 ? 0 : 1) : actual));
        setRetencionDeEDPAnterior(true);
      })
      .catch((err) => console.error("[edp/crear] retención del EDP anterior", err));
    return () => {
      activo = false;
    };
  }, [proyectoId]);

  useEffect(() => {
    let activo = true;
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
        if (activo) setBorrador(edp);
      } catch (err) {
        if (activo) setErrorMsg(mensajeErrorUsuario(err, "No se pudo preparar el borrador del estado de pago."));
      } finally {
        if (activo) setLoading(false);
      }
    }
    fetchBorrador();
    return () => {
      activo = false;
    };
  }, [empresaId, proyectoId, user?.uid, fechaCorte, porcentajeRetencion]);

  const lineas = useMemo(
    () =>
      [...(borrador?.lineas ?? [])].sort((a, b) =>
        a.codigoPartida.localeCompare(b.codigoPartida, "es", { numeric: true }),
      ),
    [borrador],
  );

  // La vista previa de arriba es solo lectura. Al guardar, el servidor numera
  // de forma atómica, valida el EDP anterior y vuelve a calcular líneas y
  // montos desde las partidas de la obra: acá solo se envía lo que decide la
  // persona (fecha de corte y retención).
  const handleGuardar = async (confirmarConBorradores = false) => {
    if (!borrador || !retencionValida) return;
    setSaving(true);
    setAvisoBorradores("");
    try {
      const res = await crearEdpAction(await getAuthToken(), proyectoId, {
        origen: "avance",
        fechaCorte,
        porcentajeRetencionGarantia: porcentajeRetencion,
        ...(confirmarConBorradores ? { confirmarConBorradores: true } : {}),
      });
      if (!res.ok) {
        if (res.partesEnBorrador) setAvisoBorradores(res.error);
        else toast.error(res.error);
        setSaving(false);
        return;
      }
      toast.success(`Estado de pago N° ${res.edp.numeroEdp} creado.`);
      router.push(`/dashboard/proyectos/${proyectoId}/finanzas/edp`);
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo guardar el estado de pago. No se guardó nada — inténtalo de nuevo."));
      setSaving(false);
    }
  };

  if (loading && !borrador) return <B2BLoadingState mensaje="Calculando el avance del período" />;

  if (errorMsg) {
    return (
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6">
        <B2BEmptyState titulo="No se pudo preparar el estado de pago" detalle={errorMsg} />
      </div>
    );
  }

  const v = borrador?.valorizacion;

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6">
      <EncabezadoPagina
        seccion="Finanzas de obra"
        icono={FileText}
        titulo={`Estado de pago${borrador ? ` N° ${borrador.numeroEdp}` : ""}`}
        descripcion="Cobro del avance físico no facturado, a precio de contrato."
        acciones={
          <B2BButton cargando={saving} disabled={lineas.length === 0 || !retencionValida} onClick={() => handleGuardar()}>
            Generar estado de pago
          </B2BButton>
        }
      />

      {avisoBorradores && (
        <B2BPanel relleno="normal" className="mb-6 grid gap-4 border-[var(--status-warning)]">
          <p role="alert" className="text-cuerpo text-[var(--text-primary)]">
            {avisoBorradores}
          </p>
          <div>
            <B2BButton cargando={saving} onClick={() => handleGuardar(true)}>
              Emitir igual, con partes sin cerrar
            </B2BButton>
          </div>
        </B2BPanel>
      )}

      <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_22rem]">
        <B2BPanel relleno="normal" className="min-w-0">
          <p className={ETIQUETA}>Partidas con avance no cobrado</p>
          {borrador?.respaldoPartesDiarios && (
            <p className="mb-4 text-caption text-[var(--text-secondary)]">
              Respaldo: partes diarios cerrados del {borrador.respaldoPartesDiarios.desde} al{" "}
              {borrador.respaldoPartesDiarios.hasta} · {borrador.respaldoPartesDiarios.cantidad} parte(s)
              {borrador.respaldoPartesDiarios.referencias.length > 0
                ? ` · ${borrador.respaldoPartesDiarios.referencias
                    .map((p) => `RDO-${String(p.numero).padStart(5, "0")} (${p.fecha})`)
                    .join(", ")}`
                : " · sin partes cerrados en el período"}
            </p>
          )}
          {lineas.length === 0 ? (
            <p className="py-8 text-center text-cuerpo text-[var(--text-muted)]">
              No hay avance nuevo por cobrar hasta la fecha de corte.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-cuerpo">
                <thead>
                  <tr className="border-b border-[var(--text-primary)] text-left font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                    <th className="py-2 pr-3">Partida</th>
                    <th className="py-2 pr-3 text-right">Avance del período</th>
                    <th className="py-2 pr-3 text-right">P. unitario (CD)</th>
                    <th className="py-2 text-right">Costo directo</th>
                  </tr>
                </thead>
                <tbody>
                  {lineas.map((linea) => (
                    <tr key={linea.partidaId} className="border-b border-[var(--border-subtle)]">
                      <td className="py-2 pr-3">
                        <div className="font-mono text-caption font-bold">{linea.codigoPartida}</div>
                        <div className="max-w-[280px] truncate text-caption text-[var(--text-secondary)]">
                          {linea.descripcionPartida}
                        </div>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-right font-mono tabular-nums">
                        {formatNumeroDecimal(linea.cantidadEjecutadaPeriodo, 2)} {linea.unidad}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-right font-mono tabular-nums">
                        {formatCLP(linea.precioUnitario)}
                      </td>
                      <td className="whitespace-nowrap py-2 text-right font-mono font-bold tabular-nums">
                        {formatCLP(linea.montoCobrarPeriodo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </B2BPanel>

        <div className="grid content-start gap-6">
          <B2BPanel relleno="normal" className="grid gap-4">
            <label className="block">
              <span className={ETIQUETA}>Fecha de corte</span>
              <B2BInput type="date" value={fechaCorte} onChange={(e) => {
                  setFechaCorte(e.target.value);
                  setAvisoBorradores("");
                }} className="min-h-10" />
            </label>
            <label className="block">
              <span className={ETIQUETA}>Retención de garantía (% del contrato)</span>
              <B2BInput
                inputMode="decimal"
                value={retencionTexto}
                onChange={(e) => setRetencionTexto(e.target.value)}
                placeholder="Ej.: 5"
                aria-invalid={!retencionValida}
                className="min-h-10 text-right"
              />
              <span className="mt-2 block text-caption text-[var(--text-secondary)]">
                {!retencionValida
                  ? "Indica la retención pactada en el contrato con el mandante (0 si no hay). Es obligatoria para guardar."
                  : retencionDeEDPAnterior
                    ? "Tomada del estado de pago anterior de esta obra."
                    : "Se usará también en los próximos estados de pago de esta obra."}
              </span>
            </label>
          </B2BPanel>

          {borrador && (
            <B2BPanel relleno="normal" className="grid gap-2">
              <p className={ETIQUETA}>Resumen del cobro</p>
              <Fila concepto="Costo directo del avance" monto={borrador.montoTotalBruto ?? 0} />
              {v ? (
                <>
                  {v.costosIndirectos > 0 && <Fila concepto="Costos indirectos de obra" monto={v.costosIndirectos} />}
                  <Fila concepto="Gastos generales" monto={v.gastosGenerales} />
                  <Fila concepto="Imprevistos" monto={v.imprevistos} />
                  <Fila concepto="Utilidad" monto={v.utilidad} />
                </>
              ) : (
                <p className="py-1 text-caption text-[var(--status-warning)]">
                  No se pudo leer la configuración económica de la obra: este borrador cobra solo el costo directo.
                </p>
              )}
              <div className="mt-2 border-t border-[var(--text-primary)] pt-1">
                <Fila concepto="Neto a facturar" monto={borrador.montoNetoCobrado} fuerte />
                <Fila concepto="IVA 19 %" monto={borrador.montoIvaCobrado} />
                <Fila concepto="Total factura" monto={borrador.montoTotalCobrado} fuerte />
                <Fila
                  concepto={`Retención de garantía ${formatNumeroDecimal(porcentajeRetencion, 1)} %`}
                  monto={borrador.montoRetencionGarantia}
                  negativo
                />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-4 bg-[var(--text-primary)] px-4 py-4 font-mono text-[var(--bg-surface)]">
                <span className="text-caption font-bold uppercase tracking-widest">Líquido a recibir</span>
                <span className="text-titulo font-bold tabular-nums">{formatCLP(borrador.montoLiquidoAPagar)}</span>
              </div>
              {v && (
                <p className="mt-2 font-mono text-caption text-[var(--text-muted)]">
                  Factor de venta {v.factorVenta.toLocaleString("es-CL", { maximumFractionDigits: 3 })} · configuración
                  económica {v.configuracion.ambito === "proyecto" ? "de la obra" : "general de la empresa"} (v
                  {v.configuracion.version}).{" "}
                  <Link
                    href={`/dashboard/proyectos/${proyectoId}/presupuesto/pie-de-presupuesto`}
                    className="inline-flex min-h-6 items-center underline"
                  >
                    Revisar
                  </Link>
                </p>
              )}
            </B2BPanel>
          )}
        </div>
      </div>
    </div>
  );
}
