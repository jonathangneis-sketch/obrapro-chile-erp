"use client";

import React, { useState } from "react";
import {
  Package,
  Search,
  Filter,
  Plus,
  AlertTriangle,
  Box,
  ArrowDownToLine,
  ArrowUpFromLine,
  Download,
} from "lucide-react";
import {
  EngineeringCard,
  StatusBadge,
  TelemetryCard,
} from "@/components/kernel/BaseElements";
import { InputGroup, InputGroupInput } from "@/components/ui/input-group";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { motion } from "framer-motion";

const INVENTARIO_MOCK = [
  {
    id: "MAT-001",
    nombre: "Cemento Polpaico Especial 25kg",
    familia: "Obra Gruesa",
    unidad: "Saco",
    stock: 1200,
    minimo: 500,
  },
  {
    id: "MAT-002",
    nombre: "Hormigón H30 90/20/06",
    familia: "Hormigones",
    unidad: "m3",
    stock: 45,
    minimo: 50,
  },
  {
    id: "MAT-003",
    nombre: "Acero A630S 12mm",
    familia: "Fierro",
    unidad: "kg",
    stock: 8500,
    minimo: 4000,
  },
  {
    id: "MAT-004",
    nombre: 'Pino Bruto 2x2"',
    familia: "Maderas",
    unidad: "c/u",
    stock: 150,
    minimo: 300,
  },
  {
    id: "MAT-005",
    nombre: 'Clavo Corriente 3"',
    familia: "Ferretería",
    unidad: "kg",
    stock: 80,
    minimo: 100,
  },
  {
    id: "MAT-006",
    nombre: "Alambre Cocido #18",
    familia: "Ferretería",
    unidad: "kg",
    stock: 450,
    minimo: 200,
  },
];

const TAB_STYLE = {
  active: {
    borderBottom: "2px solid var(--accent)",
    color: "var(--text-primary)",
    paddingInline: "24px",
    paddingBlock: "12px",
    fontSize: "14px",
    fontWeight: 700,
    background: "none",
    cursor: "pointer",
  },
  inactive: {
    borderBottom: "2px solid transparent",
    color: "var(--text-secondary)",
    paddingInline: "24px",
    paddingBlock: "12px",
    fontSize: "14px",
    fontWeight: 700,
    background: "none",
    cursor: "pointer",
  },
};

