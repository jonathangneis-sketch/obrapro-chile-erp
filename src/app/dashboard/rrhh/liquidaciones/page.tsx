"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import LiquidacionFormModal from "@/components/rrhh/LiquidacionFormModal";
import { useProGate } from "@/hooks/useProGate";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { HRRepository } from "@/lib/repositories/HRRepository";
import type {
  LiquidacionSueldo,
  EstadoLiquidacion,
} from "@/lib/domain/hr/remuneracionesTypes";
import {
  getTasaAFP,
  TASA_SALUD_LEGAL,
  getTasaCesantiaTrabajador,
  aplicarTopeImponible,
  TOPE_IMPONIBLE_UF,
  calcularGratificacionLegal,
  type TipoContratoCesantia,
} from "@/lib/domain/hr/previredIndicadores";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import {
  Plus,
  Search,
  FileText,
  User,
  Calendar,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Download,
  X,
} from "lucide-react";

// ─── Tipos ────────────────────────────────────────────────────────────────────
// La entidad canónica es LiquidacionSueldo (@/lib/domain/hr/remuneracionesTypes),
// persistida en `liquidaciones_sueldo` vía HRRepository con id determinístico
// `${trabajadorId}_${periodo}` — re-emitir un periodo sobrescribe, nunca duplica.

const hrRepo = new HRRepository();

const ESTADO_LABELS: Record<EstadoLiquidacion, string> = {
  borrador: "Borrador",
  emitida: "Emitida",
  pagada: "Pagada",
};

interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  sueldoBase: number;
  afp: string;
  isapre: string;
  tipoContrato: TipoContratoCesantia;
}

// ─── Normativa CT Arts. 41–68 ─────────────────────────────────────────────────
// Las tasas (AFP/salud/cesantía) YA NO se hardcodean acá: dependen de la AFP
// elegida por cada trabajador y de su tipo de contrato — ver
// src/lib/domain/hr/previredIndicadores.ts (fuente única de verdad,
// consolidada tras la auditoría 2026-07-17 que encontró 3 implementaciones
// con tasas distintas para el mismo concepto).

/**
 * Calcula una liquidación aplicando el tope imponible real (90 UF AFP/salud,
 * con `valorUF` en vivo — ver obtenerIndicadoresChile) y la gratificación
 * legal (Art. 50 CT, 25% tope 4.75 IMM/12). `tasaAFP` es null cuando la AFP
 * del trabajador no está en la tabla reconocida — en ese caso el llamador
 * debe bloquear el guardado, nunca asumir una tasa por defecto en silencio.
 */
function calcularLiquidacion(
  sueldoBase: number,
  horasExtra: number,
  asignacionMovilidad: number,
  viaticos: number,
  descOtros: number,
  tasaAFP: number | null,
  tasaCesantiaTrabajador: number,
  valorUF: number | null,
) {
  const imponibleBruto = sueldoBase + horasExtra;
  const gratificacion = calcularGratificacionLegal(imponibleBruto);
  const totalImponible = imponibleBruto + gratificacion;
  const noImponibles = asignacionMovilidad + viaticos;
  const totalHaberes = totalImponible + noImponibles;

  // Tope imponible (90 UF) — solo se puede aplicar con un valor de UF real;
  // sin él, se calcula sobre el imponible completo (mejor sobreestimar el
  // descuento visible en el preview que fallar silenciosamente).
  const baseCotizable = valorUF
    ? aplicarTopeImponible(totalImponible, TOPE_IMPONIBLE_UF, valorUF)
    : totalImponible;

  const descAFP = tasaAFP !== null ? Math.round(baseCotizable * tasaAFP) : 0;
  const descSalud = Math.round(baseCotizable * TASA_SALUD_LEGAL);
  const descCesantia = Math.round(baseCotizable * tasaCesantiaTrabajador);
  const totalDescuentos = descAFP + descSalud + descCesantia + descOtros;
  const liquido = totalHaberes - totalDescuentos;
  return {
    totalImponible,
    gratificacion,
    totalHaberes,
    baseCotizable,
    descAFP,
    descSalud,
    descCesantia,
    totalDescuentos,
    liquido,
  };
}

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

