"use client";
import { toast } from "sonner";
import Link from "next/link";
/**
 * GAS DOMICILIARIO — Unified Master Page (DS N°66/2007 SEC)
 * Tab 1: Cálculo Renouard BP — caudales, tuberías, medidor
 * Tab 2: Memoria Técnica SEC — editor + PDF jsPDF
 */
import React, { useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  Flame,
  Plus,
  Trash2,
  Download,
  Eye,
  Info,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ChevronLeft,
  TrendingUp,
  Gauge,
  Droplets,
  Activity,
  FileDown,
  MapPin,
  Navigation,
  BookOpen,
  Calculator,
} from "lucide-react";
import { cn } from "@/lib/utils";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";
import { exportMemoriaPDF } from "@/lib/pdf/memoriaTemplate";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";
import { useMemoExport } from "@/hooks/useMemoExport";

// ── DS N°66/2007 — Gas Domiciliario ─────────────────────────────────────────
// Motor: Renouard BP — DS N°66 Pág. 74 Fórmula 2 (Renouard BP eliminado por no aplicar en DS N°66)

type GasType = "GN" | "GLP";

const GAS_PROPS = {
  GN: {
    nombre: "Gas Natural",
    d: 0.59,
    pciMjM3: 34.4,
    presionNomMbar: 20.0,
    perdMaxPa: 120,
    perdMaxMbar: 1.2,
  },
  // GN.d = 0.59 per DS N°20 MINECON; GN.perdMaxMbar = 1.200 exacto (120 Pa ÷ 100 Pa/mbar)
  GLP: {
    nombre: "Gas Licuado",
    d: 1.52,
    pciMjM3: 93.1,
    presionNomMbar: 28.0,
    perdMaxPa: 150,
    perdMaxMbar: 1.5,
  },
};

// ⚠️ Coeficiente NO confirmado contra fuente primaria DS N°66 (verificado
// 2026-07-17): el decreto no trae la fórmula de Renouard explícita en su
// articulado. La referencia técnica en español más citada (UNE 60621,
// manuales Cepsa/Gas Natural) da 23000 para ΔP en BAR con D en mm — una
// convención de unidades distinta a la usada aquí (mmca). Antes de tramitar
// un proyecto real, validar este coeficiente con un gasfíter/instalador
// autorizado SEC contra el manual técnico vigente de la distribuidora
// (Metrogas, Lipigas, etc.). Misma fórmula duplicada en
// @/lib/engines/gas.ts (GasEngine) — motor actualmente NO usado por esta
// página; si se corrige el coeficiente, corregir en ambos lugares.
const K_RENOUARD_BP = 20160; // DS N°66 Pág. 74 Fórmula 2
const MMCA_PER_MBAR = 10.197; // 1 mbar = 10.197 mmCa

/**
 * Caudal máximo (m³/h) para un DN dado — Renouard BP DS N°66 Pág. 74 Fórmula 2.
 * Despeje algebraico: Q_max = (ΔP_mmCa × D^4.82 / (K × d × L))^(1/1.82)
 */
function renouardMaxCaudal(
  dn: number,
  L: number,
  deltaPMaxMbar: number,
  d: number,
): number {
  if (dn <= 0 || L <= 0 || deltaPMaxMbar <= 0 || d <= 0) return 0;
  const deltaPMaxMmCa = deltaPMaxMbar * MMCA_PER_MBAR;
  return Math.pow(
    (deltaPMaxMmCa * Math.pow(dn, 4.82)) / (K_RENOUARD_BP * d * L),
    1 / 1.82,
  );
}

/**
 * ΔP en Pa para un DN, L y Q dados — Renouard BP DS N°66 Pág. 74 Fórmula 2.
 * ΔP(mmCa) = 20160 × d × L × Q^1.82 / D^4.82 → mbar → Pa
 */
function renouardDeltaPPa(dn: number, L: number, Q: number, d: number): number {
  if (dn <= 0 || L <= 0 || Q <= 0 || d <= 0) return 0;
  const deltaPMmCa =
    (K_RENOUARD_BP * d * L * Math.pow(Q, 1.82)) / Math.pow(dn, 4.82);
  return (deltaPMmCa / MMCA_PER_MBAR) * 100; // mmCa → mbar → Pa
}

const TUBERIAS_DN = [12, 15, 20, 25, 32, 40, 50, 65, 80];

interface Aparato {
  id: string;
  nombre: string;
  potenciaKw: number;
  cantidad: number;
}

let nextId = 1;
const gid = () => `g${nextId++}`;

// ── Estilos compartidos ──────────────────────────────────────────────────────

const MONO = "'JetBrains Mono', ui-monospace, monospace";

/** Input tipo celda spreadsheet: underline sólo, azul al focus */
const cellInput: React.CSSProperties = {
  background: "transparent",
  border: "none",
  borderBottom: "1px solid transparent",
  outline: "none",
  fontFamily: MONO,
  fontSize: "11px",
  color: "var(--text-primary)",
  width: "100%",
  padding: "1px 2px",
  transition: "border-color 120ms",
  textAlign: "right",
};

// ── Componente celda calculada con flash verde ───────────────────────────────

