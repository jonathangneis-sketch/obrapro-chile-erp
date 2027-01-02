"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { contieneTexto } from "@/lib/utils/contieneTexto";

import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { CuentaPorCobrar } from "@/lib/repositories/FinanzasRepository";
import {
  ArrowUpRight,
  Search,
  Wallet,
  Clock3,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import {
  ajustesPorFactura,
  montoVigente,
} from "@/lib/domain/finanzas/notasAjuste";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { AvisoCarga } from "@/components/ui/AvisoCarga";
import { B2BKpi } from "@/components/b2b";
import { AgingSaldos } from "@/components/finanzas/AgingSaldos";
import { calcularAgingSaldos } from "@/lib/domain/finanzas/agingSaldos";
import {
  consolidarCuentasPorCobrar,
  cuentaEdpACobranza,
  esFacturaEmitida,
  facturaACobranza,
  resumirFilasCobranza,
} from "@/lib/domain/finanzas/cxcConsolidada";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

// Fila normalizada — une facturas emitidas manuales (finanzas_facturacion)
// y EDPs de proyecto aprobados por el mandante (cuentas_por_cobrar, via
// edpToCxc()). Ambas fuentes representan dinero por cobrar; se muestran
// juntas con un badge de origen.
interface FilaCxC {
  id: string;
  origen: "Factura" | "EDP Proyecto";
  referencia: string;
  /** Facturas: receptor. EDP: vacío; la obra y el mandante salen de `proyectoId`. */
  entidad: string;
  proyectoId?: string;
  /** Exigible hoy, sin la retención de garantía. */
  monto: number;
  retencion: number;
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
  /** EDP de origen (cuentas de EDP) o EDP facturado (facturas). */
  edpId?: string;
  anulada?: boolean;
}

const fmt = (n: number) => formatCLPCanonical(n);

function CxcModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;
  const { proyectos } = useProyectosOrg();
  const [facturas, setFacturas] = useState<FilaCxC[]>([]);
  const [cuentas, setCuentas] = useState<FilaCxC[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [marcando, setMarcando] = useState<string | null>(null);
  // Falla parcial: sin notas de crédito/débito los saldos quedan sin ajustar.
  const [notasFallaron, setNotasFallaron] = useState(false);
  // Falla parcial: la suscripción a los EDP por cobrar no respondió.
  const [cuentasFallaron, setCuentasFallaron] = useState(false);

  const claveCarga = !authLoading && !isAnonymous && organizationId ? organizationId : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga) return;

    let cancelado = false;
    Promise.all([
      finanzasApplicationService.listarFacturas(claveCarga),
      // Notas de crédito/débito: ajustan el saldo por cobrar de la factura. Si
      // no se pueden leer se muestra el monto original, pero con un aviso
      // visible (mismo patrón que CxP), nunca en silencio.
      finanzasApplicationService.listarNotasDTE(claveCarga).catch((e) => {
        console.error("Error cargando notas de crédito/débito:", e);
        if (!cancelado) setNotasFallaron(true);
        return null;
      }),
    ])
      .then(([docs, notasRes]) => {
        if (cancelado) return;
        const ajustes = ajustesPorFactura(notasRes ?? []);
        const emitidas = docs
          // Una factura anulada ya salió del circuito tributario: no es
          // dinero por cobrar. Antes figuraba "Pendiente" e inflaba el total.
          .filter(esFacturaEmitida)
          .map((f): FilaCxC => ({
            ...facturaACobranza(f),
            referencia: `F-${f.numeroFactura}`,
            entidad: f.entidad,
            monto: montoVigente(facturaACobranza(f).monto, ajustes.get(f.id)),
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
        if (!cancelado) setCargadoPara(claveCarga);
      });

    const unsub = finanzasApplicationService.subscribeCuentasPorCobrar(
      claveCarga,
      (docs) => {
        const filas = docs.map((d): FilaCxC => {
          const data = d.data() as Omit<CuentaPorCobrar, "id">;
          return {
            ...cuentaEdpACobranza({ ...data, id: d.id }),
            referencia: data.numeroEdp ? `EDP N°${data.numeroEdp}` : "EDP",
            entidad: "",
            proyectoId: data.proyectoId ?? data.projectId,
          };
        });
        setCuentas(filas);
        setCuentasFallaron(false);
      },
      (error) => {
        console.error("Error en la suscripción a cuentas por cobrar:", error);
        if (cancelado) return;
        setCuentasFallaron(true);
        toast.error("No se pudieron cargar los estados de pago por cobrar. El total puede estar incompleto.");
      },
    );

    return () => {
      cancelado = true;
      unsub();
    };
  }, [claveCarga]);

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
            f.id === fila.id
              ? { ...f, cobrado: true, estadoFactura: "Pagada" as const }
              : f,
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
      toast.error(mensajeErrorUsuario(error, "No se pudo actualizar. El estado no cambió."));
    } finally {
      setMarcando(null);
    }
  };

  const todas = useMemo(() => {
    // Anuladas fuera; un EDP ya facturado se cobra por su factura (no dos veces).
    const combinadas = consolidarCuentasPorCobrar(facturas, cuentas);
    combinadas.sort(
      (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime(),
    );
    return combinadas;
  }, [facturas, cuentas]);

  const proyectoDe = (f: FilaCxC) => proyectos.find((p) => p.id === f.proyectoId);
  /** Quién debe y por qué obra. En un EDP la obra va primero y el mandante debajo. */
  const deudor = (f: FilaCxC): { principal: string; detalle?: string } => {
    if (f.origen === "Factura") return { principal: f.entidad };
    const p = proyectoDe(f);
    return { principal: p?.nombre ?? "Obra sin nombre", detalle: p?.mandante ?? (p ? "Mandante sin definir" : undefined) };
  };

  const filtered = todas.filter((f) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      contieneTexto(deudor(f).principal, q) ||
      contieneTexto(deudor(f).detalle, q) ||
      contieneTexto(f.referencia, q)
    );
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
    const r = resumirFilasCobranza(todas);
    return {
      totalPorCobrar: r.totalPorCobrar,
      cantidadPendiente: r.cantidadPendiente,
      vencidas: r.cantidadVencida,
      montoVencido: r.montoVencido,
      diasMoraMaximo: r.diasMoraMaximo,
    };
  }, [todas]);

  // Misma cifra que muestra el flujo de caja: lo retenido en documentos aún por cobrar.
  const retencionPorCobrar = todas.filter((f) => !f.cobrado).reduce((s, f) => s + f.retencion, 0);

  const aging = useMemo(
    () =>
      calcularAgingSaldos(
        todas
          .filter((f) => !f.cobrado)
          .map((f) =>
            f.origen === "Factura"
              ? { monto: f.monto, fechaVencimiento: f.fecha }
              : { monto: f.monto, fechaEmision: f.fecha },
          ),
      ),
    [todas],
  );

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      {cuentasFallaron && (
        <AvisoCarga>
          No se pudieron cargar los estados de pago por cobrar; las cifras
          pueden estar incompletas.
        </AvisoCarga>
      )}
      {notasFallaron && (
        <AvisoCarga>
          No se pudieron cargar las notas de crédito/débito; las cifras pueden
          estar incompletas (saldos sin ajustar).
        </AvisoCarga>
      )}
      <div className="grid grid-cols-1 @3xl:grid-cols-2 @6xl:grid-cols-3 gap-4">
        <B2BKpi
          className="min-w-0"
          etiqueta="Total por cobrar"
          icono={Wallet}
          valor={loading ? "—" : fmt(kpis.totalPorCobrar)}
          nota={
            !loading && retencionPorCobrar > 0
              ? `Sin contar ${fmt(retencionPorCobrar)} de retención de garantía, que se cobra al cierre de la obra`
              : undefined
          }
        />
        <B2BKpi
          className="min-w-0"
          etiqueta="Documentos pendientes"
          icono={ArrowUpRight}
          valor={loading ? "—" : kpis.cantidadPendiente}
        />
        {/*
          El CONTEO solo no basta: dos facturas vencidas pueden ser
          $200.000 o $200 millones. El monto en mora es la cifra que
          define si la empresa puede seguir operando, y los días de la
          más atrasada indican qué tan grave es. La CChC identifica los
          atrasos de pago a constructoras como uno de los principales
          riesgos del sector — este es el número que hay que mirar.
        */}
        <B2BKpi
          className="min-w-0"
          etiqueta="Vencidos · plazo legal 30 días"
          icono={Clock3}
          valor={loading ? "—" : fmt(kpis.montoVencido)}
          alerta={!loading && kpis.vencidas > 0}
          nota={
            loading ? undefined : kpis.vencidas > 0 ? (
              <>
                {kpis.vencidas}{" "}
                {kpis.vencidas === 1 ? "documento" : "documentos"}
                {kpis.diasMoraMaximo > 0 && (
                  <>
                    {" "}
                    · hasta{" "}
                    <b className="text-[var(--status-error)]">
                      {kpis.diasMoraMaximo} días
                    </b>{" "}
                    de mora
                  </>
                )}
              </>
            ) : (
              "Sin documentos en mora"
            )
          }
        />
      </div>

      {aging.cantidad > 0 && (
        <AgingSaldos
          titulo="Antigüedad de cuentas por cobrar"
          resumen={aging}
        />
      )}

      <div className="relative w-full @md:w-96">
        <Search
          size={16}
          aria-hidden
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
        />
        <input
          type="text"
          placeholder="Buscar por entidad o referencia…"
          aria-label="Buscar por entidad o referencia"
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
          <table className="w-full text-left min-w-[880px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {[
                  "Origen",
                  "Referencia",
                  "Obra / Cliente",
                  "Fecha",
                  "Monto",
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
                    Cargando cuentas por cobrar...
                  </td>
                </tr>
              )}
              {!loading &&
                filtered.map((f) => (
                  <tr
                    key={`${f.origen}-${f.id}`}
                    className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 rounded-md text-caption font-bold uppercase tracking-wider whitespace-nowrap ${
                          f.origen === "EDP Proyecto"
                            ? "bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] text-[var(--primary)]"
                            : "bg-[var(--primary)]/10 text-[var(--primary)]"
                        }`}
                      >
                        {f.origen}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-caption font-mono font-bold text-[var(--text-primary)] whitespace-nowrap">
                      {f.referencia}
                    </td>
                    <td className="max-w-[280px] break-words px-6 py-4 text-caption font-bold text-[var(--text-primary)]">
                      {/* Un solo hijo: en celular la celda es flex y los partiría en columnas. */}
                      <div>
                        {deudor(f).principal}
                        {deudor(f).detalle && (
                          <span className="block text-caption font-normal text-[var(--text-secondary)]">{deudor(f).detalle}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-caption text-[var(--text-secondary)] font-mono whitespace-nowrap tabular-nums">
                      {formatFechaCL(f.fecha)}
                    </td>
                    <td className="px-6 py-4 text-caption font-bold text-[var(--status-success)] font-mono whitespace-nowrap tabular-nums">
                      <div>
                        {fmt(f.monto)}
                        {f.retencion > 0 && (
                          <span className="block text-caption font-normal text-[var(--text-secondary)]">
                            + {fmt(f.retencion)} retenido
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-caption font-extrabold uppercase tracking-[0.05em] rounded-md border ${
                          f.cobrado
                            ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                            : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                        }`}
                      >
                        {f.cobrado ? "Cobrado" : "Pendiente"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {!f.cobrado && (
                        <button
                          onClick={() => marcarCobrado(f)}
                          disabled={marcando === f.id}
                          className="flex items-center gap-2 ml-auto whitespace-nowrap px-4 py-2 border-2 border-[var(--status-success)] text-[var(--status-success)] hover:bg-[var(--status-success)] hover:text-[var(--bg-surface)] rounded-lg text-caption font-bold transition-colors disabled:opacity-50"
                        >
                          {marcando === f.id ? (
                            <Loader2
                              size={12}
                              className="animate-spin"
                              aria-hidden
                            />
                          ) : (
                            <CheckCircle2 size={12} aria-hidden />
                          )}
                          Marcar Cobrado
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-caption">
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
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Finanzas"
          icono={Wallet}
          titulo="Cuentas por cobrar"
          descripcion="Estados de pago emitidos y facturas por cobrar, en un solo lugar."
        />
        <CxcModule />
      </div>
    </ModuleErrorBoundary>
  );
}
