"use client";
import { toast } from "sonner";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { FinanzasRepository } from "@/lib/repositories/FinanzasRepository";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { finanzasApplicationService } from "@/lib/services/finanzasApplicationService";
import type { FacturaFinanzas } from "@/lib/repositories/FinanzasRepository";
import { calcularCostoEmpleador } from "@/lib/domain/hr/costoEmpleador";
import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { aInicioDeDia, diasHastaFecha, formatFechaCL } from "@/lib/utils/fechaChile";

// ─── Tipos ────────────────────────────────────────────────────────────────────

// FacturaFinanzas importada desde FinanzasRepository — no redeclarar

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatCLP = (val: number): string =>
  val.toLocaleString("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  });

const formatMillones = (val: number): string => {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
  if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(0)}K`;
  return formatCLP(val);
};

const isEmitida = (tipo: string) => tipo.toLowerCase().startsWith("emitida");
const isRecibida = (tipo: string) => tipo.toLowerCase().startsWith("recibida");

/**
 * Días entre hoy y una fecha ISO (positivo = falta, negativo = vencida).
 */
function diasHasta(fechaISO: string): number {
  return diasHastaFecha(fechaISO) ?? 9999;
}

/**
 * Inicio de la semana (lunes) para una fecha dada.
 */
function inicioSemana(d: Date): Date {
  const copia = new Date(d);
  const dia = copia.getDay(); // 0=dom
  const diff = dia === 0 ? -6 : 1 - dia;
  copia.setDate(copia.getDate() + diff);
  copia.setHours(0, 0, 0, 0);
  return copia;
}

/**
 * Genera labels para las próximas 8 semanas.
 */
function get8Semanas(): { label: string; inicio: Date; fin: Date }[] {
  const hoy = new Date();
  const inicioHoy = inicioSemana(hoy);
  return Array.from({ length: 8 }, (_, i) => {
    const ini = new Date(inicioHoy);
    ini.setDate(ini.getDate() + i * 7);
    const fin = new Date(ini);
    fin.setDate(fin.getDate() + 6);
    const label = `S${i + 1} ${ini.getDate()}/${ini.getMonth() + 1}`;
    return { label, inicio: ini, fin };
  });
}

// ─── Tooltip personalizado ────────────────────────────────────────────────────

interface TooltipPayloadItem {
  name: string;
  value: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function CustomAreaTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: "var(--bg-elevated)",
        border: "1px solid var(--border-default)",
        borderRadius: "8px",
        padding: "10px 14px",
        fontSize: "12px",
        color: "var(--text-primary)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p
        style={{
          fontWeight: 700,
          marginBottom: "6px",
          color: "var(--text-secondary)",
        }}
      >
        {label}
      </p>
      {payload.map((p) => (
        <p key={p.name} style={{ color: p.color, margin: "2px 0" }}>
          Saldo proyectado: {formatCLP(p.value)}
        </p>
      ))}
    </div>
  );
}

// ─── Módulo principal ─────────────────────────────────────────────────────────

function FlujoCajaModule() {
  const { user, sesion } = useAuth();
  const [facturas, setFacturas] = useState<FacturaFinanzas[]>([]);
  const [loading, setLoading] = useState(true);
  const [sinSueldoCount, setSinSueldoCount] = useState(0);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false);
      return;
    }
    const fetchData = async () => {
      try {
        const hrRepo = new HRRepository();
        const [docs, trabajadores, liquidaciones] = await Promise.all([
          finanzasApplicationService.listarFacturas(sesion.organizationId),
          FinanzasRepository.getTrabajadoresActivos(sesion.organizationId),
          hrRepo.listLiquidaciones(sesion.organizationId),
        ]);

        let totalNomina = 0;
        let countSinSueldo = 0;

        // Última liquidación de cada trabajador. `listLiquidaciones` NO viene
        // ordenada (solo where+limit), así que se elige por periodo más reciente;
        // antes se tomaba la primera que llegara, que podía ser de meses atrás.
        const liquidacionesPorTrabajador = new Map<string, (typeof liquidaciones)[number]>();
        for (const liq of liquidaciones) {
          const previa = liquidacionesPorTrabajador.get(liq.trabajadorId);
          if (!previa || (liq.periodo ?? "") > (previa.periodo ?? "")) {
            liquidacionesPorTrabajador.set(liq.trabajadorId, liq);
          }
        }

        trabajadores.forEach((t) => {
          const ultimaLiq = liquidacionesPorTrabajador.get(t.id);
          
          let imponible = 0;
          let noImponible = 0;

          if (ultimaLiq) {
            imponible = ultimaLiq.totalImponible;
            noImponible = ultimaLiq.totalNoImponible ?? 0;
          } else if (t.sueldoBase) {
            imponible = t.sueldoBase;
          } else {
            countSinSueldo++;
          }

          if (imponible > 0 || noImponible > 0) {
            const costo = calcularCostoEmpleador({
              totalImponible: imponible,
              totalNoImponible: noImponible,
              //  - The repository might not include it in the stripped type, default to indefinido
              tipoContrato: (t as any).tipoContrato || "indefinido",
            });
            totalNomina += costo.costoTotalEmpleador;
          }
        });

        setSinSueldoCount(countSinSueldo);

        // Inyectar nómina como facturas virtuales (egresos) para fin de este mes y fin del próximo.
        // Si ya existe la obligación REAL de ese período (CxP `origen: "nomina"`
        // generada al liquidar / generar Previred), no se proyecta de nuevo:
        // sumaría dos veces el mismo egreso.
        const periodosConNominaReal = new Set(
          docs
            .filter((f) => f.origen === "nomina" && f.estado === "Pendiente" && f.periodo)
            .map((f) => f.periodo as string),
        );
        if (totalNomina > 0) {
          const hoy = new Date();
          const proyectar = (desplazamientoMeses: number, id: string) => {
            const finMes = new Date(
              hoy.getFullYear(),
              hoy.getMonth() + desplazamientoMeses + 1,
              0,
            );
            const periodo = `${finMes.getFullYear()}-${String(finMes.getMonth() + 1).padStart(2, "0")}`;
            if (periodosConNominaReal.has(periodo)) return;
            const iso = (d: Date) =>
              `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            docs.push({
              id,
              organizationId: sesion.organizationId,
              numeroFactura: "N/A",
              entidad: "Nómina de Trabajadores (RRHH)",
              tipo: "Recibida",
              monto: totalNomina,
              fechaEmision: iso(hoy),
              fechaVencimiento: iso(finMes),
              estado: "Pendiente",
              esProyectado: true, // Marcado
            } as any);
          };
          proyectar(0, "nomina-virtual-1");
          proyectar(1, "nomina-virtual-2");
        }

        setFacturas(docs);
      } catch (err) {
        console.error("[FlujoCaja] Error Firestore:", err);
        toast.error("Ocurrió un error en la operación.");
        setFacturas([]);
      } finally {
        setLoading(false);
      }
    };
    void fetchData();
  }, [user?.uid, sesion?.organizationId]);

  // ── Pendientes ordenadas por vencimiento ───────────────────────────────────
  const pendientesOrdenadas = useMemo(() => {
    return facturas
      .filter((f) => f.estado === "Pendiente")
      .map((f) => ({ ...f, dias: diasHasta(f.fechaVencimiento) }))
      .sort((a, b) => a.dias - b.dias);
  }, [facturas]);

  const pendientesACobrar = pendientesOrdenadas.filter((f) =>
    isEmitida(f.tipo),
  );
  const pendientesAPagar = pendientesOrdenadas.filter((f) =>
    isRecibida(f.tipo),
  );

  // Combinar y ordenar por días asc para tabla
  const tablaAlertas = useMemo(() => {
    return [...pendientesACobrar, ...pendientesAPagar].sort(
      (a, b) => a.dias - b.dias,
    );
  }, [pendientesACobrar, pendientesAPagar]);

  // ── Resumen próximos 30 días ───────────────────────────────────────────────
  const porCobrar30d = useMemo(
    () =>
      pendientesACobrar
        .filter((f) => f.dias >= 0 && f.dias <= 30)
        .reduce((s, f) => s + f.monto, 0),
    [pendientesACobrar],
  );
  const porPagar30d = useMemo(
    () =>
      pendientesAPagar
        .filter((f) => f.dias >= 0 && f.dias <= 30)
        .reduce((s, f) => s + f.monto, 0),
    [pendientesAPagar],
  );

  // ── Gráfico de saldo acumulado por semanas ─────────────────────────────────
  const semanas8 = useMemo(() => get8Semanas(), []);

  const chartData = useMemo(() => {
    // Saldo inicial = total cobrado - total pagado históricamente (estado Pagada)
    const saldoInicial =
      facturas
        .filter((f) => isEmitida(f.tipo) && f.estado === "Pagada")
        .reduce((s, f) => s + f.monto, 0) -
      facturas
        .filter((f) => isRecibida(f.tipo) && f.estado === "Pagada")
        .reduce((s, f) => s + f.monto, 0);

    // Construimos los datos semana a semana con saldo acumulado via reduce
    type SemanaEntry = { semana: string; Saldo: number };
    const semanasConDelta = semanas8.map(({ label, inicio, fin }, idx) => {
      // Lo vencido y aún pendiente se espera (o se debe) de inmediato: entra
      // en la primera semana. Antes quedaba fuera de toda la proyección, y un
      // pago atrasado no restaba al saldo proyectado.
      const enSemana = (venc: string) => {
        const fv = aInicioDeDia(venc);
        if (fv === null) return false;
        if (idx === 0 && fv < inicio) return true;
        return fv >= inicio && fv <= fin;
      };
      const cobros = facturas
        .filter((f) => isEmitida(f.tipo) && f.estado === "Pendiente")
        .filter((f) => enSemana(f.fechaVencimiento))
        .reduce((s, f) => s + f.monto, 0);
      const pagos = facturas
        .filter((f) => isRecibida(f.tipo) && f.estado === "Pendiente")
        .filter((f) => enSemana(f.fechaVencimiento))
        .reduce((s, f) => s + f.monto, 0);
      return { semana: label, delta: cobros - pagos };
    });

    return semanasConDelta.reduce<SemanaEntry[]>((acc, { semana, delta }) => {
      const prevSaldo =
        acc.length > 0 ? acc[acc.length - 1].Saldo : saldoInicial;
      return [...acc, { semana, Saldo: prevSaldo + delta }];
    }, []);
  }, [facturas, semanas8]);

  // ── Color del saldo según tendencia ───────────────────────────────────────
  const saldoFinal = chartData[chartData.length - 1]?.Saldo ?? 0;
  const saldoColor =
    saldoFinal >= 0
      ? "var(--primary, #2D6BE4)"
      : "var(--status-error, var(--status-error))";

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        <div
          style={{
            height: "32px",
            width: "220px",
            background: "var(--bg-elevated)",
            borderRadius: "8px",
          }}
        />
        <div
          style={{
            height: "220px",
            background: "var(--bg-elevated)",
            borderRadius: "12px",
          }}
        />
        <div
          style={{
            height: "300px",
            background: "var(--bg-elevated)",
            borderRadius: "12px",
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        <h1
          className="break-words"
          style={{
            fontFamily: "var(--font-display, 'Sora', sans-serif)",
            fontSize: "22px",
            fontWeight: 700,
            color: "var(--text-primary)",
            margin: 0,
          }}
        >
          Cerebro Financiero (Flujo de Caja)
        </h1>
        <p
          style={{
            fontSize: "13px",
            color: "var(--text-secondary)",
            marginTop: "4px",
          }}
        >
          Proyección global de ingresos y egresos (Incluye Nómina de RRHH
          proyectada)
        </p>

        {sinSueldoCount > 0 && (
          <div className="mt-4 p-3 bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] rounded-lg flex items-center gap-3">
            <AlertTriangle size={16} className="text-[var(--status-warning)] shrink-0" />
            <p className="text-xs font-semibold text-[var(--status-warning)] m-0 min-w-0">
              {sinSueldoCount} trabajador{sinSueldoCount === 1 ? "" : "es"} sin sueldo registrado — la proyección de nómina no {sinSueldoCount === 1 ? "lo" : "los"} incluye.
            </p>
          </div>
        )}
      </motion.div>

      {/* ── Resumen proyectado (2 cards) ─────────────────────────────────── */}
      <div
        className="grid grid-cols-1 @2xl:grid-cols-2"
        style={{
          gap: "16px",
        }}
      >
        {/* Por Cobrar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.04 }}
          className="min-w-0 p-4 @md:p-6"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "12px",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              marginBottom: "12px",
            }}
          >
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "8px",
                background: "color-mix(in srgb, var(--status-success) 12%, transparent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                color: "var(--status-success, #16A34A)",
              }}
            >
              <TrendingUp size={17} />
            </div>
            <span
              style={{
                fontSize: "10.5px",
                fontWeight: 700,
                color: "var(--text-secondary)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              Por Cobrar (próx 30d)
            </span>
          </div>
          <p
            style={{
              fontFamily: "var(--font-mono, monospace)",
              fontSize: "26px",
              fontWeight: 700,
              color: "var(--status-success, #16A34A)",
              margin: 0,
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={formatCLP(porCobrar30d)}
          >
            {formatCLP(porCobrar30d)}
          </p>
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              marginTop: "6px",
            }}
          >
            {
              pendientesACobrar.filter((f) => f.dias >= 0 && f.dias <= 30)
                .length
            }{" "}
            facturas emitidas pendientes
          </p>
        </motion.div>

        {/* Por Pagar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.08 }}
          className="min-w-0 p-4 @md:p-6"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: "12px",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              marginBottom: "12px",
            }}
          >
            <div
              style={{
                width: "34px",
                height: "34px",
                borderRadius: "8px",
                background: "color-mix(in srgb, var(--status-error) 12%, transparent)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                color: "var(--status-error, var(--status-error))",
              }}
            >
              <TrendingDown size={17} />
            </div>
            <span
              style={{
                fontSize: "10.5px",
                fontWeight: 700,
                color: "var(--text-secondary)",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
              }}
            >
              Por Pagar (próx 30d)
            </span>
          </div>
          <p
            style={{
              fontFamily: "var(--font-mono, monospace)",
              fontSize: "26px",
              fontWeight: 700,
              color: "var(--status-error, var(--status-error))",
              margin: 0,
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={formatCLP(porPagar30d)}
          >
            {formatCLP(porPagar30d)}
          </p>
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              marginTop: "6px",
            }}
          >
            {pendientesAPagar.filter((f) => f.dias >= 0 && f.dias <= 30).length}{" "}
            facturas recibidas pendientes
          </p>
        </motion.div>
      </div>

      {/* ── Tabla de alertas de vencimiento ─────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.12 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          overflow: "hidden",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div
          className="flex-wrap gap-x-4 gap-y-1 px-4 @md:px-6"
          style={{
            paddingTop: "18px",
            paddingBottom: "18px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <h2
            style={{
              fontSize: "13px",
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Próximas semanas — vencimientos pendientes
          </h2>
          <span style={{ fontSize: "11px", color: "var(--text-muted)" }}>
            {tablaAlertas.length} movimiento
            {tablaAlertas.length !== 1 ? "s" : ""} pendiente
            {tablaAlertas.length !== 1 ? "s" : ""}
          </span>
        </div>

        {tablaAlertas.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center" }}>
            <CheckCircle2
              size={32}
              style={{
                color: "var(--status-success, #16A34A)",
                margin: "0 auto 12px",
              }}
            />
            <p
              style={{
                fontSize: "14px",
                fontWeight: 600,
                color: "var(--text-secondary)",
                marginBottom: "6px",
              }}
            >
              Sin vencimientos pendientes
            </p>
            <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>
              Todas las facturas están al día.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <div className="overflow-x-auto">
              <table data-tabla="matriz" className="min-w-[640px]" style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ background: "var(--bg-elevated)" }}>
                    {[
                      "Vencimiento",
                      "Días",
                      "Entidad",
                      "Tipo",
                      "Folio",
                      "Monto",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          padding: "10px 16px",
                          textAlign: h === "Monto" ? "right" : "left",
                          fontSize: "9.5px",
                          fontWeight: 800,
                          color: "var(--text-muted)",
                          textTransform: "uppercase",
                          letterSpacing: "0.08em",
                          whiteSpace: "nowrap",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tablaAlertas.map((f, i) => {
                    const vencida = f.dias < 0;
                    const urgente = f.dias >= 0 && f.dias < 7;
                    const esIngreso = isEmitida(f.tipo);
  
                    const rowBackground = vencida
                      ? "color-mix(in srgb, var(--status-error) 5%, transparent)"
                      : urgente
                        ? "color-mix(in srgb, var(--status-warning) 5%, transparent)"
                        : "transparent";
  
                    const rowBorder = vencida
                      ? "1px solid color-mix(in srgb, var(--status-error) 15%, transparent)"
                      : urgente
                        ? "1px solid color-mix(in srgb, var(--status-warning) 15%, transparent)"
                        : "1px solid var(--border-subtle)";
  
                    return (
                      <tr
                        key={f.id}
                        style={{
                          background:
                            i % 2 === 0 ? rowBackground : "var(--bg-base)",
                          borderBottom: rowBorder,
                        }}
                      >
                        {/* Vencimiento */}
                        <td
                          style={{
                            padding: "10px 16px",
                            fontSize: "12px",
                            color: "var(--text-secondary)",
                            whiteSpace: "nowrap",
                            fontFamily: "var(--font-mono, monospace)",
                          }}
                        >
                          {formatFechaCL(f.fechaVencimiento)}
                        </td>
                        {/* Días */}
                        <td style={{ padding: "10px 16px" }}>
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              padding: "3px 8px",
                              borderRadius: "4px",
                              fontSize: "10.5px",
                              fontWeight: 800,
                              whiteSpace: "nowrap",
                              background: vencida
                                ? "color-mix(in srgb, var(--status-error) 12%, transparent)"
                                : urgente
                                  ? "color-mix(in srgb, var(--status-warning) 12%, transparent)"
                                  : "color-mix(in srgb, var(--text-muted) 8%, transparent)",
                              color: vencida
                                ? "var(--status-error, var(--status-error))"
                                : urgente
                                  ? "var(--status-warning, var(--status-warning))"
                                  : "var(--text-muted)",
                            }}
                          >
                            {vencida && <AlertTriangle size={10} />}
                            {vencida
                              ? `Vencida ${Math.abs(f.dias)}d`
                              : f.dias === 0
                                ? "Hoy"
                                : `${f.dias}d`}
                          </span>
                        </td>
                        {/* Entidad */}
                        <td
                          style={{
                            padding: "10px 16px",
                            fontSize: "12px",
                            color: "var(--text-primary)",
                            fontWeight: 600,
                          }}
                        >
                          {f.entidad}
                        </td>
                        {/* Tipo */}
                        <td style={{ padding: "10px 16px" }}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "3px 8px",
                              borderRadius: "4px",
                              fontSize: "10px",
                              fontWeight: 800,
                              textTransform: "uppercase",
                              letterSpacing: "0.04em",
                              background: esIngreso
                                ? "color-mix(in srgb, var(--status-success) 12%, transparent)"
                                : "color-mix(in srgb, var(--status-error) 12%, transparent)",
                              color: esIngreso
                                ? "var(--status-success, #16A34A)"
                                : "var(--status-error, var(--status-error))",
                            }}
                          >
                            {esIngreso ? "COBRO" : "PAGO"}
                          </span>
                        </td>
                        {/* Folio */}
                        <td
                          style={{
                            padding: "10px 16px",
                            fontSize: "11px",
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono, monospace)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {f.numeroFactura || "—"}
                        </td>
                        {/* Monto */}
                        <td
                          style={{
                            padding: "10px 16px",
                            textAlign: "right",
                            fontSize: "13px",
                            fontWeight: 700,
                            fontFamily: "var(--font-mono, monospace)",
                            color: esIngreso
                              ? "var(--status-success, #16A34A)"
                              : "var(--status-error, var(--status-error))",
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {esIngreso ? "+" : "-"}
                          {formatCLP(f.monto)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </motion.div>

      {/* ── Gráfico de proyección semanal ────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.2 }}
        className="min-w-0 p-4 @md:p-6"
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "12px",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div style={{ marginBottom: "20px" }}>
          <h2
            style={{
              fontSize: "13px",
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: "0 0 4px 0",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            Proyección semanal — próximas 8 semanas
          </h2>
          <p
            style={{ fontSize: "11px", color: "var(--text-muted)", margin: 0 }}
          >
            Saldo acumulado considerando cobros y pagos proyectados por fecha de
            vencimiento.
          </p>
        </div>
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="gradientSaldo" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={saldoColor} stopOpacity={0.18} />
                <stop offset="95%" stopColor={saldoColor} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="var(--border-subtle)"
              vertical={false}
            />
            <XAxis
              dataKey="semana"
              tick={{
                fontSize: 10,
                fill: "var(--text-secondary)",
                fontFamily: "var(--font-sans, Inter)",
              }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tickFormatter={formatMillones}
              tick={{
                fontSize: 10,
                fill: "var(--text-muted)",
                fontFamily: "var(--font-mono, 'JetBrains Mono')",
              }}
              axisLine={false}
              tickLine={false}
              width={68}
            />
            <Tooltip content={<CustomAreaTooltip />} />
            <Area
              type="monotone"
              dataKey="Saldo"
              stroke={saldoColor}
              strokeWidth={2}
              fill="url(#gradientSaldo)"
              dot={{ fill: saldoColor, r: 3, strokeWidth: 0 }}
              activeDot={{ r: 5, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>

        {/* Leyenda de nota */}
        <div
          style={{
            marginTop: "16px",
            padding: "12px 16px",
            background: "var(--bg-base)",
            borderRadius: "8px",
            border: "1px solid var(--border-subtle)",
          }}
        >
          <p
            style={{
              fontSize: "11px",
              color: "var(--text-muted)",
              margin: 0,
              lineHeight: "1.5",
            }}
          >
            La proyección parte del saldo actual (cobrado − pagado) y
            agrega/descuenta las facturas pendientes según su fecha de
            vencimiento semana a semana; lo vencido aún pendiente se suma a la
            primera semana. Los valores son estimados sujetos a pago efectivo.
          </p>
        </div>

        {/* Link a facturación si no hay datos */}
        {facturas.length === 0 && (
          <div style={{ marginTop: "16px", textAlign: "center" }}>
            <Link
              href="/dashboard/finanzas/facturacion"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: "var(--primary)",
                color: "var(--text-inverse)",
                padding: "8px 16px",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              <FileText size={14} />
              Registrar primera factura
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}

// ─── Page export ──────────────────────────────────────────────────────────────

export default function FlujoCajaPage() {
  return (
    <div className="px-4 py-6 @md:px-8" style={{ maxWidth: "1280px", margin: "0 auto" }}>
      <FlujoCajaModule />
    </div>
  );
}
