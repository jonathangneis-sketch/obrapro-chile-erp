"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { Suspense, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  ShoppingCart,
  Search,
  Plus,
  FileText,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Trash2,
  ChevronRight,
  Printer,
} from "lucide-react";
import { EngineeringCard } from "@/components/kernel/BaseElements";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useOrdenesCompra } from "@/hooks/useOrdenesCompra";
import { useProveedores } from "@/hooks/useProveedores";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { SelectorPartida } from "@/components/abastecimiento/SelectorPartida";
import { aFechaLocal, formatFechaCL } from "@/lib/utils/fechaChile";
import { usePermissions } from "@/hooks/usePermissions";
import { formatearMonto } from "@/lib/services/abastecimientoService";
import {
  OrdenCompra,
  ItemOC,
  MonedaOC,
} from "@/types/abastecimiento";
import { ESTADO_OC_LABELS } from "@/types/abastecimiento";
import { useAuth } from "@/contexts/AuthContext";
import RecepcionOCModal from "@/components/finanzas/RecepcionOCModal";
import { DataGridOC } from "@/components/abastecimiento/oc/DataGridOC";
import { OCSlideOver } from "@/components/abastecimiento/oc/OCSlideOver";
import { QuickFiltersBar } from "@/components/abastecimiento/oc/QuickFiltersBar";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";

// ── Tipos del wizard ──────────────────────────────────────────────────────────

interface WizardData {
  proveedorId: string;
  proveedorNombre: string;
  proyectoId: string;
  moneda: MonedaOC;
  condicionesPago: string;
  fechaEntregaEsperada: string;
  observaciones: string;
  items: Omit<ItemOC, "id">[];
}

const emptyWizard = (): WizardData => ({
  proveedorId: "",
  proveedorNombre: "",
  proyectoId: "",
  moneda: "CLP",
  condicionesPago: "contado",
  fechaEntregaEsperada: "",
  observaciones: "",
  items: [],
});

// ── Estilos compartidos ───────────────────────────────────────────────────────

const inputSt: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  color: "var(--text-primary)",
  fontSize: 13,
  outline: "none",
};
const labelSt: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: "var(--text-secondary)",
};
// Mismo aspecto que B2BButton (tinta / contorno, esquinas rectas, mono).
const btnPrimSt: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  minHeight: 40,
  padding: "0 16px",
  border: "1px solid var(--text-primary)",
  background: "var(--text-primary)",
  color: "var(--bg-surface)",
  fontFamily: "var(--font-mono)",
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  cursor: "pointer",
};
const btnSecSt: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  minHeight: 40,
  padding: "0 16px",
  fontFamily: "var(--font-mono)",
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  cursor: "pointer",
  background: "var(--bg-surface)",
  border: "1px solid var(--text-primary)",
  color: "var(--text-primary)",
};

// ── Subcomponentes ────────────────────────────────────────────────────────────

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label style={labelSt}>{label}</label>
      <div style={{ marginTop: 4 }}>{children}</div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        padding: "4px 0",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      <span style={{ fontSize: 12, color: "var(--text-muted)", flexShrink: 0 }}>{label}</span>
      <span
        style={{ fontSize: 12, color: "var(--text-primary)", fontWeight: 500, minWidth: 0, textAlign: "right", overflowWrap: "anywhere" }}
      >
        {value}
      </span>
    </div>
  );
}

import { useSearchParams } from "next/navigation";

