"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { BookOpen, Download, Loader2, Info } from "lucide-react";
import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { esProyectoEjemplo } from "@/lib/domain/proyectos/obraEjemploId";
import { libroToCsv } from "@/lib/domain/finanzas/libroCsv";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import type { Gasto, EstadoDePago, LibroResumen } from "@/types/finanzas";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import { BotonPaqueteContador } from "@/components/finanzas/BotonPaqueteContador";

const fmt = (n: number) => formatCLPCanonical(n);
const mesActual = () => fechaISOLocal().slice(0, 7);

const ETIQUETA: Record<string, string> = {
  factura: "Factura",
  nota_credito: "N. Crédito",
  nota_debito: "N. Débito",
  boleta: "Boleta",
};

function LibrosModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [periodo, setPeriodo] = useState(mesActual());
  const [tab, setTab] = useState<"compras" | "ventas">("compras");
  const [gastos, setGastos] = useState<Gasto[]>([]);
  const [edps, setEdps] = useState<EstadoDePago[]>([]);
  const [libroCompras, setLibroCompras] = useState<LibroResumen | null>(null);
  const [libroVentas, setLibroVentas] = useState<LibroResumen | null>(null);
  const [loading, setLoading] = useState(true);

  // Gastos y EDPs viven por proyecto; los libros son consolidados de organización.
  const cargarFuentes = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    try {
      const repo = finanzasApplicationService;
      // La obra de ejemplo no tiene documentos tributarios: no entra al consolidado.
      const proyectos = (
        await projectApplicationService.listByOrganization(organizationId)
      ).filter((p) => !esProyectoEjemplo(p));
      const [g, e] = await Promise.all([
        Promise.all(proyectos.map((p) => repo.listGastos(p.id))),
        Promise.all(proyectos.map((p) => repo.listEstadosDePago(p.id))),
      ]);
      setGastos(g.flat());
      setEdps(e.flat());
    } catch (err) {
      console.error("Error cargando fuentes de los libros:", err);
      toast.error(
        "No se pudieron cargar los gastos y estados de pago de los proyectos.",
      );
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    void cargarFuentes();
  }, [cargarFuentes]);

  useEffect(() => {
    if (authLoading || !organizationId || isAnonymous) return;
    let cancelado = false;
    setLoading(true);
    Promise.all([
      finanzasApplicationService.generarLibroCompras(
        organizationId,
        periodo,
        gastos,
      ),
      finanzasApplicationService.generarLibroVentas(
        organizationId,
        periodo,
        edps,
      ),
    ])
      .then(([c, v]) => {
        if (cancelado) return;
        setLibroCompras(c);
        setLibroVentas(v);
      })
      .catch((err) => {
        console.error("Error generando libros:", err);
        if (!cancelado)
          toast.error("No se pudieron generar los libros del periodo.");
      })
      .finally(() => {
        if (!cancelado) setLoading(false);
      });
    return () => {
      cancelado = true;
    };
  }, [organizationId, authLoading, isAnonymous, periodo, gastos, edps]);

  const libro = tab === "compras" ? libroCompras : libroVentas;

  const posicionIva = useMemo(() => {
    if (!libroCompras || !libroVentas) return null;
    return libroVentas.totalIva - libroCompras.totalIva; // débito − crédito
  }, [libroCompras, libroVentas]);

  const exportar = () => {
    if (!libro) return;
    const blob = new Blob([libroToCsv(libro)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `libro-${libro.tipo}-${libro.periodo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-[var(--text-primary)]">

      <EncabezadoPagina
        seccion="Finanzas"
        icono={BookOpen}
        titulo="Libros de compras y ventas"
        descripcion="Registro mensual de documentos tributarios, calculado desde tus facturas, gastos de proyecto, estados de pago y notas de crédito/débito (Art. 59 DL 825)."
        acciones={
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="libros-periodo" className="block mb-2 text-caption font-mono font-black uppercase tracking-widest text-[var(--text-muted)]">
                Periodo
              </label>
              <input
                id="libros-periodo"
                type="month"
                value={periodo}
                onChange={(e) => e.target.value && setPeriodo(e.target.value)}
                className="px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
            <B2BButton
              onClick={exportar}
              disabled={!libro || libro.cantidadDocumentos === 0}
              variant="outline" className="flex"
            >
              <Download size={14} /> CSV
            </B2BButton>
            <BotonPaqueteContador
              periodo={periodo}
              libroCompras={libroCompras}
              libroVentas={libroVentas}
              cargando={loading}
            />
          </div>
        }
      />

      {/* Resumen IVA del periodo */}
      <div className="grid grid-cols-1 @3xl:grid-cols-2 @6xl:grid-cols-3 gap-4">
        {[
          {
            label: "IVA débito (ventas)",
            v: libroVentas?.totalIva,
            tok: "--status-error",
          },
          {
            label: "IVA crédito (compras)",
            v: libroCompras?.totalIva,
            tok: "--status-success",
          },
          {
            label:
              posicionIva !== null && posicionIva < 0
                ? "Remanente a favor"
                : "IVA a pagar",
            v: posicionIva === null ? undefined : Math.abs(posicionIva),
            tok:
              posicionIva !== null && posicionIva < 0
                ? "--status-success"
                : "--status-warning",
          },
        ].map((k) => (
          <B2BPanel
            key={k.label}
            relleno="normal" className="min-w-0"
          >
            <p className="text-caption font-mono font-black uppercase tracking-widest text-[var(--text-muted)]">
              {k.label}
            </p>
            <p
              className="text-titulo font-mono font-black mt-2 whitespace-nowrap tabular-nums truncate"
              style={{ color: loading || k.v === undefined ? "var(--text-muted)" : `var(${k.tok})` }}
            >
              {loading || k.v === undefined ? "--" : fmt(k.v)}
            </p>
          </B2BPanel>
        ))}
      </div>

      {/* Pestañas */}
      <div role="tablist" aria-label="Libros" className="flex gap-0 overflow-x-auto border-b border-[var(--border-default)]">
        {(["compras", "ventas"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`shrink-0 whitespace-nowrap px-4 @md:px-6 py-4 text-caption font-mono font-black uppercase tracking-widest border-b-2 -mb-px transition-colors ${
              tab === t
                ? "border-[var(--primary)] text-[var(--text-primary)]"
                : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            }`}
          >
            Libro de {t}{" "}
            {(t === "compras" ? libroCompras : libroVentas)
              ? `(${(t === "compras" ? libroCompras : libroVentas)!.cantidadDocumentos})`
              : ""}
          </button>
        ))}
      </div>

      <motion.div
        key={tab + periodo}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-x-auto"
      >
        <table className="w-full text-left min-w-[860px]">
          <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)]">
            <tr>
              {[
                "Tipo",
                "Folio",
                "Fecha",
                "Contraparte",
                "Neto",
                "IVA",
                "Total",
              ].map((h, i) => (
                <th
                  key={h}
                  className={`px-4 py-4 text-caption font-mono font-black uppercase tracking-widest text-[var(--text-muted)] whitespace-nowrap ${i >= 4 ? "text-right" : ""}`}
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
                  className="px-4 py-10 text-center text-[var(--text-muted)]"
                >
                  <Loader2
                    size={18}
                    className="animate-spin inline-block mr-2"
                  />{" "}
                  Generando libro...
                </td>
              </tr>
            )}
            {!loading &&
              libro?.lineas.map((l) => {
                const s = l.esAnulacion ? -1 : 1;
                return (
                  <tr
                    key={`${l.tipoDocumento}-${l.documentoId}`}
                    className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]"
                  >
                    <td className="px-4 py-4 text-caption font-mono font-bold whitespace-nowrap">
                      <span
                        style={
                          l.esAnulacion
                            ? { color: "var(--status-error)" }
                            : undefined
                        }
                      >
                        {ETIQUETA[l.tipoDocumento] ?? l.tipoDocumento}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-caption font-mono whitespace-nowrap">
                      {l.folio}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                      {formatFechaCL(l.fechaEmision)}
                    </td>
                    <td className="px-4 py-4 text-caption">
                      {l.razonSocial}
                      {l.rutContraparte && (
                        <span className="block text-caption font-mono text-[var(--text-muted)] whitespace-nowrap">
                          {l.rutContraparte}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono text-right whitespace-nowrap tabular-nums">
                      {fmt(l.montoNeto * s)}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono text-right whitespace-nowrap tabular-nums">
                      {fmt(l.montoIva * s)}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono font-bold text-right whitespace-nowrap tabular-nums">
                      {fmt(l.montoTotal * s)}
                    </td>
                  </tr>
                );
              })}
          </tbody>
          {!loading && libro && libro.cantidadDocumentos > 0 && (
            <tfoot className="bg-[var(--bg-elevated)] border-t-2 border-[var(--text-primary)]">
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-4 text-caption font-mono font-black uppercase tracking-widest"
                >
                  Total · {libro.cantidadDocumentos} documentos
                </td>
                <td className="px-4 py-4 text-caption font-mono font-black text-right whitespace-nowrap tabular-nums">
                  {fmt(libro.totalNeto)}
                </td>
                <td className="px-4 py-4 text-caption font-mono font-black text-right whitespace-nowrap tabular-nums">
                  {fmt(libro.totalIva)}
                </td>
                <td className="px-4 py-4 text-caption font-mono font-black text-right whitespace-nowrap tabular-nums">
                  {fmt(libro.totalGeneral)}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
        {!loading && libro?.cantidadDocumentos === 0 && (
          <div className="p-10 text-center text-caption text-[var(--text-muted)]">
            Sin documentos en {periodo} para el libro de {tab}.
          </div>
        )}
      </motion.div>

      <div className="flex gap-4 p-4 border border-[var(--border-default)] bg-[var(--bg-elevated)] text-caption text-[var(--text-secondary)]">
        <Info size={16} className="shrink-0 mt-2 text-[var(--status-info)]" />
        <p className="min-w-0">
          Las facturas registradas a nivel de organización guardan solo el monto
          total, por lo que su neto e IVA se derivan asumiendo afectas a 19%.
          Las facturas exentas, las cuentas por pagar provisorias de recepción
          de bodega y las obligaciones de nómina (sueldos, Previred) no se
          incluyen. Este libro es un apoyo de gestión: la declaración oficial se
          hace con los registros del SII.
        </p>
      </div>
    </div>
  );
}

export default function LibrosPage() {
  return (
    <ModuleErrorBoundary>
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-[1400px] mx-auto w-full">
        <LibrosModule />
      </div>
    </ModuleErrorBoundary>
  );
}
