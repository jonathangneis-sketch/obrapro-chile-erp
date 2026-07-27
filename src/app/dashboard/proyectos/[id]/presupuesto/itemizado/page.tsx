"use client";

/**
 * ITEMIZADO DE OBRAS — Integración Cubicaciones × APU → Presupuesto
 * NCh 353 (Mermas) · NCh 1156 (Estructura) · Cierres financieros
 *
 * Flujo:
 *  1. Lee cubicaciones vía estadoHerramientaService (Firestore → caché)
 *  2. Re-calcula con CubicacionEngine.calcular() (caso de uso en itemizadoService)
 *  3. Usuario asigna P. Unitario por ítem (manual o referencia ONDAC 2024)
 *  4. "Enviar a Presupuesto" → enviarItemizadoAPresupuesto (versionado + auditoría)
 *
 * UI: High-Density Engineering Terminal / Blueprint Glass
 * — Topbar sticky h:52px Blueprint Glass
 * — Thead #0F172A, filas h-9, alternancia FAFBFC/FFFFFF, hover #EEF4FF
 * — flashIds Set<string>: destello verde 420ms en Total Neto al cambiar precio
 * — Cierre financiero: GG% + Util% + Impr% + IVA 19% (D.L. 825)
 * — Bottom-line oscuro autoritario: dark-gradient + Total hero
 * — Botón "Enviar a Presupuesto" naranja #FF6B2B (CTA principal)
 */

import React, {
  useState,
  useMemo,
  startTransition,
  useEffect,
  useCallback,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  FileDown,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  Info,
  ChevronDown,
  ChevronUp,
  Hash,
  List,
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { CAPITULOS_NCH1156 } from "@/lib/data/apuData";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import {
  cargarItemsDesdeCubicaciones,
  enviarItemizadoAPresupuesto,
  type ConfigCierre,
  type ItemItemizado,
} from "@/lib/services/itemizadoService";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { generarCronogramaDesdeItemizado } from "@/lib/services/programacionService";
import { configuracionEconomicaService } from "@/lib/services/configuracionEconomicaService";
import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
  type ConfiguracionEconomica,
} from "@/lib/domain/economia";
import { useProGate } from "@/hooks/useProGate";

// ── Utilidades ────────────────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Formato CLP sin decimales: $ 1.234.567 */
function fmt(n: number): string {
  return (
    "$ " +
    Math.round(n)
      .toFixed(0)
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  );
}

// Celda-spreadsheet sin bordes, solo underline al focus
const si: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "var(--text-primary)",
  width: "100%",
  padding: "1px 2px",
  textAlign: "right",
  transition: "border-color 120ms",
};

// ── Componente principal ──────────────────────────────────────────────────────

/** Estado persistido de la herramienta (documento versionado en Firestore). */
interface EstadoItemizado {
  items: ItemItemizado[];
  cierre: ConfigCierre;
  lastSync: string | null;
}

const ESTADO_ITEMIZADO_DEFAULT: EstadoItemizado = {
  items: [],
  cierre: { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 },
  lastSync: null,
};