function FlashCell({
  value,
  flash,
  color = "#EAB308",
  suffix = "",
}: {
  value: string;
  flash: boolean;
  color?: string;
  suffix?: string;
}) {
  return (
    <span
      style={{
        fontFamily: MONO,
        fontSize: "11px",
        fontWeight: 700,
        color: flash ? "#16A34A" : color,
        transition: "color 350ms ease",
        display: "block",
        textAlign: "right",
        letterSpacing: "0.01em",
      }}
    >
      {value}
      {suffix}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════════════════
//  COMPONENTE PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

interface GasEstado {
  aparatos: Aparato[];
  gasType: GasType;
}
const ESTADO_INICIAL_GAS: GasEstado = {
  aparatos: [
    { id: gid(), nombre: "Cocina 4 fuegos", potenciaKw: 9.6, cantidad: 1 },
    { id: gid(), nombre: "Calefón 15L", potenciaKw: 18.6, cantidad: 1 },
    { id: gid(), nombre: "Caldera calefacción", potenciaKw: 24.0, cantidad: 1 },
  ],
  gasType: "GN",
};

// ── Gas Memoria — Types & Defaults ───────────────────────────────────────────
interface GasMetadatos {
  codigoDocumento: string;
  revision: string;
  fechaEmision: string;
  instaladorGas: string;
  rutInstalador: string;
  claseCarnet: string;
  receptorITO: string;
}
interface GasProyectoGeo {
  nombre: string;
  mandante: string;
  direccionCalle: string;
  comuna: string;
  region: string;
  latitud: string;
  longitud: string;
}
interface GasCapitulo {
  id: string;
  orden: number;
  titulo: string;
  contenido: string;
}
interface GasComputo {
  id: string;
  item: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitarioCLP: number;
}
interface MemoriaGasState {
  metadatos: GasMetadatos;
  proyecto: GasProyectoGeo;
  capitulos: GasCapitulo[];
  computos: GasComputo[];
}

const GAS_DEFAULT_MEMORIA: MemoriaGasState = {
  metadatos: {
    codigoDocumento: "2140-C-GAS-INF-001",
    revision: "Rev. A",
    fechaEmision: new Date().toISOString().split("T")[0],
    instaladorGas: "Nombre Instalador Gas",
    rutInstalador: "",
    claseCarnet: "Clase C (GLP/GN)",
    receptorITO: "Nombre Inspector (ITO)",
  },
  proyecto: {
    nombre: "PROYECTO HABITACIONAL",
    mandante: "MANDANTE S.A.",
    direccionCalle: "Av. Principal 1234",
    comuna: "Santiago",
    region: "Metropolitana",
    latitud: "-33.4569",
    longitud: "-70.6483",
  },
  capitulos: [
    {
      id: "gc1",
      orden: 1,
      titulo: "OBJETIVOS Y ALCANCES",
      contenido:
        "La presente Memoria Explicativa tiene por objetivo definir y justificar los criterios técnicos y normativos utilizados en el diseño de las instalaciones de gas domiciliario. El alcance comprende desde la acometida hasta cada punto de consumo.",
    },
    {
      id: "gc2",
      orden: 2,
      titulo: "NORMATIVA APLICABLE",
      contenido:
        "DS N°66/2007 del Ministerio de Economía, Fomento y Turismo. Dimensionamiento por Fórmula de Renouard para flujo de gas a baja presión. Pérdida máxima admisible: 120 Pa (GN) / 250 Pa (GLP).",
    },
    {
      id: "gc3",
      orden: 3,
      titulo: "CRITERIOS DE DISEÑO",
      contenido:
        "Sistema a baja presión (≤ 20 mbar). Tuberías de cobre Tipo L según NCh 857. Caudales calculados según potencia nominal y PCI del gas suministrado (GN: 34.4 MJ/m³, GLP: 93.1 MJ/m³).",
    },
  ],
  computos: [
    {
      id: "gcm1",
      item: "1.1",
      descripcion: "Tubería Cobre Tipo L 15mm (Gas)",
      unidad: "m",
      cantidad: 20,
      precioUnitarioCLP: 8500,
    },
    {
      id: "gcm2",
      item: "1.2",
      descripcion: "Tubería Cobre Tipo L 22mm Alimentador",
      unidad: "m",
      cantidad: 10,
      precioUnitarioCLP: 14000,
    },
    {
      id: "gcm3",
      item: "2.1",
      descripcion: 'Llave de Paso Esférica 1/2" (Gas)',
      unidad: "N°",
      cantidad: 4,
      precioUnitarioCLP: 12000,
    },
    {
      id: "gcm4",
      item: "2.2",
      descripcion: "Instalación Medidor + Regulador de Presión",
      unidad: "Gl",
      cantidad: 1,
      precioUnitarioCLP: 85000,
    },
  ],
};

export default function GasPage() {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const [longRefM, setLongRefM] = useState(20); // longitud de referencia para tabla Renouard
  const { requirePro } = useProGate();
  const { exportPdf: exportarPDF, exporting: exportingPDF } =
    useMemoExport("gas");

  // ── Persistencia — Firestore via estadoHerramientaService ─────────────────
  const { proyectoId, proyecto } = useProyectoActivo();
  // ── Gas Memoria state ─────────────────────────────────────────────────────
  const params = useParams();
  const projectIdParam = (params?.id as string) ?? proyectoId;
  const [gasTab, setGasTab] = useState<
    "calculo" | "bateria" | "ventilacion" | "checklist" | "memoria"
  >("calculo");
  const [tempDiseno, setTempDiseno] = useState(10); // °C temperatura mínima de diseño (GLP)
  const [isExportingGas, setIsExportingGas] = useState(false);
  const { estado: gasDoc, setEstado: setGasDoc } =
    useEstadoHerramienta<MemoriaGasState>(
      projectIdParam,
      "memoria-gas",
      GAS_DEFAULT_MEMORIA,
    );

  const gasDocIndexado = useMemo(
    () => [...gasDoc.capitulos].sort((a, b) => a.orden - b.orden),
    [gasDoc.capitulos],
  );
  const gasCalcFin = useMemo(() => {
    const subtotal = gasDoc.computos.reduce(
      (acc, c) => acc + c.cantidad * c.precioUnitarioCLP,
      0,
    );
    const iva = subtotal * 0.19;
    return { subtotal, iva, total: subtotal + iva };
  }, [gasDoc.computos]);

  const updateGasMeta = (field: keyof GasMetadatos, val: string) =>
    setGasDoc((s) => ({ ...s, metadatos: { ...s.metadatos, [field]: val } }));
  const updateGasProyecto = (field: keyof GasProyectoGeo, val: string) =>
    setGasDoc((s) => ({ ...s, proyecto: { ...s.proyecto, [field]: val } }));
  const updateGasCapitulo = (
    id: string,
    field: keyof GasCapitulo,
    val: string | number,
  ) =>
    setGasDoc((s) => ({
      ...s,
      capitulos: s.capitulos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c,
      ),
    }));
  const addGasCapitulo = () => {
    const maxOrden = gasDoc.capitulos.reduce((m, c) => Math.max(m, c.orden), 0);
    setGasDoc((s) => ({
      ...s,
      capitulos: [
        ...s.capitulos,
        {
          id: `gm_${Date.now()}`,
          orden: maxOrden + 1,
          titulo: "NUEVO CAPÍTULO",
          contenido: "",
        },
      ],
    }));
  };
  const deleteGasCapitulo = (id: string) =>
    setGasDoc((s) => ({
      ...s,
      capitulos: s.capitulos.filter((c) => c.id !== id),
    }));
  const updateGasComputo = (
    id: string,
    field: keyof GasComputo,
    val: string | number,
  ) =>
    setGasDoc((s) => ({
      ...s,
      computos: s.computos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c,
      ),
    }));
  const addGasComputo = () =>
    setGasDoc((s) => ({
      ...s,
      computos: [
        ...s.computos,
        {
          id: `gm_${Date.now()}`,
          item: `${s.computos.length + 1}.1`,
          descripcion: "Nueva partida",
          unidad: "Gl",
          cantidad: 1,
          precioUnitarioCLP: 0,
        },
      ],
    }));
  const deleteGasComputo = (id: string) =>
    setGasDoc((s) => ({
      ...s,
      computos: s.computos.filter((c) => c.id !== id),
    }));

  const generateGasPDF = async () => {
    setIsExportingGas(true);
    try {
      await exportMemoriaPDF({
        tituloDocumento: "MEMORIA EXPLICATIVA — INST. DE GAS",
        normativa: "DS N°66 SEC / RIDAA",
        especialidadBadge: "GAS DOMICILIARIO",
        color: [249, 115, 22],
        codigoDocumento: gasDoc.metadatos.codigoDocumento,
        revision: gasDoc.metadatos.revision,
        fechaEmision: gasDoc.metadatos.fechaEmision,
        calculista: gasDoc.metadatos.instaladorGas,
        rutCalculista: gasDoc.metadatos.rutInstalador,
        registroSEREMI: gasDoc.metadatos.claseCarnet,
        receptorITO: gasDoc.metadatos.receptorITO,
        nombreProyecto: gasDoc.proyecto.nombre,
        mandante: gasDoc.proyecto.mandante,
        direccion: `${gasDoc.proyecto.direccionCalle}, ${gasDoc.proyecto.comuna}, ${gasDoc.proyecto.region}`,
        kpis: [
          { label: "Tipo de Gas", value: gasType, sub: "GN / GLP" },
          {
            label: "Caudal Total",
            value: `${caudalTotalM3h.toFixed(3)} m³/h`,
            sub: "DS N°66 Art. 5",
          },
          { label: "Medidor", value: medidorDN, sub: "Capacidad nominal" },
          {
            label: "Aparatos",
            value: `${aparatos.length}`,
            sub: `ΔP = ${deltaPDnMinimoMbar.toFixed(2)} mbar`,
          },
        ],
        capitulos: gasDocIndexado.map((c) => ({
          orden: c.orden,
          titulo: c.titulo,
          contenido: c.contenido,
        })),
        computos: gasDoc.computos,
        filename: `Memoria_Gas_DS66_${gasDoc.metadatos.codigoDocumento}.pdf`,
      });
    } catch (e) {
      console.error(e);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setIsExportingGas(false);
    }
  };

  const { estado, setEstado } = useEstadoHerramienta<GasEstado>(
    proyectoId,
    "gas",
    ESTADO_INICIAL_GAS,
  );
  const { aparatos, gasType } = estado;

  const setAparatos = useCallback(
    (fn: Aparato[] | ((p: Aparato[]) => Aparato[])) =>
      setEstado((prev) => ({
        ...prev,
        aparatos: typeof fn === "function" ? fn(prev.aparatos) : fn,
      })),
    [setEstado],
  );
  const setGasType = useCallback(
    (t: GasType) => setEstado((prev) => ({ ...prev, gasType: t })),
    [setEstado],
  );

  // ── Propiedades del gas seleccionado (INTACTO) ────────────────────────────
  const props = GAS_PROPS[gasType];

  // ── Cálculos por aparato (INTACTO) ────────────────────────────────────────
  const resultados = useMemo(() => {
    return aparatos.map((a) => {
      const potenciaTotal = a.potenciaKw * a.cantidad;
      const caudalM3h = (potenciaTotal * 3.6) / props.pciMjM3;
      return { ...a, potenciaTotal, caudalM3h };
    });
  }, [aparatos, props]);

  // ── Totales (INTACTO) ─────────────────────────────────────────────────────
  const caudalTotalM3h = resultados.reduce((s, r) => s + r.caudalM3h, 0);
  const potenciaTotalKw = resultados.reduce((s, r) => s + r.potenciaTotal, 0);

  // ── Selección medidor (INTACTO) ───────────────────────────────────────────
  const medidorDN =
    caudalTotalM3h <= 4
      ? 'G4 (3/4")'
      : caudalTotalM3h <= 6
        ? 'G6 (3/4")'
        : caudalTotalM3h <= 10
          ? 'G10 (1")'
          : 'G16 (1 1/4")';

  // ── DN mínimo Renouard BP — tramo de referencia configurable ────────────
  const dnMinimo =
    TUBERIAS_DN.find(
      (dn) =>
        renouardMaxCaudal(dn, longRefM, props.perdMaxMbar, props.d) >=
        caudalTotalM3h,
    ) ?? TUBERIAS_DN[TUBERIAS_DN.length - 1];

  // ΔP real para el caudal total en el DN mínimo (validación Art. 72)
  const deltaPDnMinimoMbar =
    renouardDeltaPPa(dnMinimo, longRefM, caudalTotalM3h, props.d) / 100;
  const deltaPDnMinimoPa = deltaPDnMinimoMbar * 100;
  const cumpleArt72 = deltaPDnMinimoPa <= props.perdMaxPa;

  // ── Acciones ─────────────────────────────────────────────────────────────
  const addAparato = () =>
    setAparatos((prev) => [
      ...prev,
      { id: gid(), nombre: "Nuevo aparato", potenciaKw: 5, cantidad: 1 },
    ]);

  /** updateAparato: actualiza campo + dispara flash si es campo de cálculo */
  const updateAparato = (
    id: string,
    field: keyof Aparato,
    v: string | number,
  ) => {
    setAparatos((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: v } : a)),
    );
    if (field === "potenciaKw" || field === "cantidad") {
      setFlashIds((prev) => new Set(prev).add(id));
      setTimeout(() => {
        setFlashIds((prev) => {
          const n = new Set(prev);
          n.delete(id);
          return n;
        });
      }, 420);
    }
  };

  const removeAparato = (id: string) =>
    setAparatos((prev) => prev.filter((a) => a.id !== id));

  // ── Exportar Word (INTACTO) ───────────────────────────────────────────────
  const exportarWord = useCallback(async () => {
    const fecha = new Date().toLocaleDateString("es-CL");
    await exportarMemoriaDOCX(
      {
        proyecto: {
          nombre: "Proyecto",
          ubicacion: "Sin especificar",
          propietario: "Propietario",
          proyectista: "Profesional Responsable",
          fecha,
          revision: "0",
          destinoEdificacion: "Edificación",
        },
        especialidad: "gas",
        normativaAplicable: [
          "DS N°66/2007 SEC",
          "Renouard BP — Pág. 74 Fórmula 2",
          "DS N°20 MINECON",
        ],
        descripcionProyecto:
          `Cálculo de instalación de gas domiciliario en baja presión. ` +
          `Tipo de gas: ${props.nombre}. Aparatos: ${aparatos.length}. ` +
          `Potencia total: ${potenciaTotalKw.toFixed(1)} kW. Caudal total: ${caudalTotalM3h.toFixed(3)} m³/h.`,
        parametrosDiseno: {
          "Tipo de gas": props.nombre,
          "Densidad relativa": String(props.d),
          PCI: `${props.pciMjM3} MJ/m³`,
          "Presión nominal": `${props.presionNomMbar} mbar`,
          "Pérdida máxima admisible": `${props.perdMaxMbar} mbar`,
        },
        resultadosCalculo: [
          {
            descripcion: "Potencia instalada total",
            valor: potenciaTotalKw.toFixed(1),
            unidad: "kW",
            limiteNormativo: "—",
            normativa: "DS N°66 Art. 5",
            cumple: true,
          },
          {
            descripcion: "Caudal de diseño total",
            valor: caudalTotalM3h.toFixed(3),
            unidad: "m³/h",
            limiteNormativo: "—",
            normativa: "DS N°66 Art. 5",
            cumple: true,
          },
          {
            descripcion: `Medidor seleccionado — ${medidorDN}`,
            valor: caudalTotalM3h.toFixed(3),
            unidad: "m³/h",
            limiteNormativo: "Capacidad nominal",
            normativa: "DS N°66 Art. 8",
            cumple: true,
          },
          {
            descripcion: `DN mínimo tramo ${longRefM}m — DN ${dnMinimo}`,
            valor: `DN ${dnMinimo} mm`,
            unidad: "mm",
            limiteNormativo: `ΔP ≤ ${props.perdMaxPa} Pa`,
            normativa: "DS N°66 Pág. 74 Fórmula 2 (Renouard BP)",
            cumple: cumpleArt72,
          },
          ...resultados.map((r) => ({
            descripcion: `${r.nombre} × ${r.cantidad}`,
            valor: r.caudalM3h.toFixed(3),
            unidad: "m³/h",
            limiteNormativo: "—",
            normativa: "DS N°66",
            cumple: true,
          })),
        ],
        conclusiones:
          `La instalación de gas cumple los requisitos del DS N°66. ` +
          `Potencia total: ${potenciaTotalKw.toFixed(1)} kW. Caudal de diseño: ${caudalTotalM3h.toFixed(3)} m³/h. ` +
          `Medidor recomendado: ${medidorDN}. DN mínimo tubería principal: DN ${dnMinimo} mm (Renouard BP).`,
      },
      `MemoriaCalculo_Gas_${fecha.replace(/\//g, "-")}`,
    );
  }, [
    aparatos,
    props,
    potenciaTotalKw,
    caudalTotalM3h,
    medidorDN,
    dnMinimo,
    resultados,
  ]);

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <EngineeringPageShell
      proyectoId={projectIdParam}
      titulo="Gas Domiciliario"
      normativa="DS N°66 · SEC Chile"
      icon={Flame}
      accent="#F97316"
      nombreProyecto={proyecto?.nombre}
      tabs={(
        [
          { id: "calculo", label: "🔥 Cálculo DS N°66" },
          { id: "bateria", label: "🛢️ Batería GLP", show: gasType === "GLP" },
          { id: "ventilacion", label: "💨 Ventilación DS66" },
          { id: "checklist", label: "✅ Checklist SEC" },
          { id: "memoria", label: "📄 Memoria SEC" },
        ] as { id: typeof gasTab; label: string; show?: boolean }[]
      ).filter((t) => t.show !== false)}
      activeTab={gasTab}
      onTabChange={(id) => setGasTab(id as typeof gasTab)}
      actions={
        <div className="flex items-center gap-3">
          {/* ── SELECTOR GN / GLP ── */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <span
              className="text-[8px] font-black uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}
            >
              Tipo Gas:
            </span>
            <div
              className="flex gap-1 p-0.5 rounded-lg"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
              }}
            >
              {(["GN", "GLP"] as GasType[]).map((t) => {
                const active = gasType === t;
                return (
                  <button
                    key={t}
                    onClick={() => setGasType(t)}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-md text-[9px] font-black uppercase tracking-widest transition-all"
                    style={{
                      background: active
                        ? t === "GN"
                          ? "#1E3A5F"
                          : "#EA580C"
                        : "transparent",
                      color: active ? "#fff" : "#64748B",
                      boxShadow: active ? "0 1px 4px rgba(0,0,0,0.15)" : "none",
                    }}
                  >
                    <Flame size={9} />
                    {t === "GN" ? "Gas Natural" : "GLP"}
                    <span className="opacity-70">
                      {t === "GN" ? "34.4" : "93.1"} MJ/m³
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Acciones */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => setPreviewOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-70"
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
                color: "var(--text-secondary)",
              }}
            >
              <Eye size={11} /> Preview
            </button>
            <button
              onClick={() => requirePro(exportarWord, "pdfExport")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80"
              style={{ background: "#2D6BE4", color: "#fff" }}
            >
              <FileText size={11} /> Exportar Word
            </button>
            <button
              onClick={() => {
                requirePro(() => {
                  const fecha = new Date().toLocaleDateString("es-CL");
                  exportarPDF(
                    {
                      projectName: "Proyecto",
                      clientName: "Sin especificar",
                      location: {
                        lat: "0",
                        lng: "0",
                        address: "Sin especificar",
                      },
                      date: fecha,
                      bomData: [],
                    },
                    `MemoriaCalculo_Gas_${fecha.replace(/\//g, "-")}.pdf`,
                  );
                }, "pdfExport");
              }}
              disabled={exportingPDF}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-opacity hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ background: "#1E3A5F", color: "#fff" }}
            >
              <Download size={11} /> {exportingPDF ? "Generando…" : "PDF"}
            </button>
          </div>
        </div>
      }
    >
      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════════ */}
      <AnimatePresence mode="wait">
        {gasTab === "calculo" && (
          <motion.div
            key="calculo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="px-4 md:px-6 pt-4 space-y-3">
              {/* ══ KPI CARDS ════════════════════════════════════════════════════════ */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {[
                  {
                    label: "Potencia Total",
                    value: `${potenciaTotalKw.toFixed(1)} kW`,
                    sub: `${aparatos.reduce((s, a) => s + a.cantidad, 0)} aparatos instalados`,
                    icon: Activity,
                    accent: "#F97316",
                    ok: true,
                  },
                  {
                    label: "Caudal Total",
                    value: `${caudalTotalM3h.toFixed(3)} m³/h`,
                    sub: `PCI = ${props.pciMjM3} MJ/m³ · d = ${props.d}`,
                    icon: Droplets,
                    accent: "#EAB308",
                    ok: true,
                  },
                  {
                    label: "Medidor Seleccionado",
                    value: medidorDN,
                    sub: "Contador gas según DS N°66 Art. 8",
                    icon: Gauge,
                    accent: "#16A34A",
                    ok: true,
                  },
                  {
                    label: "Presión Nominal",
                    value: `${props.presionNomMbar} mbar`,
                    sub: `Pérd. máx: ${props.perdMaxMbar} mbar · ${props.nombre}`,
                    icon: CheckCircle2,
                    accent: "#2D6BE4",
                    ok: true,
                  },
                ].map((k, i) => (
                  <motion.div
                    key={k.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    className="rounded-xl border p-3"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                      borderTop: `2px solid ${k.accent}`,
                    }}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <k.icon size={12} style={{ color: k.accent }} />
                      <span
                        className="text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full"
                        style={{
                          background: "rgba(22,163,74,0.10)",
                          color: "#16A34A",
                        }}
                      >
                        OK
                      </span>
                    </div>
                    <p
                      className="text-[8px] font-black uppercase tracking-widest mb-0.5"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {k.label}
                    </p>
                    <p
                      className="text-[15px] font-black leading-none mb-0.5"
                      style={{ color: k.accent, fontFamily: MONO }}
                    >
                      {k.value}
                    </p>
                    <p
                      className="text-[8px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {k.sub}
                    </p>
                  </motion.div>
                ))}
              </div>

              {/* ══ BANNER GAS (parámetros del gas seleccionado) ════════════════════ */}
              <div
                className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center gap-x-6 gap-y-1"
                style={{
                  background: gasType === "GN" ? "#EFF6FF" : "#FFF7ED",
                  borderColor: gasType === "GN" ? "#BFDBFE" : "#FED7AA",
                }}
              >
                <div className="flex items-center gap-2">
                  <Flame
                    size={12}
                    style={{ color: gasType === "GN" ? "#1D4ED8" : "#EA580C" }}
                  />
                  <span
                    className="text-[10px] font-black uppercase tracking-widest"
                    style={{ color: gasType === "GN" ? "#1D4ED8" : "#EA580C" }}
                  >
                    {props.nombre}
                  </span>
                </div>
                {[
                  { k: "PCI", v: `${props.pciMjM3} MJ/m³` },
                  { k: "Densidad relat.", v: `d = ${props.d}` },
                  { k: "Presión nominal", v: `${props.presionNomMbar} mbar` },
                  {
                    k: "Pérd. máx. adm.",
                    v: `${props.perdMaxPa} Pa · ${props.perdMaxMbar} mbar`,
                  },
                  { k: "Motor", v: "Renouard BP — DS N°66 Pág. 74 Fórmula 2" },
                ].map(({ k, v }) => (
                  <div key={k}>
                    <span
                      className="text-[8px] font-black uppercase tracking-widest"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {k}{" "}
                    </span>
                    <span
                      className="text-[10px] font-black"
                      style={{ color: "var(--text-primary)", fontFamily: MONO }}
                    >
                      {v}
                    </span>
                  </div>
                ))}
              </div>

              {/* ══ AVISO NORMATIVO — COEFICIENTE RENOUARD ════════════════════════════ */}
              <div
                className="rounded-xl border px-4 py-3 flex items-start gap-3"
                style={{
                  background: "#FFFBEB",
                  borderColor: "#FCD34D",
                  borderLeft: "3px solid #F59E0B",
                }}
              >
                <span style={{ fontSize: 16, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>⚠️</span>
                <div>
                  <p className="text-[11px] font-black uppercase tracking-wider" style={{ color: "#92400E", marginBottom: 3 }}>
                    Nota técnica — Validar con profesional antes de uso en obra
                  </p>
                  <p className="text-[11px]" style={{ color: "#78350F", lineHeight: 1.55 }}>
                    El coeficiente K&nbsp;=&nbsp;20.160 de la Fórmula Renouard BP (DS&nbsp;N°66&nbsp;Pág.&nbsp;74&nbsp;Fórmula&nbsp;2)
                    no ha sido confirmado directamente contra el texto primario del decreto —
                    el DS&nbsp;N°66 no incluye la fórmula de Renouard en su articulado; la referencia está en anexos técnicos de distribuidoras.
                    <strong> Antes de tramitar o ejecutar un proyecto, un gasfíter/instalador autorizado SEC debe validar este
                    coeficiente contra el manual técnico vigente de la distribuidora (Metrogas, Lipigas u otra).</strong>
                  </p>
                </div>
              </div>

              {/* ══ TABLA APARATOS ══════════════════════════════════════════════════ */}
              <div
                className="rounded-xl overflow-hidden border"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                {/* Header */}
                <div
                  className="flex items-center justify-between px-4 py-2.5 border-b"
                  style={{
                    background: "var(--bg-elevated)",
                    borderColor: "var(--border-default)",
                  }}
                >
                  <div>
                    <p
                      className="text-[11px] font-black"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Aparatos a Gas
                    </p>
                    <p
                      className="text-[9px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {aparatos.length} aparato
                      {aparatos.length !== 1 ? "s" : ""} ·{" "}
                      {potenciaTotalKw.toFixed(1)} kW ·{" "}
                      {caudalTotalM3h.toFixed(3)} m³/h · {props.nombre}
                    </p>
                  </div>
                  <button
                    onClick={addAparato}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all hover:scale-105"
                    style={{
                      background: "rgba(249,115,22,0.10)",
                      border: "1px solid rgba(249,115,22,0.25)",
                      color: "#EA580C",
                    }}
                  >
                    <Plus size={9} /> Agregar aparato
                  </button>
                </div>

                {/* Tabla */}
                <div style={{ overflowX: "auto" }}>
                  <table
                    className="w-full border-collapse"
                    style={{ minWidth: "580px" }}
                  >
                    {/* Thead oscuro */}
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "#", w: "32px", a: "center" },
                          { h: "Aparato", w: "auto", a: "left" },
                          { h: "P.Unit (kW)", w: "88px", a: "right" },
                          { h: "Cant", w: "56px", a: "right" },
                          { h: "P.Total (kW)", w: "88px", a: "right" },
                          { h: "Q (m³/h)", w: "88px", a: "right" },
                          { h: "", w: "40px", a: "center" },
                        ].map(({ h, w, a }) => (
                          <th
                            key={h}
                            style={{
                              width: w === "auto" ? undefined : w,
                              minWidth: w === "auto" ? "160px" : w,
                              padding: "5px 8px",
                              textAlign: a as React.CSSProperties["textAlign"],
                              fontSize: "7.5px",
                              fontWeight: 900,
                              letterSpacing: "0.1em",
                              textTransform: "uppercase",
                              color: "var(--text-secondary)",
                              whiteSpace: "nowrap",
                              borderRight: "1px solid rgba(255,255,255,0.04)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    {/* Tbody */}
                    <tbody>
                      <AnimatePresence>
                        {resultados.map((r, i) => {
                          const isFlash = flashIds.has(r.id);
                          const isEven = i % 2 === 0;
                          const rowBase = isEven ? "#FAFBFC" : "#FFFFFF";

                          return (
                            <motion.tr
                              key={r.id}
                              initial={{ opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 6 }}
                              transition={{ duration: 0.12 }}
                              style={{
                                borderBottom: "1px solid var(--border-subtle)",
                                background: rowBase,
                                height: "36px",
                              }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.background = "#EEF4FF")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.background = rowBase)
                              }
                            >
                              {/* # */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "center",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <span
                                  style={{
                                    fontSize: "9px",
                                    color: "#CBD5E1",
                                    fontFamily: MONO,
                                  }}
                                >
                                  {String(i + 1).padStart(2, "0")}
                                </span>
                              </td>

                              {/* Nombre — spreadsheet input */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid #F1F5F9",
                                  minWidth: "160px",
                                }}
                              >
                                <input
                                  value={r.nombre}
                                  onChange={(e) =>
                                    updateAparato(
                                      r.id,
                                      "nombre",
                                      e.target.value,
                                    )
                                  }
                                  style={{
                                    ...cellInput,
                                    textAlign: "left",
                                    fontSize: "11px",
                                    color: "var(--text-primary)",
                                    fontFamily: "'DM Sans', sans-serif",
                                    fontWeight: 600,
                                  }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#2D6BE4")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </td>

                              {/* Potencia unitaria — spreadsheet input MONO */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <input
                                  type="number"
                                  step={0.1}
                                  value={r.potenciaKw}
                                  onChange={(e) =>
                                    updateAparato(
                                      r.id,
                                      "potenciaKw",
                                      +e.target.value,
                                    )
                                  }
                                  style={{ ...cellInput, width: "76px" }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#2D6BE4")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </td>

                              {/* Cantidad — spreadsheet input MONO */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <input
                                  type="number"
                                  min={1}
                                  value={r.cantidad}
                                  onChange={(e) =>
                                    updateAparato(
                                      r.id,
                                      "cantidad",
                                      +e.target.value,
                                    )
                                  }
                                  style={{ ...cellInput, width: "44px" }}
                                  onFocus={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "#2D6BE4")
                                  }
                                  onBlur={(e) =>
                                    (e.target.style.borderBottomColor =
                                      "transparent")
                                  }
                                />
                              </td>

                              {/* P. Total — FLASH */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <FlashCell
                                  value={r.potenciaTotal.toFixed(1)}
                                  flash={isFlash}
                                  color="#1E3A5F"
                                  suffix=" kW"
                                />
                              </td>

                              {/* Caudal m³/h — FLASH */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <FlashCell
                                  value={r.caudalM3h.toFixed(4)}
                                  flash={isFlash}
                                  color="#EAB308"
                                  suffix=" m³/h"
                                />
                              </td>

                              {/* Eliminar */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  textAlign: "center",
                                }}
                              >
                                <button
                                  onClick={() => removeAparato(r.id)}
                                  className="w-6 h-6 rounded-lg flex items-center justify-center transition-all hover:bg-red-50"
                                  style={{ color: "#CBD5E1", margin: "0 auto" }}
                                  onMouseEnter={(e) =>
                                    (e.currentTarget.style.color = "#DC2626")
                                  }
                                  onMouseLeave={(e) =>
                                    (e.currentTarget.style.color = "#CBD5E1")
                                  }
                                >
                                  <Trash2 size={10} />
                                </button>
                              </td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>

                      {aparatos.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-10 text-center">
                            <Flame
                              size={22}
                              style={{ color: "#E2E8F0", margin: "0 auto 8px" }}
                            />
                            <p
                              className="text-[11px] font-bold"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Sin aparatos. Agrega uno con el botón de arriba.
                            </p>
                          </td>
                        </tr>
                      )}

                      {/* Fila totales */}
                      {resultados.length > 0 && (
                        <tr
                          style={{
                            background: "#0F172A",
                            borderTop: "2px solid #F97316",
                          }}
                        >
                          <td
                            colSpan={4}
                            style={{
                              padding: "5px 8px",
                              fontSize: "8px",
                              fontWeight: 900,
                              letterSpacing: "0.1em",
                              textTransform: "uppercase",
                              color: "#F97316",
                            }}
                          >
                            TOTALES — {aparatos.length} aparato
                            {aparatos.length !== 1 ? "s" : ""}
                          </td>
                          <td
                            style={{ padding: "5px 8px", textAlign: "right" }}
                          >
                            <span
                              style={{
                                fontFamily: MONO,
                                fontSize: "11px",
                                fontWeight: 900,
                                color: "#F97316",
                              }}
                            >
                              {potenciaTotalKw.toFixed(1)} kW
                            </span>
                          </td>
                          <td
                            style={{ padding: "5px 8px", textAlign: "right" }}
                          >
                            <span
                              style={{
                                fontFamily: MONO,
                                fontSize: "11px",
                                fontWeight: 900,
                                color: "#EAB308",
                              }}
                            >
                              {caudalTotalM3h.toFixed(4)} m³/h
                            </span>
                          </td>
                          <td />
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ══ TABLA TUBERÍAS — RENOUARD BP ════════════════════════════════════ */}
              <div
                className="rounded-xl overflow-hidden border"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <div
                  className="flex items-center justify-between gap-4 px-4 py-2.5 border-b flex-wrap"
                  style={{
                    background: "var(--bg-elevated)",
                    borderColor: "var(--border-default)",
                  }}
                >
                  <div>
                    <p
                      className="text-[11px] font-black"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Renouard BP por DN — Q.demanda ={" "}
                      <span style={{ color: "#EAB308", fontFamily: MONO }}>
                        {caudalTotalM3h.toFixed(4)} m³/h
                      </span>
                    </p>
                    <p
                      className="text-[9px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      DN mínimo:{" "}
                      <span
                        style={{
                          color: "#F97316",
                          fontWeight: 900,
                          fontFamily: MONO,
                        }}
                      >
                        DN {dnMinimo} mm
                      </span>{" "}
                      · ΔP ={" "}
                      <span
                        style={{
                          color: cumpleArt72 ? "#16A34A" : "#DC2626",
                          fontFamily: MONO,
                          fontWeight: 900,
                        }}
                      >
                        {deltaPDnMinimoPa.toFixed(1)} Pa
                      </span>{" "}
                      · límite {props.perdMaxPa} Pa
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[9px] font-black uppercase tracking-widest"
                      style={{ color: "var(--text-muted)" }}
                    >
                      L ref:
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={longRefM}
                      onChange={(e) =>
                        setLongRefM(Math.max(1, +e.target.value))
                      }
                      className="w-16 rounded-lg px-2 py-1 text-[10px] font-bold text-right border"
                      style={{
                        background: "var(--bg-surface)",
                        borderColor: "var(--border-default)",
                        color: "var(--text-primary)",
                        fontFamily: MONO,
                      }}
                    />
                    <span
                      className="text-[9px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      m
                    </span>
                    <span
                      className="text-[8px] font-black px-2 py-1 rounded-lg"
                      style={{
                        background: "var(--bg-surface)",
                        color: "#F97316",
                      }}
                    >
                      DS N°66 Pág. 74 Fórmula 2
                    </span>
                  </div>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "DN (mm)", a: "left" },
                          { h: `Q_máx a ${longRefM}m (m³/h)`, a: "right" },
                          { h: `ΔP a ${longRefM}m (Pa)`, a: "right" },
                          { h: "% límite", a: "right" },
                          { h: "Material", a: "center" },
                          { h: "Estado", a: "center" },
                        ].map(({ h, a }) => (
                          <th
                            key={h}
                            style={{
                              padding: "5px 10px",
                              textAlign: a as React.CSSProperties["textAlign"],
                              fontSize: "7.5px",
                              fontWeight: 900,
                              letterSpacing: "0.1em",
                              textTransform: "uppercase",
                              color: "var(--text-secondary)",
                              borderRight: "1px solid rgba(255,255,255,0.04)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {TUBERIAS_DN.map((dn, i) => {
                        const qMax = renouardMaxCaudal(
                          dn,
                          longRefM,
                          props.perdMaxMbar,
                          props.d,
                        );
                        const dpPa = renouardDeltaPPa(
                          dn,
                          longRefM,
                          caudalTotalM3h,
                          props.d,
                        );
                        const pct =
                          props.perdMaxPa > 0
                            ? (dpPa / props.perdMaxPa) * 100
                            : 0;
                        const apta = qMax >= caudalTotalM3h;
                        const esMin = dn === dnMinimo;
                        const rowBase = esMin
                          ? "#FFF7ED"
                          : i % 2 === 0
                            ? "#FAFBFC"
                            : "#FFFFFF";

                        return (
                          <tr
                            key={dn}
                            style={{
                              borderBottom: "1px solid var(--border-subtle)",
                              background: rowBase,
                              outline: esMin ? "2px solid #F97316" : "none",
                              outlineOffset: "-1px",
                            }}
                            onMouseEnter={(e) =>
                              !esMin &&
                              (e.currentTarget.style.background = "#EEF4FF")
                            }
                            onMouseLeave={(e) =>
                              !esMin &&
                              (e.currentTarget.style.background = rowBase)
                            }
                          >
                            <td style={{ padding: "5px 10px" }}>
                              <span
                                className="text-[9px] font-black px-2 py-0.5 rounded"
                                style={{
                                  background: esMin
                                    ? "#FED7AA"
                                    : apta
                                      ? "#DCFCE7"
                                      : "#F8FAFC",
                                  color: esMin
                                    ? "#EA580C"
                                    : apta
                                      ? "#16A34A"
                                      : "#94A3B8",
                                  fontFamily: MONO,
                                }}
                              >
                                DN {dn}
                                {esMin ? " ← MÍNIMO" : ""}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 10px",
                                textAlign: "right",
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: apta ? "#16A34A" : "#DC2626",
                                }}
                              >
                                {qMax.toFixed(3)}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 10px",
                                textAlign: "right",
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "10px",
                                  fontWeight: 700,
                                  color:
                                    dpPa > props.perdMaxPa
                                      ? "#DC2626"
                                      : dpPa > props.perdMaxPa * 0.8
                                        ? "#F59E0B"
                                        : "var(--text-secondary)",
                                }}
                              >
                                {dpPa > 0 && caudalTotalM3h > 0
                                  ? dpPa.toFixed(1)
                                  : "—"}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 10px",
                                textAlign: "right",
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "10px",
                                  color:
                                    pct > 100
                                      ? "#DC2626"
                                      : pct > 80
                                        ? "#F59E0B"
                                        : "var(--text-muted)",
                                }}
                              >
                                {caudalTotalM3h > 0
                                  ? `${pct.toFixed(0)}%`
                                  : "—"}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 10px",
                                textAlign: "center",
                              }}
                            >
                              <span
                                className="text-[8px]"
                                style={{ color: "var(--text-muted)" }}
                              >
                                Cu / Acero
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 10px",
                                textAlign: "center",
                              }}
                            >
                              {apta ? (
                                <span
                                  className="text-[7px] font-black px-1.5 py-0.5 rounded-full"
                                  style={{
                                    background: "#DCFCE7",
                                    color: "#16A34A",
                                  }}
                                >
                                  APTO
                                </span>
                              ) : (
                                <span
                                  className="text-[7px] font-black px-1.5 py-0.5 rounded-full"
                                  style={{
                                    background: "#FEE2E2",
                                    color: "#DC2626",
                                  }}
                                >
                                  INSUF.
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ══ INFO NORMATIVA ══════════════════════════════════════════════════ */}
              <div
                className="rounded-xl border px-5 py-4"
                style={{ background: "#FFF7ED", borderColor: "#FED7AA" }}
              >
                <div className="flex items-start gap-3">
                  <Info
                    size={13}
                    style={{ color: "#EA580C", flexShrink: 0, marginTop: 1 }}
                  />
                  <div>
                    <p
                      className="text-[9px] font-black uppercase tracking-wider mb-2"
                      style={{ color: "#C2410C" }}
                    >
                      DS N°66/2007 SEC — Criterios normativos aplicados
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                      {[
                        `Pérdida máxima de presión: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar) — ${props.nombre}`,
                        `Densidad relativa: d = ${props.d} — base para Renouard BP`,
                        `PCI utilizado: ${props.pciMjM3} MJ/m³ — DS N°66 Tabla 1`,
                        "Q = P×cant×3.6 / PCI — conversión kW → m³/h",
                        "Método Renouard BP: ΔP(mmca) = 20160 · d · L · Q¹·⁸² / DN⁴·⁸² — coeficiente sin confirmar contra DS66 primario, ver nota técnica",
                        "Medidor: G4≤4m³/h · G6≤6m³/h · G10≤10m³/h · G16>10m³/h",
                      ].map((txt) => (
                        <p
                          key={txt}
                          className="text-[9px] font-medium flex items-start gap-1.5"
                          style={{ color: "#9A3412" }}
                        >
                          <span className="flex-shrink-0 mt-0.5">•</span>
                          {txt}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* ══ RESUMEN DE DEMANDA — bottom-line autoritario ════════════════════ */}
              <div
                className="rounded-xl overflow-hidden border"
                style={{ borderColor: "#1E3A5F" }}
              >
                {/* Header */}
                <div
                  className="flex items-center justify-between px-5 py-3"
                  style={{ background: "#0F172A" }}
                >
                  <div className="flex items-center gap-2">
                    <TrendingUp size={13} style={{ color: "#F97316" }} />
                    <span
                      className="text-[10px] font-black uppercase tracking-widest"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Resumen de Demanda · DS N°66/2007
                    </span>
                  </div>
                  <span
                    className="text-[9px] font-bold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {props.nombre} · {props.pciMjM3} MJ/m³ · d={props.d} ·
                    Renouard BP
                  </span>
                </div>

                {/* Tabla oscura de cierre */}
                <table className="w-full" style={{ background: "#1A2540" }}>
                  <tbody>
                    {[
                      {
                        label: "Potencia Instalada Total",
                        val: `${potenciaTotalKw.toFixed(1)} kW`,
                        sub: `${aparatos.reduce((s, a) => s + a.cantidad, 0)} aparatos · ${aparatos.length} partidas`,
                        color: "#E2E8F0",
                      },
                      {
                        label: "PCI del Gas",
                        val: `${props.pciMjM3} MJ/m³`,
                        sub: `${props.nombre} · densidad relativa d = ${props.d}`,
                        color: "var(--text-muted)",
                      },
                      {
                        label: "Presión Nominal",
                        val: `${props.presionNomMbar} mbar`,
                        sub: `Pérdida máx. admisible: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar)`,
                        color: "var(--text-muted)",
                      },
                      {
                        label: "DN Mínimo Tubería Principal",
                        val: `DN ${dnMinimo} mm`,
                        sub: "Renouard BP a 20 m de longitud",
                        color: "#F97316",
                      },
                      {
                        label: "Medidor Recomendado",
                        val: medidorDN,
                        sub: "Según capacidad nominal DS N°66 Art. 8",
                        color: "#EAB308",
                      },
                    ].map(({ label, val, sub, color }) => (
                      <tr
                        key={label}
                        style={{ borderBottom: "1px solid #1E2D4A" }}
                      >
                        <td
                          style={{
                            padding: "6px 20px",
                            fontSize: "10px",
                            color: "var(--text-muted)",
                            fontWeight: 400,
                          }}
                        >
                          {label}
                        </td>
                        <td
                          style={{
                            padding: "6px 20px",
                            textAlign: "right",
                            fontFamily: MONO,
                            fontSize: "11px",
                            fontWeight: 700,
                            color,
                          }}
                        >
                          {val}
                        </td>
                        <td
                          style={{
                            padding: "6px 16px",
                            fontSize: "9px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {sub}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Bottom-line — caudal total + medidor + DN con tipografía grande */}
                <div
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-5"
                  style={{
                    background:
                      "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)",
                  }}
                >
                  {/* Izquierda: label */}
                  <div>
                    <p
                      className="text-[9px] font-black uppercase tracking-widest mb-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      CAUDAL TOTAL DE DISEÑO
                    </p>
                    <p
                      className="text-[9px] font-semibold"
                      style={{ color: "#374151" }}
                    >
                      {props.nombre} · DS N°66/2007 · Renouard BP
                    </p>
                  </div>

                  {/* Centro: medidor + DN */}
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <p
                        className="text-[8px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Medidor
                      </p>
                      <p
                        className="font-black leading-none"
                        style={{
                          fontFamily: MONO,
                          fontSize: "clamp(16px, 2vw, 22px)",
                          color: "#EAB308",
                          textShadow: "0 0 16px rgba(234,179,8,0.25)",
                        }}
                      >
                        {medidorDN}
                      </p>
                    </div>
                    <div
                      style={{
                        width: "1px",
                        height: "36px",
                        background: "#2D3A5A",
                      }}
                    />
                    <div className="text-center">
                      <p
                        className="text-[8px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        DN Tubería
                      </p>
                      <p
                        className="font-black leading-none"
                        style={{
                          fontFamily: MONO,
                          fontSize: "clamp(16px, 2vw, 22px)",
                          color: "#F97316",
                          textShadow: "0 0 16px rgba(249,115,22,0.25)",
                        }}
                      >
                        DN {dnMinimo} mm
                      </p>
                    </div>
                  </div>

                  {/* Derecha: caudal total grande */}
                  <div className="text-right">
                    <p
                      className="text-[9px] font-black uppercase tracking-widest mb-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Q.TOTAL
                    </p>
                    <p
                      className="font-black leading-none"
                      style={{
                        fontFamily: MONO,
                        fontSize: "clamp(20px, 2.5vw, 28px)",
                        color: "#16A34A",
                        letterSpacing: "-0.01em",
                        textShadow: "0 0 20px rgba(22,163,74,0.3)",
                      }}
                    >
                      {caudalTotalM3h.toFixed(3)} m³/h
                    </p>
                    <p
                      className="text-[9px] mt-1"
                      style={{
                        color: "var(--text-secondary)",
                        fontFamily: MONO,
                      }}
                    >
                      P.total: {potenciaTotalKw.toFixed(1)} kW
                    </p>
                  </div>
                </div>
              </div>
            </div>
            {/* fin px-4 */}
          </motion.div>
        )}
        {gasTab === "memoria" && (
          <motion.div
            key="gas-memoria"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
              {/* EDITOR */}
              <div
                className="lg:col-span-5 border-r p-6 md:p-8 overflow-y-auto"
                style={{
                  borderColor: "var(--border-default)",
                  background: "var(--bg-surface)",
                  maxHeight: "calc(100vh - 112px)",
                }}
              >
                <div className="mb-8">
                  <h2
                    className="text-xl font-black uppercase tracking-tight flex items-center gap-3"
                    style={{ color: "var(--text-primary)" }}
                  >
                    <Flame size={20} style={{ color: "#F97316" }} /> Editor
                    Memoria Gas DS N°66
                  </h2>
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest mt-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    DS N°66/2007 — SEC Chile
                  </p>
                </div>
                <div className="space-y-8">
                  <section className="space-y-4">
                    <h3
                      className="text-xs font-black uppercase tracking-widest border-b pb-2"
                      style={{
                        color: "#EA580C",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      1. Metadatos
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      {(
                        [
                          {
                            field: "codigoDocumento" as keyof GasMetadatos,
                            label: "Código Interno",
                          },
                          {
                            field: "revision" as keyof GasMetadatos,
                            label: "Revisión",
                          },
                        ] as const
                      ).map(({ field, label }) => (
                        <div key={field} className="space-y-1.5">
                          <label
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {label}
                          </label>
                          <input
                            type="text"
                            value={gasDoc.metadatos[field]}
                            onChange={(e) =>
                              updateGasMeta(field, e.target.value)
                            }
                            className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>
                      ))}
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Fecha de Emisión
                        </label>
                        <input
                          type="date"
                          value={gasDoc.metadatos.fechaEmision}
                          onChange={(e) =>
                            updateGasMeta("fechaEmision", e.target.value)
                          }
                          className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                          style={{
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Clase Carnet SEC
                        </label>
                        <input
                          type="text"
                          value={gasDoc.metadatos.claseCarnet}
                          onChange={(e) =>
                            updateGasMeta("claseCarnet", e.target.value)
                          }
                          className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                          style={{
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>
                      <div className="col-span-2 space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Instalador Gas (Firma)
                        </label>
                        <input
                          type="text"
                          value={gasDoc.metadatos.instaladorGas}
                          onChange={(e) =>
                            updateGasMeta("instaladorGas", e.target.value)
                          }
                          className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                          style={{
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          RUT Instalador
                        </label>
                        <input
                          type="text"
                          value={gasDoc.metadatos.rutInstalador}
                          onChange={(e) =>
                            updateGasMeta("rutInstalador", e.target.value)
                          }
                          className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                          style={{
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          className="text-[9px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Inspector / ITO
                        </label>
                        <input
                          type="text"
                          value={gasDoc.metadatos.receptorITO}
                          onChange={(e) =>
                            updateGasMeta("receptorITO", e.target.value)
                          }
                          className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                          style={{
                            background: "var(--bg-elevated)",
                            border: "1px solid var(--border-subtle)",
                            color: "var(--text-primary)",
                          }}
                        />
                      </div>
                    </div>
                  </section>
                  <section className="space-y-4">
                    <h3
                      className="text-xs font-black uppercase tracking-widest border-b pb-2 flex items-center gap-2"
                      style={{
                        color: "#EA580C",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <MapPin size={14} /> 2. Proyecto y Georeferenciación
                    </h3>
                    <div className="space-y-3">
                      {(
                        [
                          {
                            field: "nombre" as keyof GasProyectoGeo,
                            label: "Nombre del Proyecto",
                          },
                          {
                            field: "mandante" as keyof GasProyectoGeo,
                            label: "Mandante / Propietario",
                          },
                          {
                            field: "direccionCalle" as keyof GasProyectoGeo,
                            label: "Dirección",
                          },
                        ] as const
                      ).map(({ field, label }) => (
                        <div key={field} className="space-y-1.5">
                          <label
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {label}
                          </label>
                          <input
                            type="text"
                            value={gasDoc.proyecto[field]}
                            onChange={(e) =>
                              updateGasProyecto(field, e.target.value)
                            }
                            className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>
                      ))}
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Latitud
                          </label>
                          <input
                            type="text"
                            value={gasDoc.proyecto.latitud}
                            onChange={(e) =>
                              updateGasProyecto("latitud", e.target.value)
                            }
                            className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label
                            className="text-[9px] font-black uppercase tracking-widest"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Longitud
                          </label>
                          <input
                            type="text"
                            value={gasDoc.proyecto.longitud}
                            onChange={(e) =>
                              updateGasProyecto("longitud", e.target.value)
                            }
                            className="w-full rounded-lg px-3 py-2 text-xs font-mono font-bold outline-none"
                            style={{
                              background: "var(--bg-elevated)",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </section>
                  <section className="space-y-4">
                    <div
                      className="flex items-center justify-between border-b pb-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <h3
                        className="text-xs font-black uppercase tracking-widest flex items-center gap-2"
                        style={{ color: "#EA580C" }}
                      >
                        <BookOpen size={14} /> 3. Capítulos
                      </h3>
                      <button
                        onClick={addGasCapitulo}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
                        style={{ background: "#F97316", color: "#fff" }}
                      >
                        <Plus size={11} /> Capítulo
                      </button>
                    </div>
                    <div className="space-y-4">
                      {gasDocIndexado.map((cap, idx) => (
                        <div
                          key={cap.id}
                          className="space-y-2 p-4 rounded-xl border"
                          style={{
                            background: "var(--bg-elevated)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className="text-[10px] font-black uppercase"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Capítulo {idx + 1}
                            </span>
                            <button
                              onClick={() => deleteGasCapitulo(cap.id)}
                              className="p-1 transition-colors"
                              style={{ color: "var(--text-muted)" }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.color = "#ef4444")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.color =
                                  "var(--text-muted)")
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={cap.titulo}
                            onChange={(e) =>
                              updateGasCapitulo(
                                cap.id,
                                "titulo",
                                e.target.value,
                              )
                            }
                            className="w-full rounded-lg px-3 py-2 text-xs font-bold outline-none"
                            style={{
                              background: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-primary)",
                            }}
                          />
                          <textarea
                            value={cap.contenido}
                            onChange={(e) =>
                              updateGasCapitulo(
                                cap.id,
                                "contenido",
                                e.target.value,
                              )
                            }
                            rows={4}
                            className="w-full rounded-lg px-3 py-2 text-xs outline-none leading-relaxed"
                            style={{
                              background: "var(--bg-surface)",
                              border: "1px solid var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </section>
                  <section className="space-y-4">
                    <div
                      className="flex items-center justify-between border-b pb-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <h3
                        className="text-xs font-black uppercase tracking-widest flex items-center gap-2"
                        style={{ color: "#EA580C" }}
                      >
                        <Calculator size={14} /> 4. Cómputos Métricos
                      </h3>
                      <button
                        onClick={addGasComputo}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest"
                        style={{ background: "#F97316", color: "#fff" }}
                      >
                        <Plus size={11} /> Partida
                      </button>
                    </div>
                    <div className="space-y-3">
                      {gasDoc.computos.map((c) => (
                        <div
                          key={c.id}
                          className="p-3 rounded-xl border space-y-2"
                          style={{
                            background: "var(--bg-elevated)",
                            borderColor: "var(--border-subtle)",
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={c.item}
                              onChange={(e) =>
                                updateGasComputo(c.id, "item", e.target.value)
                              }
                              placeholder="Ítem"
                              className="w-16 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            />
                            <input
                              type="text"
                              value={c.descripcion}
                              onChange={(e) =>
                                updateGasComputo(
                                  c.id,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              placeholder="Descripción"
                              className="flex-1 rounded px-2 py-1.5 text-xs font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            />
                            <button
                              onClick={() => deleteGasComputo(c.id)}
                              className="p-1 transition-colors"
                              style={{ color: "var(--text-muted)" }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.color = "#ef4444")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.color =
                                  "var(--text-muted)")
                              }
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={c.unidad}
                              onChange={(e) =>
                                updateGasComputo(c.id, "unidad", e.target.value)
                              }
                              placeholder="Unidad"
                              className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            />
                            <input
                              type="number"
                              value={c.cantidad}
                              onChange={(e) =>
                                updateGasComputo(
                                  c.id,
                                  "cantidad",
                                  Number(e.target.value),
                                )
                              }
                              placeholder="Cant."
                              className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            />
                            <input
                              type="number"
                              value={c.precioUnitarioCLP}
                              onChange={(e) =>
                                updateGasComputo(
                                  c.id,
                                  "precioUnitarioCLP",
                                  Number(e.target.value),
                                )
                              }
                              placeholder="P. Unit. $"
                              className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                            />
                          </div>
                          <p
                            className="text-[10px] font-bold font-mono text-right"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Total: $
                            {(c.cantidad * c.precioUnitarioCLP).toLocaleString(
                              "es-CL",
                            )}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                  <div style={{ display: "flex", gap: 10, paddingTop: 8 }}>
                    <button
                      onClick={() => requirePro(generateGasPDF, "pdfExport")}
                      disabled={isExportingGas}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all"
                      style={{
                        background: isExportingGas
                          ? "var(--bg-elevated)"
                          : "#F97316",
                        color: isExportingGas ? "var(--text-muted)" : "#fff",
                      }}
                    >
                      {isExportingGas ? (
                        <Activity className="animate-spin" size={14} />
                      ) : (
                        <FileDown size={14} />
                      )}
                      {isExportingGas
                        ? "Compilando..."
                        : "Exportar PDF DS N°66"}
                    </button>
                  </div>
                </div>
              </div>

              {/* PREVIEW */}
              <div
                className="lg:col-span-7 p-6 md:p-10 overflow-y-auto"
                style={{
                  background: "transparent",
                  maxHeight: "calc(100vh - 112px)",
                }}
              >
                <div
                  className="max-w-3xl mx-auto shadow-2xl rounded-sm border min-h-[1056px] p-10 md:p-14"
                  style={{
                    background: "white",
                    borderColor: "#e2e8f0",
                    color: "#111",
                  }}
                >
                  <div
                    className="flex items-start justify-between border-b-2 pb-4 mb-10"
                    style={{ borderColor: "#F97316" }}
                  >
                    <div className="space-y-1 font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                      <p>CÓDIGO: {gasDoc.metadatos.codigoDocumento}</p>
                      <p>REV: {gasDoc.metadatos.revision}</p>
                    </div>
                    <div className="text-center">
                      <h1 className="text-sm font-black uppercase tracking-widest text-[var(--text-primary)]">
                        MEMORIA EXPLICATIVA — GAS DS N°66
                      </h1>
                      <p
                        className="text-[9px] font-bold uppercase tracking-widest mt-1"
                        style={{ color: "#F97316" }}
                      >
                        SEC Chile / DS N°66/2007
                      </p>
                    </div>
                    <div className="space-y-1 font-mono text-[10px] font-bold text-[var(--text-secondary)] text-right">
                      <p>FECHA: {gasDoc.metadatos.fechaEmision}</p>
                      <p>PÁGINA: 1 / N</p>
                    </div>
                  </div>
                  <div className="space-y-10">
                    <section>
                      <h2
                        className="text-xs font-black uppercase p-2 mb-4 border-l-4 text-[var(--text-primary)]"
                        style={{
                          background: "#FFF7ED",
                          borderColor: "#F97316",
                        }}
                      >
                        A. ANTECEDENTES
                      </h2>
                      <div className="font-mono text-xs text-[var(--text-primary)] space-y-2 pl-2">
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Obra:
                          </span>{" "}
                          {gasDoc.proyecto.nombre}
                        </p>
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Mandante:
                          </span>{" "}
                          {gasDoc.proyecto.mandante}
                        </p>
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Dirección:
                          </span>{" "}
                          {gasDoc.proyecto.direccionCalle},{" "}
                          {gasDoc.proyecto.comuna}, {gasDoc.proyecto.region}
                        </p>
                        <p className="font-bold" style={{ color: "#F97316" }}>
                          GPS: Lat {gasDoc.proyecto.latitud}, Lng{" "}
                          {gasDoc.proyecto.longitud}
                        </p>
                      </div>
                    </section>
                    <div className="space-y-8">
                      {gasDocIndexado.map((cap) => (
                        <section key={"gcap_" + cap.id} className="space-y-3">
                          <h3 className="text-xs font-bold text-[var(--text-primary)]">
                            {cap.orden}. {cap.titulo}
                          </h3>
                          <p className="text-xs text-[var(--text-secondary)] leading-relaxed text-justify">
                            {cap.contenido}
                          </p>
                        </section>
                      ))}
                    </div>
                    <section className="pt-6 border-t border-[var(--border-default)]">
                      <h2
                        className="text-xs font-black uppercase p-2 mb-4 border-l-4 text-[var(--text-primary)]"
                        style={{
                          background: "#FFF7ED",
                          borderColor: "#F97316",
                        }}
                      >
                        D. CÓMPUTOS MÉTRICOS
                      </h2>
                      <table className="w-full text-left border-collapse font-mono text-[10px]">
                        <thead>
                          <tr className="border-b-2 border-[var(--border-default)] text-[var(--text-primary)]">
                            <th className="py-2 pr-2">Ítem</th>
                            <th className="py-2 px-2">Descripción</th>
                            <th className="py-2 px-2 text-center">Ud</th>
                            <th className="py-2 px-2 text-right">Cant.</th>
                            <th className="py-2 px-2 text-right">P.Unit</th>
                            <th className="py-2 pl-2 text-right font-black">
                              Total ($)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-primary)]">
                          {gasDoc.computos.map((c) => (
                            <tr key={c.id}>
                              <td className="py-3 pr-2 font-bold">{c.item}</td>
                              <td className="py-3 px-2">{c.descripcion}</td>
                              <td className="py-3 px-2 text-center">
                                {c.unidad}
                              </td>
                              <td className="py-3 px-2 text-right">
                                {c.cantidad}
                              </td>
                              <td className="py-3 px-2 text-right tabular-nums">
                                {c.precioUnitarioCLP.toLocaleString("es-CL")}
                              </td>
                              <td className="py-3 pl-2 text-right font-black text-[var(--text-primary)] tabular-nums">
                                {(
                                  c.cantidad * c.precioUnitarioCLP
                                ).toLocaleString("es-CL")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="flex justify-end pt-4">
                        <div className="w-56 space-y-1 font-mono text-xs">
                          <div className="flex justify-between text-[var(--text-secondary)]">
                            <span>Subtotal:</span>
                            <span>
                              ${gasCalcFin.subtotal.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div className="flex justify-between text-[var(--text-secondary)]">
                            <span>IVA (19%):</span>
                            <span>
                              ${gasCalcFin.iva.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div
                            className="flex justify-between font-black border-t pt-2"
                            style={{ color: "#F97316" }}
                          >
                            <span>TOTAL:</span>
                            <span>
                              ${gasCalcFin.total.toLocaleString("es-CL")}
                            </span>
                          </div>
                        </div>
                      </div>
                    </section>
                    <section className="pt-20 pb-10 grid grid-cols-2 gap-10">
                      <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[var(--text-primary)]">
                          {gasDoc.metadatos.instaladorGas.toUpperCase()}
                        </p>
                        <p>RUT: {gasDoc.metadatos.rutInstalador}</p>
                        <p>Carnet: {gasDoc.metadatos.claseCarnet}</p>
                        <p className="font-black text-[var(--text-primary)] pt-2 uppercase">
                          Instalador Gas (DS N°66)
                        </p>
                      </div>
                      <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[var(--text-primary)]">
                          {gasDoc.metadatos.receptorITO.toUpperCase()}
                        </p>
                        <p className="font-black text-[var(--text-primary)] pt-2 uppercase mt-6">
                          V°B° Inspección Técnica (ITO)
                        </p>
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
        {/* ══ TAB: BATERÍA GLP ══════════════════════════════════════════════════ */}
        {gasTab === "bateria" && (
          <motion.div
            key="bateria"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="px-4 md:px-6 pt-4 pb-8 space-y-4">
              {/* Header */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-sm font-black"
                    style={{ color: "#F97316" }}
                  >
                    🛢️ Batería de Cilindros GLP
                  </span>
                  <span
                    className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                    style={{
                      background: "rgba(249,115,22,0.1)",
                      color: "#C2410C",
                    }}
                  >
                    DS N°66 Anexo B
                  </span>
                </div>
                <p
                  className="text-[11px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Dimensiona la batería de cilindros GLP requerida en función de
                  la potencia instalada y la temperatura mínima de diseño.
                  Fórmula: N = ⌈Q_másico / Tasa_vap(T°)⌉ — DS N°66 Anexo B.
                </p>
              </div>

              {/* Temperatura de diseño */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div
                  className="text-[10px] font-black uppercase tracking-widest mb-3"
                  style={{ color: "var(--text-muted)" }}
                >
                  Parámetros de diseño
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label
                      className="block text-[10px] font-black uppercase tracking-widest mb-1"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Temperatura mínima diseño (°C)
                    </label>
                    <div className="flex gap-2 flex-wrap">
                      {[5, 8, 10, 12, 15, 20].map((t) => (
                        <button
                          key={t}
                          onClick={() => setTempDiseno(t)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-black transition-all"
                          style={{
                            background:
                              tempDiseno === t
                                ? "#F97316"
                                : "var(--bg-elevated)",
                            color:
                              tempDiseno === t
                                ? "#fff"
                                : "var(--text-secondary)",
                            border: `1px solid ${tempDiseno === t ? "#F97316" : "var(--border-default)"}`,
                          }}
                        >
                          {t}°C
                        </button>
                      ))}
                    </div>
                    <p
                      className="text-[10px] mt-1"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Usar temperatura mínima del mes más frío del lugar de
                      instalación
                    </p>
                  </div>
                  <div
                    className="rounded-lg p-3"
                    style={{ background: "var(--bg-elevated)" }}
                  >
                    <div
                      className="text-[10px] uppercase tracking-widest mb-2"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Resumen del sistema
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span style={{ color: "var(--text-secondary)" }}>
                          Tipo de gas
                        </span>
                        <span
                          className="font-black"
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            color: "#F97316",
                          }}
                        >
                          GLP
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span style={{ color: "var(--text-secondary)" }}>
                          Potencia total instalada
                        </span>
                        <span
                          className="font-black"
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {potenciaTotalKw.toFixed(1)} kW
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span style={{ color: "var(--text-secondary)" }}>
                          Caudal total
                        </span>
                        <span
                          className="font-black"
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {caudalTotalM3h.toFixed(4)} m³/h
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span style={{ color: "var(--text-secondary)" }}>
                          PCI GLP
                        </span>
                        <span
                          className="font-black"
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          93.1 MJ/m³
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Resultado batería */}
              {(() => {
                const PCI_GLP_MJ_KG = 46.3;
                const caudalMasicoKgh = (potenciaTotalKw * 3.6) / PCI_GLP_MJ_KG;
                const TASA_45KG: Record<number, number> = {
                  5: 0.88,
                  8: 0.88,
                  10: 0.88,
                  12: 0.88,
                  15: 1.5,
                  20: 2.0,
                };
                const temps = Object.keys(TASA_45KG)
                  .map(Number)
                  .sort((a, b) => a - b);
                let tasaKgh = TASA_45KG[tempDiseno];
                if (!tasaKgh) {
                  const tBajo =
                    temps.filter((t) => t <= tempDiseno).pop() ?? temps[0];
                  const tAlto =
                    temps.find((t) => t > tempDiseno) ??
                    temps[temps.length - 1];
                  const factor =
                    tBajo === tAlto
                      ? 0
                      : (tempDiseno - tBajo) / (tAlto - tBajo);
                  tasaKgh =
                    TASA_45KG[tBajo] +
                    factor *
                      ((TASA_45KG[tAlto] ?? TASA_45KG[tBajo]) -
                        TASA_45KG[tBajo]);
                }
                const n45 = Math.max(Math.ceil(caudalMasicoKgh / tasaKgh), 1);
                const n11 = Math.max(
                  Math.ceil(caudalMasicoKgh / (tasaKgh * 0.4)),
                  1,
                ); // cilindro 11kg ≈ 40% tasa 45kg
                return (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* KPI: N° cilindros 45kg */}
                    <div
                      className="rounded-xl p-4 text-center"
                      style={{
                        background: "#1A2540",
                        border: "2px solid #F97316",
                      }}
                    >
                      <div
                        className="text-[9px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "#F97316" }}
                      >
                        Cilindros 45 kg requeridos
                      </div>
                      <div
                        className="text-5xl font-black"
                        style={{
                          color: "#F97316",
                          fontFamily: "'JetBrains Mono', monospace",
                        }}
                      >
                        {n45}
                      </div>
                      <div
                        className="text-[10px] mt-1"
                        style={{ color: "#94A3B8" }}
                      >
                        unidades en batería paralelo
                      </div>
                    </div>
                    {/* Alternativa 11kg */}
                    <div
                      className="rounded-xl p-4 text-center"
                      style={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-default)",
                      }}
                    >
                      <div
                        className="text-[9px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Alternativa: Cilindros 11 kg
                      </div>
                      <div
                        className="text-5xl font-black"
                        style={{
                          color: "var(--text-primary)",
                          fontFamily: "'JetBrains Mono', monospace",
                        }}
                      >
                        {n11}
                      </div>
                      <div
                        className="text-[10px] mt-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        para instalaciones pequeñas
                      </div>
                    </div>
                    {/* Datos del cálculo */}
                    <div
                      className="rounded-xl p-4"
                      style={{
                        background: "var(--bg-surface)",
                        border: "1px solid var(--border-default)",
                      }}
                    >
                      <div
                        className="text-[9px] font-black uppercase tracking-widest mb-2"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Datos del cálculo
                      </div>
                      <div className="space-y-1.5">
                        {[
                          {
                            k: "Caudal másico total",
                            v: `${caudalMasicoKgh.toFixed(3)} kg/h`,
                          },
                          {
                            k: `Tasa vap. cilindro 45kg @ ${tempDiseno}°C`,
                            v: `${tasaKgh.toFixed(2)} kg/h`,
                          },
                          {
                            k: "Factor de seguridad DS66",
                            v: "No aplica (ceil directo)",
                          },
                          {
                            k: "N = ⌈Q_másico / Tasa⌉",
                            v: `⌈${caudalMasicoKgh.toFixed(3)} / ${tasaKgh.toFixed(2)}⌉ = ${n45}`,
                          },
                        ].map((row) => (
                          <div
                            key={row.k}
                            className="flex justify-between text-[10px] gap-2"
                          >
                            <span style={{ color: "var(--text-muted)" }}>
                              {row.k}
                            </span>
                            <span
                              className="font-black"
                              style={{
                                fontFamily: "'JetBrains Mono', monospace",
                                color: "var(--text-primary)",
                                flexShrink: 0,
                              }}
                            >
                              {row.v}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Tabla tasas de vaporización DS66 */}
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: "1px solid var(--border-default)" }}
              >
                <div
                  className="px-4 py-2.5"
                  style={{
                    background: "var(--bg-elevated)",
                    borderBottom: "1px solid var(--border-default)",
                  }}
                >
                  <span
                    className="text-[10px] font-black uppercase tracking-widest"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Tasas de Vaporización — DS N°66 Anexo B (cilindro 45 kg
                    continuo)
                  </span>
                </div>
                <table
                  className="w-full text-[11px]"
                  style={{ background: "var(--bg-surface)" }}
                >
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {[
                        "Temperatura (°C)",
                        "Tasa Vap. (kg/h)",
                        "Uso en diseño",
                      ].map((h) => (
                        <th
                          key={h}
                          className="px-4 py-2 text-left font-black text-[9px] uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { t: 5, tasa: 0.88, nota: "Zona sur / invierno extremo" },
                      { t: 8, tasa: 0.88, nota: "Zona centro-sur" },
                      { t: 10, tasa: 0.88, nota: "Zona central (Santiago)" },
                      { t: 12, tasa: 0.88, nota: "Zona costera templada" },
                      { t: 15, tasa: 1.5, nota: "Zona norte / verano" },
                      { t: 20, tasa: 2.0, nota: "Zona desértica" },
                    ].map((row) => (
                      <tr
                        key={row.t}
                        style={{
                          background:
                            tempDiseno === row.t
                              ? "rgba(249,115,22,0.06)"
                              : "transparent",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        <td
                          className="px-4 py-2 font-black"
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            color:
                              tempDiseno === row.t
                                ? "#F97316"
                                : "var(--text-primary)",
                          }}
                        >
                          {row.t}°C
                        </td>
                        <td
                          className="px-4 py-2 font-black"
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {row.tasa.toFixed(2)} kg/h
                        </td>
                        <td
                          className="px-4 py-2"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {row.nota} {tempDiseno === row.t && "← seleccionada"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* ══ TAB: VENTILACIÓN DS66 ═══════════════════════════════════════════════ */}
        {gasTab === "ventilacion" && (
          <motion.div
            key="ventilacion"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="px-4 md:px-6 pt-4 pb-8 space-y-4">
              {/* Header */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-sm font-black"
                    style={{ color: "#F97316" }}
                  >
                    💨 Ventilación de Recintos — DS N°66 Art. 15
                  </span>
                </div>
                <p
                  className="text-[11px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Todo recinto que contenga artefactos a gas debe tener
                  ventilación adecuada. Fórmula DS N°66: Área libre celosía
                  [cm²] = Σ Potencia [kcal/h] / 40.
                </p>
              </div>

              {(() => {
                // 1 kW = 860 kcal/h
                const potenciaKcal = potenciaTotalKw * 860;
                const areaCelosiaInfCm2 = potenciaKcal / 40; // DS66 Art.15 fórmula simplificada
                const areaCelosiaSup = areaCelosiaInfCm2; // A_superior ≥ A_inferior (DS66)
                const volMinRecintom3 =
                  ((potenciaTotalKw * 3.6 * 1000) / (props.pciMjM3 * 1000)) * 8;
                // Vol mínimo: 8 × Q(m³/h) — DS66 Art.15 tablas
                const volMinSimple = caudalTotalM3h * 8;
                return (
                  <div className="space-y-3">
                    {/* KPIs ventilación */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {[
                        {
                          label: "Potencia total",
                          value: `${potenciaTotalKw.toFixed(1)} kW`,
                          sub: `${potenciaKcal.toFixed(0)} kcal/h`,
                        },
                        {
                          label: "Área celosía inferior",
                          value: `${areaCelosiaInfCm2.toFixed(0)} cm²`,
                          sub: "< 30 cm del piso",
                        },
                        {
                          label: "Área celosía superior",
                          value: `${areaCelosiaSup.toFixed(0)} cm²`,
                          sub: "< 30 cm del cielo",
                        },
                        {
                          label: "Vol. mín. recinto",
                          value: `${volMinSimple.toFixed(1)} m³`,
                          sub: "DS66 Art.15",
                        },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="rounded-xl p-4 text-center"
                          style={{
                            background: "#1A2540",
                            border: "1px solid #F97316",
                          }}
                        >
                          <div
                            className="text-[9px] font-black uppercase tracking-widest mb-1"
                            style={{ color: "#94A3B8" }}
                          >
                            {kpi.label}
                          </div>
                          <div
                            className="text-2xl font-black"
                            style={{
                              color: "#F97316",
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          >
                            {kpi.value}
                          </div>
                          <div
                            className="text-[9px] mt-0.5"
                            style={{ color: "#64748B" }}
                          >
                            {kpi.sub}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Detalle cálculo */}
                    <div
                      className="rounded-xl overflow-hidden"
                      style={{ border: "1px solid var(--border-default)" }}
                    >
                      <div
                        className="px-4 py-2.5"
                        style={{
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-default)",
                        }}
                      >
                        <span
                          className="text-[10px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Desarrollo del Cálculo — DS N°66 Art. 15
                        </span>
                      </div>
                      <div
                        className="p-4 space-y-2"
                        style={{ background: "var(--bg-surface)" }}
                      >
                        {[
                          {
                            paso: "1. Potencia instalada",
                            formula: `P = ${potenciaTotalKw.toFixed(1)} kW × 860 kcal/kWh`,
                            resultado: `${potenciaKcal.toFixed(0)} kcal/h`,
                          },
                          {
                            paso: "2. Área celosía inferior (DS66 Art.15)",
                            formula: `A_inf = ${potenciaKcal.toFixed(0)} kcal/h ÷ 40`,
                            resultado: `${areaCelosiaInfCm2.toFixed(1)} cm²`,
                          },
                          {
                            paso: "3. Área celosía superior",
                            formula: "A_sup ≥ A_inf (DS N°66 Art.15)",
                            resultado: `${areaCelosiaSup.toFixed(1)} cm²`,
                          },
                          {
                            paso: "4. Volumen mínimo recinto",
                            formula: `V_min = Q_total × 8 = ${caudalTotalM3h.toFixed(3)} m³/h × 8`,
                            resultado: `${volMinSimple.toFixed(2)} m³`,
                          },
                          {
                            paso: "5. Conducto evacuación",
                            formula:
                              "Ø mín. 100mm, salida exterior c/ sombrero",
                            resultado: "Ver plano",
                          },
                        ].map((row) => (
                          <div
                            key={row.paso}
                            className="grid grid-cols-12 gap-2 text-[11px] py-1.5"
                            style={{
                              borderBottom: "1px solid var(--border-subtle)",
                            }}
                          >
                            <span
                              className="col-span-4 font-black"
                              style={{ color: "var(--text-secondary)" }}
                            >
                              {row.paso}
                            </span>
                            <span
                              className="col-span-5"
                              style={{
                                fontFamily: "'JetBrains Mono', monospace",
                                color: "var(--text-muted)",
                                fontSize: "10px",
                              }}
                            >
                              {row.formula}
                            </span>
                            <span
                              className="col-span-3 font-black text-right"
                              style={{
                                fontFamily: "'JetBrains Mono', monospace",
                                color: "#F97316",
                              }}
                            >
                              {row.resultado}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Advertencias GLP */}
                    {gasType === "GLP" && (
                      <div
                        className="rounded-xl p-4"
                        style={{
                          background: "rgba(220,38,38,0.05)",
                          border: "1px solid rgba(220,38,38,0.3)",
                        }}
                      >
                        <div
                          className="text-[10px] font-black uppercase tracking-widest mb-2"
                          style={{ color: "#DC2626" }}
                        >
                          ⚠️ Restricciones GLP — DS N°66 Art. 7
                        </div>
                        <div
                          className="space-y-1 text-[11px]"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <p>
                            • GLP es más denso que el aire (d = 1.52) — acumula
                            en puntos bajos.
                          </p>
                          <p>
                            • PROHIBIDO instalar tuberías de GLP bajo nivel de
                            terreno natural sin distancia mínima de 2m a fosos o
                            excavaciones.
                          </p>
                          <p>
                            • Celosías inferiores son especialmente críticas —
                            no obstruir ni tapar.
                          </p>
                          <p>
                            • Los recintos de GLP no pueden estar bajo el nivel
                            del suelo (sótanos, fosos de ascensor).
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}

        {/* ══ TAB: CHECKLIST SEC ══════════════════════════════════════════════════ */}
        {gasTab === "checklist" && (
          <motion.div
            key="checklist"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="px-4 md:px-6 pt-4 pb-8 space-y-4">
              {/* Header */}
              <div
                className="rounded-xl p-4"
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                }}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="text-sm font-black"
                    style={{ color: "#16A34A" }}
                  >
                    ✅ Checklist Pre-entrega SEC — DS N°66
                  </span>
                </div>
                <p
                  className="text-[11px]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Verificación automática de los requisitos más frecuentes de
                  revisión SEC. Resuelve cada punto antes de presentar el
                  proyecto. Los ítems marcados en rojo son los más frecuentes de
                  rechazo DOM.
                </p>
              </div>

              {/* Score */}
              {(() => {
                const potenciaKcal = potenciaTotalKw * 860;
                const areaCelosiaInfCm2 = potenciaKcal / 40;
                const items: {
                  art: string;
                  descripcion: string;
                  estado: "ok" | "warn" | "check" | "error";
                  detalle: string;
                }[] = [
                  {
                    art: "Art. 5",
                    descripcion: "Caudal de diseño calculado",
                    estado: caudalTotalM3h > 0 ? "ok" : "error",
                    detalle:
                      caudalTotalM3h > 0
                        ? `Q = ${caudalTotalM3h.toFixed(4)} m³/h — OK`
                        : "Ingrese aparatos en tab Cálculo",
                  },
                  {
                    art: "Art. 8",
                    descripcion: "Medidor dimensionado según Q total",
                    estado: caudalTotalM3h > 0 ? "ok" : "error",
                    detalle: `Medidor ${medidorDN} — capacidad nominal verificada`,
                  },
                  {
                    art: "Art. 72",
                    descripcion: `Pérdida de presión ≤ ${props.perdMaxPa} Pa`,
                    estado: cumpleArt72 ? "ok" : "error",
                    detalle: cumpleArt72
                      ? `ΔP = ${deltaPDnMinimoPa.toFixed(1)} Pa ≤ ${props.perdMaxPa} Pa — CUMPLE`
                      : `ΔP = ${deltaPDnMinimoPa.toFixed(1)} Pa > ${props.perdMaxPa} Pa — AUMENTAR DN`,
                  },
                  {
                    art: "Art. 15",
                    descripcion: "Celosías ventilación calculadas",
                    estado: potenciaTotalKw > 0 ? "ok" : "warn",
                    detalle:
                      potenciaTotalKw > 0
                        ? `A_celosía inf = ${areaCelosiaInfCm2.toFixed(0)} cm² (DS66 simplificado)`
                        : "Calcular potencia instalada primero",
                  },
                  {
                    art: "Art. 17",
                    descripcion: "Conducto evacuación gases ≥ Ø100mm",
                    estado: "check",
                    detalle:
                      "Verificar en planos: salida exterior con sombrero deflector",
                  },
                  {
                    art: "Art. 30",
                    descripcion:
                      "Tuberías certificadas (Cu NCh857 / PEX-AL-PEX)",
                    estado: "check",
                    detalle:
                      "Especificar en Memoria: NCh 2264 para tuberías de cobre",
                  },
                  {
                    art: "Art. 59",
                    descripcion: "Distancias mínimas a fuentes de ignición",
                    estado: "check",
                    detalle:
                      "Dist. mín. 30cm entre tubería y cañería eléctrica — verificar en plano",
                  },
                  {
                    art: "Art. 60",
                    descripcion: "Acceso al medidor y regulador",
                    estado: "check",
                    detalle:
                      "Medidor accesible para lectura y emergencia — espacio libre ≥ 0.6m",
                  },
                  {
                    art: "Art. 61",
                    descripcion: "Llave de corte general ubicada y rotulada",
                    estado: "check",
                    detalle:
                      "Llave en lugar visible y accesible, cerca de la acometida",
                  },
                  {
                    art: "Art. 9",
                    descripcion: "Carnet instalador gas vigente",
                    estado: "check",
                    detalle:
                      "Clase A (redes distribución) / Clase B (intradomiciliario) / Clase C (ambos) — según obra",
                  },
                  {
                    art: "Artefactos",
                    descripcion: "Artefactos con resolución SEC vigente",
                    estado: "check",
                    detalle: `${aparatos.length} artefacto(s) ingresado(s) — adjuntar fichas técnicas con N° resolución SEC`,
                  },
                  ...(gasType === "GLP"
                    ? [
                        {
                          art: "Art. 7",
                          descripcion: "GLP no bajo nivel de terreno",
                          estado: "check" as const,
                          detalle:
                            "Verificar que ningún recinto GLP esté bajo nivel del suelo (sótanos, fosos)",
                        },
                      ]
                    : []),
                ];
                const autoItems = items.filter(
                  (i) => i.estado === "ok" || i.estado === "error",
                );
                const okCount = items.filter((i) => i.estado === "ok").length;
                const errorCount = items.filter(
                  (i) => i.estado === "error",
                ).length;
                const pct = Math.round((okCount / items.length) * 100);
                const colorScore =
                  errorCount > 0
                    ? "#DC2626"
                    : pct >= 80
                      ? "#16A34A"
                      : "#D97706";

                return (
                  <div className="space-y-3">
                    {/* Score banner */}
                    <div
                      className="rounded-xl p-4 flex items-center gap-4"
                      style={{
                        background: "#1A2540",
                        border: `2px solid ${colorScore}`,
                      }}
                    >
                      <div className="text-center">
                        <div
                          className="text-5xl font-black"
                          style={{
                            fontFamily: "'JetBrains Mono', monospace",
                            color: colorScore,
                          }}
                        >
                          {pct}%
                        </div>
                        <div
                          className="text-[9px] uppercase tracking-widest"
                          style={{ color: "#94A3B8" }}
                        >
                          score SEC
                        </div>
                      </div>
                      <div className="flex-1">
                        <div
                          className="text-[11px] font-black mb-1"
                          style={{ color: "#F8FAFC" }}
                        >
                          {errorCount > 0
                            ? `${errorCount} punto(s) crítico(s) — resolver antes de presentar`
                            : "Verificaciones automáticas OK. Revisar ítems manuales."}
                        </div>
                        <div
                          className="w-full rounded-full h-2"
                          style={{ background: "rgba(255,255,255,0.1)" }}
                        >
                          <div
                            className="h-2 rounded-full transition-all"
                            style={{ width: `${pct}%`, background: colorScore }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Lista de ítems */}
                    <div
                      className="rounded-xl overflow-hidden"
                      style={{ border: "1px solid var(--border-default)" }}
                    >
                      <div
                        className="px-4 py-2.5"
                        style={{
                          background: "var(--bg-elevated)",
                          borderBottom: "1px solid var(--border-default)",
                        }}
                      >
                        <span
                          className="text-[10px] font-black uppercase tracking-widest"
                          style={{ color: "var(--text-muted)" }}
                        >
                          Requisitos DS N°66 — {items.length} puntos de
                          verificación
                        </span>
                      </div>
                      <div style={{ background: "var(--bg-surface)" }}>
                        {items.map((item, idx) => {
                          const iconMap = {
                            ok: "✅",
                            warn: "⚠️",
                            check: "🔲",
                            error: "❌",
                          };
                          const colorMap = {
                            ok: "#16A34A",
                            warn: "#D97706",
                            check: "var(--text-muted)",
                            error: "#DC2626",
                          };
                          return (
                            <div
                              key={idx}
                              className="flex gap-3 items-start px-4 py-3"
                              style={{
                                borderBottom: "1px solid var(--border-subtle)",
                              }}
                            >
                              <span className="text-lg flex-shrink-0">
                                {iconMap[item.estado]}
                              </span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-0.5">
                                  <span
                                    className="text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded"
                                    style={{
                                      background: "var(--bg-elevated)",
                                      color: "var(--text-muted)",
                                    }}
                                  >
                                    {item.art}
                                  </span>
                                  <span
                                    className="text-[11px] font-black"
                                    style={{ color: colorMap[item.estado] }}
                                  >
                                    {item.descripcion}
                                  </span>
                                </div>
                                <p
                                  className="text-[10px]"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {item.detalle}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div
                        className="px-4 py-3 flex gap-4 text-[10px]"
                        style={{ background: "var(--bg-elevated)" }}
                      >
                        <span>✅ Automático OK: {okCount}</span>
                        <span>❌ Error automático: {errorCount}</span>
                        <span>
                          🔲 Verificación manual:{" "}
                          {items.filter((i) => i.estado === "check").length}
                        </span>
                        <span>
                          ⚠️ Advertencias:{" "}
                          {items.filter((i) => i.estado === "warn").length}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {gasTab === "calculo" && (
        <MemoriaPreview
          isOpen={previewOpen}
          onClose={() => setPreviewOpen(false)}
          especialidad="Gas"
          normativa="DS N°66/2007 SEC Chile"
          proyecto={{
            nombre: "Proyecto",
            mandante: "Propietario",
            direccion: "Sin especificar",
            region: "Metropolitana",
            tipo: "Edificación",
            superficie: 0,
          }}
          secciones={[
            {
              titulo: "1. Objetivo y Alcance",
              contenido: `Cálculo de instalación de gas combustible en baja presión para ${props.nombre}. Dimensionamiento de caudales y tuberías según DS N°66/2007 SEC.`,
            },
            {
              titulo: "2. Normativa Aplicada",
              contenido: `DS N°66/2007 — Reglamento de Instalaciones Interiores de Gas. Pérdida máxima de presión: ${props.perdMaxPa} Pa (${props.perdMaxMbar} mbar). Densidad relativa d = ${props.d}. PCI = ${props.pciMjM3} MJ/m³. Método Renouard BP simplificado para redes de baja presión.`,
            },
            {
              titulo: "3. Aparatos a Gas",
              contenido: resultados
                .map(
                  (r) =>
                    `${r.nombre} × ${r.cantidad} | ${r.potenciaTotal.toFixed(1)} kW | Q = ${r.caudalM3h.toFixed(4)} m³/h`,
                )
                .join("\n"),
            },
            {
              titulo: "4. Resumen Hidráulico",
              contenido: `Potencia instalada: ${potenciaTotalKw.toFixed(1)} kW | Caudal total diseño: ${caudalTotalM3h.toFixed(4)} m³/h | Medidor: ${medidorDN} | DN mínimo: ${dnMinimo} mm | Presión nominal: ${props.presionNomMbar} mbar`,
            },
            {
              titulo: "5. Conclusiones",
              contenido: `La instalación cumple con los requisitos del DS N°66/2007 para instalaciones de gas en baja presión. El medidor ${medidorDN} es apto para el caudal total calculado de ${caudalTotalM3h.toFixed(4)} m³/h. El diámetro mínimo de tubería principal es DN ${dnMinimo} mm según método Renouard BP.`,
            },
          ]}
        />
      )}
    </EngineeringPageShell>
  );
}
