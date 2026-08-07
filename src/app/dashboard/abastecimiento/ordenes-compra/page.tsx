"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
import { usePermissions } from "@/hooks/usePermissions";
import { formatearMonto } from "@/lib/services/abastecimientoService";
import { printOC } from "@/lib/utils/ocPrint";
import type {
  OrdenCompra,
  EstadoOC,
  ItemOC,
  MonedaOC,
} from "@/types/abastecimiento";
import { ESTADO_OC_LABELS, ESTADO_OC_COLOR } from "@/types/abastecimiento";
import { useAuth } from "@/contexts/AuthContext";
import RecepcionOCModal from "@/components/finanzas/RecepcionOCModal";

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
  borderRadius: 7,
  color: "var(--text-primary)",
  fontSize: 13,
  outline: "none",
};
const labelSt: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: "var(--text-secondary)",
};
const btnPrimSt: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "8px 14px",
  borderRadius: 8,
  border: "none",
  background: "var(--primary)",
  color: "#fff",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};
const btnSecSt: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: 8,
  fontSize: 13,
  cursor: "pointer",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  color: "var(--text-secondary)",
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
        padding: "4px 0",
        borderBottom: "1px solid var(--border-subtle)",
      }}
    >
      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{label}</span>
      <span
        style={{ fontSize: 12, color: "var(--text-primary)", fontWeight: 500 }}
      >
        {value}
      </span>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function OrdenesCompraPage() {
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
  const { getRole } = usePermissions();
  void getRole();
  const { user, sesion } = useAuth();

  const [modalOpen, setModalOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [wizard, setWizard] = useState<WizardData>(emptyWizard());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  /**
   * OC en proceso de recepción. Ver el comentario del handler de transiciones
   * más abajo: recepcionar NO es un simple cambio de estado.
   */
  const [ocRecibiendo, setOcRecibiendo] = useState<OrdenCompra | null>(null);

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const mesActual = new Date().getMonth();
  const ocMes = ordenes.filter(
    (o) => new Date(o.creadoEn).getMonth() === mesActual,
  );
  const montoComprometido = ordenes
    .filter((o) => !["RECIBIDA_TOTAL", "ANULADA"].includes(o.estado))
    .reduce((s, o) => s + o.total, 0);
  const pendientes = ordenes.filter(
    (o) => o.estado === "PENDIENTE_APROBACION",
  ).length;
  const recibidas = ordenes.filter((o) => o.estado === "RECEPCIONADA").length;

  // ── Filtro ────────────────────────────────────────────────────────────────
  const filtradas = ordenes.filter(
    (o) =>
      !search ||
      o.numero.toLowerCase().includes(search.toLowerCase()) ||
      o.proveedorNombre.toLowerCase().includes(search.toLowerCase()),
  );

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
      );
      items[idx] = item;
      return { ...w, items };
    });
  };

  const removeItem = (idx: number) =>
    setWizard((w) => ({ ...w, items: w.items.filter((_, i) => i !== idx) }));

  const totales = calcularTotales(
    wizard.items.map((it, i) => ({ ...it, id: String(i) })),
  );

  const submitOC = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await crear({
        proveedorId: wizard.proveedorId,
        proveedorNombre: wizard.proveedorNombre,
        proyectoId: wizard.proyectoId,
        estado: "pendiente_aprobacion" as EstadoOC,
        items: wizard.items.map((it, i) => ({ ...it, id: String(i + 1) })),
        moneda: wizard.moneda,
        condicionesPago: wizard.condicionesPago,
        fechaEntregaEsperada: wizard.fechaEntregaEsperada
          ? new Date(wizard.fechaEntregaEsperada)
          : null,
        observaciones: wizard.observaciones,
      });
      setModalOpen(false);
      setWizard(emptyWizard());
      setStep(1);
    } catch (e) {
      setSaveError((e as Error).message);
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
    <div style={{ padding: 24, minHeight: "100vh", background: "transparent" }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 24,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <ShoppingCart size={22} style={{ color: "var(--primary)" }} />
          <h1
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: "var(--text-primary)",
              fontFamily: "var(--font-display)",
              margin: 0,
            }}
          >
            Órdenes de Compra
          </h1>
        </div>
        <button onClick={() => setModalOpen(true)} style={btnPrimSt}>
          <Plus size={14} /> Nueva OC
        </button>
      </div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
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
            label: "Comprometido",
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
            background: "#fef2f250",
            borderRadius: 8,
            color: "#dc2626",
            marginBottom: 16,
          }}
        >
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {/* Lista de OC */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 60 }}>
          <Loader2
            size={24}
            style={{
              color: "var(--primary)",
              animation: "spin 1s linear infinite",
            }}
          />
        </div>
      ) : filtradas.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <FileText
            size={40}
            style={{
              color: "var(--text-muted)",
              margin: "0 auto 12px",
              display: "block",
            }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 14, margin: 0 }}>
            No hay órdenes de compra
          </p>
        </div>
      ) : (
        <AnimatePresence>
          {filtradas.map((oc, i) => (
            <motion.div
              key={oc.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, delay: i * 0.02 }}
              style={{ marginBottom: 8 }}
            >
              <div
                style={{
                  background: "var(--bg-card, #ffffff)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 16,
                  padding: "12px 18px",
                  boxShadow: "0 1px 4px rgba(27,54,93,0.06)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  {/* Número OC */}
                  <div
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "var(--primary)",
                      flexShrink: 0,
                      minWidth: 110,
                    }}
                  >
                    {oc.numero}
                  </div>

                  {/* Proveedor + fecha */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {oc.proveedorNombre}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {new Date(oc.creadoEn).toLocaleDateString("es-CL")}
                    </div>
                  </div>

                  {/* Total */}
                  <div
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontSize: 13,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      flexShrink: 0,
                    }}
                  >
                    {formatearMonto(oc.total, oc.moneda)}
                  </div>

                  {/* Estado */}
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: "3px 8px",
                      borderRadius: 99,
                      flexShrink: 0,
                      background: ESTADO_OC_COLOR[oc.estado] + "18",
                      color: ESTADO_OC_COLOR[oc.estado],
                      border: "1px solid " + ESTADO_OC_COLOR[oc.estado] + "30",
                    }}
                  >
                    {ESTADO_OC_LABELS[oc.estado]}
                  </span>

                  {/* Acciones */}
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    {transicionesDisponibles(oc)
                      .slice(0, 2)
                      .map((t) => (
                        <button
                          key={t}
                          onClick={() => {
                            // FIX 07-ago-2026 — recepcionar NO es cambiar un
                            // estado. Antes este botón llamaba a
                            // actualizarEstado(oc.id, "RECEPCIONADA"), que solo
                            // reescribe el string del estado: la OC quedaba
                            // marcada como recibida pero el material NUNCA
                            // entraba a bodega ni se imputaba el costo. Stock y
                            // contabilidad quedaban desincronizados en silencio,
                            // y sin vuelta atrás (RECEPCIONADA es terminal).
                            //
                            // Ahora abre la recepción conforme, que registra
                            // cantidades reales (admite parciales) y ejecuta
                            // procesarRecepcionOC: stock + movimientos de
                            // auditoría + cierre de la OC, todo en un writeBatch.
                            if (t === "RECEPCIONADA") {
                              setOcRecibiendo(oc);
                              return;
                            }
                            void actualizarEstado(oc.id, t);
                          }}
                          style={{
                            padding: "4px 8px",
                            borderRadius: 6,
                            fontSize: 10,
                            cursor: "pointer",
                            border: "1px solid var(--border-default)",
                            background: "var(--bg-elevated)",
                            color: "var(--text-secondary)",
                            fontWeight: 600,
                          }}
                        >
                          {ESTADO_OC_LABELS[t]}
                        </button>
                      ))}
                    <button
                      onClick={() => printOC(oc)}
                      title="Imprimir OC"
                      style={{
                        padding: "4px 7px",
                        borderRadius: 6,
                        border: "1px solid var(--border-default)",
                        background: "var(--bg-elevated)",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                      }}
                    >
                      <Printer size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      )}

      {/* ── Modal wizard ── */}
      <Dialog open={modalOpen} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent
          style={{
            background: "var(--bg-surface)",
            maxWidth: 620,
            maxHeight: "92vh",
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
              <Field label="ID Proyecto (opcional)">
                <input
                  value={wizard.proyectoId}
                  onChange={(e) =>
                    setWizard((w) => ({ ...w, proyectoId: e.target.value }))
                  }
                  placeholder="proyecto-id o código"
                  style={inputSt}
                />
              </Field>
              <Field label="Moneda">
                <select
                  value={wizard.moneda}
                  onChange={(e) =>
                    setWizard((w) => ({
                      ...w,
                      moneda: e.target.value as MonedaOC,
                    }))
                  }
                  style={inputSt}
                >
                  <option value="CLP">CLP (Peso Chileno)</option>
                  <option value="USD">USD (Dólar)</option>
                  <option value="UF">UF</option>
                </select>
              </Field>
            </div>
          )}

          {/* Paso 2: Ítems */}
          {step === 2 && (
            <div>
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 12,
                  }}
                >
                  <thead>
                    <tr>
                      {[
                        "Descripción",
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
                  label="Ítems"
                  value={`${wizard.items.length} líneas`}
                />
                <SummaryRow label="Moneda" value={wizard.moneda} />
                <SummaryRow label="Pago" value={wizard.condicionesPago} />
                {wizard.fechaEntregaEsperada && (
                  <SummaryRow
                    label="Entrega"
                    value={new Date(
                      wizard.fechaEntregaEsperada,
                    ).toLocaleDateString("es-CL")}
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
                La OC se creará en estado <strong>Pendiente aprobación</strong>.
              </p>

              {saveError && (
                <p style={{ color: "#dc2626", fontSize: 12 }}>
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
                disabled={step === 1 && !wizard.proveedorId}
                style={btnPrimSt}
              >
                Siguiente <ChevronRight size={14} />
              </button>
            ) : (
              <button
                onClick={submitOC}
                disabled={saving || wizard.items.length === 0}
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
        procesarRecepcionOC (writeBatch atómico) y luego recarga la lista para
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

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