export default function ItemizadoPage() {
  const { proyectoId, proyecto } = useProyectoActivo();
  const router = useRouter();
  const { sesion, loading: authLoading } = useAuth();
  const { requirePro } = useProGate();

  // ── Persistencia: Firestore fuente de verdad · localStorage solo caché ─────
  const { estado, setEstado, cargando } = useEstadoHerramienta<EstadoItemizado>(
    proyectoId,
    "itemizado",
    ESTADO_ITEMIZADO_DEFAULT,
  );

  // Normalización defensiva (datos legados pueden venir incompletos)
  const items = estado.items ?? [];
  const cierre = estado.cierre ?? ESTADO_ITEMIZADO_DEFAULT.cierre;
  const lastSync = estado.lastSync ?? null;

  // Setters con la firma previa — la persistencia vive en el servicio
  const setItems = useCallback(
    (u: ItemItemizado[] | ((p: ItemItemizado[]) => ItemItemizado[])) =>
      setEstado(
        (prev) => ({
          ...prev,
          items: typeof u === "function" ? u(prev.items ?? []) : u,
        }),
        "Edición de ítems del itemizado",
      ),
    [setEstado],
  );
  const setCierre = useCallback(
    (u: ConfigCierre | ((p: ConfigCierre) => ConfigCierre)) =>
      setEstado(
        (prev) => ({
          ...prev,
          cierre:
            typeof u === "function"
              ? u(prev.cierre ?? ESTADO_ITEMIZADO_DEFAULT.cierre)
              : u,
        }),
        "Ajuste de porcentajes de cierre",
      ),
    [setEstado],
  );

  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [hasCubic, setHasCubic] = useState(false);
  const [notaVisible, setNotaVisible] = useState(false);
  const [sentOk, setSentOk] = useState(false);

  // ── Configuración económica de dominio (bases de cálculo versionadas) ──────
  const [configEconomica, setConfigEconomica] =
    useState<ConfiguracionEconomica | null>(null);
  useEffect(() => {
    let cancelado = false;
    configuracionEconomicaService.getVigente(proyectoId).then((cfg) => {
      if (!cancelado) setConfigEconomica(cfg);
    });
    return () => {
      cancelado = true;
    };
  }, [proyectoId]);

  // ── Cargar (o re-sincronizar) desde Cubicaciones — caso de uso en servicio ─
  const cargarDesdeCubicaciones = useCallback(
    async (pid: string) => {
      const nuevoItems = await cargarItemsDesdeCubicaciones(pid);
      if (!nuevoItems) {
        setHasCubic(false);
        return;
      }
      setHasCubic(true);
      // Preservar precios customizados si ya existen
      setEstado((prev) => {
        const previos = prev.items ?? [];
        const mapaPrecios = new Map(
          previos.map((it) => [it.filaId, it.precioUnitario]),
        );
        const fusionados =
          previos.length === 0
            ? nuevoItems
            : nuevoItems.map((ni) => ({
                ...ni,
                precioUnitario: mapaPrecios.get(ni.filaId) ?? ni.precioUnitario,
                totalNeto:
                  ni.cantidadTotal *
                  (mapaPrecios.get(ni.filaId) ?? ni.precioUnitario),
              }));
        return {
          ...prev,
          items: fusionados,
          lastSync: new Date().toLocaleString("es-CL"),
        };
      }, "Sincronización desde cubicaciones (NCh 353)");
    },
    [setEstado],
  );

  // ── Carga inicial: si no hay itemizado guardado, generar desde cubicaciones ─
  useEffect(() => {
    if (!proyectoId || cargando) return;
    if ((estado.items?.length ?? 0) > 0) {
      setTimeout(() => setHasCubic(true), 0);
      return;
    }
    setTimeout(() => void cargarDesdeCubicaciones(proyectoId), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectoId, cargando]);

  const handleResync = () => {
    if (proyectoId) void cargarDesdeCubicaciones(proyectoId);
  };

  // ── Flash helper ──────────────────────────────────────────────────────────
  function flash(id: string) {
    setFlashIds((p) => new Set(p).add(id));
    setTimeout(
      () =>
        setFlashIds((p) => {
          const n = new Set(p);
          n.delete(id);
          return n;
        }),
      420,
    );
  }

  // ── Actualizar precio unitario ─────────────────────────────────────────────
  const updatePrecio = (id: string, precio: number) => {
    startTransition(() =>
      setItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? {
                ...it,
                precioUnitario: precio,
                totalNeto: it.cantidadTotal * precio,
              }
            : it,
        ),
      ),
    );
    flash(id);
  };

  const updateCantidad = (id: string, cantidad: number) => {
    startTransition(() =>
      setItems((prev) =>
        prev.map((it) =>
          it.id === id
            ? {
                ...it,
                cantidadTotal: cantidad,
                totalNeto: cantidad * it.precioUnitario,
              }
            : it,
        ),
      ),
    );
    flash(id);
  };

  const updateDescripcion = (id: string, descripcion: string) => {
    startTransition(() =>
      setItems((prev) =>
        prev.map((it) => (it.id === id ? { ...it, descripcion } : it)),
      ),
    );
  };

  const updateCapitulo = (id: string, capitulo: string) => {
    startTransition(() =>
      setItems((prev) =>
        prev.map((it) => (it.id === id ? { ...it, capitulo } : it)),
      ),
    );
  };

  // ── Cierre financiero — DELEGADO al motor unificado de dominio (NCh 1156) ──
  const resumen = useMemo(() => {
    const costoDirecto = items.reduce((s, it) => s + it.totalNeto, 0);
    // % desde el estado del itemizado; BASES desde la config versionada.
    const base = configEconomica ?? CONFIGURACION_ECONOMICA_DEFAULT;
    const det = calcularCierreFinanciero(costoDirecto, {
      ...base,
      gastosGenerales: { pct: cierre.gastosGeneralesPct, base: "CD" },
      imprevistos: { pct: cierre.imprevistosPct, base: base.imprevistos.base },
      utilidad: { pct: cierre.utilidadPct, base: base.utilidad.base },
      razon: base.razon || "Cierre financiero itemizado",
    });

    // Subtotales por capítulo NCh 1156
    const porCapitulo = new Map<string, number>();
    for (const it of items) {
      porCapitulo.set(
        it.capitulo,
        (porCapitulo.get(it.capitulo) ?? 0) + it.totalNeto,
      );
    }

    return {
      costoDirecto: det.costoDirecto,
      gg: det.gastosGenerales.monto,
      util: det.utilidad.monto,
      impr: det.imprevistos.monto,
      neto: det.subtotalNeto,
      iva: det.montoIva,
      total: det.totalPresupuesto,
      porCapitulo,
    };
  }, [items, cierre, configEconomica]);

  // ── Enviar a Presupuesto Maestro — caso de uso en servicio (auditado) ──────
  const enviarAPresupuesto = useCallback(async () => {
    // Guard honesto: sin ítems no hay nada que enviar — antes se enviaba
    // vacío y el botón mostraba "✓ Enviado" igual (éxito falso).
    if (!proyectoId || items.length === 0) return;
    try {
      const res = await enviarItemizadoAPresupuesto(proyectoId, items, cierre, {
        nombreProyecto: proyecto?.nombre ?? "Proyecto",
        mandante: proyecto?.mandante ?? proyecto?.cliente ?? "Mandante",
      });
      if (res.partidasEscritas === 0) {
        alert(
          "No se escribió ninguna partida en el Presupuesto Maestro. Revisa que los ítems tengan capítulo asignado.",
        );
        return;
      }
      setSentOk(true);
      setTimeout(() => setSentOk(false), 3000);
    } catch (error) {
      console.warn("[itemizado] No se pudo enviar al presupuesto:", error);
      alert(
        "Error al enviar al Presupuesto Maestro. Revisa tu conexión e inténtalo de nuevo.",
      );
    }
  }, [items, cierre, proyectoId, proyecto]);

  // ── Generar Gantt desde el itemizado ────────────────────────────────────
  // ⚠ FIX (barrido #3, 21-jul): antes esto escribía a un blob
  // estadoHerramientaService "programacion" que la página de Gantt NO lee
  // (el Gantt lee la colección proyectos/{id}/cronograma). Resultado: el
  // botón mostraba éxito, navegaba, y el Gantt aparecía VACÍO — éxito falso.
  // Ahora usa el generador real (mismo que el botón de la página Gantt), que
  // escribe en la colección correcta, y solo celebra si de verdad creó tareas.
  const [ganttOk, setGanttOk] = useState(false);
  const enviarAGantt = useCallback(async () => {
    if (!proyectoId || items.length === 0) return;
    const empresaId = sesion?.organizationId;
    if (!empresaId) {
      toast.error("No se pudo identificar tu organización. Vuelve a iniciar sesión.");
      return;
    }
    try {
      const res = await generarCronogramaDesdeItemizado(empresaId, proyectoId);
      if ("error" in res) {
        toast.error(res.error);
        return;
      }
      setGanttOk(true);
      toast.success(
        `Cronograma generado: ${res.creadas} tareas. Ajusta las duraciones en Programación.`,
      );
      setTimeout(() => {
        setGanttOk(false);
        router.push(`/dashboard/proyectos/${proyectoId}/programacion`);
      }, 900);
    } catch (err) {
      console.warn("[itemizado→gantt]", err);
      toast.error(
        "No se pudo generar el cronograma. Revisa tu conexión e inténtalo de nuevo.",
      );
    }
  }, [proyectoId, items, router, sesion]);

  // ── PDF Export ────────────────────────────────────────────────────────────
  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setFillColor(9, 9, 11);
    doc.rect(0, 0, 210, 297, "F");
    doc.setTextColor(45, 107, 228);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("ITEMIZADO DE OBRAS", 105, 30, { align: "center" });
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text(proyecto?.nombre ?? "Proyecto", 105, 42, { align: "center" });
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text("NCh 353 · NCh 1156 · Precios ref. CChC/ONDAC 2024", 105, 51, {
      align: "center",
    });

    autoTable(doc, {
      startY: 60,
      head: [
        [
          "Capítulo",
          "Descripción",
          "Unid.",
          "Cantidad",
          "P. Unit. ($)",
          "Total Neto ($)",
        ],
      ],
      body: items.map((it) => [
        it.capitulo,
        it.descripcion,
        it.unidad,
        it.cantidadTotal.toFixed(3),
        it.precioUnitario.toLocaleString("es-CL"),
        Math.round(it.totalNeto).toLocaleString("es-CL"),
      ]),
      foot: [
        [
          "",
          "",
          "",
          "",
          "COSTO DIRECTO:",
          Math.round(resumen.costoDirecto).toLocaleString("es-CL"),
        ],
        [
          "",
          "",
          "",
          "",
          `GG ${cierre.gastosGeneralesPct}% + Util ${cierre.utilidadPct}% + Impr ${cierre.imprevistosPct}%:`,
          Math.round(resumen.gg + resumen.util + resumen.impr).toLocaleString(
            "es-CL",
          ),
        ],
        [
          "",
          "",
          "",
          "",
          "IVA 19%:",
          Math.round(resumen.iva).toLocaleString("es-CL"),
        ],
        [
          "",
          "",
          "",
          "",
          "TOTAL PRESUPUESTO:",
          Math.round(resumen.total).toLocaleString("es-CL"),
        ],
      ],
      styles: { fontSize: 8, textColor: [30, 30, 40] },
      headStyles: { fillColor: [15, 23, 42], textColor: [100, 116, 139] },
      footStyles: {
        fillColor: [30, 40, 70],
        textColor: [200, 220, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: [240, 244, 255] },
    });
    doc.save(
      `Itemizado_${(proyecto?.nombre ?? "Proyecto").replace(/\s/g, "_")}.pdf`,
    );
  }, [items, resumen, cierre, proyecto]);

  // ── Capítulos activos (tienen ítems) ──────────────────────────────────────
  const capitulosActivos = useMemo(
    () => [...new Set(items.map((it) => it.capitulo))],
    [items],
  );

  const sinPrecio = items.filter((it) => it.precioUnitario === 0).length;

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen pb-40" style={{ background: "transparent" }}>
      {/* ══ TOPBAR ══════════════════════════════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 flex items-center justify-between px-5 gap-3"
        style={{
          height: "52px",
          background: "var(--bg-surface)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid var(--border-default)",
        }}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
          <Link
            href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto`}
            className="flex items-center gap-1 text-[10.5px] font-black uppercase tracking-widest opacity-50 hover:opacity-100 transition-opacity"
            style={{ color: "var(--text-primary)" }}
          >
            <ChevronLeft size={11} /> Presupuesto
          </Link>
          <span style={{ color: "var(--text-muted)", fontSize: "10.5px" }}>
            /
          </span>
          <div className="flex items-center gap-1.5">
            <List size={11} style={{ color: "var(--brand-blue)" }} />
            <span
              className="text-[12.5px] font-black"
              style={{ color: "var(--text-primary)" }}
            >
              Itemizado
            </span>
            <span
              className="text-[9.5px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full hidden sm:inline"
              style={{
                background: "rgba(45,107,228,0.15)",
                color: "var(--brand-blue-hover)",
              }}
            >
              NCh 353 · NCh 1156
            </span>
          </div>
        </div>

        {/* Estado: alertas precio cero */}
        {sinPrecio > 0 && (
          <div
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg"
            style={{
              background: "rgba(217,119,6,0.1)",
              border: "1px solid rgba(217,119,6,0.3)",
            }}
          >
            <AlertTriangle
              size={9}
              style={{ color: "var(--status-warning)" }}
            />
            <span
              className="text-[9.5px] font-black uppercase tracking-widest"
              style={{ color: "var(--status-warning)" }}
            >
              {sinPrecio} sin P.Unit.
            </span>
          </div>
        )}

        {/* Stats inline */}
        <div
          className="hidden lg:flex items-center gap-3 text-[11.5px]"
          style={{ color: "var(--text-secondary)" }}
        >
          <span>
            <b style={{ color: "var(--text-primary)", fontFamily: MONO }}>
              {items.length}
            </b>{" "}
            ítems
          </span>
          <span>
            <b style={{ color: "var(--status-success)", fontFamily: MONO }}>
              {fmt(resumen.total)}
            </b>
          </span>
        </div>

        {/* Acciones */}
        <div className="flex items-center gap-2 flex-shrink-0 ml-auto">
          {/* Re-sincronizar desde cubicaciones */}
          <button
            onClick={handleResync}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-all hover:opacity-80"
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-default)",
              color: "var(--text-secondary)",
            }}
            title="Re-sincronizar cantidades desde Cubicaciones"
          >
            <RefreshCw size={10} /> Sincronizar
          </button>

          {/* Cargar en Gantt */}
          <button
            onClick={enviarAGantt}
            disabled={items.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-all hover:opacity-90 disabled:opacity-30"
            style={{
              background: ganttOk ? "#16A34A" : "#2D6BE4",
              color: "#fff",
              transition: "background 400ms",
            }}
            title="Convierte partidas del itemizado en tareas del Gantt de programación"
          >
            {ganttOk ? <CheckCircle2 size={10} /> : <ArrowRight size={10} />}
            {ganttOk ? "Cargado ✓" : "→ Gantt"}
          </button>

          {/* Enviar a Presupuesto — CTA principal */}
          <button
            onClick={enviarAPresupuesto}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-all hover:opacity-90"
            style={{
              background: sentOk ? "#16A34A" : "#FF6B2B",
              color: "#fff",
              boxShadow: sentOk ? "0 0 12px rgba(22,163,74,0.35)" : "none",
              transition: "background 400ms, box-shadow 400ms",
            }}
          >
            {sentOk ? <CheckCircle2 size={10} /> : <ArrowRight size={10} />}
            {sentOk ? "Enviado ✓" : "→ Presupuesto"}
          </button>

          {/* PDF */}
          <button
            onClick={() => requirePro(exportarPDF, "pdfExport")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10.5px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
            style={{ background: "#1E3A5F", color: "#fff" }}
          >
            <FileDown size={10} /> PDF
          </button>
        </div>
      </div>

      {/* ══ CONTENIDO ══════════════════════════════════════════════════════ */}
      <div className="px-4 md:px-6 pt-4 space-y-3">
        {/* ══ KPI CARDS ══════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {(
            [
              {
                label: "Total c/IVA",
                value: fmt(resumen.total),
                sub: "CD + GG + Util + IVA 19%",
                accent: "#16A34A",
              },
              {
                label: "Costo Directo",
                value: fmt(resumen.costoDirecto),
                sub: `${items.length} partidas · ${capitulosActivos.length} capítulos`,
                accent: "#2D6BE4",
              },
              {
                label: "GG + Util + Impr",
                value: fmt(resumen.gg + resumen.util + resumen.impr),
                sub: `${cierre.gastosGeneralesPct}% + ${cierre.utilidadPct}% + ${cierre.imprevistosPct}% del CD`,
                accent: "#D97706",
              },
              {
                label: "Sin Precio",
                value:
                  sinPrecio > 0
                    ? `${sinPrecio} ítem${sinPrecio > 1 ? "s" : ""}`
                    : "✓ Completo",
                sub:
                  sinPrecio > 0
                    ? "Ingresa P.Unit. manualmente"
                    : "Todos los precios asignados",
                accent: sinPrecio > 0 ? "#DC2626" : "#16A34A",
              },
            ] as const
          ).map((k, i) => (
            <motion.div
              key={k.label}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="rounded-xl border p-3"
              style={{
                background: "#fff",
                borderColor: "var(--border-default)",
                borderTop: `2px solid ${k.accent}`,
              }}
            >
              <p
                className="text-[9.5px] font-black uppercase tracking-widest mb-1"
                style={{ color: "var(--text-secondary)" }}
              >
                {k.label}
              </p>
              <p
                className="text-[15px] font-black leading-none mb-1"
                style={{ color: k.accent, fontFamily: MONO }}
              >
                {k.value}
              </p>
              <p
                className="text-[9.5px]"
                style={{ color: "var(--text-secondary)" }}
              >
                {k.sub}
              </p>
            </motion.div>
          ))}
        </div>

        {/* ══ BANNER: sin datos de cubicaciones ══════════════════════════════ */}
        {items.length === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border px-5 py-6 flex flex-col items-center gap-3 text-center"
            style={{ background: "#fff", borderColor: "var(--border-default)" }}
          >
            <List size={28} style={{ color: "var(--text-muted)" }} />
            <p
              className="text-[13px] font-black"
              style={{ color: "var(--text-primary)" }}
            >
              Sin ítems de cubicación
            </p>
            <p
              className="text-[12.5px]"
              style={{ color: "var(--text-secondary)" }}
            >
              Primero genera los ítems en la{" "}
              <Link
                href={`/dashboard/proyectos/${proyectoId ?? ""}/ingenieria/cubicacion`}
                className="font-black hover:underline"
                style={{ color: "var(--brand-blue)" }}
              >
                Planilla de Cubicaciones
              </Link>{" "}
              y vuelve aquí para asignar precios unitarios.
            </p>
            {hasCubic === false && (
              <p
                className="text-[10.5px] uppercase tracking-widest font-black"
                style={{ color: "var(--text-muted)" }}
              >
                No se encontraron datos de cubicaciones para este proyecto
              </p>
            )}
          </motion.div>
        )}

        {/* ══ CONFIGURACIÓN CIERRE FINANCIERO ════════════════════════════════ */}
        {items.length > 0 && (
          <div
            className="rounded-xl border px-5 py-3"
            style={{ background: "#fff", borderColor: "var(--border-default)" }}
          >
            <div className="flex items-center gap-6 flex-wrap">
              <p
                className="text-[9.5px] font-black uppercase tracking-widest flex-shrink-0"
                style={{ color: "var(--text-secondary)" }}
              >
                Cierre NCh 1156
              </p>
              {(
                [
                  {
                    label: "GG %",
                    key: "gastosGeneralesPct" as const,
                    val: cierre.gastosGeneralesPct,
                  },
                  {
                    label: "Util %",
                    key: "utilidadPct" as const,
                    val: cierre.utilidadPct,
                  },
                  {
                    label: "Impr %",
                    key: "imprevistosPct" as const,
                    val: cierre.imprevistosPct,
                  },
                ] as const
              ).map(({ label, key, val }) => (
                <div key={key} className="flex items-center gap-2">
                  <label
                    className="text-[10.5px] font-bold uppercase tracking-wide"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {label}
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={val}
                    onChange={(e) =>
                      setCierre((c) => ({
                        ...c,
                        [key]: Number(e.target.value),
                      }))
                    }
                    className="text-right focus:outline-none"
                    style={{
                      width: "56px",
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      borderRadius: "6px",
                      padding: "3px 6px",
                      fontFamily: MONO,
                      fontSize: "11px",
                      color: "var(--status-warning)",
                      fontWeight: 700,
                    }}
                    onFocus={(e) => (e.target.style.borderColor = "#2D6BE4")}
                    onBlur={(e) => (e.target.style.borderColor = "#E2E8F0")}
                  />
                </div>
              ))}

              {/* KPIs inline */}
              <div className="flex-1 flex items-center justify-end gap-5 flex-wrap">
                {[
                  {
                    label: "CD",
                    val: resumen.costoDirecto,
                    color: "var(--text-primary)",
                  },
                  {
                    label: "GG+U+I",
                    val: resumen.gg + resumen.util + resumen.impr,
                    color: "var(--status-warning)",
                  },
                  {
                    label: "IVA 19%",
                    val: resumen.iva,
                    color: "var(--status-danger)",
                  },
                  {
                    label: "TOTAL",
                    val: resumen.total,
                    color: "var(--status-success)",
                  },
                ].map(({ label, val, color }) => (
                  <div key={label} className="text-right">
                    <p
                      className="text-[9.5px] font-black uppercase tracking-widest"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {label}
                    </p>
                    <p
                      className="text-[12.5px] font-black"
                      style={{ color, fontFamily: MONO }}
                    >
                      {fmt(val)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ══ TABLA ITEMIZADO ════════════════════════════════════════════════ */}
        {items.length > 0 && (
          <div
            className="rounded-xl overflow-hidden border"
            style={{ background: "#fff", borderColor: "var(--border-default)" }}
          >
            {/* Sub-header */}
            <div
              className="flex items-center justify-between px-4 py-2.5"
              style={{
                background: "var(--bg-surface-hover)",
                borderBottom: "1px solid var(--border-subtle)",
              }}
            >
              <span
                className="text-[10.5px] font-black uppercase tracking-widest"
                style={{ color: "var(--text-secondary)" }}
              >
                Ítems de Obra — {items.length} registros ·{" "}
                {capitulosActivos.length} capítulos
              </span>
              <span
                className="text-[9.5px]"
                style={{ color: "var(--text-muted)" }}
              >
                {lastSync && `Sincronizado: ${lastSync}`}
              </span>
            </div>

            {/* Tabla */}
            <div style={{ overflowX: "auto" }}>
              <table
                className="w-full border-collapse"
                style={{ minWidth: "780px" }}
              >
                {/* Thead oscuro NCh 1156 */}
                <thead>
                  <tr style={{ background: "var(--bg-surface-hover)" }}>
                    {[
                      { h: "#", w: "36px", align: "center" },
                      { h: "Capítulo", w: "140px", align: "left" },
                      { h: "Descripción", w: "auto", align: "left" },
                      { h: "Und.", w: "50px", align: "center" },
                      { h: "Cantidad", w: "90px", align: "right" },
                      { h: "P. Unit. ($)", w: "120px", align: "right" },
                      { h: "Total Neto ($)", w: "120px", align: "right" },
                    ].map(({ h, w, align }) => (
                      <th
                        key={h || "n"}
                        style={{
                          width: w === "auto" ? undefined : w,
                          minWidth: w === "auto" ? "160px" : w,
                          padding: "6px 8px",
                          textAlign: align as React.CSSProperties["textAlign"],
                          fontSize: "9.5px",
                          fontWeight: 900,
                          letterSpacing: "0.10em",
                          textTransform: "uppercase",
                          color: "var(--text-muted)", // legible sobre thead oscuro
                          borderRight: "1px solid rgba(255,255,255,0.04)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>

                {/* Tbody */}
                <tbody>
                  {items.map((it, idx) => {
                    const isFlash = flashIds.has(it.id);
                    const sinPrecioRow = it.precioUnitario === 0;
                    const isEven = idx % 2 === 0;

                    return (
                      <tr
                        key={it.id}
                        style={{
                          background: isEven ? "#FAFBFC" : "#FFFFFF",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                        onMouseEnter={(e) =>
                          (e.currentTarget.style.background = "#EEF4FF")
                        }
                        onMouseLeave={(e) =>
                          (e.currentTarget.style.background = isEven
                            ? "#FAFBFC"
                            : "#FFFFFF")
                        }
                      >
                        {/* # */}
                        <td
                          style={{
                            padding: "4px 8px",
                            textAlign: "center",
                            borderRight: "1px solid #F1F5F9",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "9px",
                              color: "var(--text-muted)",
                              fontFamily: MONO,
                            }}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                        </td>

                        {/* Capítulo */}
                        <td
                          style={{
                            padding: "4px 6px",
                            borderRight: "1px solid #F1F5F9",
                          }}
                        >
                          <select
                            value={it.capitulo}
                            onChange={(e) =>
                              updateCapitulo(it.id, e.target.value)
                            }
                            className="focus:outline-none"
                            style={{
                              background: "var(--bg-surface)",
                              border: "1px solid var(--border-default)",
                              borderRadius: "5px",
                              padding: "2px 4px",
                              fontSize: "9px",
                              color: "var(--text-primary)",
                              width: "100%",
                            }}
                            onFocus={(e) =>
                              (e.target.style.borderColor = "#2D6BE4")
                            }
                            onBlur={(e) =>
                              (e.target.style.borderColor = "#E2E8F0")
                            }
                          >
                            {CAPITULOS_NCH1156.map((c) => (
                              <option key={c.id} value={`${c.id}. ${c.nombre}`}>
                                {c.id}. {c.nombre}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Descripción */}
                        <td
                          style={{
                            padding: "4px 6px",
                            borderRight: "1px solid #F1F5F9",
                          }}
                        >
                          <input
                            value={it.descripcion}
                            onChange={(e) =>
                              updateDescripcion(it.id, e.target.value)
                            }
                            style={{
                              ...si,
                              textAlign: "left",
                              fontSize: "11px",
                              fontWeight: 500,
                              color: "#374151",
                            }}
                            onFocus={(e) =>
                              (e.target.style.borderBottomColor = "#2D6BE4")
                            }
                            onBlur={(e) =>
                              (e.target.style.borderBottomColor = "transparent")
                            }
                          />
                        </td>

                        {/* Unidad */}
                        <td
                          style={{
                            padding: "4px 6px",
                            textAlign: "center",
                            borderRight: "1px solid #F1F5F9",
                          }}
                        >
                          <span
                            style={{
                              fontFamily: MONO,
                              fontSize: "10px",
                              fontWeight: 700,
                              color: "var(--brand-purple, #A78BFA)",
                            }}
                          >
                            {it.unidad}
                          </span>
                        </td>

                        {/* Cantidad (editable — con merma NCh 353 ya aplicada) */}
                        <td
                          style={{
                            padding: "4px 6px",
                            borderRight: "1px solid #F1F5F9",
                          }}
                        >
                          <input
                            type="number"
                            step="0.001"
                            value={it.cantidadTotal}
                            onChange={(e) =>
                              updateCantidad(it.id, Number(e.target.value))
                            }
                            style={si}
                            title="Cantidad con merma NCh 353 aplicada"
                            onFocus={(e) =>
                              (e.target.style.borderBottomColor = "#2D6BE4")
                            }
                            onBlur={(e) =>
                              (e.target.style.borderBottomColor = "transparent")
                            }
                          />
                        </td>

                        {/* P. Unitario — input principal */}
                        <td
                          style={{
                            padding: "4px 6px",
                            borderRight: "1px solid #F1F5F9",
                          }}
                        >
                          <div className="flex items-center gap-1">
                            {sinPrecioRow && (
                              <AlertTriangle
                                size={8}
                                style={{
                                  color: "var(--status-danger)",
                                  flexShrink: 0,
                                }}
                                aria-label="Sin precio unitario — ingresa valor o usa referencia ONDAC 2024"
                              />
                            )}
                            <input
                              type="number"
                              step="100"
                              min={0}
                              value={it.precioUnitario}
                              onChange={(e) =>
                                updatePrecio(it.id, Number(e.target.value))
                              }
                              style={{
                                ...si,
                                color: sinPrecioRow ? "#DC2626" : "#475569",
                                borderBottom: sinPrecioRow
                                  ? "1px solid #DC2626"
                                  : "1px solid transparent",
                              }}
                              title="Precio unitario ($/unidad). Ref. ONDAC 2024."
                              onFocus={(e) =>
                                (e.target.style.borderBottomColor = "#2D6BE4")
                              }
                              onBlur={(e) =>
                                (e.target.style.borderBottomColor = sinPrecioRow
                                  ? "#DC2626"
                                  : "transparent")
                              }
                            />
                          </div>
                        </td>

                        {/* Total Neto — flash verde */}
                        <td style={{ padding: "4px 10px", textAlign: "right" }}>
                          <span
                            style={{
                              fontFamily: MONO,
                              fontSize: "11px",
                              fontWeight: 700,
                              color: isFlash
                                ? "#16A34A"
                                : it.totalNeto > 0
                                  ? "#D97706"
                                  : "#94A3B8",
                              transition: "color 350ms ease",
                              textShadow: isFlash
                                ? "0 0 10px rgba(22,163,74,0.35)"
                                : "none",
                            }}
                          >
                            {it.totalNeto > 0 ? fmt(it.totalNeto) : "—"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>

                {/* Tfoot: subtotales por capítulo NCh 1156 */}
                <tfoot>
                  {CAPITULOS_NCH1156.map((c) => {
                    const capKey = `${c.id}. ${c.nombre}`;
                    const subtot = resumen.porCapitulo.get(capKey);
                    if (!subtot) return null;
                    return (
                      <tr
                        key={c.id}
                        style={{
                          background: "rgba(217,119,6,0.06)",
                          borderTop: "1px solid #FDE68A",
                        }}
                      >
                        <td
                          colSpan={6}
                          style={{
                            padding: "5px 8px 5px 16px",
                            fontSize: "8px",
                            fontWeight: 900,
                            letterSpacing: "0.1em",
                            textTransform: "uppercase",
                            color: "#B45309",
                          }}
                        >
                          Subtotal Cap. {c.id} — {c.nombre}
                        </td>
                        <td style={{ padding: "5px 10px", textAlign: "right" }}>
                          <span
                            style={{
                              fontFamily: MONO,
                              fontSize: "11px",
                              fontWeight: 900,
                              color: "var(--status-warning)",
                            }}
                          >
                            {fmt(subtot)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* ══ NOTA NORMATIVA (acordeón) ════════════════════════════════════ */}
        {items.length > 0 && (
          <div>
            <button
              onClick={() => setNotaVisible((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors"
              style={{
                background: "#fff",
                borderColor: "var(--border-default)",
              }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "#F8FAFC")
              }
              onMouseLeave={(e) => (e.currentTarget.style.background = "#fff")}
            >
              <span
                className="flex items-center gap-2 text-[10.5px] font-black uppercase tracking-widest"
                style={{ color: "var(--text-secondary)" }}
              >
                <Info size={11} style={{ color: "var(--brand-blue)" }} />
                Bases Normativas y Fuente de Precios
              </span>
              {notaVisible ? (
                <ChevronUp
                  size={13}
                  style={{ color: "var(--text-secondary)" }}
                />
              ) : (
                <ChevronDown
                  size={13}
                  style={{ color: "var(--text-secondary)" }}
                />
              )}
            </button>
            <AnimatePresence>
              {notaVisible && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div
                    className="rounded-xl border mt-1 p-4"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5">
                      {[
                        "NCh 353: Cantidades con merma mínima 5% aplicada (factor en planilla de cubicaciones).",
                        "NCh 1156: Estructura capítulos 0–4 (Obras Previas, Gruesa, Terminaciones, Instalaciones, Complementarias).",
                        "Precios ref. ONDAC 2024 / CChC Manual Costos Q3-2024 — actualizar semestralmente con INCOP.",
                        "Leyes Sociales ya incluidas en APU: 65% default (mín. 60% profesional — CChC/ONDAC/MINVU 2024).",
                        "GG (Gastos Generales): referencial CChC 8–15% del CD.",
                        "Utilidad: 5–12% según tipo de obra y mercado.",
                        "IVA 19%: D.L. 825 — aplica al monto total de la obra.",
                        "Imprevistos: 2–5% referencial — ajustar por complejidad geotécnica y plazo.",
                      ].map((txt) => (
                        <p
                          key={txt}
                          className="flex items-start gap-1.5 text-[10.5px]"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <span
                            className="flex-shrink-0 mt-0.5"
                            style={{ color: "var(--brand-blue)" }}
                          >
                            •
                          </span>
                          {txt}
                        </p>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════════
            CIERRE FINANCIERO BOTTOM-LINE — autoritario
        ══════════════════════════════════════════════════════════════════ */}
        {items.length > 0 && (
          <div
            className="rounded-xl overflow-hidden border"
            style={{ borderColor: "var(--border-strong)" }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-5 py-3"
              style={{ background: "var(--bg-surface-hover)" }}
            >
              <div className="flex items-center gap-2">
                <TrendingUp
                  size={13}
                  style={{ color: "var(--status-warning)" }}
                />
                <span
                  className="text-[11.5px] font-black uppercase tracking-widest"
                  style={{ color: "var(--text-muted)" }}
                >
                  Cierre Financiero · NCh 1156
                </span>
              </div>
              <span
                className="text-[10.5px] font-bold"
                style={{ color: "#475569" }}
              >
                IVA 19% · D.L. 825
              </span>
            </div>

            {/* Tabla de cierre */}
            <table className="w-full" style={{ background: "#1A2540" }}>
              <tbody>
                {[
                  {
                    label: "Costo Directo (CD)",
                    val: resumen.costoDirecto,
                    weight: 400,
                    color: "#E2E8F0",
                    sep: false,
                  },
                  {
                    label: `Gastos Generales ${cierre.gastosGeneralesPct}%`,
                    val: resumen.gg,
                    weight: 400,
                    color: "var(--text-muted)",
                    sep: false,
                  },
                  {
                    label: `Imprevistos ${cierre.imprevistosPct}%`,
                    val: resumen.impr,
                    weight: 400,
                    color: "var(--text-muted)",
                    sep: false,
                  },
                  {
                    label: `Utilidad ${cierre.utilidadPct}%`,
                    val: resumen.util,
                    weight: 400,
                    color: "var(--text-muted)",
                    sep: false,
                  },
                  {
                    label: "Subtotal Neto",
                    val: resumen.neto,
                    weight: 700,
                    color: "#E2E8F0",
                    sep: true,
                  },
                  {
                    label: "IVA 19%",
                    val: resumen.iva,
                    weight: 400,
                    color: "#FCA5A5",
                    sep: false,
                  },
                ].map(({ label, val, weight, color, sep }) => (
                  <tr
                    key={label}
                    style={{
                      borderBottom: sep
                        ? "2px solid #2D3A5A"
                        : "1px solid #1E2D4A",
                    }}
                  >
                    <td
                      style={{
                        padding: "7px 20px",
                        fontSize: "11px",
                        fontWeight: weight,
                        color,
                      }}
                    >
                      {label}
                    </td>
                    <td
                      style={{
                        padding: "7px 20px",
                        textAlign: "right",
                        fontFamily: MONO,
                        fontSize: "11px",
                        fontWeight: weight,
                        color,
                      }}
                    >
                      {fmt(val)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Bottom-line: TOTAL hero + CTA enviar */}
            <div
              className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-5"
              style={{
                background: "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)",
              }}
            >
              {/* Left */}
              <div>
                <p
                  className="text-[10.5px] font-black uppercase tracking-widest mb-0.5"
                  style={{ color: "var(--text-muted)" }}
                >
                  TOTAL PRESUPUESTO
                </p>
                <p
                  className="text-[10.5px] font-semibold"
                  style={{ color: "var(--text-muted)" }}
                >
                  Incluye IVA · NCh 1156 · {new Date().getFullYear()}
                </p>
              </div>

              {/* Center: total hero */}
              <div className="text-center">
                <p
                  className="font-black leading-none"
                  style={{
                    fontFamily: MONO,
                    fontSize: "clamp(18px, 2.5vw, 26px)",
                    color: "var(--status-success)",
                    letterSpacing: "-0.01em",
                    textShadow: "0 0 20px rgba(22,163,74,0.30)",
                  }}
                >
                  {fmt(resumen.total)}
                </p>
                {resumen.costoDirecto > 0 && (
                  <p
                    className="text-[10.5px] mt-1"
                    style={{ color: "#475569", fontFamily: MONO }}
                  >
                    CD: {fmt(resumen.costoDirecto)}
                  </p>
                )}
              </div>

              {/* Right: CTA */}
              <button
                onClick={enviarAPresupuesto}
                className="flex items-center gap-2 px-5 py-3 rounded-xl font-black text-[11.5px] uppercase tracking-widest transition-all hover:scale-105"
                style={{
                  background: sentOk ? "#16A34A" : "#FF6B2B",
                  color: "#fff",
                  boxShadow: "0 4px 20px rgba(0,0,0,0.35)",
                  transition: "background 400ms, transform 150ms",
                }}
              >
                {sentOk ? (
                  <>
                    <CheckCircle2 size={13} /> Enviado al Presupuesto
                  </>
                ) : (
                  <>
                    <ArrowRight size={13} /> Enviar a Presupuesto
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Nota normativa footer */}
        <div
          className="rounded-xl px-4 py-3 border"
          style={{ background: "#fff", borderColor: "var(--border-default)" }}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p
              className="text-[9.5px] uppercase tracking-widest leading-relaxed"
              style={{ color: "var(--text-muted)" }}
            >
              NCh 353 · NCh 1156 · IVA 19% (D.L. 825) · Precios ref. CChC/ONDAC
              2024 — actualizar semestralmente con INCOP. Leyes Sociales MO: 65%
              (CChC/MINVU 2024).
            </p>
            <div className="flex items-center gap-3">
              <Link
                href={`/dashboard/proyectos/${proyectoId ?? ""}/ingenieria/cubicacion`}
                className="text-[9.5px] font-black uppercase tracking-widest hover:underline"
                style={{ color: "var(--brand-blue)" }}
              >
                ← Cubicaciones
              </Link>
              <Hash size={8} style={{ color: "var(--text-muted)" }} />
              <Link
                href={`/dashboard/proyectos/${proyectoId ?? ""}/presupuesto/general`}
                className="text-[9.5px] font-black uppercase tracking-widest hover:underline"
                style={{ color: "#FF6B2B" }}
              >
                Presupuesto →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
