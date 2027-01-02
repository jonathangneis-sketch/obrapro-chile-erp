"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileMinus2,
  Plus,
  X,
  Loader2,
  Info,
  RefreshCw,
  FileText,
} from "lucide-react";
import { ModuleErrorBoundary } from "@/components/ui/ModuleErrorBoundary";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { useAuth } from "@/contexts/AuthContext";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import type {
  NotaDTE,
  TipoNotaDTE,
  MotivoNotaCredito,
  MotivoNotaDebito,
} from "@/types/finanzas";
import { montosNota, netoAnulacionTotal } from "@/lib/domain/finanzas/notasAjuste";
import { validarRUT } from "@/lib/security/rut";
import { fechaISOLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import {
  abrirPdfDTE,
  consultarEstadoDTEApi,
  consultarProveedorDTE,
  emitirDTE,
  ETIQUETA_ESTADO_DTE,
  type ErrorDTEApi,
} from "@/lib/services/sii/dteCliente";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";

const fmt = (n: number) => formatCLPCanonical(n);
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
  "w-full min-w-0 px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)]";
const label =
  "block mb-2 text-caption font-mono font-black uppercase tracking-widest text-[var(--text-muted)]";

function NotasModule() {
  const { user, sesion, loading: authLoading, isAnonymous } = useAuth();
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
  // Emisión electrónica (proveedor externo). El flag se deriva de la configuración
  // de la organización; no es una constante.
  const [dteDisponible, setDteDisponible] = useState(false);
  const [emitirElectronica, setEmitirElectronica] = useState(false);
  const [dteOcupado, setDteOcupado] = useState<string | null>(null);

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

  useEffect(() => {
    if (authLoading || !organizationId || isAnonymous || !user) return;
    let cancelado = false;
    void user
      .getIdToken()
      .then(consultarProveedorDTE)
      .then((e) => !cancelado && setDteDisponible(e.configurado))
      .catch(() => !cancelado && setDteDisponible(false));
    return () => {
      cancelado = true;
    };
  }, [authLoading, organizationId, isAnonymous, user]);

  const factura = useMemo(
    () => facturas.find((f) => f.id === facturaId),
    [facturas, facturaId],
  );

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

  // La nota electrónica solo se emite sobre una factura de VENTA emitida desde ObraPro
  // (con folio y receptor del DTE) y afecta: la exenta requiere ajustar el libro (ver informe).
  const motivoNoElectronica = !factura
    ? null
    : !factura.tipo.startsWith("Emitida")
      ? "Las notas sobre facturas de compra las emite tu proveedor."
      : !factura.folioDTE ||
          (factura.estadoDTE !== "pendiente" &&
            factura.estadoDTE !== "aceptado")
        ? "La factura de origen no fue emitida electrónicamente desde ObraPro."
        : factura.tipoDTE === 34
          ? "Notas electrónicas sobre facturas exentas: aún no soportadas."
          : null;
  const puedeElectronica =
    dteDisponible && !!factura && motivoNoElectronica === null;
  const emitiendo = emitirElectronica && puedeElectronica;

  // Factura exenta (DTE 34): la nota corrige un monto exento, sin IVA.
  const exenta = factura?.tipoDTE === 34;
  const { iva, total } = montosNota(neto, exenta);

  const cambiarTipo = (t: TipoNotaDTE) => {
    setTipo(t);
    setMotivo(t === "nota_credito" ? "anulacion_total" : "diferencia_precio");
  };

  // Una anulación total acredita el monto vigente completo: se precarga el neto.
  useEffect(() => {
    if (
      tipo === "nota_credito" &&
      motivo === "anulacion_total" &&
      vigente !== null
    ) {
      setNeto(netoAnulacionTotal(vigente, exenta));
    }
  }, [tipo, motivo, vigente, exenta]);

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
          // Con emisión electrónica el folio lo asigna el proveedor: se registra uno provisorio y se reemplaza.
          folio: emitiendo
            ? `PEND-${Date.now().toString(36).toUpperCase()}`
            : folio,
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
      if (!emitiendo) {
        toast.success(
          `${tipo === "nota_credito" ? "Nota de crédito" : "Nota de débito"} ${creada.folio} registrada.`,
        );
      } else {
        await emitirNotaCreada(creada);
      }
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(err, "No se pudo registrar la nota."),
      );
    } finally {
      setSaving(false);
    }
  };

  /** Emite la nota recién registrada. Rechazo definitivo → se anula (no cuenta en saldos ni libros); resultado incierto → se conserva para reintentar sin duplicar. */
  const emitirNotaCreada = async (nota: NotaDTE) => {
    setDteOcupado(nota.id);
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
      const r = await emitirDTE(token, { documento: "nota", notaId: nota.id });
      toast.success(
        `Nota electrónica ${r.folio} emitida (estado: ${ETIQUETA_ESTADO_DTE[r.estado]}).`,
      );
    } catch (err) {
      const e = err as ErrorDTEApi;
      if (e.resultadoIncierto) {
        toast.error(
          `${mensajeErrorUsuario(e, "No se pudo emitir la nota.")} La nota quedó registrada como "Emitiendo": usa "Reintentar emisión".`,
        );
      } else {
        await finanzasApplicationService
          .anularNotaDTE(nota.id)
          .catch(() => undefined);
        toast.error(
          `${mensajeErrorUsuario(e, "No se pudo emitir la nota.")} La nota se anuló (no se emitió ningún documento).`,
        );
      }
    } finally {
      setDteOcupado(null);
      await cargar();
    }
  };

  const actualizarEstado = async (n: NotaDTE) => {
    setDteOcupado(n.id);
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
      const r = await consultarEstadoDTEApi(token, "nota", n.id);
      setNotas((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, estadoDTE: r.estado } : x)),
      );
      toast.success(`Estado del DTE: ${ETIQUETA_ESTADO_DTE[r.estado]}.`);
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(err, "No se pudo consultar el estado."),
      );
    } finally {
      setDteOcupado(null);
    }
  };

  const verPdf = async (n: NotaDTE) => {
    try {
      const token = await user?.getIdToken();
      if (!token || !n.urlPdfDTE) throw new Error("Este documento no tiene PDF asociado.");
      await abrirPdfDTE(token, n.urlPdfDTE);
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(err, "No se pudo abrir el PDF."),
      );
    }
  };

  const [notaAAnular, setNotaAAnular] = useState<NotaDTE | null>(null);
  const [anulandoNota, setAnulandoNota] = useState(false);

  const confirmarAnulacion = async () => {
    if (!notaAAnular) return;
    setAnulandoNota(true);
    try {
      await finanzasApplicationService.anularNotaDTE(notaAAnular.id);
      setNotas((prev) =>
        prev.map((x) => (x.id === notaAAnular.id ? { ...x, estado: "anulada" } : x)),
      );
      toast.success(`Nota ${notaAAnular.folio} anulada.`);
      setNotaAAnular(null);
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(err, "No se pudo anular la nota."),
      );
    } finally {
      setAnulandoNota(false);
    }
  };

  const motivos = tipo === "nota_credito" ? MOTIVOS_NC : MOTIVOS_ND;

  return (
    <div className="space-y-6 text-[var(--text-primary)]">

      <EncabezadoPagina
        seccion="Finanzas"
        icono={FileMinus2}
        titulo="Notas de crédito y débito"
        descripcion="Correcciones a facturas ya emitidas o recibidas. Cada nota referencia su factura de origen, ajusta el monto vigente y se refleja en el libro correspondiente."
        acciones={
          <B2BButton
            onClick={() => setShowForm((v) => !v)}
            className="flex self-start shrink-0"
          >
            {showForm ? <X size={14} /> : <Plus size={14} />}{" "}
            {showForm ? "Cerrar" : "Nueva nota"}
          </B2BButton>
        }
      />

      <AnimatePresence>
        {showForm && (
          <motion.form
            onSubmit={guardar}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden bg-[var(--bg-surface)] border border-[var(--border-default)]"
          >
            <div className="p-4 @md:p-6 grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6">
              <div>
                <label htmlFor="notas-tipo" className={label}>Tipo</label>
                <select id="notas-tipo"
                  className={input}
                  value={tipo}
                  onChange={(e) => cambiarTipo(e.target.value as TipoNotaDTE)}
                >
                  <option value="nota_credito">Nota de crédito (DTE 61)</option>
                  <option value="nota_debito">Nota de débito (DTE 56)</option>
                </select>
              </div>
              <div className="@xl:col-span-2">
                <label htmlFor="notas-factura-de-origen" className={label}>Factura de origen</label>
                <select id="notas-factura-de-origen"
                  className={input}
                  value={facturaId}
                  onChange={(e) => setFacturaId(e.target.value)}
                  required
                >
                  <option value="">Selecciona la factura que corriges…</option>
                  {facturas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {(f.tipo ?? "").startsWith("Emitida") ? "Venta" : "Compra"} · F-
                      {f.numeroFactura} · {f.entidad} · {fmt(f.monto)}
                    </option>
                  ))}
                </select>
                {factura && vigente !== null && (
                  <p className="mt-2 text-caption font-mono text-[var(--text-muted)] tabular-nums">
                    Monto vigente (original ± notas):{" "}
                    <strong className="text-[var(--text-primary)]">
                      {fmt(vigente)}
                    </strong>
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="notas-motivo" className={label}>Motivo</label>
                <select id="notas-motivo"
                  className={input}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                >
                  {motivos.map((m) => (
                    <option key={m.v} value={m.v}>
                      {m.l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="notas-folio-de-la-nota" className={label}>Folio de la nota</label>
                <input id="notas-folio-de-la-nota"
                  className={input}
                  value={emitiendo ? "" : folio}
                  onChange={(e) => setFolio(e.target.value)}
                  placeholder={emitiendo ? "Lo asigna el proveedor" : undefined}
                  disabled={emitiendo}
                  required={!emitiendo}
                />
              </div>
              <div>
                <label htmlFor="notas-fecha-de-emision" className={label}>Fecha de emisión</label>
                <input id="notas-fecha-de-emision"
                  type="date"
                  className={input}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor="notas-monto-neto-clp" className={label}>Monto neto (CLP)</label>
                <input id="notas-monto-neto-clp"
                  type="number"
                  min={1}
                  className={input}
                  value={neto}
                  onChange={(e) => setNeto(Number(e.target.value))}
                  required
                />
              </div>
              <div className="flex flex-col justify-end text-caption font-mono text-[var(--text-secondary)]">
                <span className="whitespace-nowrap tabular-nums">
                  {exenta ? "IVA (factura exenta)" : "IVA 19%"}: {fmt(iva)}
                </span>
                <span className="font-black text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                  Total: {fmt(total)}
                </span>
              </div>
              <div>
                <label htmlFor="notas-rut-contraparte-opcional" className={label}>RUT contraparte (opcional)</label>
                <input id="notas-rut-contraparte-opcional"
                  className={input}
                  value={rut}
                  onChange={(e) => setRut(e.target.value)}
                  placeholder="12.345.678-5"
                />
              </div>
              {dteDisponible && (
                <div className="@xl:col-span-2 @4xl:col-span-3">
                  <label
                    className={`flex items-center gap-2 text-caption ${puedeElectronica ? "cursor-pointer" : "opacity-60 cursor-not-allowed"}`}
                  >
                    <input
                      type="checkbox"
                      checked={emitiendo}
                      disabled={!puedeElectronica}
                      onChange={(e) => setEmitirElectronica(e.target.checked)}
                    />
                    <span className="font-bold">
                      Emitir nota electrónica al SII (proveedor certificado)
                    </span>
                  </label>
                  <p className="mt-2 text-caption text-[var(--text-muted)]">
                    {!factura
                      ? "Selecciona la factura de origen."
                      : (motivoNoElectronica ??
                        "El folio lo asigna el proveedor; la fecha de emisión será la de hoy.")}
                  </p>
                </div>
              )}
              <div className="@xl:col-span-2 @4xl:col-span-3">
                <label htmlFor="notas-glosa-obligatoria" className={label}>Glosa (obligatoria)</label>
                <input id="notas-glosa-obligatoria"
                  className={input}
                  value={glosa}
                  onChange={(e) => setGlosa(e.target.value)}
                  placeholder="Ej: Devolución de 20 sacos por error de despacho"
                  required
                />
              </div>
            </div>
            <div className="px-4 @md:px-6 py-4 border-t border-[var(--border-subtle)] flex flex-wrap justify-end gap-2">
              <B2BButton
                type="submit"
                disabled={saving || !facturaId}
                className="flex"
              >
                {saving && <Loader2 size={14} className="animate-spin" />}{" "}
                {emitiendo ? "Registrar y emitir nota" : "Registrar nota"}
              </B2BButton>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      <B2BPanel className="overflow-x-auto">
        <table className="w-full text-left min-w-[860px]">
          <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-default)]">
            <tr>
              {[
                "Nota",
                "Fecha",
                "Factura origen",
                "Libro",
                "Motivo",
                "Total",
                "Estado",
                "",
              ].map((h, i) => (
                <th
                  key={h + i}
                  className={`px-4 py-4 text-caption font-mono font-black uppercase tracking-widest text-[var(--text-muted)] whitespace-nowrap ${h === "Total" ? "text-right" : ""}`}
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
                  colSpan={8}
                  className="px-4 py-10 text-center text-[var(--text-muted)]"
                >
                  <Loader2
                    size={18}
                    className="animate-spin inline-block mr-2"
                  />{" "}
                  Cargando notas...
                </td>
              </tr>
            )}
            {!loading &&
              notas.map((n) => {
                const nc = n.tipo === "nota_credito";
                const anulada = n.estado === "anulada";
                return (
                  <tr
                    key={n.id}
                    className={`border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] ${anulada ? "opacity-50" : ""}`}
                  >
                    <td className="px-4 py-4 text-caption font-mono font-bold">
                      <span
                        style={{
                          color: nc
                            ? "var(--status-error)"
                            : "var(--status-warning)",
                        }}
                      >
                        {nc ? "NC" : "ND"}
                      </span>{" "}
                      {n.estadoDTE === "emitiendo" || n.estadoDTE === "error"
                        ? "Sin folio"
                        : n.folio}
                      {n.estadoDTE && (
                        <span className="mt-2 flex flex-wrap items-center gap-2 font-sans">
                          <span
                            title={n.dteError ?? undefined}
                            className="text-caption font-black uppercase tracking-wider"
                            style={{
                              color:
                                n.estadoDTE === "aceptado"
                                  ? "var(--status-success)"
                                  : n.estadoDTE === "rechazado" ||
                                      n.estadoDTE === "error"
                                    ? "var(--status-error)"
                                    : "var(--status-warning)",
                            }}
                          >
                            DTE {n.tipoDTE ?? ""} ·{" "}
                            {ETIQUETA_ESTADO_DTE[n.estadoDTE]}
                            {n.ambienteDTE === "sandbox" ? " · PRUEBA" : ""}
                          </span>
                          {n.urlPdfDTE && n.folioDTE && (
                            <button
                              type="button"
                              onClick={() => void verPdf(n)}
                              className="flex items-center gap-2 text-caption font-bold text-[var(--status-info)] hover:underline"
                            >
                              <FileText size={11} /> PDF
                            </button>
                          )}
                          {n.estadoDTE === "pendiente" && (
                            <button
                              type="button"
                              disabled={dteOcupado === n.id}
                              onClick={() => void actualizarEstado(n)}
                              className="flex items-center gap-2 text-caption font-bold text-[var(--text-secondary)] hover:underline disabled:opacity-50"
                            >
                              <RefreshCw size={10} /> Actualizar estado
                            </button>
                          )}
                          {(n.estadoDTE === "emitiendo" ||
                            n.estadoDTE === "error") &&
                            !anulada && (
                              <button
                                type="button"
                                disabled={dteOcupado === n.id}
                                onClick={() => void emitirNotaCreada(n)}
                                className="flex items-center gap-2 text-caption font-bold text-[var(--status-warning)] hover:underline disabled:opacity-50"
                              >
                                <RefreshCw size={10} /> Reintentar emisión
                              </button>
                            )}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono text-[var(--text-secondary)] whitespace-nowrap tabular-nums">
                      {formatFechaCL(n.fechaEmision)}
                    </td>
                    <td className="px-4 py-4 text-caption whitespace-nowrap">
                      F-{n.facturaReferenciaFolio}
                      <span className="block text-caption text-[var(--text-muted)]">
                        {n.razonSocial}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-caption font-mono uppercase">
                      {n.ambito}
                    </td>
                    <td className="px-4 py-4 text-caption text-[var(--text-secondary)]">
                      {n.motivo.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono font-bold text-right whitespace-nowrap tabular-nums">
                      {nc ? "−" : "+"}
                      {fmt(n.montoTotal)}
                    </td>
                    <td className="px-4 py-4 text-caption font-mono font-black uppercase">
                      {n.estado}
                    </td>
                    <td className="px-4 py-4 text-right">
                      {!anulada && (
                        <button
                          type="button"
                          onClick={() => setNotaAAnular(n)}
                          className="text-caption font-bold text-[var(--status-error)] hover:underline"
                        >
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
          <div className="p-10 text-center text-caption text-[var(--text-muted)]">
            Aún no hay notas registradas.
          </div>
        )}
      </B2BPanel>

      <div className="flex gap-4 p-4 border border-[var(--border-default)] bg-[var(--bg-elevated)] text-caption text-[var(--text-secondary)]">
        <Info size={16} className="shrink-0 mt-2 text-[var(--status-info)]" />
        <p className="min-w-0">
          {dteDisponible
            ? "Esta pantalla registra la nota en ObraPro y ajusta libros y saldos. Si la factura de origen fue emitida desde ObraPro puedes emitir la nota electrónica con tu proveedor certificado; en los demás casos emítela con tu proveedor y regístrala aquí con su folio."
            : "Esta pantalla registra la nota en ObraPro y ajusta libros y saldos. La emisión electrónica de la nota ante el SII se hace con tu proveedor de DTE (o conéctalo en Configuración → Integraciones); aquí queda el respaldo interno con su factura de referencia."}
        </p>
      </div>

      <B2BConfirmModal
        abierto={notaAAnular !== null}
        onCerrar={() => setNotaAAnular(null)}
        onConfirmar={confirmarAnulacion}
        titulo="Anular nota"
        mensaje={
          notaAAnular
            ? notaAAnular.folioDTE
              ? `¿Anular la nota ${notaAAnular.folio} SOLO en ObraPro? Es irreversible. OJO: el DTE ya está emitido ante el SII y NO se anula con este botón (para dejarlo sin efecto hay que emitir otra nota).`
              : `¿Anular la nota ${notaAAnular.folio}? Es irreversible: el monto vuelve a contar en el saldo de la factura.`
            : ""
        }
        textoConfirmar="Anular nota"
        cargando={anulandoNota}
      />
    </div>
  );
}

export default function NotasPage() {
  return (
    <ModuleErrorBoundary>
      <div className="p-4 @md:p-6 @3xl:p-8 max-w-[1400px] mx-auto w-full">
        <NotasModule />
      </div>
    </ModuleErrorBoundary>
  );
}
