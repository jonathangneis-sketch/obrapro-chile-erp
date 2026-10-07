"use client";

import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast, Toaster } from "sonner";
import { motion } from "framer-motion";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { CuentaPorCobrar } from "@/lib/repositories/FinanzasRepository";
import { ArrowUpRight, Search, Wallet, Clock3, CheckCircle2, Loader2 } from "lucide-react";
import { calcularResumenCobranza } from "@/lib/domain/finanzas/vencimientoCobranza";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { ajustesPorFactura, montoVigente } from "@/lib/domain/finanzas/notasAjuste";


// Fila normalizada — une facturas emitidas manuales (finanzas_facturacion)
// y EDPs de proyecto aprobados por el mandante (cuentas_por_cobrar, via
// edpToCxc()). Ambas fuentes representan dinero por cobrar; se muestran
// juntas con un badge de origen.
interface FilaCxC {
  id: string;
  origen: "Factura" | "EDP Proyecto";
  referencia: string;
  entidad: string;
  monto: number;
  fecha: string;
  cobrado: boolean;
  /**
   * Estado real del documento de origen. Antes esta fila solo guardaba
   * `cobrado: boolean`, lo que colapsaba "Pendiente" y "Anulada" en el mismo
   * valor `false`: una factura ANULADA se mostraba como cobrable y el botón
   * "Marcar cobrado" la resucitaba a Pagada. Se conserva el estado para que el
   * service pueda aplicar su regla de estado terminal.
   */
  estadoFactura?: "Pendiente" | "Pagada" | "Anulada";
  /** Número de factura sin el prefijo "F-", requerido por el service. */
  numeroFactura?: string;
}

const fmt = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);

