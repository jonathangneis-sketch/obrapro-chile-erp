"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { getOrdenCompra } from "@/lib/repositories/abastecimientoRepository";
import type { OrdenCompra } from "@/types/abastecimiento";
import type { ThreeWayMatchResult } from "@/lib/domain/finanzas/threeWayMatch";
import {
  ArrowDownLeft,
  Search,
  Wallet,
  Clock3,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { esFechaVencida, formatFechaCL } from "@/lib/utils/fechaChile";
import {
  ajustesPorFactura,
  montoVigente,
} from "@/lib/domain/finanzas/notasAjuste";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { MatchBadge } from "@/components/finanzas/MatchBadge";
import { AvisoCarga } from "@/components/ui/AvisoCarga";
import { PantallaError } from "@/components/ui/PantallaError";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { B2BKpi } from "@/components/b2b";
import { AgingSaldos } from "@/components/finanzas/AgingSaldos";
import { calcularAgingSaldos } from "@/lib/domain/finanzas/agingSaldos";

interface FacturaRecibida {
  id: string;
  numeroFactura: string;
  entidad: string;
  monto: number;
  fechaVencimiento: string;
  estado: "Pendiente" | "Pagada" | "Anulada";
  /** Presente cuando la fila la generó el puente nómina → finanzas (ej. cotizaciones Previred), no un tercero. */
  origen?: string;
  periodo?: string;
  /** La liquidación de origen sigue en borrador: se ve, pero no se paga hasta emitirla. */
  liquidacionBorrador?: boolean;
  ocId?: string;
  ocNumero?: string;
}

const fmt = (n: number) => formatCLPCanonical(n);

function CxpModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [facturas, setFacturas] = useState<FacturaRecibida[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pagando, setPagando] = useState<string | null>(null);
  // Falla parcial: sin notas de crédito/débito los saldos quedan sin ajustar.
  const [notasFallaron, setNotasFallaron] = useState(false);
  // Falla total: no se muestra una lista vacía que parezca «sin facturas».
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [matches, setMatches] = useState<Record<string, ThreeWayMatchResult>>({});

  const claveCarga = !authLoading && !isAnonymous && organizationId ? `${organizationId}:${reintento}` : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga || !organizationId) return;
    let cancelado = false;
    Promise.all([
      finanzasApplicationService.listarFacturasRecibidas(organizationId),
      // Las notas de crédito/débito ajustan el saldo; si no se pueden leer se
      // muestra el monto original, pero con un aviso visible (ver franja).
      finanzasApplicationService.listarNotasDTE(organizationId).catch((e) => {
        console.error("Error cargando notas de crédito/débito:", e);
        if (!cancelado) setNotasFallaron(true);
        return null;
      }),
    ])
      .then(([docs, notasRes]) => {
        if (cancelado) return;
        const notas = notasRes ?? [];
        setErrorCarga(null);
        if (notasRes !== null) setNotasFallaron(false);
        const ajustes = ajustesPorFactura(notas);
        setFacturas(
          docs.map((f) => ({
            id: f.id,
            numeroFactura: f.numeroFactura,
            entidad: f.entidad,
            monto: montoVigente(f.monto, ajustes.get(f.id)),
            fechaVencimiento: f.fechaVencimiento,
            estado: f.estado,
            origen: f.origen,
            periodo: f.periodo,
            liquidacionBorrador: f.liquidacionBorrador,
            ocId: f.ocId,
            ocNumero: f.ocNumero,
          })),
        );

        // 3-way match: solo facturas reales (no provisorias ni de nómina) con OC.
        const conOC = docs.filter((f) => f.ocId && f.origen !== "recepcion_oc" && f.origen !== "nomina");
        const ocIds = [...new Set(conOC.map((f) => f.ocId as string))];
        if (ocIds.length === 0) return;
        return Promise.all(ocIds.map((id) => getOrdenCompra(organizationId, id).catch(() => null))).then((ocs) => {
          const mapa = new Map<string, OrdenCompra>();
          ocs.forEach((oc, i) => { if (oc) mapa.set(ocIds[i], oc); });
          const res = finanzasApplicationService.validarThreeWayMatchBatch(conOC, mapa);
          if (!cancelado) setMatches(Object.fromEntries(res));
        });
      })
      .catch((err) => {
        if (cancelado) return;
        console.error("Error cargando facturas recibidas:", err);
        setFacturas([]);
        setErrorCarga(mensajeErrorUsuario(err, "No se pudieron cargar las cuentas por pagar."));
      })
      .finally(() => { if (!cancelado) setCargadoPara(claveCarga); });
    return () => { cancelado = true; };
  }, [claveCarga, organizationId]);

  const marcarPagada = async (f: FacturaRecibida) => {
    setPagando(f.id);
    try {
      await finanzasApplicationService.marcarFacturaPagada(f);
      setFacturas((prev) =>
        prev.map((x) => (x.id === f.id ? { ...x, estado: "Pagada" } : x)),
      );
      toast.success(`Factura ${f.numeroFactura} marcada como pagada.`);
    } catch (error) {
      toast.error(
        mensajeErrorUsuario(
          error,
          "No se pudo actualizar. El estado no cambió.",
        ),
      );
    } finally {
      setPagando(null);
    }
  };

  const filtered = facturas.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      contieneTexto(f.entidad, q) ||
      contieneTexto(f.numeroFactura, q)
    );
  });

  const kpis = useMemo(() => {
    const pendientes = facturas.filter((f) => f.estado === "Pendiente");
    const totalPorPagar = pendientes.reduce((sum, f) => sum + f.monto, 0);
    const vencidas = pendientes.filter((f) =>
      esFechaVencida(f.fechaVencimiento),
    ).length;
    return { totalPorPagar, cantidadPendiente: pendientes.length, vencidas };
  }, [facturas]);

  const aging = useMemo(
    () =>
      calcularAgingSaldos(
        facturas
          .filter((f) => f.estado === "Pendiente")
          .map((f) => ({ monto: f.monto, fechaVencimiento: f.fechaVencimiento })),
      ),
    [facturas],
  );

  if (errorCarga) {
    return (
      <PantallaError
        titulo="No pudimos cargar las cuentas por pagar"
        mensaje={errorCarga}
        onReintentar={() => setReintento((n) => n + 1)}
      />
    );
  }

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      {notasFallaron && (
        <AvisoCarga>
          No se pudieron cargar las notas de crédito/débito; las cifras pueden
          estar incompletas (saldos sin ajustar).
        </AvisoCarga>
      )}
      <div className="grid grid-cols-1 @3xl:grid-cols-2 @6xl:grid-cols-3 gap-4">
        <B2BKpi
          className="min-w-0"
          etiqueta="Total por pagar"
          icono={Wallet}
          valor={loading ? "—" : fmt(kpis.totalPorPagar)}
        />
        <B2BKpi
          className="min-w-0"
          etiqueta="Facturas pendientes"
          icono={ArrowDownLeft}
          valor={loading ? "—" : kpis.cantidadPendiente}
        />
        <B2BKpi
          className="min-w-0"
          etiqueta="Vencidas"
          icono={Clock3}
          valor={loading ? "—" : kpis.vencidas}
          alerta={!loading && kpis.vencidas > 0}
        />
      </div>

      {aging.cantidad > 0 && (
        <AgingSaldos titulo="Antigüedad de cuentas por pagar" resumen={aging} />
      )}

      <div className="relative w-full @md:w-96">
        <Search
          size={16}
          aria-hidden
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
        />
        <input
          type="text"
          placeholder="Buscar por proveedor o folio…"
          aria-label="Buscar por proveedor o folio"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2 text-caption font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors shadow-inner text-[var(--text-primary)]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[900px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {[
                  "Folio",
                  "Proveedor",
                  "Vencimiento",
                  "Monto",
                  "3-Way Match",
                  "Estado",
                  "",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-6 py-4 text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-10 text-center text-[var(--text-muted)]"
                  >
                    <Loader2
                      size={18}
                      className="animate-spin inline-block mr-2"
                      aria-hidden
                    />
                    Cargando cuentas por pagar...
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((f) => {
                  const vencida =
                    f.estado === "Pendiente" &&
                    esFechaVencida(f.fechaVencimiento);
                  return (
                    <tr
                      key={f.id}
                      className={`border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors ${vencida ? "bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)]" : ""}`}
                    >
                      <td className="px-6 py-4 text-caption font-mono font-bold text-[var(--text-primary)] whitespace-nowrap">
                        F-{f.numeroFactura}
                      </td>
                      <td className="max-w-[280px] break-words px-6 py-4 text-caption font-bold text-[var(--text-primary)]">
                        {f.entidad}
                        {f.origen === "nomina" && (
                          <span
                            title={
                              f.periodo
                                ? `Generada automáticamente al cerrar la nómina de ${f.periodo}`
                                : "Generada automáticamente desde nómina"
                            }
                            className="ml-2 px-2 py-0.5 text-caption font-extrabold uppercase tracking-wider rounded-md bg-[var(--primary)]/10 text-[var(--primary)] border border-[var(--primary)]/20 align-middle"
                          >
                            Nómina
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-caption text-[var(--text-secondary)] font-mono whitespace-nowrap tabular-nums">
                        {formatFechaCL(f.fechaVencimiento)}
                      </td>
                      <td className="px-6 py-4 text-caption font-bold text-[var(--status-error)] font-mono whitespace-nowrap tabular-nums">
                        {fmt(f.monto)}
                      </td>
                      <td className="px-6 py-4">
                        {f.origen === "recepcion_oc" ? (
                          <span
                            title="Generada por la recepción en bodega. Registra la factura real del proveedor en Facturación y asócialo a la OC para validar y reemplazarla."
                            className="text-caption font-extrabold uppercase tracking-wider text-[var(--text-muted)]"
                          >
                            Provisoria · falta factura
                          </span>
                        ) : f.ocId ? (
                          <MatchBadge r={matches[f.id]} />
                        ) : (
                          <span className="text-caption text-[var(--text-muted)]">
                            Sin OC
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-caption font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                            f.estado === "Pagada"
                              ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                              : f.estado === "Anulada"
                                ? "bg-[color-mix(in_srgb,var(--text-muted)_10%,transparent)] text-[var(--text-muted)] border-[color-mix(in_srgb,var(--text-muted)_20%,transparent)]"
                                : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                          }`}
                        >
                          {f.estado === "Pendiente" && f.liquidacionBorrador ? "Borrador" : f.estado}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {f.estado === "Pendiente" && f.liquidacionBorrador && (
                          <span className="text-caption text-[var(--text-secondary)]">
                            Se paga al emitir la liquidación
                          </span>
                        )}
                        {f.estado === "Pendiente" && !f.liquidacionBorrador && (
                          <button
                            onClick={() => marcarPagada(f)}
                            disabled={pagando === f.id}
                            className="flex items-center gap-2 ml-auto whitespace-nowrap px-4 py-2 border-2 border-[var(--status-success)] text-[var(--status-success)] hover:bg-[var(--status-success)] hover:text-[var(--bg-surface)] rounded-lg text-caption font-bold transition-colors disabled:opacity-50"
                          >
                            {pagando === f.id ? (
                              <Loader2
                                size={12}
                                className="animate-spin"
                                aria-hidden
                              />
                            ) : (
                              <CheckCircle2 size={12} aria-hidden />
                            )}
                            Marcar Pagada
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-caption">
              {facturas.length === 0
                ? "Todavía no hay facturas recibidas registradas. Se registran desde Facturación."
                : "No se encontraron resultados con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function Page() {
  return (
    <ModuleErrorBoundary>
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Finanzas"
          icono={ArrowDownLeft}
          titulo="Cuentas por pagar"
          descripcion="Facturas recibidas de proveedores y control de deuda."
        />
        <CxpModule />
      </div>
    </ModuleErrorBoundary>
  );
}
