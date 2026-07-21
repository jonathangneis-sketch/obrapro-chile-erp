"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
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
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.2 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-subtle)",
        borderRadius: 12,
        padding: "16px 20px",
        display: "flex",
        alignItems: "center",
        gap: 14,
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          background: `${color}18`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon size={18} color={color} />
      </div>
      <div>
        <div
          style={{
            fontSize: 20,
            fontWeight: 700,
            color: "var(--text-primary)",
            fontFamily: "var(--font-mono)",
            lineHeight: 1,
          }}
        >
          {value}
        </div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>
          {label}
        </div>
      </div>
    </motion.div>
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId || !form.trabajadorId || !user) return;
    if (!tasaAFPInfo) {
      alert(
        `AFP "${form.afp || "(vacía)"}" no reconocida. Verifica el nombre exacto en la ficha del trabajador (Capital, Cuprum, Habitat, Modelo, PlanVital, Provida o Uno) antes de emitir la liquidación — no se puede calcular el descuento previsional sin esto.`,
      );
      return;
    }
    setSaving(true);
    try {
      // Mapeo al modelo canónico LiquidacionSueldo — snapshot legal del trabajador
      // y porcentajes previsionales trazables al momento de la emisión.
      const saved = await hrRepo.saveLiquidacion(
        {
          trabajadorId: form.trabajadorId,
          trabajadorNombre: form.trabajadorNombre,
          trabajadorRut: form.rut,
          periodo: form.periodo,
          sueldoBase: form.sueldoBase,
          horasExtrasMonto: form.horasExtra,
          gratificacionLegal: calc.gratificacion, // Art. 50 CT — 25% tope 4.75 IMM/12
          totalImponible: calc.totalImponible,
          asignacionMovilizacion: form.asignacionMovilidad,
          asignacionColacion: 0,
          viaticos: form.viaticos,
          totalNoImponible: form.asignacionMovilidad + form.viaticos,
          totalHaberes: calc.totalHaberes,
          descuentoAFP: {
            porcentaje: tasaAFPInfo.tasaTotal * 100,
            monto: calc.descAFP,
            institucion: form.afp || undefined,
          },
          descuentoSalud: {
            porcentaje: TASA_SALUD_LEGAL * 100,
            monto: calc.descSalud,
            institucion: form.isapre || undefined,
          },
          descuentoSeguroCesantia: calc.descCesantia,
          otrosDescuentos: form.descOtros,
          totalDescuentos: calc.totalDescuentos,
          alcanceLiquido: calc.liquido,
          estado: form.estado,
        },
        user,
      );
      // Id determinístico trabajador+periodo: reemplaza si ya existía, no duplica.
      setItems((prev) => [saved, ...prev.filter((i) => i.id !== saved.id)]);
      setShowModal(false);
      setForm(emptyForm);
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
    <div style={{ padding: 24, background: "transparent", minHeight: "100vh" }}>
      {/* Cabecera */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        style={{
          marginBottom: 20,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "16px",
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <FileText size={22} color="#10b981" />
          </div>
          <div>
            <h1
              style={{
                fontSize: "30px",
                fontWeight: 900,
                color: "var(--text-primary)",
                letterSpacing: "-0.03em",
                margin: 0,
              }}
            >
              Liquidaciones de Sueldo
            </h1>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                margin: "4px 0 0 0",
              }}
            >
              Cálculo y archivo de liquidaciones · Normativa laboral chilena
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setShowModal(true);
            setForm(emptyForm);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            background: "var(--primary)",
            color: "#fff",
            border: "none",
            borderRadius: 8,
            padding: "9px 16px",
            fontSize: 13,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <Plus size={15} />
          Emitir Liquidación
        </button>
      </motion.div>

      {/* KPIs */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 12,
          marginBottom: 20,
        }}
      >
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
      <div style={{ position: "relative", width: 320, marginBottom: 16 }}>
        <Search
          size={13}
          color="var(--text-muted)"
          style={{
            position: "absolute",
            left: 10,
            top: "50%",
            transform: "translateY(-50%)",
            pointerEvents: "none",
          }}
        />
        <input
          type="text"
          placeholder="Buscar por trabajador, RUT o periodo…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...inputSt, paddingLeft: 32 }}
        />
      </div>

      {/* Tabla */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            padding: 56,
            textAlign: "center",
            background: "var(--bg-surface)",
            border: "1px dashed var(--border-default)",
            borderRadius: 12,
          }}
        >
          <FileText
            size={28}
            color="var(--text-muted)"
            style={{ margin: "0 auto 10px" }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
            {items.length === 0
              ? "Sin liquidaciones emitidas."
              : "Sin resultados."}
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          style={{
            background: "var(--bg-surface)",
            borderRadius: 12,
            border: "1px solid var(--border-subtle)",
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {[
                  "Trabajador",
                  "RUT",
                  "Periodo",
                  "Haberes",
                  "Descuentos",
                  "Líquido",
                  "Estado",
                  "",
                ].map((h) => (
                  <th
                    key={h}
                    style={{
                      padding: "9px 14px",
                      textAlign: "left",
                      fontSize: 9.5,
                      fontWeight: 800,
                      color: "var(--text-muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      borderBottom: "1px solid var(--border-subtle)",
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((item, i) => (
                <motion.tr
                  key={item.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  style={{
                    borderBottom: "1px solid var(--border-subtle)",
                    background: "transparent",
                    transition: "background 0.1s",
                  }}
                  onMouseEnter={(e) =>
                    ((e.currentTarget as HTMLTableRowElement).style.background =
                      "var(--bg-elevated)")
                  }
                  onMouseLeave={(e) =>
                    ((e.currentTarget as HTMLTableRowElement).style.background =
                      "transparent")
                  }
                >
                  <td style={{ padding: "14px 16px" }}>
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 8 }}
                    >
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: "50%",
                          background: "var(--primary-muted)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <User size={13} color="var(--primary)" />
                      </div>
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 600,
                          color: "var(--text-primary)",
                        }}
                      >
                        {item.trabajadorNombre}
                      </span>
                    </div>
                  </td>
                  <td
                    style={{
                      padding: "14px 16px",
                      fontSize: 12,
                      color: "var(--text-secondary)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {item.trabajadorRut}
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <span
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        fontSize: 12,
                        color: "var(--text-primary)",
                        fontWeight: 600,
                      }}
                    >
                      <Calendar size={11} color="var(--text-muted)" />
                      {item.periodo}
                    </span>
                  </td>
                  <td
                    style={{
                      padding: "14px 16px",
                      fontSize: 12,
                      color: "var(--text-secondary)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {fmt(item.totalHaberes)}
                  </td>
                  <td
                    style={{
                      padding: "14px 16px",
                      fontSize: 12,
                      color: "var(--status-error)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    −{fmt(item.totalDescuentos)}
                  </td>
                  <td
                    style={{
                      padding: "14px 16px",
                      fontSize: 13,
                      fontWeight: 700,
                      color: "var(--status-success)",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    {fmt(item.alcanceLiquido)}
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <EstadoBadge estado={item.estado} />
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <button
                      onClick={() =>
                        requirePro(() => handleExport(item), "pdfExport")
                      }
                      disabled={exporting === item.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        background: "var(--bg-base)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 6,
                        padding: "5px 10px",
                        fontSize: 11,
                        fontWeight: 600,
                        color: "var(--text-secondary)",
                        cursor: "pointer",
                      }}
                    >
                      <Download size={11} />
                      {exporting === item.id ? "…" : "PDF"}
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          <div
            style={{
              padding: "8px 14px",
              borderTop: "1px solid var(--border-subtle)",
              fontSize: 11,
              color: "var(--text-muted)",
            }}
          >
            {filtered.length} liquidacion{filtered.length !== 1 ? "es" : ""}
          </div>
        </motion.div>
      )}

      {/* Modal */}
      <AnimatePresence>
        {showModal && (
          <>
            <motion.div
              key="ov"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                zIndex: 999,
              }}
            />
            <motion.div
              key="pnl"
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              style={{
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                width: 560,
                background: "var(--bg-surface)",
                borderLeft: "1px solid var(--border-subtle)",
                zIndex: 1000,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  padding: "20px 24px",
                  borderBottom: "1px solid var(--border-subtle)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexShrink: 0,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 700,
                      color: "var(--text-primary)",
                      fontFamily: "var(--font-display)",
                    }}
                  >
                    Emitir Liquidación
                  </h2>
                  <p
                    style={{
                      margin: "3px 0 0",
                      fontSize: 11,
                      color: "var(--text-muted)",
                    }}
                  >
                    Cálculo automático — normativa CT chilena
                  </p>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "transparent",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                    padding: 4,
                  }}
                >
                  <X size={18} />
                </button>
              </div>
              <form
                onSubmit={handleSave}
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "20px 24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 20,
                }}
              >
                <div>
                  <p
                    style={{
                      ...labelSt,
                      fontSize: 9,
                      marginBottom: 12,
                      color: "var(--primary)",
                    }}
                  >
                    ● Trabajador y periodo
                  </p>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 12,
                    }}
                  >
                    <div style={{ gridColumn: "span 2" }}>
                      <label style={labelSt}>Trabajador</label>
                      <select
                        name="trabajadorId"
                        value={form.trabajadorId}
                        onChange={handleTrabajadorSelect}
                        required
                        style={inputSt}
                      >
                        <option value="">— Selecciona —</option>
                        {trabajadores.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.nombre} ({t.rut})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelSt}>Periodo</label>
                      <input
                        type="month"
                        name="periodo"
                        value={form.periodo}
                        onChange={handleChange}
                        required
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label style={labelSt}>Estado</label>
                      <select
                        name="estado"
                        value={form.estado}
                        onChange={handleChange}
                        style={inputSt}
                      >
                        <option value="borrador">Borrador</option>
                        <option value="emitida">Emitida</option>
                        <option value="pagada">Pagada</option>
                      </select>
                    </div>
                    {form.afp && (
                      <div
                        style={{
                          gridColumn: "span 2",
                          display: "flex",
                          gap: 8,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            padding: "3px 8px",
                            background: "var(--bg-elevated)",
                            borderRadius: 4,
                            color: "var(--text-secondary)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          AFP: {form.afp}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            padding: "3px 8px",
                            background: "var(--bg-elevated)",
                            borderRadius: 4,
                            color: "var(--text-secondary)",
                            border: "1px solid var(--border-subtle)",
                          }}
                        >
                          {form.isapre}
                        </span>
                      </div>
                    )}
                    {form.trabajadorId && !tasaAFPInfo && (
                      <div
                        style={{
                          gridColumn: "span 2",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "var(--status-error, #dc2626)",
                          background: "rgba(220,38,38,0.08)",
                          border: "1px solid rgba(220,38,38,0.25)",
                          borderRadius: 6,
                          padding: "8px 10px",
                        }}
                      >
                        AFP &quot;{form.afp || "(vacía)"}&quot; no reconocida —
                        no se puede calcular el descuento previsional.
                        Corrige el nombre en la ficha del trabajador (Capital,
                        Cuprum, Habitat, Modelo, PlanVital, Provida o Uno).
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <p
                    style={{
                      ...labelSt,
                      fontSize: 9,
                      marginBottom: 12,
                      color: "var(--primary)",
                    }}
                  >
                    ● Haberes y descuentos
                  </p>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 12,
                    }}
                  >
                    <div style={{ gridColumn: "span 2" }}>
                      <label style={labelSt}>Sueldo base ($)</label>
                      <input
                        type="number"
                        name="sueldoBase"
                        value={form.sueldoBase}
                        onChange={handleChange}
                        min={0}
                        step={10000}
                        required
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label style={labelSt}>Horas extras ($)</label>
                      <input
                        type="number"
                        name="horasExtra"
                        value={form.horasExtra}
                        onChange={handleChange}
                        min={0}
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label style={labelSt}>Otros descuentos ($)</label>
                      <input
                        type="number"
                        name="descOtros"
                        value={form.descOtros}
                        onChange={handleChange}
                        min={0}
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label style={labelSt}>
                        Asign. movilización N.I. ($)
                      </label>
                      <input
                        type="number"
                        name="asignacionMovilidad"
                        value={form.asignacionMovilidad}
                        onChange={handleChange}
                        min={0}
                        style={inputSt}
                      />
                    </div>
                    <div>
                      <label style={labelSt}>Viáticos N.I. ($)</label>
                      <input
                        type="number"
                        name="viaticos"
                        value={form.viaticos}
                        onChange={handleChange}
                        min={0}
                        style={inputSt}
                      />
                    </div>
                  </div>
                </div>
                {/* Resumen */}
                <div
                  style={{
                    background: "var(--bg-base)",
                    borderRadius: 10,
                    padding: 16,
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <p
                    style={{
                      ...labelSt,
                      fontSize: 9,
                      marginBottom: 10,
                      color: "var(--primary)",
                    }}
                  >
                    ● Resumen automático
                  </p>
                  {[
                    {
                      label: "Gratificación legal (Art. 50)",
                      value: fmt(calc.gratificacion),
                      color: "var(--text-primary)",
                    },
                    {
                      label: "Total Haberes",
                      value: fmt(calc.totalHaberes),
                      color: "var(--text-primary)",
                    },
                    {
                      label: tasaAFPInfo
                        ? `AFP ${form.afp} ${(tasaAFPInfo.tasaTotal * 100).toFixed(2)}%`
                        : "AFP (no reconocida)",
                      value: `−${fmt(calc.descAFP)}`,
                      color: "var(--status-error)",
                    },
                    {
                      label: `Salud ${(TASA_SALUD_LEGAL * 100).toFixed(0)}%`,
                      value: `−${fmt(calc.descSalud)}`,
                      color: "var(--status-error)",
                    },
                    {
                      label: `Seg. Cesantía ${(tasaCesantiaTrabajador * 100).toFixed(1)}%${form.tipoContrato !== "indefinido" ? " (plazo fijo)" : ""}`,
                      value: `−${fmt(calc.descCesantia)}`,
                      color: "var(--status-error)",
                    },
                  ].map(({ label, value, color }) => (
                    <div
                      key={label}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 6,
                      }}
                    >
                      <span
                        style={{ fontSize: 12, color: "var(--text-secondary)" }}
                      >
                        {label}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          fontFamily: "var(--font-mono)",
                          fontWeight: 600,
                          color,
                        }}
                      >
                        {value}
                      </span>
                    </div>
                  ))}
                  <div
                    style={{
                      borderTop: "1px solid var(--border-subtle)",
                      paddingTop: 10,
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
                      LÍQUIDO A PAGAR
                    </span>
                    <span
                      style={{
                        fontSize: 18,
                        fontWeight: 800,
                        fontFamily: "var(--font-mono)",
                        color: "var(--status-success)",
                      }}
                    >
                      {fmt(calc.liquido)}
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 10,
                    paddingTop: 8,
                    borderTop: "1px solid var(--border-subtle)",
                    marginTop: "auto",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{
                      background: "transparent",
                      color: "var(--text-secondary)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 8,
                      padding: "9px 16px",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !form.trabajadorId || !tasaAFPInfo}
                    title={
                      !tasaAFPInfo
                        ? "AFP no reconocida — corrige el nombre antes de emitir"
                        : undefined
                    }
                    style={{
                      background:
                        !form.trabajadorId || saving || !tasaAFPInfo
                          ? "var(--text-muted)"
                          : "var(--primary)",
                      color: "#fff",
                      border: "none",
                      borderRadius: 8,
                      padding: "9px 16px",
                      fontSize: 13,
                      fontWeight: 700,
                      cursor:
                        !form.trabajadorId || saving || !tasaAFPInfo
                          ? "not-allowed"
                          : "pointer",
                    }}
                  >
                    {saving ? "Procesando…" : "Emitir Liquidación"}
                  </button>
                </div>
              </form>
            </motion.div>
          </>
        )}
      </AnimatePresence>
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