const inputSt: React.CSSProperties = {
  width: "100%",
  padding: "8px 12px",
  background: "var(--bg-base)",
  border: "1px solid var(--border-default)",
  borderRadius: 7,
  color: "var(--text-primary)",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};
const labelSt: React.CSSProperties = {
  display: "block",
  marginBottom: 5,
  fontSize: 10,
  fontWeight: 700,
  color: "var(--text-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.07em",
};

// ─── PDF Export via jsPDF ─────────────────────────────────────────────────────
async function exportarPDF(liq: LiquidacionSueldo) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const lm = 20,
    rm = 190;

  doc.setFillColor(45, 107, 228);
  doc.rect(0, 0, 216, 20, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("LIQUIDACIÓN DE SUELDO", lm, 13);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(`Período: ${liq.periodo}`, rm, 13, { align: "right" });

  doc.setTextColor(30, 30, 30);
  doc.setFontSize(10);
  let y = 30;
  const row = (label: string, value: string, bold = false) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.text(label, lm, y);
    doc.text(value, rm, y, { align: "right" });
    y += 7;
  };
  const line = () => {
    doc.line(lm, y, rm, y);
    y += 5;
  };

  row("Trabajador", liq.trabajadorNombre);
  row("RUT", liq.trabajadorRut);
  row("Estado", ESTADO_LABELS[liq.estado]);
  line();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("HABERES", lm, y);
  y += 5;
  doc.setFontSize(10);
  row("Sueldo Base", fmt(liq.sueldoBase));
  row("Horas Extra (imponible)", fmt(liq.horasExtrasMonto));
  if (liq.gratificacionLegal)
    row("Gratificación Legal (Art. 50 CT)", fmt(liq.gratificacionLegal));
  row("Asign. Movilización (N.I.)", fmt(liq.asignacionMovilizacion));
  row("Viáticos (N.I.)", fmt(liq.viaticos ?? 0));
  row("TOTAL HABERES", fmt(liq.totalHaberes), true);
  line();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text(`DESCUENTOS (CT Arts. 58–68)`, lm, y);
  y += 5;
  doc.setFontSize(10);
  row(
    `AFP ${liq.descuentoAFP.porcentaje.toFixed(2)}%${liq.descuentoAFP.institucion ? ` (${liq.descuentoAFP.institucion})` : ""}`,
    `− ${fmt(liq.descuentoAFP.monto)}`,
  );
  row(
    `Salud ${liq.descuentoSalud.porcentaje.toFixed(0)}%${liq.descuentoSalud.institucion ? ` (${liq.descuentoSalud.institucion})` : ""}`,
    `− ${fmt(liq.descuentoSalud.monto)}`,
  );
  // El % de cesantía no se guarda como campo propio en LiquidacionSueldo
  // (a diferencia de AFP/Salud, que sí tienen `.porcentaje`) — se deriva del
  // monto ya calculado solo para mostrarlo en el PDF; varía entre 0% (plazo
  // fijo) y 0.6% (indefinido), nunca es una constante global.
  const pctCesantiaAprox =
    liq.totalImponible > 0
      ? (liq.descuentoSeguroCesantia / liq.totalImponible) * 100
      : 0;
  row(
    `Seg. Cesantía ${pctCesantiaAprox.toFixed(1)}%`,
    `− ${fmt(liq.descuentoSeguroCesantia)}`,
  );
  if (liq.otrosDescuentos)
    row("Otros descuentos", `− ${fmt(liq.otrosDescuentos)}`);
  row("TOTAL DESCUENTOS", `− ${fmt(liq.totalDescuentos)}`, true);
  y += 4;
  doc.setFillColor(45, 107, 228);
  doc.rect(lm, y - 2, rm - lm, 11, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text("LÍQUIDO A PAGAR", lm + 3, y + 5);
  doc.text(fmt(liq.alcanceLiquido), rm - 3, y + 5, { align: "right" });
  doc.save(`Liq_${liq.trabajadorNombre.replace(/ /g, "_")}_${liq.periodo}.pdf`);
}

