"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import LiquidacionFormModal, {
  type TrabajadorOption,
  type LiquidacionFormState,
  type CalcLiquidacion,
} from "@/components/rrhh/LiquidacionFormModal";
import { useProGate } from "@/hooks/useProGate";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import type {
  LiquidacionSueldo,
  EstadoLiquidacion,
} from "@/lib/domain/hr/remuneracionesTypes";
import {
  TASA_SALUD_LEGAL,
  type TipoContratoCesantia,
  type TasaAFP,
} from "@/lib/domain/hr/previredIndicadores";
import { obtenerIndicadoresChile } from "@/lib/precios/indicadoresChile";
import {
  Plus,
  Search,
  FileText,
  CheckCircle2,
  DollarSign,
  TrendingUp,
  Download,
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

// TrabajadorOption y LiquidacionFormState se definen en LiquidacionFormModal.tsx
// (el modal es dueño de la forma del formulario) y se importan aquí para no
// duplicar la interfaz.

// ─── Normativa CT Arts. 41–68 ─────────────────────────────────────────────────
// Las tasas (AFP/salud/cesantía) YA NO se hardcodean acá: dependen de la AFP
// elegida por cada trabajador y de su tipo de contrato — ver
// src/lib/domain/hr/previredIndicadores.ts (fuente única de verdad,
// consolidada tras la auditoría 2026-07-17 que encontró 3 implementaciones
// con tasas distintas para el mismo concepto).

// El cálculo real (tope 90 UF, gratificación Art. 50 CT) vive en
// LiquidacionFormModal.tsx — este archivo llamaba a su propia copia
// duplicada hasta que se movió el formulario al modal; la copia de aquí
// quedó muerta (05-ago-2026) y se elimina para no tener dos versiones de
// la misma fórmula legal divergiendo con el tiempo.

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

// ─── PDF Export via jsPDF (Formato Premium Contador Auditor) ────────────────
async function exportarPDF(liq: LiquidacionSueldo) {
  const { default: jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  
  // Constantes de diseño
  const PRIMARY_COLOR = [37, 99, 235]; // Blue 600
  const TEXT_DARK = [30, 41, 59]; // Slate 800
  const TEXT_MUTED = [100, 116, 139]; // Slate 500
  const LINE_COLOR = [226, 232, 240]; // Slate 200

  // Helpers
  const addText = (text: string, x: number, y: number, size: number, color: number[], font = "helvetica", style = "normal", align: "left"|"center"|"right" = "left") => {
    doc.setFont(font, style);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(text, x, y, { align: align as any });
  };
  
  const drawLine = (y: number) => {
    doc.setDrawColor(LINE_COLOR[0], LINE_COLOR[1], LINE_COLOR[2]);
    doc.line(15, y, 200, y);
  };

  const drawBox = (x: number, y: number, w: number, h: number, fillColor: number[], strokeColor: number[]) => {
    doc.setFillColor(fillColor[0], fillColor[1], fillColor[2]);
    doc.setDrawColor(strokeColor[0], strokeColor[1], strokeColor[2]);
    doc.rect(x, y, w, h, "FD");
  };

  // 1. Header (Logo y Título)
  drawBox(15, 15, 185, 25, [248, 250, 252], LINE_COLOR);
  addText("LIQUIDACIÓN DE SUELDO", 107.5, 25, 14, PRIMARY_COLOR, "helvetica", "bold", "center");
  addText(`Período de Remuneración: ${liq.periodo.toUpperCase()}`, 107.5, 32, 10, TEXT_DARK, "helvetica", "normal", "center");

  // 2. Datos del Empleador y Trabajador (2 columnas)
  let y = 45;
  addText("DATOS DEL TRABAJADOR", 15, y, 9, PRIMARY_COLOR, "helvetica", "bold");
  y += 6;
  
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold"); doc.setTextColor(TEXT_DARK[0], TEXT_DARK[1], TEXT_DARK[2]);
  doc.text("Nombre:", 15, y); doc.setFont("helvetica", "normal"); doc.text(liq.trabajadorNombre, 40, y);
  doc.setFont("helvetica", "bold"); doc.text("RUT:", 120, y); doc.setFont("helvetica", "normal"); doc.text(liq.trabajadorRut, 145, y);
  y += 5;
  doc.setFont("helvetica", "bold"); doc.text("AFP:", 15, y); doc.setFont("helvetica", "normal"); doc.text(liq.descuentoAFP.institucion || "N/A", 40, y);
  doc.setFont("helvetica", "bold"); doc.text("Salud:", 120, y); doc.setFont("helvetica", "normal"); doc.text(liq.descuentoSalud.institucion || "N/A", 145, y);
  y += 5;
  doc.setFont("helvetica", "bold"); doc.text("Días Trab:", 15, y); doc.setFont("helvetica", "normal"); doc.text("30", 40, y); 
  
  y += 10;
  drawLine(y);
  y += 8;

  // 3. Haberes y Descuentos (Tabla a 2 columnas)
  const col1X = 15;
  const col1W = 85;
  const col2X = 110;
  const col2W = 90;

  // Encabezados
  drawBox(col1X, y, col1W, 7, PRIMARY_COLOR, PRIMARY_COLOR);
  drawBox(col2X, y, col2W, 7, PRIMARY_COLOR, PRIMARY_COLOR);
  addText("HABERES", col1X + col1W/2, y + 5, 9, [255,255,255], "helvetica", "bold", "center");
  addText("DESCUENTOS", col2X + col2W/2, y + 5, 9, [255,255,255], "helvetica", "bold", "center");
  
  y += 12;
  const startY = y;
  
  // Imprimir Haberes
  let leftY = startY;
  const addHaber = (label: string, amount: number) => {
    if (amount > 0) {
      addText(label, col1X + 2, leftY, 9, TEXT_DARK);
      addText(fmt(amount), col1X + col1W - 2, leftY, 9, TEXT_DARK, "helvetica", "normal", "right");
      leftY += 6;
    }
  };
  addHaber("Sueldo Base", liq.sueldoBase);
  addHaber("Horas Extras", liq.horasExtrasMonto);
  addHaber("Grat. Legal (Art. 50)", liq.gratificacionLegal || 0);
  addHaber("Asign. Movilización", liq.asignacionMovilizacion || 0);
  addHaber("Viáticos", liq.viaticos || 0);

  // Imprimir Descuentos
  let rightY = startY;
  const addDesc = (label: string, amount: number) => {
    if (amount > 0) {
      addText(label, col2X + 2, rightY, 9, TEXT_DARK);
      addText(fmt(amount), col2X + col2W - 2, rightY, 9, TEXT_DARK, "helvetica", "normal", "right");
      rightY += 6;
    }
  };
  
  const pctCesantia = liq.totalImponible > 0 ? ((liq.descuentoSeguroCesantia / liq.totalImponible) * 100).toFixed(1) : "0.0";
  addDesc(`AFP (${liq.descuentoAFP.porcentaje.toFixed(2)}%)`, liq.descuentoAFP.monto);
  addDesc(`Salud (${liq.descuentoSalud.porcentaje.toFixed(0)}%)`, liq.descuentoSalud.monto);
  addDesc(`Seg. Cesantía (${pctCesantia}%)`, liq.descuentoSeguroCesantia);
  
  // Agregar IUSC si existe (necesitamos castearlo a any temporalmente o si está en el tipo)
  const impuestoUnico = (liq as any).impuestoUnico || 0;
  addDesc(`Impuesto Único (2da Cat.)`, impuestoUnico);

  addDesc("Otros Descuentos", liq.otrosDescuentos || 0);

  y = Math.max(leftY, rightY) + 5;
  drawLine(y);
  y += 8;

  // 4. Resúmenes
  addText("TOTAL IMPONIBLE:", col1X + 2, y, 9, TEXT_MUTED, "helvetica", "bold");
  addText(fmt(liq.totalImponible), col1X + col1W - 2, y, 9, TEXT_DARK, "helvetica", "bold", "right");
  
  y += 6;
  addText("TOTAL HABERES:", col1X + 2, y, 9, TEXT_MUTED, "helvetica", "bold");
  addText(fmt(liq.totalHaberes), col1X + col1W - 2, y, 9, TEXT_DARK, "helvetica", "bold", "right");
  
  addText("TOTAL DESCUENTOS:", col2X + 2, y, 9, TEXT_MUTED, "helvetica", "bold");
  addText(fmt(liq.totalDescuentos), col2X + col2W - 2, y, 9, TEXT_DARK, "helvetica", "bold", "right");

  y += 12;
  
  // 5. Alcance Líquido (Caja Verde Destacada)
  drawBox(110, y, 90, 15, [240, 253, 244], [34, 197, 94]); 
  addText("ALCANCE LÍQUIDO A PAGAR", 115, y + 9.5, 9, [21, 128, 61], "helvetica", "bold");
  addText(fmt(liq.alcanceLiquido), 195, y + 10, 14, [21, 128, 61], "helvetica", "bold", "right");

  y += 40;

  // 6. Firmas
  drawLine(y);
  addText("Firma del Trabajador", 107.5, y + 5, 9, TEXT_DARK, "helvetica", "normal", "center");
  addText("Recibí conforme el alcance líquido indicado, sin tener cargos ni reparos que hacer.", 107.5, y + 10, 8, TEXT_MUTED, "helvetica", "normal", "center");

  doc.save(`Liquidacion_${liq.trabajadorRut}_${liq.periodo.replace(/\s+/g, "")}.pdf`);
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
      transition={{ duration: 0.3, delay }}
      className="bg-[var(--bg-surface)] p-6 rounded-[2rem] border border-[var(--border-subtle)] shadow-sm relative overflow-hidden group"
    >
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
  const [processingMassive, setProcessingMassive] = useState(false);
  
  /** Valor UF del día (mindicador.cl/Banco Central) para aplicar el tope
   * imponible real. Null mientras carga o si la API no respondió — en ese
   * caso el cálculo degrada a "sin tope" (ver calcularLiquidacion). */
  const [valorUF, setValorUF] = useState<number | null>(null);

  useEffect(() => {
    obtenerIndicadoresChile()
      .then((ind) => setValorUF(ind.uf))
      .catch((e) => console.warn("[Liquidaciones] No se pudo obtener UF del día:", e));
  }, []);

  const emptyForm: LiquidacionFormState = {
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
        rrhhDocumentosApplicationService.listTrabajadores(orgId),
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

  const handleSaveModal = async (
    formData: LiquidacionFormState,
    calcData: CalcLiquidacion,
    tasaAFPInfoParam: TasaAFP | null,
  ) => {
    if (
      !sesion?.organizationId ||
      !formData.trabajadorId ||
      !user ||
      !tasaAFPInfoParam
    )
      return;
    setSaving(true);
    try {
      const saved = await hrRepo.saveLiquidacion(
        {
          trabajadorId: formData.trabajadorId,
          trabajadorNombre: formData.trabajadorNombre,
          trabajadorRut: formData.rut,
          tipoContrato: (formData as any).tipoContrato || "indefinido",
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
          impuestoUnico: (calcData as any).impuestoUnico || 0,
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

  const handleProcesoMasivo = async () => {
    if (!sesion?.organizationId || !user) return;
    if (trabajadores.length === 0) {
      toast.error("No hay trabajadores activos para procesar.");
      return;
    }
    
    // Check if there are workers without AFP (critical block)
    const invalidWorkers = trabajadores.filter(t => !t.afp);
    if (invalidWorkers.length > 0) {
      toast.error(`Hay ${invalidWorkers.length} trabajador(es) sin AFP asignada. Completa sus fichas antes del cierre masivo.`);
      return;
    }

    const confirm = window.confirm(`¿Estás seguro de ejecutar el cierre de mes masivo para ${trabajadores.length} trabajadores? Esto generará las liquidaciones en estado Borrador.`);
    if (!confirm) return;

    setProcessingMassive(true);
    const toastId = toast.loading(`Procesando nómina de ${trabajadores.length} trabajadores...`);
    
    try {
      // Necesitamos re-importar las funciones de cálculo
      const {
        calcularGratificacionLegal,
        aplicarTopeImponible,
        TOPE_IMPONIBLE_UF,
        TASA_SALUD_LEGAL,
        getTasaAFP,
        getTasaCesantiaTrabajador,
        calcularImpuestoUnico
      } = await import("@/lib/domain/hr/previredIndicadores");

      const periodoActual = new Date().toISOString().slice(0, 7);
      let count = 0;

      // Iteramos en serie para no saturar Firestore
      for (const t of trabajadores) {
        const tasaInfo = getTasaAFP(t.afp);
        if (!tasaInfo) continue; // Skip si la AFP no es válida en la db oficial

        const totalImponible = t.sueldoBase; // + horas extras si estuvieran en DB
        const gratificacion = calcularGratificacionLegal(totalImponible);
        const totalImponibleConGrati = totalImponible + gratificacion;

        const baseCotizable = valorUF
          ? aplicarTopeImponible(totalImponibleConGrati, TOPE_IMPONIBLE_UF, valorUF)
          : totalImponibleConGrati;

        const descAFP = Math.round(baseCotizable * tasaInfo.tasaTotal);
        const descSalud = Math.round(baseCotizable * TASA_SALUD_LEGAL);
        const cesantiaPct = getTasaCesantiaTrabajador(t.tipoContrato);
        const descCesantia = Math.round(baseCotizable * cesantiaPct);
        
        const baseTributable = totalImponibleConGrati - descAFP - descSalud - descCesantia;
        const impuestoUnico = calcularImpuestoUnico(baseTributable);

        const totalDescuentos = descAFP + descSalud + descCesantia + impuestoUnico;
        const liquido = totalImponibleConGrati - totalDescuentos; // Asumiendo 0 no imponibles masivos

        await hrRepo.saveLiquidacion(
          {
            trabajadorId: t.id,
            trabajadorNombre: t.nombre,
            trabajadorRut: t.rut,
            tipoContrato: t.tipoContrato,
            periodo: periodoActual,
            sueldoBase: t.sueldoBase,
            horasExtrasMonto: 0,
            gratificacionLegal: gratificacion,
            totalImponible: totalImponibleConGrati,
            asignacionMovilizacion: 0,
            asignacionColacion: 0,
            viaticos: 0,
            totalNoImponible: 0,
            totalHaberes: totalImponibleConGrati,
            descuentoAFP: { porcentaje: tasaInfo.tasaTotal * 100, monto: descAFP, institucion: t.afp },
            descuentoSalud: { porcentaje: TASA_SALUD_LEGAL * 100, monto: descSalud, institucion: t.isapre },
            descuentoSeguroCesantia: descCesantia,
            otrosDescuentos: 0,
            impuestoUnico: impuestoUnico,
            totalDescuentos: totalDescuentos,
            alcanceLiquido: liquido,
            estado: "borrador",
          },
          user,
        );
        count++;
      }
      
      toast.success(`Se procesaron ${count} liquidaciones exitosamente.`, { id: toastId });
      // Recargar tabla
      void fetchData();
    } catch (err) {
      console.error("Error en proceso masivo:", err);
      toast.error("Ocurrió un error al procesar masivamente.", { id: toastId });
    } finally {
      setProcessingMassive(false);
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
        <div className="flex gap-2 shrink-0">
          <button 
            onClick={() => requirePro(handleProcesoMasivo, "pro")}
            disabled={processingMassive}
            className="flex items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-[13px] font-bold shadow-sm transition-all disabled:opacity-50"
          >
            {processingMassive ? <div className="w-4 h-4 border-2 border-[var(--text-primary)]/30 border-t-[var(--text-primary)] rounded-full animate-spin" /> : <TrendingUp size={18} strokeWidth={2.5} />}
            Cierre Masivo Mensual
          </button>
          <button 
            onClick={() => {
              setShowModal(true);
              setForm(emptyForm);
            }}
            className="flex items-center gap-2 bg-[var(--primary)] hover:bg-blue-600 text-white rounded-xl px-6 py-3 text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all"
          >
            <Plus size={18} strokeWidth={2.5} />
            Emitir Liquidación
          </button>
        </div>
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
                {filtered.map((item) => (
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
                      <EstadoBadge estado={item.estado} />
                    </td>
                    <td className="px-8 py-6 text-right">
                      <div className="flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => requirePro(() => handleExport(item), "pdfExport")}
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
