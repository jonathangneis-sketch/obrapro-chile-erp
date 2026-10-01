"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { validarRUT } from "@/lib/security/rut";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import type { OrdenCompra } from "@/types/abastecimiento";
import { IVA_DIVISOR_BRUTO } from "@/lib/kernel/constants/tributario";
import type {
  FacturaFinanzas,
  FacturaInput,
} from "@/lib/repositories/FinanzasRepository";
import {
  Plus,
  Search,
  FileText,
  ArrowUpRight,
  ArrowDownLeft,
  AlertCircle,
  Receipt,
  Check,
  X,
} from "lucide-react";
import { esFechaVencida, fechaISOLocal, fechaISOLocalMasDias, formatFechaCL } from "@/lib/utils/fechaChile";

/**
 * La emisión electrónica de DTE no está implementada (ver `dteProvider.ts`).
 * Mientras tanto la opción se muestra deshabilitada en vez de simular un
 * documento tributario.
 */
const DTE_EMISION_DISPONIBLE = false as boolean;

// ── Estilos del design system (Tailwind) ──────────────────────────────────────

const inputClasses = "w-full px-4 py-3 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-all";
const labelClasses = "block mb-2 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider";

const btnPrimary = "flex items-center justify-center gap-2 px-6 py-3 bg-[var(--primary)] text-[var(--bg-surface)] rounded-full font-bold text-[13px] shadow-lg shadow-[var(--primary)]/20 hover:-translate-y-0.5 transition-all disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0";
const btnGhost = "flex items-center justify-center gap-2 px-6 py-3 rounded-full font-bold text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors border border-[var(--border-default)]";

// ── Componente principal ──────────────────────────────────────────────────────