export default function OrdenesCompraPage() {
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "todas";

  const {
    ordenes,
    loading,
    error,
    crear,
    actualizarEstado,
    calcularTotales,
    calcularItem,
    transicionesDisponibles,
    recargar,
  } = useOrdenesCompra();

  const { proveedores } = useProveedores();
  const { proyectos, nombrePorId: nombreProyecto } = useProyectosOrg();
  const { getRole } = usePermissions();
  void getRole();
  const { user, sesion } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [wizard, setWizard] = useState<WizardData>(emptyWizard());
  const { partidas, loading: cargandoPartidas } = usePartidasProyecto(
    modalOpen ? wizard.proyectoId : null,
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  /**
   * OC en proceso de recepción. Ver el comentario del handler de transiciones
   * más abajo: recepcionar NO es un simple cambio de estado.
   */
  const [ocRecibiendo, setOcRecibiendo] = useState<OrdenCompra | null>(null);

  // Drawer OC State
  const [selectedOC, setSelectedOC] = useState<OrdenCompra | null>(null);
  const [confirmacionOC, setConfirmacionOC] = useState<{
    id: string;
    tipo: "rechazar" | "anular";
  } | null>(null);
  const [anulandoOC, setAnulandoOC] = useState(false);

  const confirmarAnulacionOC = async () => {
    if (!confirmacionOC) return;
    setAnulandoOC(true);
    try {
      await actualizarEstado(confirmacionOC.id, "ANULADA");
      toast.success("Orden de compra anulada");
      setConfirmacionOC(null);
      setSelectedOC(null);
    } catch (e) {
      toast.error(
        mensajeErrorUsuario(e, "No se pudo anular la orden de compra"),
      );
    } finally {
      setAnulandoOC(false);
    }
  };

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const hoyKPI = new Date();
  const ocMes = ordenes.filter((o) => {
    const f = new Date(o.creadoEn);
    return (
      f.getMonth() === hoyKPI.getMonth() &&
      f.getFullYear() === hoyKPI.getFullYear()
    );
  });
  // Comprometido = aprobado y aún no (totalmente) recibido. Antes filtraba por
  // "RECIBIDA_TOTAL" (estado que no existe), así que sumaba también las ya
  // recepcionadas, los borradores y las pendientes de aprobación.
  const ESTADOS_QUE_COMPROMETEN = ["APROBADA", "ENVIADA", "RECEPCIONADA_PARCIAL"];
  // Neto (sin IVA): el presupuesto de obra es neto y el IVA es crédito fiscal.
  // Solo OC en CLP: sumar UF/USD como si fueran pesos infla el KPI.
  const montoComprometido = ordenes
    .filter(
      (o) =>
        ESTADOS_QUE_COMPROMETEN.includes(o.estado) &&
        (o.moneda ?? "CLP") === "CLP",
    )
    .reduce((s, o) => s + (o.subtotal ?? 0), 0);
  const pendientes = ordenes.filter(
    (o) => o.estado === "PENDIENTE_APROBACION",
  ).length;
  const recibidas = ordenes.filter((o) => o.estado === "RECEPCIONADA").length;

  // ── Filtro ────────────────────────────────────────────────────────────────
  const filtradas = ordenes.filter((o) => {
    // 1. Filtrar por búsqueda
    const matchesSearch =
      !search ||
      o.numero?.toLowerCase().includes(search.toLowerCase()) ||
      o.proveedorNombre?.toLowerCase().includes(search.toLowerCase());

    // 2. Filtrar por tab
    let matchesTab = true;
    if (currentTab === "pendientes") matchesTab = o.estado === "PENDIENTE_APROBACION";
    if (currentTab === "aprobadas") matchesTab = o.estado === "APROBADA";
    if (currentTab === "porrecibir")
      matchesTab = ESTADOS_QUE_COMPROMETEN.includes(o.estado);
    if (currentTab === "recibidas") matchesTab = o.estado === "RECEPCIONADA";
    if (currentTab === "rechazadas") matchesTab = o.estado === "ANULADA";

    return matchesSearch && matchesTab;
  });

  // ── Wizard helpers ────────────────────────────────────────────────────────
  const addItem = () =>
    setWizard((w) => ({
      ...w,
      items: [
        ...w.items,
        {
          descripcion: "",
          unidad: "un",
          cantidad: 1,
          precioUnitario: 0,
          descuento: 0,
          total: 0,
        },
      ],
    }));

  const updateItem = (
    idx: number,
    field: keyof Omit<ItemOC, "id">,
    value: string | number,
  ) => {
    setWizard((w) => {
      const items = [...w.items];
      const item = { ...items[idx], [field]: value };
      item.total = calcularItem(
        Number(item.cantidad),
        Number(item.precioUnitario),
        Number(item.descuento),
        w.moneda,
      );
      items[idx] = item;
      return { ...w, items };
    });
  };

  /** Cambiar la moneda recalcula todas las líneas (CLP sin decimales, UF/USD con 2). */
  const cambiarMoneda = (moneda: MonedaOC) =>
    setWizard((w) => ({
      ...w,
      moneda,
      items: w.items.map((it) => ({
        ...it,
        total: calcularItem(
          Number(it.cantidad),
          Number(it.precioUnitario),
          Number(it.descuento),
          moneda,
        ),
      })),
    }));

  /** Cambiar de proyecto invalida las partidas ya elegidas (son de otro presupuesto). */
  const cambiarProyecto = (proyectoId: string) =>
    setWizard((w) => ({
      ...w,
      proyectoId,
      items: w.items.map((it) => ({ ...it, partidaId: undefined })),
    }));

  const errorItems = (): string | null => {
    if (wizard.items.length === 0) return "Agrega al menos un ítem.";
    for (let i = 0; i < wizard.items.length; i++) {
      const it = wizard.items[i];
      if (!it.descripcion.trim()) return `Ítem ${i + 1}: falta la descripción.`;
      if (!(Number(it.cantidad) > 0)) return `Ítem ${i + 1}: la cantidad debe ser mayor a 0.`;
      if (!(Number(it.precioUnitario) > 0))
        return `Ítem ${i + 1}: el precio unitario debe ser mayor a 0.`;
      if (Number(it.descuento) < 0 || Number(it.descuento) > 100)
        return `Ítem ${i + 1}: el descuento debe estar entre 0 y 100%.`;
    }
    return null;
  };

  const removeItem = (idx: number) =>
    setWizard((w) => ({ ...w, items: w.items.filter((_, i) => i !== idx) }));

  const totales = calcularTotales(
    wizard.items.map((it, i) => ({ ...it, id: String(i) })),
    wizard.moneda,
  );

  const submitOC = async () => {
    const errItems = errorItems();
    if (errItems) {
      setSaveError(errItems);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await crear({
        proveedorId: wizard.proveedorId,
        proveedorNombre: wizard.proveedorNombre,
        proyectoId: wizard.proyectoId,
        estado: "PENDIENTE_APROBACION",
        items: wizard.items.map((it, i) => ({ ...it, id: String(i + 1) })),
        moneda: wizard.moneda,
        condicionesPago: wizard.condicionesPago,
        // `new Date("YYYY-MM-DD")` es medianoche UTC: en Chile mostraba el día anterior.
        fechaEntregaEsperada: aFechaLocal(wizard.fechaEntregaEsperada),
        observaciones: wizard.observaciones,
      });
      toast.success("Orden de compra creada: queda pendiente de aprobación");
      setModalOpen(false);
      setWizard(emptyWizard());
      setStep(1);
    } catch (e) {
      setSaveError(mensajeErrorUsuario(e));
    } finally {
      setSaving(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setWizard(emptyWizard());
    setStep(1);
    setSaveError(null);
  };

  const thStyle: React.CSSProperties = {
    padding: "6px 8px",
    textAlign: "left",
    color: "var(--text-muted)",
    fontWeight: 600,
    borderBottom: "1px solid var(--border-default)",
    whiteSpace: "nowrap",
    fontSize: 11,
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8" style={{ background: "transparent", display: "flex", flexDirection: "column", gap: "24px" }}>
      <BackLink href="/dashboard/abastecimiento" label="Volver a Abastecimiento" />
      <EncabezadoPagina
        className="mb-0!"
        seccion="Abastecimiento"
        icono={ShoppingCart}
        titulo="Órdenes de compra"
        acciones={
          <button onClick={() => setModalOpen(true)} style={{ ...btnPrimSt, justifyContent: "center" }}>
            <Plus size={14} aria-hidden /> Nueva OC
          </button>
        }
      />

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
          gap: 12,
          marginBottom: 24,
        }}
      >
        {[
          {
            label: "OC este mes",
            value: String(ocMes.length),
            unit: "órdenes",
          },
          {
            label: "Comprometido (neto, CLP)",
            value: formatearMonto(montoComprometido),
            unit: "",
          },
          {
            label: "Pendientes aprobación",
            value: String(pendientes),
            unit: "OC",
          },
          { label: "Recibidas total", value: String(recibidas), unit: "OC" },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              borderRadius: 12,
              padding: "16px 18px",
              minWidth: 0,
            }}
          >
            <p
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                margin: "0 0 6px",
                fontWeight: 600,
              }}
            >
              {kpi.label}
            </p>
            <p
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: "var(--text-primary)",
                fontFamily: "var(--font-mono)",
                margin: 0,
                overflowWrap: "anywhere",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {kpi.value}
            </p>
            {kpi.unit && (
              <p
                style={{
                  fontSize: 11,
                  color: "var(--text-muted)",
                  margin: "2px 0 0",
                }}
              >
                {kpi.unit}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Búsqueda */}
      <div style={{ position: "relative", marginBottom: 16, maxWidth: 400 }}>
        <Search
          aria-hidden
          size={14}
          style={{
            position: "absolute",
            left: 10,
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--text-muted)",
          }}
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por N° OC o proveedor…"
          style={{
            ...inputSt,
            paddingLeft: 32,
            width: "100%",
            boxSizing: "border-box",
          }}
        />
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: 12,
            background: "color-mix(in srgb, var(--status-error) 10%, transparent)",
            borderRadius: 8,
            color: "var(--status-error)",
            marginBottom: 16,
          }}
        >
          <AlertCircle size={14} aria-hidden /> {error}
        </div>
      )}

      {/* Lista de OC */}
      <div className="mb-4">
        {/* FIX: useSearchParams() dentro de QuickFiltersBar requiere un boundary
            de Suspense — de lo contrario `next build` falla al prerenderizar
            esta página ("useSearchParams() should be wrapped in a suspense
            boundary"). */}
        <Suspense fallback={null}>
          <QuickFiltersBar />
        </Suspense>
      </div>
      
      <DataGridOC 
        ordenes={filtradas} 
        loading={loading} 
        onSelectOC={(oc) => setSelectedOC(oc)} 
        nombresProyecto={nombreProyecto}
      />

      {/* Drawer de Detalle */}
      <OCSlideOver 
        oc={selectedOC} 
        isOpen={!!selectedOC} 
        nombreProyecto={selectedOC ? nombreProyecto[selectedOC.proyectoId] : undefined}
        onClose={() => setSelectedOC(null)} 
        onAprobar={async (id) => {
          try {
            await actualizarEstado(id, "APROBADA");
            toast.success("Orden de compra aprobada");
            setSelectedOC(null);
          } catch (e) {
            toast.error(
              mensajeErrorUsuario(e, "No se pudo aprobar la orden de compra"),
            );
          }
        }}
        onRechazar={(id) => setConfirmacionOC({ id, tipo: "rechazar" })}
        onRecepcionar={(oc) => {
          setOcRecibiendo(oc);
          setSelectedOC(null);
        }}
        onEnviarAprobacion={async (id) => {
          try {
            await actualizarEstado(id, "PENDIENTE_APROBACION");
            toast.success("Orden de compra enviada a aprobación");
            setSelectedOC(null);
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo enviar a aprobación"));
          }
        }}
        onMarcarEnviada={async (id) => {
          try {
            await actualizarEstado(id, "ENVIADA");
            toast.success("Orden de compra marcada como enviada al proveedor");
            setSelectedOC(null);
          } catch (e) {
            toast.error(mensajeErrorUsuario(e, "No se pudo actualizar la orden de compra"));
          }
        }}
        onAnular={(id) => setConfirmacionOC({ id, tipo: "anular" })}
      />

      {/* ── Modal wizard ── */}
      <Dialog open={modalOpen} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent
          style={{
            background: "var(--bg-surface)",
            maxWidth: "min(900px, calc(100vw - 2rem))",
            maxHeight: "90dvh",
            overflowY: "auto",
          }}
        >
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>
              Nueva Orden de Compra — Paso {step} de 4
            </DialogTitle>
          </DialogHeader>

          {/* Paso 1: Proveedor + configuración */}
          {step === 1 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Field label="Proveedor *">
                <select
                  value={wizard.proveedorId}
                  onChange={(e) => {
                    const prov = proveedores.find(
                      (p) => p.id === e.target.value,
                    );
                    setWizard((w) => ({
                      ...w,
                      proveedorId: e.target.value,
                      proveedorNombre: prov?.razonSocial ?? "",
                      // Las condiciones pactadas con el proveedor vienen de su ficha.
                      ...(prov?.condicionesPago ? { condicionesPago: prov.condicionesPago } : {}),
                    }));
                  }}
                  style={inputSt}
                >
                  <option value="">Seleccionar proveedor…</option>
                  {proveedores
                    .filter((p) => p.estado === "activo")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.razonSocial}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Proyecto *">
                <select
                  value={wizard.proyectoId}
                  onChange={(e) => cambiarProyecto(e.target.value)}
                  style={inputSt}
                >
                  <option value="">Seleccionar proyecto…</option>
                  {proyectos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Moneda">
                <select
                  value={wizard.moneda}
                  onChange={(e) =>
                    cambiarMoneda(e.target.value as MonedaOC)
                  }
                  style={inputSt}
                >
                  <option value="CLP">CLP (Peso Chileno)</option>
                  <option value="USD">USD (Dólar)</option>
                  <option value="UF">UF</option>
                </select>
              </Field>
              {wizard.moneda !== "CLP" && (
                <p style={{ fontSize: 11, color: "var(--status-warning)", margin: 0 }}>
                  Las OC en {wizard.moneda} no comprometen el presupuesto
                  automáticamente (las partidas están en CLP y la OC no guarda
                  tipo de cambio). El compromiso debe registrarse en pesos.
                </p>
              )}
            </div>
          )}

          {/* Paso 2: Ítems */}
          {step === 2 && (
            <div>
              <div style={{ overflowX: "auto" }}>
                <div className="overflow-x-auto">
                  <table
                    style={{
                      width: "100%",
                      minWidth: 760,
                      borderCollapse: "collapse",
                      fontSize: 12,
                    }}
                  >
                    <thead>
                      <tr>
                        {[
                          "Descripción",
                          "Partida",
                          "Unidad",
                          "Cantidad",
                          "P. Unitario",
                          "Desc. %",
                          "Total",
                        ].map((h) => (
                          <th key={h} style={thStyle}>
                            {h}
                          </th>
                        ))}
                        <th style={thStyle} />
                      </tr>
                    </thead>
                    <tbody>
                      {wizard.items.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ padding: "4px" }}>
                            <input
                              value={item.descripcion}
                              onChange={(e) =>
                                updateItem(idx, "descripcion", e.target.value)
                              }
                              placeholder="Descripción"
                              style={{ ...inputSt, minWidth: 140 }}
                            />
                          </td>
                          <td style={{ padding: "4px" }}>
                            <SelectorPartida
                              partidas={partidas}
                              loading={cargandoPartidas}
                              value={item.partidaId}
                              onChange={(partidaId) =>
                                setWizard((w) => {
                                  const items = [...w.items];
                                  items[idx] = { ...items[idx], partidaId };
                                  return { ...w, items };
                                })
                              }
                            />
                          </td>
                          <td style={{ padding: "4px" }}>
                            <input
                              value={item.unidad}
                              onChange={(e) =>
                                updateItem(idx, "unidad", e.target.value)
                              }
                              style={{ ...inputSt, width: 50 }}
                            />
                          </td>
                          <td style={{ padding: "4px" }}>
                            <input
                              type="number"
                              min={0}
                              value={item.cantidad}
                              onChange={(e) =>
                                updateItem(
                                  idx,
                                  "cantidad",
                                  Number(e.target.value),
                                )
                              }
                              style={{ ...inputSt, width: 70 }}
                            />
                          </td>
                          <td style={{ padding: "4px" }}>
                            <input
                              type="number"
                              min={0}
                              value={item.precioUnitario}
                              onChange={(e) =>
                                updateItem(
                                  idx,
                                  "precioUnitario",
                                  Number(e.target.value),
                                )
                              }
                              style={{ ...inputSt, width: 100 }}
                            />
                          </td>
                          <td style={{ padding: "4px" }}>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={item.descuento}
                              onChange={(e) =>
                                updateItem(
                                  idx,
                                  "descuento",
                                  Number(e.target.value),
                                )
                              }
                              style={{ ...inputSt, width: 55 }}
                            />
                          </td>
                          <td
                            style={{
                              padding: "4px 8px",
                              fontFamily: "var(--font-mono)",
                              fontSize: 12,
                              color: "var(--text-primary)",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatearMonto(item.total, wizard.moneda)}
                          </td>
                          <td>
                            <button
                              aria-label="Quitar ítem"
                              onClick={() => removeItem(idx)}
                              style={{
                                background: "none",
                                border: "none",
                                cursor: "pointer",
                                color: "var(--text-muted)",
                                padding: 4,
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <button
                onClick={addItem}
                style={{
                  marginTop: 10,
                  ...btnSecSt,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 12,
                }}
              >
                <Plus size={12} /> Agregar ítem
              </button>

              {/* Totales en tiempo real */}
              <div
                style={{
                  marginTop: 16,
                  padding: "12px 16px",
                  background: "var(--bg-elevated)",
                  borderRadius: 8,
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  alignItems: "flex-end",
                }}
              >
                {[
                  {
                    label: "Subtotal",
                    value: formatearMonto(totales.subtotal, wizard.moneda),
                  },
                  {
                    label: "IVA 19%",
                    value: formatearMonto(totales.iva, wizard.moneda),
                  },
                ].map((row) => (
                  <div key={row.label} style={{ display: "flex", gap: 32 }}>
                    <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {row.label}
                    </span>
                    <span
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 13,
                        color: "var(--text-primary)",
                      }}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
                <div
                  style={{
                    display: "flex",
                    gap: 32,
                    borderTop: "1px solid var(--border-default)",
                    paddingTop: 6,
                  }}
                >
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                    }}
                  >
                    TOTAL
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 15,
                      fontWeight: 700,
                      color: "var(--primary)",
                    }}
                  >
                    {formatearMonto(totales.total, wizard.moneda)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Paso 3: Condiciones */}
          {step === 3 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Field label="Condiciones de Pago">
                <select
                  value={wizard.condicionesPago}
                  onChange={(e) =>
                    setWizard((w) => ({
                      ...w,
                      condicionesPago: e.target.value,
                    }))
                  }
                  style={inputSt}
                >
                  {["contado", "30 días", "60 días", "90 días"].map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Fecha de Entrega Esperada">
                <input
                  type="date"
                  value={wizard.fechaEntregaEsperada}
                  onChange={(e) =>
                    setWizard((w) => ({
                      ...w,
                      fechaEntregaEsperada: e.target.value,
                    }))
                  }
                  style={inputSt}
                />
              </Field>
              <Field label="Observaciones">
                <textarea
                  value={wizard.observaciones}
                  onChange={(e) =>
                    setWizard((w) => ({ ...w, observaciones: e.target.value }))
                  }
                  rows={4}
                  placeholder="Instrucciones especiales, dirección de entrega, etc."
                  style={{ ...inputSt, resize: "vertical" }}
                />
              </Field>
            </div>
          )}

          {/* Paso 4: Resumen */}
          {step === 4 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div
                style={{
                  padding: "14px 16px",
                  background: "var(--bg-elevated)",
                  borderRadius: 8,
                }}
              >
                <p
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginBottom: 8,
                  }}
                >
                  RESUMEN
                </p>
                <SummaryRow
                  label="Proveedor"
                  value={wizard.proveedorNombre || "—"}
                />
                <SummaryRow
                  label="Proyecto"
                  value={nombreProyecto[wizard.proyectoId] || "—"}
                />
                <SummaryRow
                  label="Ítems sin partida"
                  value={String(wizard.items.filter((i) => !i.partidaId).length)}
                />
                <SummaryRow
                  label="Ítems"
                  value={`${wizard.items.length} líneas`}
                />
                <SummaryRow label="Moneda" value={wizard.moneda} />
                <SummaryRow label="Pago" value={wizard.condicionesPago} />
                {wizard.fechaEntregaEsperada && (
                  <SummaryRow
                    label="Entrega"
                    value={formatFechaCL(wizard.fechaEntregaEsperada)}
                  />
                )}
              </div>

              <div
                style={{
                  padding: "12px 16px",
                  background: "var(--bg-elevated)",
                  borderRadius: 8,
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: "var(--text-primary)",
                  }}
                >
                  TOTAL
                </span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontSize: 16,
                    fontWeight: 700,
                    color: "var(--primary)",
                  }}
                >
                  {formatearMonto(totales.total, wizard.moneda)}
                </span>
              </div>

              <p style={{ fontSize: 11, color: "var(--text-muted)" }}>
                La OC se creará en estado <strong>Pendiente aprobación</strong>. Su costo se
                compromete en el presupuesto al aprobarla, solo en las líneas con partida.
              </p>

              {saveError && (
                <p style={{ color: "var(--status-error)", fontSize: 12 }}>
                  <AlertCircle
                    size={12}
                    style={{ display: "inline", marginRight: 4 }}
                  />
                  {saveError}
                </p>
              )}
            </div>
          )}

          <DialogFooter style={{ marginTop: 20 }}>
            {step > 1 && (
              <button onClick={() => setStep((s) => s - 1)} style={btnSecSt}>
                Atrás
              </button>
            )}
            {step < 4 ? (
              <button
                onClick={() => setStep((s) => s + 1)}
                disabled={
                  (step === 1 && (!wizard.proveedorId || !wizard.proyectoId)) ||
                  (step === 2 && errorItems() !== null)
                }
                title={step === 2 ? errorItems() ?? undefined : undefined}
                style={btnPrimSt}
              >
                Siguiente <ChevronRight size={14} />
              </button>
            ) : (
              <button
                onClick={submitOC}
                disabled={saving || errorItems() !== null}
                style={btnPrimSt}
              >
                {saving ? (
                  <Loader2
                    size={14}
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                ) : (
                  <CheckCircle2 size={14} />
                )}
                {saving ? "Guardando…" : "Crear OC"}
              </button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/*
        Recepción conforme — cierra el circuito Compras → Bodega → Costo.
        Se monta solo cuando hay una OC seleccionada; el modal ejecuta
        procesarRecepcionOCAction (transacción Admin) y luego recarga la lista para
        reflejar el nuevo estado RECEPCIONADA.
      */}
      <RecepcionOCModal
        oc={ocRecibiendo}
        organizationId={sesion?.organizationId ?? ""}
        responsableUid={user?.uid ?? ""}
        responsableNombre={
          user?.displayName ?? user?.email ?? "Usuario sin nombre"
        }
        onClose={() => setOcRecibiendo(null)}
        onRecibida={recargar}
      />

      <B2BConfirmModal
        abierto={confirmacionOC !== null}
        onCerrar={() => setConfirmacionOC(null)}
        onConfirmar={confirmarAnulacionOC}
        titulo={
          confirmacionOC?.tipo === "rechazar"
            ? "Rechazar y anular orden de compra"
            : "Anular orden de compra"
        }
        mensaje={
          confirmacionOC?.tipo === "rechazar"
            ? "¿Rechazar y anular esta orden de compra? No se puede deshacer."
            : "¿Anular esta orden de compra? Se libera el compromiso presupuestario y no se puede deshacer."
        }
        textoConfirmar={
          confirmacionOC?.tipo === "rechazar" ? "Rechazar y anular" : "Anular orden"
        }
        cargando={anulandoOC}
      />

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