export default function BodegaCentralPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [tab, setTab] = useState<"inventario" | "ingresos" | "egresos">(
    "inventario",
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    item: "",
    tipo: "Ingreso",
    cantidad: "",
    observaciones: "",
  });

  const getStockStatus = (stock: number, minimo: number) => {
    if (stock <= 0) return { label: "Sin Stock", variant: "red" as const };
    if (stock <= minimo)
      return { label: "Bajo Mínimo", variant: "orange" as const };
    return { label: "Stock Óptimo", variant: "green" as const };
  };

  const handleRegistrar = (e: React.FormEvent) => {
    e.preventDefault();
    setModalOpen(false);
    setForm({ item: "", tipo: "Ingreso", cantidad: "", observaciones: "" });
  };

  const bajoStockCount = INVENTARIO_MOCK.filter(
    (i) => i.stock <= i.minimo,
  ).length;
  const filtered = INVENTARIO_MOCK.filter(
    (i) =>
      i.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
      i.id.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div
      style={{
        padding: "32px 32px 96px",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        gap: "32px",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginBottom: "8px",
            }}
          >
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "12px",
                background: "rgba(255,107,43,0.1)",
                border: "1px solid rgba(255,107,43,0.2)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Package size={20} color="var(--accent)" />
            </div>
            <h1
              style={{
                fontSize: "24px",
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.02em",
                margin: 0,
              }}
            >
              Bodega Central
            </h1>
          </div>
          <p
            style={{
              fontSize: "13px",
              color: "var(--text-secondary)",
              paddingLeft: "52px",
              margin: 0,
            }}
          >
            Inventario en tiempo real, ingresos con Guía de Despacho y egresos
            de consumo.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 16px",
              background: "var(--bg-elevated)",
              border: "1px solid var(--border-default)",
              color: "var(--text-primary)",
              fontSize: "13px",
              fontWeight: 700,
              borderRadius: "12px",
              cursor: "pointer",
            }}
          >
            <Download size={16} /> Kardex
          </button>
          <button
            onClick={() => setModalOpen(true)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 20px",
              background: "var(--accent)",
              color: "#fff",
              fontSize: "13px",
              fontWeight: 700,
              borderRadius: "12px",
              cursor: "pointer",
              boxShadow: "0 4px 16px rgba(255,107,43,0.25)",
            }}
          >
            <Plus size={16} /> Registrar Movimiento
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <TelemetryCard
          label="Total Ítems"
          value={INVENTARIO_MOCK.length.toString()}
          icon={Box}
          color="navy"
        />
        <TelemetryCard
          label="Alertas de Quiebre"
          value={bajoStockCount.toString()}
          icon={AlertTriangle}
          color="red"
        />
        <TelemetryCard
          label="Ingresos (Hoy)"
          value="4"
          icon={ArrowDownToLine}
          color="cyan"
        />
        <TelemetryCard
          label="Vales Consumo"
          value="12"
          icon={ArrowUpFromLine}
          color="orange"
        />
      </div>

      {/* Tabs */}
      <div
        style={{
          borderBottom: "1px solid var(--border-default)",
          display: "flex",
          gap: "0",
        }}
      >
        {(["inventario", "ingresos", "egresos"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={tab === t ? TAB_STYLE.active : TAB_STYLE.inactive}
          >
            {t === "inventario"
              ? "Inventario Actual"
              : t === "ingresos"
                ? "Historial Ingresos"
                : "Vales de Consumo"}
          </button>
        ))}
      </div>

      {/* Inventario Table */}
      {tab === "inventario" && (
        <EngineeringCard title="Catálogo de Materiales" variant="orange">
          {/* Filtros */}
          <div
            style={{
              padding: "16px",
              borderBottom: "1px solid var(--border-default)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "16px",
              background: "var(--bg-base)",
            }}
          >
            <div style={{ width: "100%", maxWidth: "384px" }}>
              <InputGroup>
                <div
                  style={{
                    paddingLeft: "12px",
                    paddingRight: "8px",
                    display: "flex",
                    alignItems: "center",
                    color: "var(--text-muted)",
                  }}
                >
                  <Search size={16} />
                </div>
                <InputGroupInput
                  placeholder="Buscar material o SKU..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="bg-transparent border-none focus:ring-0 text-sm"
                />
              </InputGroup>
            </div>
            <button
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 16px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
                color: "var(--text-secondary)",
                fontSize: "13px",
                fontWeight: 700,
                borderRadius: "8px",
                cursor: "pointer",
              }}
            >
              <Filter size={16} /> Familia
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
              }}
            >
              <thead>
                <tr
                  style={{
                    background: "var(--bg-elevated)",
                    borderBottom: "1px solid var(--border-default)",
                  }}
                >
                  {[
                    "Código",
                    "Descripción",
                    "Familia",
                    "Unidad",
                    "Stock Actual",
                    "Mínimo",
                    "Estado",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "12px 16px",
                        fontSize: "10px",
                        textTransform: "uppercase",
                        letterSpacing: "0.12em",
                        color: "var(--text-muted)",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        textAlign:
                          h === "Stock Actual" || h === "Mínimo"
                            ? "right"
                            : "left",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, i) => {
                  const status = getStockStatus(item.stock, item.minimo);
                  const alerta = item.stock <= item.minimo;
                  return (
                    <motion.tr
                      key={item.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                        cursor: "pointer",
                      }}
                      onMouseEnter={(e) =>
                        ((
                          e.currentTarget as HTMLTableRowElement
                        ).style.background = "var(--bg-elevated)")
                      }
                      onMouseLeave={(e) =>
                        ((
                          e.currentTarget as HTMLTableRowElement
                        ).style.background = "transparent")
                      }
                    >
                      <td
                        style={{
                          padding: "16px",
                          fontFamily: "monospace",
                          fontWeight: 700,
                          color: "var(--text-muted)",
                          fontSize: "13px",
                        }}
                      >
                        {item.id}
                      </td>
                      <td
                        style={{
                          padding: "16px",
                          fontWeight: 600,
                          color: "var(--text-primary)",
                          fontSize: "13px",
                        }}
                      >
                        {item.nombre}
                      </td>
                      <td
                        style={{
                          padding: "16px",
                          color: "var(--text-secondary)",
                          fontSize: "13px",
                        }}
                      >
                        {item.familia}
                      </td>
                      <td
                        style={{
                          padding: "16px",
                          color: "var(--text-muted)",
                          fontSize: "13px",
                        }}
                      >
                        {item.unidad}
                      </td>
                      <td
                        style={{
                          padding: "16px",
                          fontFamily: "monospace",
                          fontWeight: 700,
                          textAlign: "right",
                          color: alerta
                            ? "var(--accent)"
                            : "var(--text-primary)",
                          fontSize: "13px",
                        }}
                      >
                        {item.stock.toLocaleString("es-CL")}
                      </td>
                      <td
                        style={{
                          padding: "16px",
                          fontFamily: "monospace",
                          textAlign: "right",
                          color: "var(--text-muted)",
                          fontSize: "13px",
                        }}
                      >
                        {item.minimo.toLocaleString("es-CL")}
                      </td>
                      <td style={{ padding: "16px" }}>
                        <StatusBadge
                          status={status.label}
                          variant={status.variant}
                        />
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </EngineeringCard>
      )}

      {tab !== "inventario" && (
        <div
          style={{
            padding: "48px",
            textAlign: "center",
            border: "1px dashed var(--border-default)",
            borderRadius: "16px",
            background: "var(--bg-surface)",
          }}
        >
          <AlertTriangle
            size={32}
            color="var(--text-muted)"
            style={{ margin: "0 auto 16px" }}
          />
          <h3
            style={{
              color: "var(--text-primary)",
              fontWeight: 700,
              marginBottom: "8px",
            }}
          >
            Vista en construcción
          </h3>
          <p style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
            La tabla de historial estará disponible pronto.
          </p>
        </div>
      )}

      {/* Modal Registrar Movimiento */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          style={{ background: "var(--bg-surface)", maxWidth: 480 }}
        >
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>
              Registrar Movimiento
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={handleRegistrar}
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Material / SKU
              </label>
              <select
                value={form.item}
                onChange={(e) => setForm({ ...form, item: e.target.value })}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: 14,
                }}
                required
              >
                <option value="">Seleccione material...</option>
                {INVENTARIO_MOCK.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} - {m.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 16,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                  }}
                >
                  Tipo de Movimiento
                </label>
                <select
                  value={form.tipo}
                  onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-primary)",
                    fontSize: 14,
                  }}
                >
                  <option value="Ingreso">Ingreso (Entrada)</option>
                  <option value="Egreso">Egreso (Consumo)</option>
                </select>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                  }}
                >
                  Cantidad
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.cantidad}
                  onChange={(e) =>
                    setForm({ ...form, cantidad: e.target.value })
                  }
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-primary)",
                    fontSize: 14,
                  }}
                  placeholder="0.00"
                  required
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: "var(--text-secondary)",
                }}
              >
                Observaciones
              </label>
              <textarea
                value={form.observaciones}
                onChange={(e) =>
                  setForm({ ...form, observaciones: e.target.value })
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: "1px solid var(--border-default)",
                  background: "var(--bg-base)",
                  color: "var(--text-primary)",
                  fontSize: 14,
                  minHeight: 80,
                }}
                placeholder="Nº Guía, solicitante, etc."
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 12,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  padding: "8px 16px",
                  background: "transparent",
                  border: "1px solid var(--border-default)",
                  borderRadius: 8,
                  color: "var(--text-secondary)",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="submit"
                style={{
                  padding: "8px 16px",
                  background: "var(--accent)",
                  border: "none",
                  borderRadius: 8,
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Guardar Movimiento
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