// ─── Sub-componentes ──────────────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  icon: Icon,
  color,
  delay,
}: {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  delay: number;
}) {
  return (
    <div className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group">
      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" style={{ backgroundImage: `linear-gradient(to right, ${color}10, transparent)` }} />
      <div className="flex items-center gap-5 relative z-10">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center border shadow-inner" style={{ backgroundColor: `${color}15`, color: color, borderColor: `${color}30` }}>
          <Icon size={26} strokeWidth={2} />
        </div>
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em]" style={{ color: color }}>{label}</p>
          <div className="flex items-end gap-2 mt-1">
            <p className="text-4xl font-black font-sora tracking-tight text-[var(--text-primary)]">{value}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function EstadoBadge({ estado }: { estado: EstadoLiquidacion }) {
  const map: Record<
    EstadoLiquidacion,
    { bg: string; color: string; border?: string }
  > = {
    borrador: {
      bg: "var(--bg-elevated)",
      color: "var(--text-muted)",
      border: "1px solid var(--border-subtle)",
    },
    emitida: {
      bg: "rgba(45,107,228,0.08)",
      color: "var(--primary)",
      border: "1px solid rgba(45,107,228,0.2)",
    },
    pagada: { bg: "rgba(22,163,74,0.1)", color: "var(--status-success)" },
  };
  const s = map[estado];
  return (
    <span
      style={{
        padding: "3px 8px",
        background: s.bg,
        color: s.color,
        border: s.border,
        borderRadius: 4,
        fontSize: 10,
        fontWeight: 800,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
      }}
    >
      {ESTADO_LABELS[estado]}
    </span>
  );
}

// ─── Inner (usa useSearchParams) ──────────────────────────────────────────────
function LiquidacionesInner() {
  const { user, sesion } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { requirePro } = useProGate();

  const [items, setItems] = useState<LiquidacionSueldo[]>([]);
  const [trabajadores, setTrabajadores] = useState<TrabajadorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  /** Valor UF del día (mindicador.cl/Banco Central) para aplicar el tope
   * imponible real. Null mientras carga o si la API no respondió — en ese
   * caso el cálculo degrada a "sin tope" (ver calcularLiquidacion). */
  const [valorUF, setValorUF] = useState<number | null>(null);

  useEffect(() => {
    obtenerIndicadoresChile()
      .then((ind) => setValorUF(ind.uf))
      .catch((e) => console.warn("[Liquidaciones] No se pudo obtener UF del día:", e));
  }, []);

  const emptyForm = {
    trabajadorId: "",
    trabajadorNombre: "",
    rut: "",
    afp: "",
    isapre: "",
    tipoContrato: "indefinido" as TipoContratoCesantia,
    periodo: new Date().toISOString().slice(0, 7),
    sueldoBase: 0,
    horasExtra: 0,
    asignacionMovilidad: 0,
    viaticos: 0,
    descOtros: 0,
    estado: "borrador" as EstadoLiquidacion,
  };
  const [form, setForm] = useState(emptyForm);

  const preselId = searchParams.get("id");

  const fetchData = useCallback(async () => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      const orgId = sesion.organizationId;
      const [liqDocs, trabDocs] = await Promise.all([
        hrRepo.listLiquidaciones(orgId),
        RRHHDocumentosRepository.listTrabajadores(orgId),
      ]);
      setItems(liqDocs.sort((a, b) => b.periodo.localeCompare(a.periodo)));
      const trabs = trabDocs.map((t) => ({
        id: t.id,
        nombre: `${t.nombres} ${t.apellidos}`.trim(),
        rut: t.rut,
        sueldoBase: t.sueldoBase || 0,
        // Sin default silencioso a "Modelo": una AFP vacía debe quedar vacía
        // y bloquear el guardado hasta que RRHH complete el dato real — ver
        // advertencia de AFP no reconocida más abajo.
        afp: t.afp || "",
        isapre: t.prevision || "FONASA",
        tipoContrato: (t.tipoContrato ||
          "indefinido") as TipoContratoCesantia,
      }));
      setTrabajadores(trabs);
      if (preselId) {
        const t = trabs.find((x) => x.id === preselId);
        if (t) {
          setForm((p) => ({
            ...p,
            trabajadorId: t.id,
            trabajadorNombre: t.nombre,
            rut: t.rut,
            sueldoBase: t.sueldoBase,
            afp: t.afp,
            isapre: t.isapre,
            tipoContrato: t.tipoContrato,
          }));
          setShowModal(true);
        }
        router.replace("/dashboard/rrhh/liquidaciones");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user, sesion, preselId, router]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const t = trabajadores.find((x) => x.id === e.target.value);
    if (t)
      setForm((p) => ({
        ...p,
        trabajadorId: t.id,
        trabajadorNombre: t.nombre,
        rut: t.rut,
        sueldoBase: t.sueldoBase,
        afp: t.afp,
        isapre: t.isapre,
        tipoContrato: t.tipoContrato,
      }));
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    const nums = [
      "sueldoBase",
      "horasExtra",
      "asignacionMovilidad",
      "viaticos",
      "descOtros",
    ];
    setForm((p) => ({
      ...p,
      [name]: nums.includes(name) ? Number(value) : value,
    }));
  };

  const tasaAFPInfo = getTasaAFP(form.afp);
  const tasaCesantiaTrabajador = getTasaCesantiaTrabajador(form.tipoContrato);

  const calc = calcularLiquidacion(
    form.sueldoBase,
    form.horasExtra,
    form.asignacionMovilidad,
    form.viaticos,
    form.descOtros,
    tasaAFPInfo?.tasaTotal ?? null,
    tasaCesantiaTrabajador,
    valorUF,
  );

  const handleSaveModal = async (formData: any, calcData: any, tasaAFPInfoParam: any, tasaCesantiaTrabajadorParam: number) => {
    if (!sesion?.organizationId || !formData.trabajadorId || !user) return;
    setSaving(true);
    try {
      const saved = await hrRepo.saveLiquidacion(
        {
          trabajadorId: formData.trabajadorId,
          trabajadorNombre: formData.trabajadorNombre,
          trabajadorRut: formData.rut,
          periodo: formData.periodo,
          sueldoBase: formData.sueldoBase,
          horasExtrasMonto: formData.horasExtra,
          gratificacionLegal: calcData.gratificacion,
          totalImponible: calcData.totalImponible,
          asignacionMovilizacion: formData.asignacionMovilidad,
          asignacionColacion: 0,
          viaticos: formData.viaticos,
          totalNoImponible: formData.asignacionMovilidad + formData.viaticos,
          totalHaberes: calcData.totalHaberes,
          descuentoAFP: {
            porcentaje: tasaAFPInfoParam.tasaTotal * 100,
            monto: calcData.descAFP,
            institucion: formData.afp || undefined,
          },
          descuentoSalud: {
            porcentaje: TASA_SALUD_LEGAL * 100,
            monto: calcData.descSalud,
            institucion: formData.isapre || undefined,
          },
          descuentoSeguroCesantia: calcData.descCesantia,
          otrosDescuentos: formData.descOtros,
          totalDescuentos: calcData.totalDescuentos,
          alcanceLiquido: calcData.liquido,
          estado: formData.estado,
        },
        user,
      );
      setItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      setShowModal(false);
      setForm(emptyForm);
      toast.success("Liquidación guardada y calculada correctamente");
    } catch (err) {
      console.error(err);
      toast.error(
        "No se pudo guardar la liquidación. No se registró nada — revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (liq: LiquidacionSueldo) => {
    setExporting(liq.id);
    try {
      await exportarPDF(liq);
    } finally {
      setExporting(null);
    }
  };

  const filtered = items.filter((it) => {
    const q = search.toLowerCase();
    return (
      it.trabajadorNombre.toLowerCase().includes(q) ||
      it.trabajadorRut.includes(q) ||
      it.periodo.includes(q)
    );
  });

  const totalNomina = items
    .filter((i) => i.estado !== "borrador")
    .reduce((s, i) => s + i.alcanceLiquido, 0);
  const pendientes = items.filter((i) => i.estado === "emitida").length;
  const pagadas = items.filter((i) => i.estado === "pagada").length;

  if (loading)
    return (
      <div
        style={{
          padding: 24,
          background: "transparent",
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
          Cargando liquidaciones...
        </p>
      </div>
    );

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Cabecera */}
      <div className="mb-8">
        <h1 className="text-3xl font-black font-sora text-[var(--text-primary)] tracking-tight">Liquidaciones de Sueldo</h1>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Cálculo y archivo de liquidaciones · Normativa laboral chilena</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        <KpiCard
          label="Total nómina emitida"
          value={fmt(totalNomina)}
          icon={DollarSign}
          color="var(--primary)"
          delay={0.05}
        />
        <KpiCard
          label="Pendientes de pago"
          value={String(pendientes)}
          icon={TrendingUp}
          color="var(--status-warning)"
          delay={0.1}
        />
        <KpiCard
          label="Liquidaciones pagadas"
          value={String(pagadas)}
          icon={CheckCircle2}
          color="var(--status-success)"
          delay={0.15}
        />
      </div>

      {/* Búsqueda */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <div className="relative w-full sm:w-96">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Buscar por trabajador o RUT…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-12 pr-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--primary)]/10 transition-all shadow-sm text-[var(--text-primary)]"
          />
        </div>
        <button 
          onClick={() => {
            setShowModal(true);
            setForm(emptyForm);
          }}
          className="shrink-0 flex items-center gap-2 bg-[var(--primary)] hover:bg-blue-600 text-white rounded-xl px-6 py-3 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all"
        >
          <Plus size={18} strokeWidth={2.5} />
          Emitir Liquidación
        </button>
      </div>

      {/* Tabla */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="bg-[var(--bg-surface)] p-14 text-center border border-dashed border-[var(--border-default)] rounded-2xl"
        >
          <FileText
            size={32}
            className="text-[var(--text-muted)] mx-auto mb-3"
          />
          <p className="text-[var(--text-muted)] text-[14px] font-medium m-0">
            {items.length === 0
              ? "Sin liquidaciones emitidas."
              : "Sin resultados."}
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[2rem] overflow-hidden shadow-2xl shadow-black/5"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                <tr>
                  {["Trabajador", "Periodo", "Haberes", "Descuentos", "Líquido", "Estado", ""].map((h) => (
                    <th key={h} className="px-8 py-5 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)] whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((item, i) => (
                  <tr key={item.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors group">
                    <td className="px-8 py-6">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-[var(--bg-elevated)] border border-[var(--border-subtle)] flex items-center justify-center font-bold text-[14px] text-[var(--text-secondary)]">
                          {item.trabajadorNombre.charAt(0)}
                        </div>
                        <div>
                          <p className="text-[14px] font-bold text-[var(--text-primary)]">{item.trabajadorNombre}</p>
                          <p className="text-[12px] font-mono text-[var(--text-muted)] mt-0.5">{item.trabajadorRut}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-6 text-[13px] text-[var(--text-primary)] font-medium">
                      {item.periodo}
                    </td>
                    <td className="px-8 py-6 text-[13px] font-mono text-[var(--text-primary)] font-medium">
                      {fmt(item.totalHaberes)}
                    </td>
                    <td className="px-8 py-6 text-[13px] font-mono text-rose-500 font-medium">
                      {fmt(item.totalDescuentos)}
                    </td>
                    <td className="px-8 py-6 text-[16px] font-black font-sora text-emerald-500 tracking-tight">
                      {fmt(item.alcanceLiquido)}
                    </td>
                    <td className="px-8 py-6">
                      <span className={`px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] rounded-lg border ${
                        item.estado === "pagada"
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : item.estado === "emitida"
                          ? "bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/20"
                          : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      }`}>
                        {item.estado}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <div className="flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => handleExport(item)}
                          disabled={exporting === item.id}
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--primary)] hover:bg-[var(--primary)]/10 border border-transparent hover:border-[var(--primary)]/20 transition-all disabled:opacity-50"
                        >
                          <Download size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* Modal Alta Gama */}
      <LiquidacionFormModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSave={handleSaveModal}
        trabajadores={trabajadores}
        valorUF={valorUF}
        initialForm={form}
        saving={saving}
      />
    </div>
  );
}

export default function LiquidacionesPage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            padding: 24,
            background: "transparent",
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <p style={{ color: "var(--text-muted)", fontSize: 13 }}>
            Cargando...
          </p>
        </div>
      }
    >
      <LiquidacionesInner />
    </Suspense>
  );
}
