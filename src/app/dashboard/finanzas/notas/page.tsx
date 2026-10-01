"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast, Toaster } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { FileMinus2, Plus, X, Loader2, ChevronRight, Info } from "lucide-react";
import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import type {
  NotaDTE,
  TipoNotaDTE,
  MotivoNotaCredito,
  MotivoNotaDebito,
} from "@/types/finanzas";
import { IVA_TASA } from "@/lib/kernel/constants/tributario";
import { validarRUT } from "@/lib/security/rut";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
const hoyISO = () => fechaISOLocal();

const MOTIVOS_NC: { v: MotivoNotaCredito; l: string }[] = [
  { v: "anulacion_total", l: "Anulación total de la factura" },
  { v: "correccion_monto", l: "Corrección de monto / descuento posterior" },
  { v: "devolucion", l: "Devolución de mercadería" },
  { v: "correccion_texto", l: "Corrección de texto (sin efecto en monto)" },
];
const MOTIVOS_ND: { v: MotivoNotaDebito; l: string }[] = [
  { v: "diferencia_precio", l: "Diferencia de precio" },
  { v: "intereses_mora", l: "Intereses por mora" },
  { v: "correccion_rebaja", l: "Corrección de rebaja aplicada de más" },
];

const input =
  "w-full px-3 py-2.5 bg-[var(--bg-base)] border border-[var(--border-default)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]";
const label = "block mb-1.5 text-[10px] font-mono font-black uppercase tracking-widest text-[var(--text-muted)]";

function NotasModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [notas, setNotas] = useState<NotaDTE[]>([]);
  const [facturas, setFacturas] = useState<FacturaFinanzas[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [tipo, setTipo] = useState<TipoNotaDTE>("nota_credito");
  const [facturaId, setFacturaId] = useState("");
  const [motivo, setMotivo] = useState<string>("anulacion_total");
  const [folio, setFolio] = useState("");
  const [fecha, setFecha] = useState(hoyISO());
  const [neto, setNeto] = useState(0);
  const [rut, setRut] = useState("");
  const [glosa, setGlosa] = useState("");
  const [vigente, setVigente] = useState<number | null>(null);

  const cargar = useCallback(async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    try {
      const [n, f] = await Promise.all([
        finanzasApplicationService.listarNotasDTE(organizationId),
        finanzasApplicationService.listarFacturas(organizationId),
      ]);
      setNotas(n);
      // Solo facturas reales: las CxP de nómina o provisorias de recepción no son
      // documentos tributarios y no admiten notas.
      setFacturas(
        f.filter(
          (x) =>
            x.estado !== "Anulada" &&
            x.origen !== "nomina" &&
            x.origen !== "recepcion_oc" &&
            !/^(LIQ|PREV|REC)-/.test(x.numeroFactura),
        ),
      );
    } catch (e) {
      console.error("Error cargando notas DTE:", e);
      toast.error("No se pudieron cargar las notas de crédito y débito.");
    } finally {
      setLoading(false);
    }
  }, [organizationId, authLoading, isAnonymous]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const factura = useMemo(() => facturas.find((f) => f.id === facturaId), [facturas, facturaId]);

  // Monto vigente de la factura (original − NC + ND), que limita cuánto se puede acreditar.
  useEffect(() => {
    if (!factura || !organizationId) {
      setVigente(null);
      return;
    }
    let cancelado = false;
    finanzasApplicationService
      .calcularMontoVigenteFactura(organizationId, factura.id, factura.monto)
      .then((r) => !cancelado && setVigente(r.montoVigente))
      .catch(() => !cancelado && setVigente(null));
    return () => {
      cancelado = true;
    };
  }, [factura, organizationId, notas.length]);

  const iva = Math.round(neto * IVA_TASA);
  const total = neto + iva;

  const cambiarTipo = (t: TipoNotaDTE) => {
    setTipo(t);
    setMotivo(t === "nota_credito" ? "anulacion_total" : "diferencia_precio");
  };

  // Una anulación total acredita el monto vigente completo: se precarga el neto.
  useEffect(() => {
    if (tipo === "nota_credito" && motivo === "anulacion_total" && vigente !== null) {
      setNeto(Math.round(vigente / (1 + IVA_TASA)));
    }
  }, [tipo, motivo, vigente]);

  const reset = () => {
    setFacturaId("");
    setFolio("");
    setNeto(0);
    setRut("");
    setGlosa("");
    setFecha(hoyISO());
    cambiarTipo("nota_credito");
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !factura) return;
    if (rut.trim() && !validarRUT(rut)) {
      toast.error("El RUT ingresado no es válido.");
      return;
    }
    setSaving(true);
    try {
      const creada = await finanzasApplicationService.crearNotaDTEValidada(
        {
          tipo,
          motivo: motivo as MotivoNotaCredito | MotivoNotaDebito,
          folio,
          fechaEmision: fecha,
          facturaReferenciaId: factura.id,
          facturaReferenciaFolio: factura.numeroFactura,
          facturaReferenciaFecha: factura.fechaEmision,
          montoNeto: neto,
          montoIva: iva,
          montoTotal: total,
          rutEntidad: rut.trim(),
          razonSocial: factura.entidad,
          glosa,
          estado: "emitida",
          creadoPor: sesion?.uid ?? "",
        },
        organizationId,
      );
      setNotas((prev) => [creada, ...prev]);
      setShowForm(false);
      reset();
      toast.success(`${tipo === "nota_credito" ? "Nota de crédito" : "Nota de débito"} ${creada.folio} registrada.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo registrar la nota.");
    } finally {
      setSaving(false);
    }
  };

  const anular = async (n: NotaDTE) => {
    if (
      !window.confirm(
        `¿Anular la nota ${n.folio}? Es irreversible: el monto vuelve a contar en el saldo de la factura.`,
      )
    ) {
      return;
    }
    try {
      await finanzasApplicationService.anularNotaDTE(n.id);
      setNotas((prev) => prev.map((x) => (x.id === n.id ? { ...x, estado: "anulada" } : x)));
      toast.success(`Nota ${n.folio} anulada.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo anular la nota.");
    }
  };

  const motivos = tipo === "nota_credito" ? MOTIVOS_NC : MOTIVOS_ND;

  return (
    <div className="space-y-6 text-[var(--text-primary)]">
      <Toaster richColors position="top-right" />

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--text-primary)]">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)] mb-3">
            <Link href="/dashboard/finanzas" className="hover:text-[var(--text-primary)]">Finanzas</Link>
            <ChevronRight size={12} />
            <span className="text-[var(--text-primary)] font-bold">Notas de Crédito y Débito</span>
          </div>
          <h1 className="text-3xl font-mono font-black uppercase tracking-tight flex items-center gap-3">
            <FileMinus2 size={28} /> Notas de Crédito y Débito
          </h1>
          <p className="text-sm font-mono text-[var(--text-secondary)] mt-2 max-w-2xl">
            Correcciones a facturas ya emitidas o recibidas. Cada nota referencia su factura de origen, ajusta el
            monto vigente y se refleja en el libro correspondiente.
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-5 py-2.5 bg-[var(--primary)] text-[var(--bg-surface)] text-[12px] font-mono font-black uppercase tracking-wider"
        >
          {showForm ? <X size={14} /> : <Plus size={14} />} {showForm ? "Cerrar" : "Nueva nota"}
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            onSubmit={guardar}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-default)]"
          >
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className={label}>Tipo</label>
                <select className={input} value={tipo} onChange={(e) => cambiarTipo(e.target.value as TipoNotaDTE)}>
                  <option value="nota_credito">Nota de crédito (DTE 61)</option>
                  <option value="nota_debito">Nota de débito (DTE 56)</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className={label}>Factura de origen</label>
                <select className={input} value={facturaId} onChange={(e) => setFacturaId(e.target.value)} required>
                  <option value="">Selecciona la factura que corriges…</option>
                  {facturas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.tipo.startsWith("Emitida") ? "Venta" : "Compra"} · F-{f.numeroFactura} · {f.entidad} · {fmt(f.monto)}
                    </option>
                  ))}
                </select>
                {factura && vigente !== null && (
                  <p className="mt-1.5 text-[11px] font-mono text-[var(--text-muted)]">
                    Monto vigente (original ± notas): <strong className="text-[var(--text-primary)]">{fmt(vigente)}</strong>
                  </p>
                )}
              </div>
              <div>
                <label className={label}>Motivo</label>
                <select className={input} value={motivo} onChange={(e) => setMotivo(e.target.value)}>
                  {motivos.map((m) => (
                    <option key={m.v} value={m.v}>{m.l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>Folio de la nota</label>
                <input className={input} value={folio} onChange={(e) => setFolio(e.target.value)} required />
              </div>
              <div>
                <label className={label}>Fecha de emisión</label>
                <input type="date" className={input} value={fecha} onChange={(e) => setFecha(e.target.value)} required />
              </div>
              <div>
                <label className={label}>Monto neto (CLP)</label>
                <input type="number" min={1} className={input} value={neto} onChange={(e) => setNeto(Number(e.target.value))} required />
              </div>
              <div className="flex flex-col justify-end text-[12px] font-mono text-[var(--text-secondary)]">
                <span>IVA 19%: {fmt(iva)}</span>
                <span className="font-black text-[var(--text-primary)]">Total: {fmt(total)}</span>
              </div>
              <div>
                <label className={label}>RUT contraparte (opcional)</label>
                <input className={input} value={rut} onChange={(e) => setRut(e.target.value)} placeholder="12.345.678-5" />
              </div>
              <div className="md:col-span-3">
                <label className={label}>Glosa (obligatoria)</label>
                <input className={input} value={glosa} onChange={(e) => setGlosa(e.target.value)} placeholder="Ej: Devolución de 20 sacos por error de despacho" required />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-[var(--border-subtle)] flex justify-end">
              <button
                type="submit"
                disabled={saving || !facturaId}
                className="flex items-center gap-2 px-6 py-2.5 bg-[var(--primary)] text-[var(--bg-surface)] text-[12px] font-mono font-black uppercase tracking-wider disabled:opacity-50"
              >
                {saving && <Loader2 size={14} className="animate-spin" />} Registrar nota
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-x-auto">
        <table className="w-full text-left min-w-[860px]">
          <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)]">
            <tr>
              {["Nota", "Fecha", "Factura origen", "Libro", "Motivo", "Total", "Estado", ""].map((h, i) => (
                <th key={h + i} className={`px-4 py-3 text-[10px] font-mono font-black uppercase tracking-widest text-[var(--text-muted)] ${h === "Total" ? "text-right" : ""}`}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-[var(--text-muted)]">
                  <Loader2 size={18} className="animate-spin inline-block mr-2" /> Cargando notas...
                </td>
              </tr>
            )}
            {!loading && notas.map((n) => {
              const nc = n.tipo === "nota_credito";
              const anulada = n.estado === "anulada";
              return (
                <tr key={n.id} className={`border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] ${anulada ? "opacity-50" : ""}`}>
                  <td className="px-4 py-3 text-[12px] font-mono font-bold">
                    <span style={{ color: nc ? "var(--status-error)" : "var(--status-warning)" }}>{nc ? "NC" : "ND"}</span> {n.folio}
                  </td>
                  <td className="px-4 py-3 text-[12px] font-mono text-[var(--text-secondary)]">{formatFechaCL(n.fechaEmision)}</td>
                  <td className="px-4 py-3 text-[12px]">
                    F-{n.facturaReferenciaFolio}
                    <span className="block text-[10px] text-[var(--text-muted)]">{n.razonSocial}</span>
                  </td>
                  <td className="px-4 py-3 text-[11px] font-mono uppercase">{n.ambito}</td>
                  <td className="px-4 py-3 text-[12px] text-[var(--text-secondary)]">{n.motivo.replace(/_/g, " ")}</td>
                  <td className="px-4 py-3 text-[12px] font-mono font-bold text-right">{nc ? "−" : "+"}{fmt(n.montoTotal)}</td>
                  <td className="px-4 py-3 text-[10px] font-mono font-black uppercase">{n.estado}</td>
                  <td className="px-4 py-3 text-right">
                    {!anulada && (
                      <button onClick={() => anular(n)} className="text-[11px] font-bold text-[var(--status-error)] hover:underline">
                        Anular
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && notas.length === 0 && (
          <div className="p-10 text-center text-[13px] text-[var(--text-muted)]">Aún no hay notas registradas.</div>
        )}
      </div>

      <div className="flex gap-3 p-4 border border-[var(--border-default)] bg-[var(--bg-elevated)] text-[12px] text-[var(--text-secondary)]">
        <Info size={16} className="shrink-0 mt-0.5 text-[var(--status-info)]" />
        <p>
          Esta pantalla registra la nota en ObraPro y ajusta libros y saldos. La emisión electrónica de la nota ante el
          SII se hace con tu proveedor de DTE; aquí queda el respaldo interno con su factura de referencia.
        </p>
      </div>
    </div>
  );
}

export default function NotasPage() {
  return (
    <ModuleErrorBoundary>
      <div className="p-6 lg:p-8 max-w-[1400px] mx-auto w-full">
        <NotasModule />
      </div>
    </ModuleErrorBoundary>
  );
}