function CxcModule() {
  const { sesion, loading: authLoading , isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const [facturas, setFacturas] = useState<FilaCxC[]>([]);
  const [cuentas, setCuentas] = useState<FilaCxC[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [marcando, setMarcando] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }

    let cancelado = false;
    Promise.all([
      finanzasApplicationService.listarFacturas(organizationId),
      // Notas de crédito/débito: ajustan el saldo por cobrar de la factura.
      finanzasApplicationService.listarNotasDTE(organizationId).catch(() => []),
    ])
      .then(([docs, notas]) => {
        if (cancelado) return;
        const ajustes = ajustesPorFactura(notas);
        const emitidas = docs
          // Una factura anulada ya salió del circuito tributario: no es
          // dinero por cobrar. Antes figuraba "Pendiente" e inflaba el total.
          .filter((f) => f.tipo.toLowerCase().includes("emitida") && f.estado !== "Anulada")
          .map((f): FilaCxC => ({
            id: f.id,
            origen: "Factura",
            referencia: `F-${f.numeroFactura}`,
            entidad: f.entidad,
            monto: montoVigente(f.monto, ajustes.get(f.id)),
            fecha: f.fechaVencimiento,
            cobrado: f.estado === "Pagada",
            estadoFactura: f.estado,
            numeroFactura: f.numeroFactura,
          }));
        setFacturas(emitidas);
      })
      .catch((err) => {
        console.error("Error cargando facturas emitidas:", err);
        toast.error("No se pudieron cargar las facturas emitidas.");
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });

    const unsub = FinanzasRepository.subscribeCuentasPorCobrar(organizationId, (docs) => {
      const filas = docs.map((d): FilaCxC => {
        const data = d.data() as Omit<CuentaPorCobrar, "id">;
        return {
          id: d.id,
          origen: "EDP Proyecto",
          referencia: data.numeroEdp ? `EDP N°${data.numeroEdp}` : "EDP",
          entidad: data.nombreCorto ?? "Proyecto sin nombre",
          monto: data.montoTotal ?? data.montoNeto ?? data.monto ?? 0,
          fecha: data.fechaEmisionCxC ?? "",
          cobrado: data.estadoCobranza === "cobrado",
        };
      });
      setCuentas(filas);
    });

    return () => {
      cancelado = true;
      unsub();
    };
  }, [organizationId, authLoading, isAnonymous]);

  const marcarCobrado = async (fila: FilaCxC) => {
    if (authLoading || !organizationId || isAnonymous) return;
    setMarcando(fila.id);
    try {
      if (fila.origen === "Factura") {
        await finanzasApplicationService.marcarFacturaPagada({
          id: fila.id,
          numeroFactura: fila.numeroFactura ?? fila.referencia,
          estado: fila.estadoFactura ?? "Pendiente",
        });
        setFacturas((prev) =>
          prev.map((f) =>
            f.id === fila.id ? { ...f, cobrado: true, estadoFactura: "Pagada" as const } : f,
          ),
        );
      } else {
        await finanzasApplicationService.marcarCuentaPorCobrarCobrada({
          id: fila.id,
          estadoCobranza: fila.cobrado ? "cobrado" : "pendiente",
        });
      }
      toast.success(`${fila.referencia} marcado como cobrado.`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar. El estado no cambió.",
      );
    } finally {
      setMarcando(null);
    }
  };

  const todas = useMemo(() => {
    const combinadas = [...facturas, ...cuentas];
    combinadas.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
    return combinadas;
  }, [facturas, cuentas]);

  const filtered = todas.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return f.entidad.toLowerCase().includes(q) || f.referencia.toLowerCase().includes(q);
  });

  const kpis = useMemo(() => {
    // FIX 07-ago-2026: antes era
    //     pendientes.filter((f) => f.fecha && new Date(f.fecha) < new Date())
    // que trataba `f.fecha` como vencimiento para TODAS las filas. Pero esa
    // columna se llena distinto según el origen: para facturas es
    // `fechaVencimiento` (correcto), y para las CxC de un Estado de Pago es
    // `fechaEmisionCxC` — la fecha de EMISIÓN. Resultado: toda cuenta por
    // cobrar originada en un EDP figuraba vencida al día siguiente de crearse.
    // El KPI quedaba inflado y por tanto inservible, que es peor que no
    // tenerlo: se deja de mirar justo el número que decide si la empresa
    // puede seguir comprando material.
    //
    // Ahora el vencimiento se resuelve por origen y, cuando solo hay emisión,
    // se le aplica el plazo legal de 30 días (Ley 21.131).
    const r = calcularResumenCobranza(
      todas.map((f) => ({
        monto: f.monto,
        cobrado: f.cobrado,
        ...(f.origen === "Factura"
          ? { fechaVencimiento: f.fecha || undefined }
          : { fechaEmision: f.fecha || undefined }),
      })),
    );
    return {
      totalPorCobrar: r.totalPorCobrar,
      cantidadPendiente: r.cantidadPendiente,
      vencidas: r.cantidadVencida,
      montoVencido: r.montoVencido,
      diasMoraMaximo: r.diasMoraMaximo,
    };
  }, [todas]);

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @3xl:grid-cols-2 @6xl:grid-cols-3 gap-6">
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center shrink-0">
              <Wallet size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Total por Cobrar</p>
              <p className="text-2xl font-black tracking-tight mt-1 whitespace-nowrap tabular-nums truncate" title={loading ? undefined : fmt(kpis.totalPorCobrar)}>{loading ? "—" : fmt(kpis.totalPorCobrar)}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[var(--border-subtle)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0">
              <ArrowUpRight size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Documentos Pendientes</p>
              <p className="text-3xl font-black tracking-tight mt-1 tabular-nums">{loading ? "—" : kpis.cantidadPendiente}</p>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] flex items-center justify-center shrink-0">
              <Clock3 size={24} />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-error)_80%,transparent)]">
                Vencidos <span className="font-medium normal-case tracking-normal opacity-70">· plazo legal 30 días</span>
              </p>
              {/*
                El CONTEO solo no basta: dos facturas vencidas pueden ser
                $200.000 o $200 millones. El monto en mora es la cifra que
                define si la empresa puede seguir operando, y los días de la
                más atrasada indican qué tan grave es. La CChC identifica los
                atrasos de pago a constructoras como uno de los principales
                riesgos del sector — este es el número que hay que mirar.
              */}
              <p className="text-3xl font-black text-[var(--status-error)] tracking-tight mt-1 whitespace-nowrap tabular-nums truncate" title={loading ? undefined : fmt(kpis.montoVencido)}>
                {loading ? "—" : fmt(kpis.montoVencido)}
              </p>
              {!loading && kpis.vencidas > 0 && (
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  {kpis.vencidas} {kpis.vencidas === 1 ? "documento" : "documentos"}
                  {kpis.diasMoraMaximo > 0 && (
                    <> · hasta <b className="text-[var(--status-error)]">{kpis.diasMoraMaximo} días</b> de mora</>
                  )}
                </p>
              )}
              {!loading && kpis.vencidas === 0 && (
                <p className="text-[11px] text-[var(--text-muted)] mt-1">Sin documentos en mora</p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="relative w-full sm:w-96">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          type="text"
          placeholder="Buscar por entidad o referencia…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[13px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all shadow-inner text-[var(--text-primary)]"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-[0_4px_24px_rgba(0,0,0,0.02)]"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[880px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Origen", "Referencia", "Cliente / Proyecto", "Fecha", "Monto", "Estado", ""].map((h) => (
                  <th key={h} className="px-6 py-4 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando cuentas por cobrar...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((f) => (
                <tr key={`${f.origen}-${f.id}`} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider whitespace-nowrap ${
                      f.origen === "EDP Proyecto" ? "bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)]" : "bg-[var(--primary)]/10 text-[var(--primary)]"
                    }`}>
                      {f.origen}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-[13px] font-mono font-bold text-[var(--text-primary)] whitespace-nowrap">{f.referencia}</td>
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">{f.entidad}</td>
                  <td className="px-6 py-4 text-[12px] text-[var(--text-secondary)] font-mono whitespace-nowrap tabular-nums">
                    {formatFechaCL(f.fecha)}
                  </td>
                  <td className="px-6 py-4 text-[13px] font-bold text-[var(--status-success)] font-mono whitespace-nowrap tabular-nums">{fmt(f.monto)}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                      f.cobrado
                        ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                        : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                    }`}>
                      {f.cobrado ? "Cobrado" : "Pendiente"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    {!f.cobrado && (
                      <button
                        onClick={() => marcarCobrado(f)}
                        disabled={marcando === f.id}
                        className="flex items-center gap-1.5 ml-auto whitespace-nowrap px-3 py-1.5 border-2 border-[var(--status-success)] text-[var(--status-success)] hover:bg-[var(--status-success)] hover:text-[var(--bg-surface)] rounded-lg text-[11px] font-bold transition-colors disabled:opacity-50"
                      >
                        {marcando === f.id ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                        Marcar Cobrado
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-[13px]">
              {todas.length === 0
                ? "Todavía no hay cuentas por cobrar. Se registran al emitir una factura o al aprobar un Estado de Pago en un proyecto."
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
      <Toaster position="top-right" />
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight break-words">Cuentas por Cobrar</h1>
          <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Estados de pago emitidos y facturas por cobrar, en un solo lugar.</p>
        </div>
        <CxcModule />
      </div>
    </ModuleErrorBoundary>
  );
}
