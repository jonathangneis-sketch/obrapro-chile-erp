"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import { validarRUT } from "@/lib/security/rut";
import {
  abrirPdfDTE,
  consultarEstadoDTEApi,
  consultarProveedorDTE,
  emitirDTE,
  ETIQUETA_ESTADO_DTE,
  type ErrorDTEApi,
} from "@/lib/services/sii/dteCliente";
import { getOrdenesCompra } from "@/lib/repositories/abastecimientoRepository";
import type { OrdenCompra } from "@/types/abastecimiento";
import type {
  FacturaFinanzas,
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
  RefreshCw,
} from "lucide-react";
import {
  esFechaVencida,
  fechaISOLocal,
  fechaISOLocalMasDias,
  formatFechaCL,
} from "@/lib/utils/fechaChile";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BButton, B2BConfirmModal } from "@/components/b2b";
import { ROLES_EMISION_DTE } from "@/lib/domain/rbac/permissions";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";
import { B2BPanel } from "@/components/b2b/B2BPanel";

/**
 * La emisión electrónica de DTE se hace vía un PROVEEDOR EXTERNO certificado
 * (ver `dteProvider.ts`). La opción solo se habilita si la organización lo
 * configuró en Configuración → Integraciones: el flag se DERIVA del servidor
 * (`consultarProveedorDTE`), no es una constante.
 */

// ── Estilos del design system (Tailwind) ──────────────────────────────────────

const inputClasses =
  "w-full min-w-0 px-4 py-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors";
const labelClasses =
  "block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider";

const btnPrimary =
  "flex items-center justify-center gap-2 px-6 py-4 bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold text-caption transition-colors disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0";
const btnGhost =
  "flex items-center justify-center gap-2 px-6 py-4 rounded-full font-bold text-caption text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors border border-[var(--border-default)]";

// ── Componente principal ──────────────────────────────────────────────────────