export default function FacturacionPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<FacturaFinanzas[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emitirDteAutomatico, setEmitirDteAutomatico] = useState(false);
  const [rutReceptor, setRutReceptor] = useState("");
  const [ocId, setOcId] = useState("");
  const [ocsDisponibles, setOcsDisponibles] = useState<OrdenCompra[]>([]);

  const [formData, setFormData] = useState<Partial<FacturaFinanzas>>({
    numeroFactura: "",
    entidad: "",
    tipo: "Emitida (Venta)",
    monto: 0,
    fechaEmision: fechaISOLocal(),
    fechaVencimiento: fechaISOLocalMasDias(30),
    estado: "Pendiente",
  });

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }

    const fetchData = async () => {
      try {
        const docs = await finanzasApplicationService.listarFacturas(
          sesion.organizationId,
        );
        docs.sort(
          (a, b) =>
            new Date(a.fechaVencimiento).getTime() -
            new Date(b.fechaVencimiento).getTime(),
        );
        setItems(docs);
      } catch (error) {
        console.error("Error fetching facturas", error);
        toast.error(
          "No se pudieron cargar las facturas. Revisa tu conexión y recarga.",
        );
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user, sesion]);

  // OC a las que se puede asociar una factura de compra (3-way match).
  useEffect(() => {
    if (!showForm || formData.tipo !== "Recibida (Compra)" || !sesion?.organizationId) {
      return;
    }
    let cancelado = false;
    getOrdenesCompra(sesion.organizationId)
      .then((ocs) => {
        if (cancelado) return;
        setOcsDisponibles(
          ocs.filter((o) =>
            ["APROBADA", "ENVIADA", "RECEPCIONADA_PARCIAL", "RECEPCIONADA"].includes(o.estado),
          ),
        );
      })
      .catch((e: unknown) => console.error("Error cargando OCs", e));
    return () => {
      cancelado = true;
    };
  }, [showForm, formData.tipo, sesion?.organizationId]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === "monto" ? Number(value) : value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !sesion?.organizationId ||
      !formData.numeroFactura ||
      !formData.entidad ||
      !formData.tipo
    )
      return;

    setSaving(true);
    try {
      // Emisión opcional de DTE al SII. Todos los datos tributarios salen del
      // perfil real de la empresa y del formulario: NO se inventan emisor,
      // receptor ni folio (un DTE con datos de prueba es un documento falso).
      let xmlDteAsociado = undefined;
      let pdfUrlDte = undefined;
      let numeroFactura = formData.numeroFactura;

      if (emitirDteAutomatico && formData.tipo === "Emitida (Venta)") {
        const perfil = (await organizacionRepository.getPerfil(
          sesion.organizationId,
        )) as Record<string, unknown> | null;
        const str = (k: string) =>
          typeof perfil?.[k] === "string" ? (perfil[k] as string).trim() : "";
        const faltantes = (
          [
            ["rut", "RUT"],
            ["razonSocial", "razón social"],
            ["giro", "giro"],
            ["direccion", "dirección"],
            ["comuna", "comuna"],
          ] as const
        )
          .filter(([k]) => !str(k))
          .map(([, label]) => label);
        if (faltantes.length > 0) {
          throw new Error(
            `Completa el perfil de la empresa antes de emitir un DTE. Falta: ${faltantes.join(", ")} (Empresa → Perfil).`,
          );
        }
        if (!validarRUT(str("rut"))) {
          throw new Error("El RUT de la empresa en el perfil no es válido.");
        }
        if (!validarRUT(rutReceptor)) {
          throw new Error("El RUT del cliente (receptor) no es válido.");
        }
        const folioNumerico = Number(formData.numeroFactura);
        if (!Number.isInteger(folioNumerico) || folioNumerico < 1) {
          throw new Error(
            "Para emitir un DTE el folio debe ser un número entero positivo (el asignado por tu rango de folios CAF).",
          );
        }
        const montoTotal = formData.monto ?? 0;
        // `monto` del formulario es el TOTAL con IVA; las facturas (33) reciben
        // precioUnitario NETO. Enviar el total como neto emitía el DTE 19% más
        // caro que la factura registrada.
        const netoDte = Math.round(montoTotal / IVA_DIVISOR_BRUTO);

        const dtePayload = {
          tipo: 33, // Factura Electrónica
          folio: folioNumerico,
          fecha: formData.fechaEmision,
          emisor: {
            rut: str("rut"),
            razonSocial: str("razonSocial"),
            giro: str("giro"),
            direccion: str("direccion"),
            comuna: str("comuna"),
            ciudad: str("region") || str("comuna"),
          },
          receptor: {
            rut: rutReceptor.trim(),
            razonSocial: formData.entidad,
          },
          detalle: [
            {
              nombre: "Servicios prestados según avance",
              cantidad: 1,
              unidad: "GL",
              precioUnitario: netoDte,
            },
          ],
        };

        const token = await user?.getIdToken();
        const dteRes = await fetch("/api/integraciones/sii-dte", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(dtePayload),
        });

        if (!dteRes.ok) {
          // Se muestra el motivo real que devuelve el servidor (folio, RUT,
          // proveedor sin configurar…) en vez de atribuirlo siempre al SII.
          const detalle = (await dteRes.json().catch(() => null)) as { error?: string } | null;
          throw new Error(
            detalle?.error
              ? `No se pudo emitir el DTE: ${detalle.error}`
              : "No se pudo emitir el DTE. No se registró la factura.",
          );
        }

        const dteData = await dteRes.json();
        xmlDteAsociado = dteData.xmlTimbrado;
        pdfUrlDte = dteData.pdfUrl;
        numeroFactura = String(dteData.folio);
      }

      const nueva = await finanzasApplicationService.crearFacturaValidada(
        {
          numeroFactura: numeroFactura!,
          entidad: formData.entidad!,
          tipo: formData.tipo!,
          monto: formData.monto ?? 0,
          fechaEmision: formData.fechaEmision ?? fechaISOLocal(),
          fechaVencimiento: formData.fechaVencimiento ?? fechaISOLocalMasDias(30),
          estado: (formData.estado as FacturaFinanzas["estado"]) ?? "Pendiente",
          ...(formData.tipo === "Recibida (Compra)" && ocId
            ? {
                ocId,
                ocNumero: ocsDisponibles.find((o) => o.id === ocId)?.numero,
              }
            : {}),
          // metadata extra inyectada si se generó DTE
          ...(xmlDteAsociado ? { archivoURL: pdfUrlDte || `data:text/xml;charset=utf-8,${encodeURIComponent(xmlDteAsociado)}` } : {})
        },
        sesion.organizationId,
      );
      setItems((prev) => [nueva, ...prev]);
      setShowForm(false);
      setFormData({
        numeroFactura: "",
        entidad: "",
        tipo: "Emitida (Venta)",
        monto: 0,
        fechaEmision: fechaISOLocal(),
        fechaVencimiento: fechaISOLocalMasDias(30),
        estado: "Pendiente",
      });
      setEmitirDteAutomatico(false);
      setRutReceptor("");
      setOcId("");
      
      toast.success(
        emitirDteAutomatico
          ? "DTE emitido y factura registrada."
          : `Factura ${nueva.numeroFactura} registrada.`,
      );
    } catch (error) {
      // El service valida número, monto > 0 y coherencia de fechas antes de
      // escribir, así que su mensaje es accionable para el usuario — se muestra
      // tal cual en vez de un texto genérico.
      toast.error(
        error instanceof Error
          ? error.message
          : "No se pudo guardar la factura. No se registró nada — revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const updateEstado = async (
    factura: FacturaFinanzas,
    nuevoEstado: "Pagada" | "Anulada",
  ) => {
    if (!sesion?.organizationId) return;
    try {
      await finanzasApplicationService.actualizarEstadoFactura(
        factura,
        nuevoEstado,
      );
      setItems((prev) =>
        prev.map((it) =>
          it.id === factura.id ? { ...it, estado: nuevoEstado } : it,
        ),
      );
      toast.success(`Factura marcada como ${nuevoEstado}.`);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `No se pudo marcar la factura como ${nuevoEstado}. El estado no cambió — vuelve a intentarlo.`,
      );
    }
  };

  const filteredItems = items.filter(
    (it) =>
      it.numeroFactura.toLowerCase().includes(search.toLowerCase()) ||
      it.entidad.toLowerCase().includes(search.toLowerCase()),
  );

  const formatCLP = (val: number) =>
    val.toLocaleString("es-CL", {
      style: "currency",
      currency: "CLP",
      maximumFractionDigits: 0,
    });

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen p-10 bg-transparent">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin" />
          <p className="text-[14px] text-[var(--text-muted)] font-medium">Cargando DTEs y facturación...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 md:p-10 lg:p-12 min-h-screen flex flex-col gap-8 bg-transparent">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 flex items-center justify-center">
              <Receipt size={20} className="text-[var(--primary)]" />
            </div>
            <h1 className="font-sora text-3xl font-black text-[var(--text-primary)] tracking-tight m-0">
              Facturación (DTEs)
            </h1>
          </div>
          {/*
            TEXTO CORREGIDO 07-ago-2026: decía "...emitidas (Por Cobrar) y
            recibidas (Por Pagar) del SII". Ninguna factura proviene del SII:
            todas se ingresan a mano en esta misma pantalla. No existe descarga
            del Registro de Compras y Ventas ni conexión con el Servicio.
          */}
          <p className="text-[14px] text-[var(--text-secondary)] font-medium max-w-xl mb-4 mt-0">
            Registro manual de facturas emitidas (Por Cobrar) y recibidas (Por Pagar).
            Sin conexión con el SII — los documentos se ingresan a mano.
          </p>

          <div className="relative w-full sm:w-[320px]">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Buscar folio o entidad..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${inputClasses} pl-11`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setShowForm(!showForm)}
            className={`${btnPrimary} shrink-0`}
          >
            <Plus size={16} /> Registrar DTE Manual
          </button>
        </div>
      </div>

      {/* Formulario */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)]/40 rounded-none p-8 shadow-2xl shadow-[color:color-mix(in_srgb,var(--ink)_5%,transparent)] relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[var(--primary)] to-[var(--accent)]" />
            
            <button
              onClick={() => setShowForm(false)}
              className="absolute top-6 right-6 p-2 rounded-full hover:bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X size={20} />
            </button>

            <h2 className="text-xl font-bold text-[var(--text-primary)] mb-8">
              Nuevo Registro Contable
            </h2>

            <form onSubmit={handleSave}>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                <div>
                  <label className={labelClasses}>Folio (Nº Factura)</label>
                  <input
                    type="text"
                    name="numeroFactura"
                    value={formData.numeroFactura}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClasses}>Cliente / Proveedor</label>
                  <input
                    type="text"
                    name="entidad"
                    value={formData.entidad}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Tipo de Factura</label>
                  <select
                    name="tipo"
                    value={formData.tipo}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  >
                    <option value="Emitida (Venta)">Emitida (Venta / Por Cobrar)</option>
                    <option value="Recibida (Compra)">Recibida (Compra / Por Pagar)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div>
                  <label className={labelClasses}>Fecha Emisión</label>
                  <input
                    type="date"
                    name="fechaEmision"
                    value={formData.fechaEmision}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Fecha Vencimiento</label>
                  <input
                    type="date"
                    name="fechaVencimiento"
                    value={formData.fechaVencimiento}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label className={labelClasses}>Monto Total (CLP)</label>
                  <input
                    type="number"
                    name="monto"
                    value={formData.monto}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                    min="1"
                  />
                </div>
                <div>
                  <label className={labelClasses}>Estado</label>
                  <select
                    name="estado"
                    value={formData.estado}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  >
                    <option value="Pendiente">Pendiente de Pago</option>
                    <option value="Pagada">Pagada Totalmente</option>
                  </select>
                </div>
              </div>

              {formData.tipo === "Recibida (Compra)" && (
                <div className="mb-8 max-w-xl">
                  <label className={labelClasses}>Orden de Compra asociada (opcional)</label>
                  <select
                    value={ocId}
                    onChange={(e) => setOcId(e.target.value)}
                    className={inputClasses}
                  >
                    <option value="">Sin OC (servicio, subcontrato, flete…)</option>
                    {ocsDisponibles.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.numero} · {o.proveedorNombre} · {formatCLP(o.total)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    Al asociarla se valida la factura contra lo pedido y lo recibido en bodega, y
                    reemplaza la cuenta por pagar provisoria generada por la recepción.
                  </p>
                </div>
              )}

              {emitirDteAutomatico && formData.tipo === "Emitida (Venta)" && (
                <div className="mb-8 max-w-sm">
                  <label className={labelClasses}>RUT del cliente (receptor del DTE)</label>
                  <input
                    type="text"
                    value={rutReceptor}
                    onChange={(e) => setRutReceptor(e.target.value)}
                    placeholder="12.345.678-5"
                    className={inputClasses}
                    required
                  />
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    Se valida el dígito verificador. Los datos del emisor salen del perfil de la empresa.
                  </p>
                </div>
              )}

              <div className="flex flex-col md:flex-row justify-between items-center gap-4 pt-6 border-t border-[var(--border-subtle)]">
                {formData.tipo === "Emitida (Venta)" ? (
                  <label
                    className={`flex items-center gap-3 p-3 rounded-xl border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)] bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)] transition-colors ${
                      DTE_EMISION_DISPONIBLE ? "cursor-pointer hover:bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)]" : "opacity-70 cursor-not-allowed"
                    }`}
                  >
                    <div className="relative flex items-center">
                      <input
                        type="checkbox"
                        checked={emitirDteAutomatico}
                        disabled={!DTE_EMISION_DISPONIBLE}
                        onChange={(e) => setEmitirDteAutomatico(e.target.checked)}
                        className="peer sr-only"
                      />
                      <div className="w-5 h-5 rounded-none border-2 border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] peer-checked:bg-[var(--status-info)] peer-checked:border-[var(--status-info)] flex items-center justify-center transition-all">
                        <Check size={14} className="text-[var(--bg-surface)] opacity-0 peer-checked:opacity-100 scale-50 peer-checked:scale-100 transition-all duration-300" />
                      </div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-bold text-[var(--status-info)] ">
                        Emitir DTE Automáticamente
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {DTE_EMISION_DISPONIBLE
                          ? "Se generará y enviará el XML timbrado al SII."
                          : "No disponible: aún no hay proveedor DTE conectado. Emite el documento con tu proveedor y regístralo aquí."}
                      </span>
                    </div>
                  </label>
                ) : <div />}

                <div className="flex justify-end gap-4">
                  <button
                    type="button"
                  onClick={() => setShowForm(false)}
                  className={btnGhost}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={btnPrimary}
                >
                  {saving ? (
                    "Registrando..."
                  ) : (
                    <>
                      <Check size={16} /> Guardar Factura
                    </>
                  )}
                </button>
              </div>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Listado */}
      {items.length === 0 && !showForm ? (
        <div className="p-16 text-center bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] rounded-none">
          <FileText size={40} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" />
          <p className="text-[14px] font-medium text-[var(--text-muted)] uppercase tracking-wider m-0">
            No hay facturas en el sistema contable.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <div className="bg-[var(--bg-surface)] rounded-none border border-[var(--border-subtle)] shadow-sm overflow-hidden flex-1">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                    {[
                      "Folio",
                      "Entidad (Cliente/Prov.)",
                      "Tipo",
                      "Vencimiento",
                      "Monto",
                      "Estado",
                      "Acción",
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-6 py-4 text-left text-[10px] font-black text-[var(--text-muted)] uppercase tracking-[0.1em]"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const vencida =
                      item.estado === "Pendiente" &&
                      esFechaVencida(item.fechaVencimiento);
                    return (
                      <motion.tr
                        key={item.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className={`
                          border-b border-[var(--border-subtle)] last:border-0 transition-colors
                          ${vencida ? "bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]" : "hover:bg-[var(--bg-elevated)]"}
                          ${item.estado === "Anulada" ? "opacity-50" : ""}
                        `}
                      >
                        <td className="px-6 py-4 text-[13px] font-mono font-bold text-[var(--text-primary)]">
                          F-{item.numeroFactura}
                        </td>
                        <td className="px-6 py-4 text-[13px] font-bold text-[var(--text-primary)]">
                          {item.entidad}
                        </td>
                        <td className="px-6 py-4">
                          {item.tipo.includes("Emitida") ? (
                            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--status-success)]">
                              <ArrowUpRight size={14} /> Emitida (Por Cobrar)
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--status-error)]">
                              <ArrowDownLeft size={14} /> Recibida (Por Pagar)
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`
                            flex items-center gap-1.5 text-[12px] font-medium
                            ${vencida ? "text-[var(--status-error)] font-bold" : "text-[var(--text-secondary)]"}
                          `}>
                            {vencida && <AlertCircle size={14} />}
                            {formatFechaCL(item.fechaVencimiento)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-[13px] font-bold text-[var(--text-primary)] block">
                            {formatCLP(item.monto)}
                          </span>
                          {item.archivoURL && (
                            <a
                              href={item.archivoURL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 flex items-center gap-1 text-[11px] text-[var(--status-info)] font-bold hover:underline bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] px-2 py-0.5 rounded-full w-fit"
                            >
                              <FileText size={12} /> DTE SII Generado
                            </a>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {item.estado === "Pendiente" && (
                            <span className="px-2.5 py-1 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] rounded-md text-[10px] font-bold uppercase tracking-wider">
                              Pendiente
                            </span>
                          )}
                          {item.estado === "Pagada" && (
                            <span className="px-2.5 py-1 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] rounded-md text-[10px] font-bold uppercase tracking-wider">
                              Pagada
                            </span>
                          )}
                          {item.estado === "Anulada" && (
                            <span className="px-2.5 py-1 bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)] rounded-md text-[10px] font-bold uppercase tracking-wider">
                              Anulada
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {item.estado === "Pendiente" ? (
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => updateEstado(item, "Pagada")}
                                className="px-3 py-1.5 border-2 border-[var(--status-success)] text-[var(--status-success)] hover:bg-[var(--status-success)] hover:text-[var(--bg-surface)] rounded-lg text-[11px] font-bold transition-colors"
                              >
                                {item.tipo.toLowerCase().startsWith("emitida") ? "Cobrada" : "Pagada"}
                              </button>
                              <button
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      `¿Anular la factura F-${item.numeroFactura}? Es irreversible: una factura anulada no puede volver a Pendiente ni a Pagada.`,
                                    )
                                  ) {
                                    void updateEstado(item, "Anulada");
                                  }
                                }}
                                className="px-3 py-1.5 border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--status-error)] hover:text-[var(--status-error)] rounded-lg text-[11px] font-bold transition-colors"
                              >
                                Anular
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                              Cerrada
                            </span>
                          )}
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </div>
  );
}
