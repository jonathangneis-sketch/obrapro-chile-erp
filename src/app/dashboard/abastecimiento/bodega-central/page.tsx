"use client";

import { fechaISOChile } from "@/lib/utils/fechaChile";
import React, { useState, useMemo } from "react";
import { toast } from "sonner";
import { useProject } from "@/contexts/ProjectContext";
import { useBodega } from "@/hooks/useBodega";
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


import { BackLink } from "@/components/kernel/BackLink";
import { usePartidasProyecto } from "@/hooks/usePartidasProyecto";
import { SelectorPartida } from "@/components/abastecimiento/SelectorPartida";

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

/** Formatea un Timestamp de Firestore (o Date) a "dd-mm-aaaa hh:mm". */
function fmtFecha(fecha: unknown): string {
  const d =
    (fecha as { toDate?: () => Date })?.toDate?.() ??
    (fecha instanceof Date ? fecha : null);
  if (!d) return "—";
  return d.toLocaleString("es-CL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function BodegaCentralPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [tab, setTab] = useState<"inventario" | "ingresos" | "egresos">(
    "inventario",
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [familiaFiltro, setFamiliaFiltro] = useState("");
  const [modalMaterial, setModalMaterial] = useState(false);
  const [guardandoMaterial, setGuardandoMaterial] = useState(false);
  const [materialForm, setMaterialForm] = useState({
    nombre: "",
    unidad: "",
    categoria: "",
    stockCritico: "",
    precioUnitarioRef: "",
  });
  const [form, setForm] = useState({
    item: "",
    tipo: "Ingreso",
    cantidad: "",
    partidaId: "",
    observaciones: "",
  });

  // ⚠ Barrido #4 Fase 2 (21-jul): antes esta página mostraba INVENTARIO_MOCK
  // (Cemento Polpaico 1200 sacos…) y KPIs quemadas ("Ingresos Hoy: 4",
  // "Vales Consumo: 12") como si fueran reales. Ahora lee la bodega REAL del
  // proyecto activo vía useBodega. La bodega es por-proyecto (Firestore
  // proyectos/{id}/...), así que se enlaza al proyecto activo del contexto.
  const { activeProject } = useProject();
  const proyectoId = activeProject?.id ?? "";
  const { items, movimientos, loading, error, entrar, salir, crearItem } = useBodega(proyectoId);
  const { partidas, loading: cargandoPartidas } = usePartidasProyecto(proyectoId);
  const sinProyecto = !proyectoId;
  const [guardandoMovimiento, setGuardandoMovimiento] = useState(false);
  const itemSeleccionado = items.find((it) => it.id === form.item);

  // View-model: dominio ItemBodega → columnas de la tabla (mismos nombres que
  // usaba el mock para no tocar el render).
  const inventario = useMemo(
    () =>
      items.map((it) => ({
        id: it.id,
        codigo: it.recursoCodigo ?? it.id.slice(0, 6).toUpperCase(),
        nombre: it.nombre,
        familia: it.categoria ?? "—",
        unidad: it.unidad,
        stock: it.stockActual,
        minimo: it.stockCritico,
      })),
    [items],
  );

  // KPIs de movimientos: ingresos (ENTRADA) y vales de consumo (SALIDA) de HOY.
  const inicioHoy = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const { ingresosHoy, valesConsumoHoy } = useMemo(() => {
    let ing = 0;
    let val = 0;
    for (const m of movimientos) {
      const fecha = (m.fecha as { toDate?: () => Date })?.toDate?.();
      if (!fecha || fecha < inicioHoy) continue;
      if (m.tipo === "ENTRADA") ing++;
      else if (m.tipo === "SALIDA") val++;
    }
    return { ingresosHoy: ing, valesConsumoHoy: val };
  }, [movimientos, inicioHoy]);

  // Movimientos filtrados por la pestaña activa (ingresos = ENTRADA,
  // egresos = SALIDA), ordenados del más reciente al más antiguo.
  const movimientosTab = useMemo(() => {
    const objetivo = tab === "ingresos" ? "ENTRADA" : "SALIDA";
    return movimientos
      .filter((m) => m.tipo === objetivo)
      .sort((a, b) => {
        const fa = (a.fecha as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const fb = (b.fecha as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return fb - fa;
      });
  }, [movimientos, tab]);

  const getStockStatus = (stock: number, minimo: number) => {
    if (stock <= 0) return { label: "Sin Stock", variant: "red" as const };
    if (stock <= minimo)
      return { label: "Bajo Mínimo", variant: "orange" as const };
    return { label: "Stock Óptimo", variant: "green" as const };
  };

  // Kardex = el historial completo de movimientos de la bodega (antes el
  // botón "Kardex" no tenía onClick). Exporta ENTRADA y SALIDA a CSV con
  // separador ";" y BOM UTF-8 (mismo formato que usa RRHH en
  // exportarNominaCSV) para que Excel en configuración regional chilena lo
  // abra directo, sin asistente de importación y sin romper las tildes.
  const handleExportarKardex = () => {
    if (movimientos.length === 0) {
      toast.info("No hay movimientos registrados todavía en este proyecto.");
      return;
    }
    const encabezados = [
      "Fecha", "Ítem", "Tipo", "Cantidad", "Stock Anterior", "Stock Resultante",
      "OC", "Partida", "Responsable", "Observación",
    ];
    const filas = [...movimientos]
      .sort((a, b) => {
        const fa = (a.fecha as { toMillis?: () => number })?.toMillis?.() ?? 0;
        const fb = (b.fecha as { toMillis?: () => number })?.toMillis?.() ?? 0;
        return fb - fa;
      })
      .map((m) => [
        fmtFecha(m.fecha),
        m.itemNombre,
        m.tipo === "ENTRADA" ? "Ingreso" : "Salida",
        String(m.cantidad),
        String(m.stockAnterior),
        String(m.stockResultante),
        m.ocNumero ?? "",
        m.partidaCodigo ?? "",
        m.responsableNombre ?? "",
        m.observacion ?? "",
      ]);
    const csv = [encabezados, ...filas]
      .map((fila) => fila.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";"))
      .join("\r\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kardex_${proyectoId}_${fechaISOChile()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ⚠ Auditoría 4-ago-2026: este handler cerraba el modal y limpiaba el
  // formulario sin llamar nunca a entrar()/salir() del hook — el material
  // "registrado" nunca se guardaba en ningún lado. Ahora sí muta stock real.
  const handleRegistrar = async (e: React.FormEvent) => {
    e.preventDefault();
    const cantidad = Number(form.cantidad);
    if (!form.item || !cantidad || cantidad <= 0) {
      toast.error("Selecciona un material y una cantidad válida.");
      return;
    }
    setGuardandoMovimiento(true);
    try {
      if (form.tipo === "Ingreso") {
        await entrar(form.item, cantidad, form.observaciones || undefined);
        toast.success("Ingreso registrado.");
      } else {
        if (!form.partidaId) {
          toast.error("Selecciona la partida que consume esta salida.");
          setGuardandoMovimiento(false);
          return;
        }
        // La action valida que la partida exista en el presupuesto del proyecto
        // y que haya stock; el código se desnormaliza para el kardex.
        const partida = partidas.find((p) => p.id === form.partidaId);
        await salir(
          form.item,
          cantidad,
          form.partidaId,
          partida?.codigo ?? "",
          form.observaciones || undefined,
        );
        toast.success("Salida registrada.");
      }
      setModalOpen(false);
      setForm({ item: "", tipo: "Ingreso", cantidad: "", partidaId: "", observaciones: "" });
    } catch (err) {
      console.error("Error al registrar movimiento de bodega:", err);
      toast.error(err instanceof Error ? err.message : "No se pudo registrar el movimiento.");
    } finally {
      setGuardandoMovimiento(false);
    }
  };

  const bajoStockCount = inventario.filter(
    (i) => i.stock <= i.minimo,
  ).length;
  const familias = useMemo(
    () =>
      Array.from(new Set(inventario.map((i) => i.familia).filter((f) => f && f !== "—"))).sort(
        (a, b) => a.localeCompare(b, "es"),
      ),
    [inventario],
  );
  const filtered = inventario.filter(
    (i) =>
      (!familiaFiltro || i.familia === familiaFiltro) &&
      (i.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
        i.codigo.toLowerCase().includes(searchTerm.toLowerCase())),
  );

  const handleCrearMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!materialForm.nombre.trim() || !materialForm.unidad.trim()) {
      toast.error("Indica el nombre y la unidad del material.");
      return;
    }
    setGuardandoMaterial(true);
    try {
      await crearItem({
        nombre: materialForm.nombre.trim(),
        unidad: materialForm.unidad.trim(),
        categoria: materialForm.categoria.trim() || undefined,
        stockCritico: Number(materialForm.stockCritico) || 0,
        precioUnitarioRef: Number(materialForm.precioUnitarioRef) || 0,
        partidasVinculadas: [],
      });
      toast.success("Material creado. Registra su primer ingreso.");
      setModalMaterial(false);
      setMaterialForm({ nombre: "", unidad: "", categoria: "", stockCritico: "", precioUnitarioRef: "" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo crear el material.");
    } finally {
      setGuardandoMaterial(false);
    }
  };

  return (
    <div
      className="px-4 pt-4 pb-24 @xl:px-8 @xl:pt-8"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "32px",
      }}
    >
      <BackLink href="/dashboard/abastecimiento" label="Volver a Abastecimiento" />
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
        <div style={{ minWidth: 0 }}>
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
                background: "color-mix(in srgb, var(--primary) 10%, transparent)",
                border: "1px solid color-mix(in srgb, var(--primary) 20%, transparent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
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
              Bodega de Obra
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
            Inventario en tiempo real del proyecto activo: ingresos con Guía de
            Despacho y egresos de consumo.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <button
            onClick={handleExportarKardex}
            disabled={sinProyecto}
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
              cursor: sinProyecto ? "not-allowed" : "pointer",
              opacity: sinProyecto ? 0.5 : 1,
            }}
          >
            <Download size={16} /> Kardex
          </button>
          <button
            onClick={() => setModalMaterial(true)}
            disabled={sinProyecto}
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
              cursor: sinProyecto ? "not-allowed" : "pointer",
              opacity: sinProyecto ? 0.5 : 1,
            }}
          >
            <Package size={16} /> Nuevo material
          </button>
          <button
            onClick={() => setModalOpen(true)}
            disabled={sinProyecto}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 20px",
              background: "var(--accent)",
              color: "var(--text-inverse)",
              fontSize: "13px",
              fontWeight: 700,
              borderRadius: "12px",
              cursor: sinProyecto ? "not-allowed" : "pointer",
              opacity: sinProyecto ? 0.5 : 1,
              boxShadow: "0 4px 16px color-mix(in srgb, var(--primary) 25%, transparent)",
            }}
          >
            <Plus size={16} /> Registrar Movimiento
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 12,
            borderRadius: 8,
            fontSize: 13,
            color: "var(--status-error)",
            background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
          }}
        >
          {error}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 @lg:grid-cols-2 @4xl:grid-cols-4 gap-4">
        <TelemetryCard
          label="Total Ítems"
          value={sinProyecto ? "—" : loading ? "…" : inventario.length.toString()}
          icon={Box}
          color="navy"
        />
        <TelemetryCard
          label="Alertas de Quiebre"
          value={sinProyecto ? "—" : loading ? "…" : bajoStockCount.toString()}
          icon={AlertTriangle}
          color="red"
        />
        <TelemetryCard
          label="Ingresos (Hoy)"
          value={sinProyecto ? "—" : loading ? "…" : ingresosHoy.toString()}
          icon={ArrowDownToLine}
          color="cyan"
        />
        <TelemetryCard
          label="Vales Consumo (Hoy)"
          value={sinProyecto ? "—" : loading ? "…" : valesConsumoHoy.toString()}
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
          overflowX: "auto",
        }}
      >
        {(["inventario", "ingresos", "egresos"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{ ...(tab === t ? TAB_STYLE.active : TAB_STYLE.inactive), flexShrink: 0, whiteSpace: "nowrap" }}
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
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                color: "var(--text-secondary)",
                fontSize: "13px",
                fontWeight: 700,
                maxWidth: "100%",
                minWidth: 0,
              }}
            >
              <Filter size={16} style={{ flexShrink: 0 }} />
              <select
                aria-label="Filtrar por familia"
                value={familiaFiltro}
                onChange={(e) => setFamiliaFiltro(e.target.value)}
                style={{
                  padding: "8px 12px",
                  background: "var(--bg-elevated)",
                  border: "1px solid var(--border-default)",
                  color: "var(--text-primary)",
                  fontSize: "13px",
                  borderRadius: "8px",
                  maxWidth: "100%",
                  minWidth: 0,
                }}
              >
                <option value="">Todas las familias</option>
                {familias.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ overflowX: "auto" }}>
            <div className="overflow-x-auto">
              <table
                style={{
                  width: "100%",
                  minWidth: 760,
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
                  {(sinProyecto || loading || filtered.length === 0) && (
                    <tr>
                      <td
                        colSpan={7}
                        style={{
                          padding: "48px 16px",
                          textAlign: "center",
                          color: "var(--text-muted)",
                          fontSize: "13px",
                        }}
                      >
                        {sinProyecto
                          ? "Selecciona un proyecto activo para ver su bodega."
                          : loading
                            ? "Cargando inventario…"
                            : inventario.length === 0
                              ? "Bodega sin inventario. Crea el primer material con «Nuevo material» o recibe una OC."
                              : "Ningún material coincide con la búsqueda o la familia elegida."}
                      </td>
                    </tr>
                  )}
                  {!sinProyecto &&
                    !loading &&
                    filtered.map((item, i) => {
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
                            whiteSpace: "nowrap",
                          }}
                        >
                          {item.codigo}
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
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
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
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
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
          </div>
        </EngineeringCard>
      )}

      {tab !== "inventario" && (
        <EngineeringCard
          title={tab === "ingresos" ? "Historial de Ingresos" : "Historial de Egresos (Vales de Consumo)"}
          variant="orange"
        >
          <div style={{ overflowX: "auto" }}>
            <div className="overflow-x-auto">
              <table
                style={{ width: "100%", minWidth: 720, borderCollapse: "collapse", textAlign: "left" }}
              >
                <thead>
                  <tr
                    style={{
                      background: "var(--bg-elevated)",
                      borderBottom: "1px solid var(--border-default)",
                    }}
                  >
                    {[
                      "Fecha",
                      "Material",
                      "Cantidad",
                      "Stock Resultante",
                      tab === "ingresos" ? "Orden de Compra" : "Partida",
                      "Responsable",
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
                            h === "Cantidad" || h === "Stock Resultante"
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
                  {(sinProyecto || loading || movimientosTab.length === 0) && (
                    <tr>
                      <td
                        colSpan={6}
                        style={{
                          padding: "48px 16px",
                          textAlign: "center",
                          color: "var(--text-muted)",
                          fontSize: "13px",
                        }}
                      >
                        {sinProyecto
                          ? "Selecciona un proyecto activo para ver su bodega."
                          : loading
                            ? "Cargando movimientos…"
                            : tab === "ingresos"
                              ? "Aún no hay ingresos registrados en esta bodega."
                              : "Aún no hay egresos registrados en esta bodega."}
                      </td>
                    </tr>
                  )}
                  {!sinProyecto &&
                    !loading &&
                    movimientosTab.map((m) => (
                      <tr
                        key={m.id}
                        style={{ borderBottom: "1px solid var(--border-subtle)" }}
                      >
                        <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          {fmtFecha(m.fecha)}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-primary)", fontWeight: 600 }}>
                          {m.itemNombre}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", fontWeight: 700, textAlign: "right", color: tab === "ingresos" ? "var(--status-success)" : "var(--status-error)", whiteSpace: "nowrap" }}>
                          {tab === "ingresos" ? "+" : "−"}
                          {m.cantidad}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", textAlign: "right", color: "var(--text-secondary)", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                          {m.stockResultante}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>
                          {tab === "ingresos"
                            ? m.ocNumero ?? "—"
                            : m.partidaCodigo ?? "—"}
                        </td>
                        <td style={{ padding: "12px 16px", fontSize: "13px", color: "var(--text-secondary)" }}>
                          {m.responsableNombre}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </EngineeringCard>
      )}

      {/* Modal Registrar Movimiento */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent
          style={{ background: "var(--bg-surface)", maxWidth: "min(480px, calc(100vw - 2rem))", maxHeight: "90dvh", overflowY: "auto" }}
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
                onChange={(e) => setForm({ ...form, item: e.target.value, partidaId: "" })}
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
                {inventario.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.codigo} - {m.nombre} ({m.unidad})
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(180px, 100%), 1fr))",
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

            {form.tipo === "Egreso" && (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: "var(--text-secondary)",
                  }}
                >
                  Partida que consume
                </label>
                <SelectorPartida
                  partidas={partidas}
                  loading={cargandoPartidas}
                  value={form.partidaId || undefined}
                  placeholder="Seleccione partida..."
                  onChange={(pid) => setForm({ ...form, partidaId: pid ?? "" })}
                  style={{ padding: "10px 12px", borderRadius: 8, background: "var(--bg-base)", fontSize: 14 }}
                />
                {!cargandoPartidas && partidas.length === 0 && (
                  <p style={{ fontSize: 12, color: "var(--status-warning)", margin: 0 }}>
                    Este proyecto no tiene partidas en su presupuesto: carga el presupuesto para poder
                    imputar consumos.
                  </p>
                )}
              </div>
            )}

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
                flexWrap: "wrap",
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
                disabled={guardandoMovimiento}
                style={{
                  padding: "8px 16px",
                  background: "var(--accent)",
                  border: "none",
                  borderRadius: 8,
                  color: "var(--text-inverse)",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: guardandoMovimiento ? "wait" : "pointer",
                  opacity: guardandoMovimiento ? 0.6 : 1,
                }}
              >
                {guardandoMovimiento ? "Guardando..." : "Guardar Movimiento"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Nuevo Material: sin ficha no hay a qué registrar ingresos ni consumos */}
      <Dialog open={modalMaterial} onOpenChange={setModalMaterial}>
        <DialogContent style={{ background: "var(--bg-surface)", maxWidth: "min(480px, calc(100vw - 2rem))", maxHeight: "90dvh", overflowY: "auto" }}>
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>Nuevo material</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={handleCrearMaterial}
            style={{ display: "flex", flexDirection: "column", gap: 14 }}
          >
            {(
              [
                ["nombre", "Nombre *", "Cemento Polpaico 25 kg", "text"],
                ["unidad", "Unidad *", "sc, kg, m3, un…", "text"],
                ["categoria", "Familia (opcional)", "Hormigón, Acero, Eléctrico…", "text"],
                ["stockCritico", "Stock crítico (alerta)", "0", "number"],
                ["precioUnitarioRef", "Precio de referencia neto (CLP)", "0", "number"],
              ] as const
            ).map(([campo, etiqueta, ph, tipo]) => (
              <div key={campo} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>
                  {etiqueta}
                </label>
                <input
                  type={tipo}
                  min={tipo === "number" ? 0 : undefined}
                  step={tipo === "number" ? "any" : undefined}
                  value={materialForm[campo]}
                  onChange={(e) => setMaterialForm({ ...materialForm, [campo]: e.target.value })}
                  placeholder={ph}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 8,
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-primary)",
                    fontSize: 14,
                  }}
                />
              </div>
            ))}
            <p style={{ fontSize: 12, color: "var(--text-muted)", margin: 0 }}>
              El stock parte en 0: se mueve solo con ingresos (recepción de OC o ingreso manual) y
              queda auditado en el kardex.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 12 }}>
              <button
                type="button"
                onClick={() => setModalMaterial(false)}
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
                disabled={guardandoMaterial}
                style={{
                  padding: "8px 16px",
                  background: "var(--accent)",
                  border: "none",
                  borderRadius: 8,
                  color: "var(--text-inverse)",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: guardandoMaterial ? "wait" : "pointer",
                  opacity: guardandoMaterial ? 0.6 : 1,
                }}
              >
                {guardandoMaterial ? "Guardando..." : "Crear material"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