export default function FacturacionPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<FacturaFinanzas[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [emitirDteAutomatico, setEmitirDteAutomatico] = useState(false);
  const [proveedorDte, setProveedorDte] = useState(false);
  // El servidor solo deja emitir a estos roles: a los demás no se les ofrece el botón.
  const rolEmiteDte = !!sesion?.rolAplicacion && ROLES_EMISION_DTE.includes(sesion.rolAplicacion);
  const dteDisponible = proveedorDte && rolEmiteDte;
  const [dteAmbiente, setDteAmbiente] = useState<
    "sandbox" | "produccion" | undefined
  >();
  const [dteAfecta, setDteAfecta] = useState(true);
  const [dteDescripcion, setDteDescripcion] = useState("");
  const [receptor, setReceptor] = useState({
    giro: "",
    direccion: "",
    comuna: "",
    email: "",
  });
  const [dteOcupado, setDteOcupado] = useState<string | null>(null);
  const [facturaAAnular, setFacturaAAnular] = useState<FacturaFinanzas | null>(null);
  const [anulandoFactura, setAnulandoFactura] = useState(false);
  // Clave de idempotencia de ESTA emisión: se conserva si el resultado fue incierto
  // (timeout) para que el reintento no emita un segundo documento.
  const claveDteRef = useRef("");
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

  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? orgId : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  const cargarFacturas = useCallback(async () => {
    if (!orgId) return;
    const docs = await finanzasApplicationService.listarFacturas(orgId);
    docs.sort(
      (a, b) =>
        new Date(a.fechaVencimiento).getTime() -
        new Date(b.fechaVencimiento).getTime(),
    );
    setItems(docs);
  }, [orgId]);

  useEffect(() => {
    if (!claveCarga) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        await cargarFacturas();
      } catch (error) {
        console.error("Error fetching facturas", error);
        if (!cancelado) {
          toast.error(
            "No se pudieron cargar las facturas. Revisa tu conexión y recarga.",
          );
        }
      } finally {
        if (!cancelado) setCargadoPara(claveCarga);
      }
    };
    void fetchData();

    // Flag derivado: ¿hay proveedor de facturación configurado para esta organización?
    void (async () => {
      try {
        const token = await user?.getIdToken();
        if (!token || cancelado) return;
        const est = await consultarProveedorDTE(token);
        if (!cancelado) {
          setProveedorDte(est.configurado);
          setDteAmbiente(est.ambiente);
        }
      } catch {
        if (!cancelado) setProveedorDte(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [user, claveCarga, cargarFacturas]);

  // OC a las que se puede asociar una factura de compra (3-way match).
  useEffect(() => {
    if (
      !showForm ||
      formData.tipo !== "Recibida (Compra)" ||
      !sesion?.organizationId
    ) {
      return;
    }
    let cancelado = false;
    getOrdenesCompra(sesion.organizationId)
      .then((ocs) => {
        if (cancelado) return;
        setOcsDisponibles(
          ocs.filter((o) =>
            [
              "APROBADA",
              "ENVIADA",
              "RECEPCIONADA_PARCIAL",
              "RECEPCIONADA",
            ].includes(o.estado),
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

  const resetFormulario = () => {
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
    setReceptor({ giro: "", direccion: "", comuna: "", email: "" });
    setDteAfecta(true);
    setDteDescripcion("");
    claveDteRef.current = "";
    setOcId("");
  };

  /** Emisión electrónica: el servidor crea la factura y la emite con el proveedor (idempotente). */
  const emitirFacturaElectronica = async () => {
    if (!formData.entidad) return;
    if (!validarRUT(rutReceptor)) {
      throw new Error("El RUT del cliente (receptor) no es válido.");
    }
    if (
      !receptor.giro.trim() ||
      !receptor.direccion.trim() ||
      !receptor.comuna.trim()
    ) {
      throw new Error(
        "Completa giro, dirección y comuna del cliente: el SII los exige en la factura.",
      );
    }
    const token = await user?.getIdToken();
    if (!token) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
    if (!claveDteRef.current) claveDteRef.current = crypto.randomUUID();

    try {
      const r = await emitirDTE(token, {
        documento: "factura",
        claveIdempotencia: claveDteRef.current,
        afecta: dteAfecta,
        monto: Math.round(formData.monto ?? 0),
        entidad: formData.entidad,
        descripcion: dteDescripcion.trim() || undefined,
        fechaVencimiento: formData.fechaVencimiento,
        pagada: formData.estado === "Pagada",
        receptor: {
          rut: rutReceptor.trim(),
          giro: receptor.giro.trim(),
          direccion: receptor.direccion.trim(),
          comuna: receptor.comuna.trim(),
          email: receptor.email.trim() || undefined,
        },
      });
      await cargarFacturas();
      setShowForm(false);
      resetFormulario();
      toast.success(
        r.ajusteRedondeo !== 0
          ? `DTE ${r.folio} emitido (estado: ${ETIQUETA_ESTADO_DTE[r.estado]}). El total del DTE difiere en $${Math.abs(r.ajusteRedondeo)} del monto ingresado por redondeo del IVA.`
          : `DTE ${r.folio} emitido (estado: ${ETIQUETA_ESTADO_DTE[r.estado]}).`,
      );
    } catch (err) {
      const e = err as ErrorDTEApi;
      if (e.resultadoIncierto) {
        // El documento pudo emitirse: se conserva la clave y se recarga la lista
        // (aparecerá "Emitiendo", con opción de reintentar sin duplicar).
        await cargarFacturas().catch(() => undefined);
      }
      throw err;
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const emitirDte =
      emitirDteAutomatico && formData.tipo === "Emitida (Venta)";
    if (
      !sesion?.organizationId ||
      (!emitirDte && !formData.numeroFactura) ||
      !formData.entidad ||
      !formData.tipo
    )
      return;

    setSaving(true);
    try {
      if (emitirDte) {
        await emitirFacturaElectronica();
        return;
      }

      const nueva = await finanzasApplicationService.crearFacturaValidada(
        {
          numeroFactura: formData.numeroFactura!,
          entidad: formData.entidad!,
          tipo: formData.tipo!,
          monto: formData.monto ?? 0,
          fechaEmision: formData.fechaEmision ?? fechaISOLocal(),
          fechaVencimiento:
            formData.fechaVencimiento ?? fechaISOLocalMasDias(30),
          estado: (formData.estado as FacturaFinanzas["estado"]) ?? "Pendiente",
          ...(formData.tipo === "Recibida (Compra)" && ocId
            ? {
                ocId,
                ocNumero: ocsDisponibles.find((o) => o.id === ocId)?.numero,
              }
            : {}),
        },
        sesion.organizationId,
      );
      setItems((prev) => [nueva, ...prev]);
      setShowForm(false);
      resetFormulario();
      toast.success(`Factura ${nueva.numeroFactura} registrada.`);
    } catch (error) {
      // El service valida número, monto > 0 y coherencia de fechas antes de
      // escribir, así que su mensaje es accionable para el usuario — se muestra
      // tal cual en vez de un texto genérico.
      toast.error(
        mensajeErrorUsuario(
          error,
          "No se pudo guardar la factura. No se registró nada — revisa los datos e inténtalo de nuevo.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  /** Reintento de una emisión que quedó "emitiendo" (resultado incierto): misma clave → no duplica. */
  const reintentarEmision = async (factura: FacturaFinanzas) => {
    setDteOcupado(factura.id);
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
      const r = await emitirDTE(token, {
        documento: "factura",
        facturaId: factura.id,
      });
      await cargarFacturas();
      toast.success(
        `DTE ${r.folio} emitido (estado: ${ETIQUETA_ESTADO_DTE[r.estado]}).`,
      );
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(err, "No se pudo reintentar la emisión."),
      );
      await cargarFacturas().catch(() => undefined);
    } finally {
      setDteOcupado(null);
    }
  };

  const actualizarEstadoDte = async (factura: FacturaFinanzas) => {
    setDteOcupado(factura.id);
    try {
      const token = await user?.getIdToken();
      if (!token) throw new Error("Sesión no válida. Vuelve a iniciar sesión.");
      const r = await consultarEstadoDTEApi(token, "factura", factura.id);
      setItems((prev) =>
        prev.map((it) =>
          it.id === factura.id ? { ...it, estadoDTE: r.estado } : it,
        ),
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

  const verPdfDte = async (factura: FacturaFinanzas) => {
    try {
      const token = await user?.getIdToken();
      if (!token || !factura.urlPdfDTE) throw new Error("Este documento no tiene PDF asociado.");
      await abrirPdfDTE(token, factura.urlPdfDTE);
    } catch (err) {
      toast.error(
        mensajeErrorUsuario(err, "No se pudo abrir el PDF."),
      );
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
        mensajeErrorUsuario(
          error,
          `No se pudo marcar la factura como ${nuevoEstado}. El estado no cambió — vuelve a intentarlo.`,
        ),
      );
    }
  };

  const filteredItems = items.filter(
    (it) =>
      contieneTexto(it.numeroFactura, search.toLowerCase()) ||
      contieneTexto(it.entidad, search.toLowerCase()),
  );

  const formatCLP = (val: number) => formatCLPCanonical(val);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 px-4 bg-transparent">
        <div className="flex flex-col items-center gap-4">
          <div
            className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin"
            aria-hidden
          />
          <p className="text-cuerpo text-[var(--text-muted)] font-medium">
            Cargando DTEs y facturación...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 @md:p-6 @3xl:p-8 flex flex-col gap-8 bg-transparent">
      {/* Header */}
      {/*
            TEXTO CORREGIDO 07-ago-2026: decía "...emitidas (Por Cobrar) y
            recibidas (Por Pagar) del SII". Ninguna factura proviene del SII:
            todas se ingresan a mano en esta misma pantalla. No existe descarga
            del Registro de Compras y Ventas ni conexión con el Servicio.
      */}
      <EncabezadoPagina
        seccion="Finanzas"
        icono={Receipt}
        titulo="Facturación (DTEs)"
        className="mb-0!"
        descripcion={
          dteDisponible
            ? `Facturas emitidas (Por Cobrar) y recibidas (Por Pagar). La emisión electrónica se hace con tu proveedor certificado ante el SII${dteAmbiente === "sandbox" ? " (ambiente de PRUEBAS: los documentos no tienen validez tributaria)" : ""}.`
            : "Registro manual de facturas emitidas (Por Cobrar) y recibidas (Por Pagar). Sin conexión con el SII — los documentos se ingresan a mano. Para emitir facturas electrónicas conecta tu proveedor en Configuración → Integraciones."
        }
        acciones={
          <button
            onClick={() => setShowForm(!showForm)}
            className={`${btnPrimary} shrink-0`}
          >
            <Plus size={16} aria-hidden /> Registrar DTE Manual
          </button>
        }
      />

      <div className="relative w-full @md:w-[320px]">
        <Search
          size={16}
          aria-hidden
          className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
        />
        <input
          type="text"
          placeholder="Buscar folio o entidad..."
          aria-label="Buscar folio o entidad"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inputClasses} pl-11`}
        />
      </div>

      {/* Formulario */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-6 @md:p-8 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-[var(--primary)]" />

            <button
              onClick={() => setShowForm(false)}
              aria-label="Cerrar formulario"
              className="absolute top-4 right-4 @md:top-6 @md:right-6 h-9 w-9 flex items-center justify-center rounded-full hover:bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X size={20} aria-hidden />
            </button>

            <h2 className="text-titulo font-bold text-[var(--text-primary)] mb-8 pr-12 break-words">
              Nuevo Registro Contable
            </h2>

            <form onSubmit={handleSave}>
              <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6 mb-6">
                <div>
                  <label htmlFor="facturacion-folio-n-factura" className={labelClasses}>Folio (Nº Factura)</label>
                  <input id="facturacion-folio-n-factura"
                    type="text"
                    name="numeroFactura"
                    value={
                      emitirDteAutomatico && formData.tipo === "Emitida (Venta)"
                        ? ""
                        : formData.numeroFactura
                    }
                    onChange={handleChange}
                    className={inputClasses}
                    placeholder={
                      emitirDteAutomatico && formData.tipo === "Emitida (Venta)"
                        ? "Lo asigna el proveedor"
                        : undefined
                    }
                    disabled={
                      emitirDteAutomatico && formData.tipo === "Emitida (Venta)"
                    }
                    required={
                      !(
                        emitirDteAutomatico &&
                        formData.tipo === "Emitida (Venta)"
                      )
                    }
                  />
                </div>
                <div className="@xl:col-span-2">
                  <label htmlFor="facturacion-cliente-proveedor" className={labelClasses}>Cliente / Proveedor</label>
                  <input id="facturacion-cliente-proveedor"
                    type="text"
                    name="entidad"
                    value={formData.entidad}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="facturacion-tipo-de-factura" className={labelClasses}>Tipo de Factura</label>
                  <select id="facturacion-tipo-de-factura"
                    name="tipo"
                    value={formData.tipo}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  >
                    <option value="Emitida (Venta)">
                      Emitida (Venta / Por Cobrar)
                    </option>
                    <option value="Recibida (Compra)">
                      Recibida (Compra / Por Pagar)
                    </option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6 mb-8">
                <div>
                  <label htmlFor="facturacion-fecha-emision" className={labelClasses}>Fecha Emisión</label>
                  <input id="facturacion-fecha-emision"
                    type="date"
                    name="fechaEmision"
                    value={formData.fechaEmision}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="facturacion-fecha-vencimiento" className={labelClasses}>Fecha Vencimiento</label>
                  <input id="facturacion-fecha-vencimiento"
                    type="date"
                    name="fechaVencimiento"
                    value={formData.fechaVencimiento}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="facturacion-monto-total-clp" className={labelClasses}>Monto Total (CLP)</label>
                  <input id="facturacion-monto-total-clp"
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
                  <label htmlFor="facturacion-estado" className={labelClasses}>Estado</label>
                  <select id="facturacion-estado"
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
                  <label htmlFor="facturacion-orden-de-compra-asociada-opcional" className={labelClasses}>
                    Orden de Compra asociada (opcional)
                  </label>
                  <select id="facturacion-orden-de-compra-asociada-opcional"
                    value={ocId}
                    onChange={(e) => setOcId(e.target.value)}
                    className={inputClasses}
                  >
                    <option value="">
                      Sin OC (servicio, subcontrato, flete…)
                    </option>
                    {ocsDisponibles.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.numero} · {o.proveedorNombre} · {formatCLP(o.total)}
                      </option>
                    ))}
                  </select>
                  <p className="mt-2 text-caption text-[var(--text-muted)]">
                    Al asociarla se valida la factura contra lo pedido y lo
                    recibido en bodega, y reemplaza la cuenta por pagar
                    provisoria generada por la recepción.
                  </p>
                </div>
              )}

              {emitirDteAutomatico && formData.tipo === "Emitida (Venta)" && (
                <div className="mb-8">
                  <div className="grid grid-cols-1 @xl:grid-cols-2 @5xl:grid-cols-4 gap-6">
                    <div>
                      <label htmlFor="facturacion-rut-del-cliente-receptor" className={labelClasses}>
                        RUT del cliente (receptor)
                      </label>
                      <input id="facturacion-rut-del-cliente-receptor"
                        type="text"
                        value={rutReceptor}
                        onChange={(e) => setRutReceptor(e.target.value)}
                        placeholder="12.345.678-5"
                        className={inputClasses}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="facturacion-giro-del-cliente" className={labelClasses}>Giro del cliente</label>
                      <input id="facturacion-giro-del-cliente"
                        type="text"
                        value={receptor.giro}
                        onChange={(e) =>
                          setReceptor((r) => ({ ...r, giro: e.target.value }))
                        }
                        className={inputClasses}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="facturacion-direccion" className={labelClasses}>Dirección</label>
                      <input id="facturacion-direccion"
                        type="text"
                        value={receptor.direccion}
                        onChange={(e) =>
                          setReceptor((r) => ({
                            ...r,
                            direccion: e.target.value,
                          }))
                        }
                        className={inputClasses}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="facturacion-comuna" className={labelClasses}>Comuna</label>
                      <input id="facturacion-comuna"
                        type="text"
                        value={receptor.comuna}
                        onChange={(e) =>
                          setReceptor((r) => ({ ...r, comuna: e.target.value }))
                        }
                        className={inputClasses}
                        required
                      />
                    </div>
                    <div>
                      <label htmlFor="facturacion-tipo-de-documento" className={labelClasses}>Tipo de documento</label>
                      <select id="facturacion-tipo-de-documento"
                        value={dteAfecta ? "afecta" : "exenta"}
                        onChange={(e) =>
                          setDteAfecta(e.target.value === "afecta")
                        }
                        className={inputClasses}
                      >
                        <option value="afecta">
                          Factura afecta (33) — monto total incluye IVA 19%
                        </option>
                        <option value="exenta">
                          Factura exenta (34) — sin IVA
                        </option>
                      </select>
                    </div>
                    <div className="@xl:col-span-2">
                      <label htmlFor="facturacion-descripcion-linea-del-dte" className={labelClasses}>
                        Descripción (línea del DTE)
                      </label>
                      <input id="facturacion-descripcion-linea-del-dte"
                        type="text"
                        value={dteDescripcion}
                        onChange={(e) => setDteDescripcion(e.target.value)}
                        maxLength={80}
                        placeholder="Servicios prestados según avance"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label htmlFor="facturacion-correo-del-cliente-opcional" className={labelClasses}>
                        Correo del cliente (opcional)
                      </label>
                      <input id="facturacion-correo-del-cliente-opcional"
                        type="email"
                        value={receptor.email}
                        onChange={(e) =>
                          setReceptor((r) => ({ ...r, email: e.target.value }))
                        }
                        className={inputClasses}
                      />
                    </div>
                  </div>
                  <p className="mt-4 text-caption text-[var(--text-muted)] max-w-3xl">
                    Se valida el dígito verificador. El emisor sale del perfil
                    de la empresa y el folio lo asigna tu proveedor. La fecha de
                    emisión del DTE es la de HOY (el SII no admite fechas
                    anteriores).
                    {dteAfecta
                      ? " El total ingresado incluye IVA; si el redondeo del IVA lo exige, el total del DTE puede diferir en $1."
                      : ""}
                  </p>
                </div>
              )}

              <div className="flex flex-col @3xl:flex-row justify-between items-stretch @3xl:items-center gap-4 pt-6 border-t border-[var(--border-subtle)]">
                {formData.tipo === "Emitida (Venta)" ? (
                  <label
                    className={`flex items-center gap-4 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)] bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)] transition-colors ${
                      dteDisponible
                        ? "cursor-pointer hover:bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)]"
                        : "opacity-70 cursor-not-allowed"
                    }`}
                  >
                    <div className="relative flex items-center shrink-0">
                      <input
                        type="checkbox"
                        checked={emitirDteAutomatico}
                        disabled={!dteDisponible}
                        onChange={(e) => {
                          setEmitirDteAutomatico(e.target.checked);
                          if (e.target.checked && !claveDteRef.current)
                            claveDteRef.current = crypto.randomUUID();
                        }}
                        className="peer sr-only"
                      />
                      <div className="w-5 h-5 rounded-full border-2 border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] peer-checked:bg-[var(--status-info)] peer-checked:border-[var(--status-info)] flex items-center justify-center transition-colors">
                        <Check
                          size={14}
                          className="text-[var(--bg-surface)] opacity-0 peer-checked:opacity-100 scale-50 peer-checked:scale-100 transition-[opacity,transform] duration-300"
                          aria-hidden
                        />
                      </div>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-caption font-bold text-[var(--status-info)] ">
                        Emitir DTE Automáticamente
                      </span>
                      <span className="text-caption text-[var(--text-muted)]">
                        {dteDisponible
                          ? `Tu proveedor certificado genera, timbra y envía el DTE al SII${dteAmbiente === "sandbox" ? " (ambiente de pruebas)" : ""}.`
                          : proveedorDte
                            ? "Con tu rol puedes registrar la factura; la emisión al SII la hace un administrador o contabilidad."
                          : "Requiere configurar tu proveedor de facturación en Configuración → Integraciones. Mientras tanto emite el documento con tu proveedor y regístralo aquí."}
                      </span>
                    </div>
                  </label>
                ) : (
                  <div />
                )}

                <div className="flex flex-wrap justify-end gap-4">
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
                      emitirDteAutomatico ? (
                        "Emitiendo DTE..."
                      ) : (
                        "Registrando..."
                      )
                    ) : (
                      <>
                        <Check size={16} aria-hidden /> Guardar Factura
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
        <div className="p-16 text-center bg-[var(--bg-surface)] border-2 border-dashed border-[var(--border-subtle)] rounded-xl">
          <FileText
            size={40}
            className="mx-auto mb-4 text-[var(--text-muted)] opacity-50"
            aria-hidden
          />
          <p className="text-cuerpo font-medium text-[var(--text-muted)] uppercase tracking-wider m-0">
            No hay facturas en el sistema contable.
          </p>
        </div>
      ) : (
        items.length > 0 && (
          <B2BPanel className="overflow-hidden flex-1">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[1000px]">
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
                        className="px-6 py-4 text-left text-caption font-black text-[var(--text-muted)] uppercase tracking-[0.1em] whitespace-nowrap"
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
                        <td className="px-6 py-4 text-caption font-mono font-bold text-[var(--text-primary)] whitespace-nowrap">
                          {item.estadoDTE === "emitiendo" ||
                          item.estadoDTE === "error" ? (
                            <span className="text-[var(--text-muted)]">
                              Sin folio
                            </span>
                          ) : item.origen === "edp" && !item.estadoDTE ? (
                            <>{item.numeroFactura}</>
                          ) : (
                            <>F-{item.numeroFactura}</>
                          )}
                        </td>
                        <td className="max-w-[280px] break-words px-6 py-4 text-caption font-bold text-[var(--text-primary)]">
                          {item.entidad}
                        </td>
                        <td className="px-6 py-4">
                          {!item.tipo ? (
                            <span className="text-caption font-bold text-[var(--status-warning)]">
                              Sin tipo
                            </span>
                          ) : item.tipo.includes("Emitida") ? (
                            <span className="flex items-center gap-2 whitespace-nowrap text-caption font-bold text-[var(--status-success)]">
                              <ArrowUpRight size={14} aria-hidden /> Emitida
                              (Por Cobrar)
                            </span>
                          ) : (
                            <span className="flex items-center gap-2 whitespace-nowrap text-caption font-bold text-[var(--status-error)]">
                              <ArrowDownLeft size={14} aria-hidden /> Recibida
                              (Por Pagar)
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`
                            flex items-center gap-2 whitespace-nowrap tabular-nums text-caption font-medium
                            ${vencida ? "text-[var(--status-error)] font-bold" : "text-[var(--text-secondary)]"}
                          `}
                          >
                            {vencida && <AlertCircle size={14} aria-hidden />}
                            {formatFechaCL(item.fechaVencimiento)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <span className="text-caption font-bold text-[var(--text-primary)] block whitespace-nowrap tabular-nums">
                            {formatCLP(item.monto)}
                          </span>
                          {item.archivoURL && (
                            <a
                              href={item.archivoURL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 flex items-center gap-2 text-caption text-[var(--status-info)] font-bold hover:underline bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] px-2 py-0.5 rounded-full w-fit"
                            >
                              <FileText size={12} aria-hidden /> Archivo adjunto
                            </a>
                          )}
                          {item.origen === "edp" && !item.estadoDTE && (
                            <div className="mt-2">
                              <span className="px-2 py-0.5 text-caption font-bold uppercase tracking-wider bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)]">
                                Borrador EDP · sin emitir
                              </span>
                            </div>
                          )}
                          {item.estadoDTE && (
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span
                                title={item.dteError ?? undefined}
                                className={`px-2 py-0.5 rounded-full text-caption font-bold uppercase tracking-wider ${
                                  item.estadoDTE === "aceptado"
                                    ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)]"
                                    : item.estadoDTE === "rechazado" ||
                                        item.estadoDTE === "error"
                                      ? "bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)]"
                                      : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)]"
                                }`}
                              >
                                DTE {item.tipoDTE ?? ""} ·{" "}
                                {ETIQUETA_ESTADO_DTE[item.estadoDTE]}
                                {item.ambienteDTE === "sandbox"
                                  ? " · PRUEBA"
                                  : ""}
                              </span>
                              {item.urlPdfDTE && item.folioDTE && (
                                <button
                                  type="button"
                                  onClick={() => void verPdfDte(item)}
                                  className="flex items-center gap-2 text-caption text-[var(--status-info)] font-bold hover:underline"
                                >
                                  <FileText size={12} aria-hidden /> PDF
                                </button>
                              )}
                              {item.estadoDTE === "pendiente" && (
                                <button
                                  type="button"
                                  disabled={dteOcupado === item.id}
                                  onClick={() => void actualizarEstadoDte(item)}
                                  className="flex items-center gap-2 text-caption text-[var(--text-secondary)] font-bold hover:underline disabled:opacity-50"
                                >
                                  <RefreshCw size={11} aria-hidden /> Actualizar
                                  estado
                                </button>
                              )}
                              {(item.estadoDTE === "emitiendo" ||
                                item.estadoDTE === "error") && (
                                <button
                                  type="button"
                                  disabled={dteOcupado === item.id}
                                  onClick={() => void reintentarEmision(item)}
                                  className="flex items-center gap-2 text-caption text-[var(--status-warning)] font-bold hover:underline disabled:opacity-50"
                                >
                                  <RefreshCw size={11} aria-hidden /> Reintentar
                                  emisión
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {item.estado === "Pendiente" && (
                            <span className="px-2 py-1 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] rounded-md text-caption font-bold uppercase tracking-wider">
                              {item.liquidacionBorrador ? "Borrador" : "Pendiente"}
                            </span>
                          )}
                          {item.estado === "Pagada" && (
                            <span className="px-2 py-1 bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] rounded-md text-caption font-bold uppercase tracking-wider">
                              Pagada
                            </span>
                          )}
                          {item.estado === "Anulada" && (
                            <span className="px-2 py-1 bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-subtle)] rounded-md text-caption font-bold uppercase tracking-wider">
                              Anulada
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          {item.estado === "Pendiente" ? (
                            <div className="flex flex-wrap items-center gap-2 whitespace-nowrap">
                              {dteDisponible &&
                                contieneTexto(item.tipo, "emitida") &&
                                item.origen === "edp" &&
                                !item.estadoDTE && (
                                  <B2BButton
                                    variant="outline"
                                    tamano="sm"
                                    icon={FileText}
                                    cargando={dteOcupado === item.id}
                                    disabled={dteOcupado === item.id}
                                    onClick={() => void reintentarEmision(item)}
                                  >
                                    Emitir DTE
                                  </B2BButton>
                                )}
                              {item.liquidacionBorrador ? (
                                <span className="text-caption text-[var(--text-secondary)]">
                                  Se paga al emitir la liquidación
                                </span>
                              ) : (
                                <button
                                  onClick={() => updateEstado(item, "Pagada")}
                                  className="px-4 py-2 border-2 border-[var(--status-success)] text-[var(--status-success)] hover:bg-[var(--status-success)] hover:text-[var(--bg-surface)] rounded-lg text-caption font-bold transition-colors"
                                >
                                  {contieneTexto(item.tipo, "emitida")
                                    ? "Cobrada"
                                    : "Pagada"}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setFacturaAAnular(item)}
                                className="px-4 py-2 border border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--status-error)] hover:text-[var(--status-error)] rounded-lg text-caption font-bold transition-colors"
                              >
                                Anular
                              </button>
                            </div>
                          ) : (
                            <span className="text-caption font-bold text-[var(--text-muted)] uppercase tracking-wider">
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
          </B2BPanel>
        )
      )}
      <B2BConfirmModal
        abierto={facturaAAnular !== null}
        onCerrar={() => setFacturaAAnular(null)}
        onConfirmar={async () => {
          if (!facturaAAnular) return;
          setAnulandoFactura(true);
          try {
            await updateEstado(facturaAAnular, "Anulada");
            setFacturaAAnular(null);
          } finally {
            setAnulandoFactura(false);
          }
        }}
        titulo="Anular factura"
        mensaje={
          facturaAAnular
            ? facturaAAnular.folioDTE
              ? `¿Anular la factura F-${facturaAAnular.numeroFactura} SOLO en ObraPro? Es irreversible. OJO: el DTE ya está emitido ante el SII y NO se anula con este botón: para dejarlo sin efecto tributario emite una nota de crédito (Finanzas → Notas).`
              : `¿Anular la factura F-${facturaAAnular.numeroFactura}? Es irreversible: una factura anulada no puede volver a Pendiente ni a Pagada.`
            : ""
        }
        textoConfirmar="Anular factura"
        cargando={anulandoFactura}
      />
    </div>
  );
}
