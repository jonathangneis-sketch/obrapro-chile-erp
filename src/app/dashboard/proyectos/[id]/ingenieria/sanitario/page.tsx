"use client";
import { toast } from "sonner";
import Link from "next/link";

/**
 * INSTALACIÓN SANITARIA — Unified Master Page
 * Tabs:
 *   1. Cálculo Hunter  — NCh 2485:2006 + RIDDA DS N°50 (UEH, Qmp, DN, velocidad)
 *   2. Memoria RIDAA   — Editor de Memoria Técnica + PDF (jsPDF, autoTable)
 */

import React, { useState, useMemo, useCallback } from "react";
import { useParams } from "next/navigation";
import {
  Droplets,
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
  Activity,
  Gauge,
  Shield,
  FileDown,
  MapPin,
  Navigation,
  BookOpen,
  Calculator,
  PenTool,
} from "lucide-react";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
import { exportarMemoriaDOCX } from "@/lib/export/exportDOCX";
import { motion, AnimatePresence } from "framer-motion";
import { exportMemoriaPDF } from "@/lib/pdf/memoriaTemplate";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";
import { cn } from "@/lib/utils";
import { SewerEngine } from "@/lib/engines/sewer";
import type { SewerTramo } from "@/lib/engines/sewer";
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";
import { useMemoExport } from "@/hooks/useMemoExport";

// ── NCh 2485 — Agua Potable Interior, RIDDA ──────────────────────────────────

// UEH por artefacto — RIDAA Tabla N°7 "Unidades de Equivalencia Hidráulica para cada
// Artefacto según su uso" (Clase 1, uso residencial). Verificado 03-07-2026 contra fuente
// RIDAA — se corrigieron 3 valores que no tenían respaldo normativo:
//   Urinario 2→3 UEH (no existe tier "2"; la norma da Corriente=1, Pedestal=3, Perforada/ml=5;
//     se adopta Pedestal=3 como caso residencial/comercial más común).
//   "Lavaplatos simple/doble" → unificado a "Lavaplatos"=3 (la norma no distingue simple/doble,
//     solo Clase 1-2=3 vs Restaurantes Clase 3=8).
//   Lavadora 3→6 UEH (corresponde a "Lavadero con Máquina Lavadoras" Clase 2-3=6, no al
//     lavadero simple Clase 1=3 — se eliminó el duplicado "Lavarropa" que llevaba un tercer
//     valor distinto, 2, para el mismo artefacto).
const ARTEFACTOS_DEF = [
  { tipo: "Lavamanos", ueh: 1.0, qiL: 0.1 },
  { tipo: "Ducha", ueh: 2.0, qiL: 0.15 },
  { tipo: "Tina", ueh: 3.0, qiL: 0.2 },
  { tipo: "Inodoro cisterna", ueh: 3.0, qiL: 0.1 },
  { tipo: "Inodoro fluxor", ueh: 6.0, qiL: 1.0 },
  { tipo: "Lavaplatos", ueh: 3.0, qiL: 0.2 },
  { tipo: "Lavadora", ueh: 6.0, qiL: 0.2 },
  { tipo: "Urinario", ueh: 3.0, qiL: 0.15 },
];

const DIAMETROS = [13, 19, 25, 32, 40, 50, 63, 75, 100];
const VEL_MAX = 2.0;
const PRES_MIN = 7.0;
const MONO = "'JetBrains Mono', ui-monospace, monospace";

/**
 * Caudal Máximo Probable (QMP), NCh 2485:2000, fórmula oficial:
 *   QMP(L/min) = 1,7391 × UEH^0,6891
 * Verificado 2026-07-17 contra el texto de NCh2485 (coincide con el motor
 * @/lib/engines/sanitary.ts). Reemplaza una tabla escalonada anterior que
 * sobreestimaba el caudal hasta ~76% en el rango de UEH típico de vivienda
 * (ej. UEH=10: tabla daba 0,25 L/s vs 0,142 L/s real — sobredimensionaba
 * diámetros de tubería sin necesidad).
 */
function hunterQmp(ueh: number): number {
  if (ueh <= 0) return 0;
  const qmpLmin = 1.7391 * Math.pow(ueh, 0.6891);
  return qmpLmin / 60; // L/min → L/s
}

function calcVelocidad(qLs: number, dMm: number): number {
  const dM = dMm / 1000;
  const area = (Math.PI * dM * dM) / 4;
  return qLs / 1000 / area;
}

interface Artefacto {
  id: string;
  tipo: string;
  ueh: number;
  qiL: number;
  cantidad: number;
}

let nextId = 1;
const gid = () => `s${nextId++}`;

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

function FlashCell({
  value,
  flash,
  color = "#22D3EE",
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

// ── Memoria RIDAA — Types ─────────────────────────────────────────────────────

interface MetadatosDocumento {
  codigoDocumento: string;
  revision: string;
  fechaEmision: string;
  instalador: string;
  rutInstalador: string;
  claseRegistro: string;
  receptorITO: string;
}

interface ProyectoGeo {
  nombre: string;
  mandante: string;
  direccionCalle: string;
  comuna: string;
  region: string;
  latitud: string;
  longitud: string;
}

interface CapituloSan {
  id: string;
  orden: number;
  titulo: string;
  contenido: string;
}

interface ComputoMetrico {
  id: string;
  item: string;
  descripcion: string;
  unidad: string;
  cantidad: number;
  precioUnitarioCLP: number;
}

interface MemoriaSanitariaState {
  metadatos: MetadatosDocumento;
  proyecto: ProyectoGeo;
  capitulos: CapituloSan[];
  computos: ComputoMetrico[];
}

let _uid = 0;
const uid = () => `sm_${++_uid}`;

const defaultMemoria: MemoriaSanitariaState = {
  metadatos: {
    codigoDocumento: "2140-C-SAN-INF-001",
    revision: "Rev. A",
    fechaEmision: new Date().toISOString().split("T")[0],
    instalador: "Nombre Instalador Sanitario",
    rutInstalador: "",
    claseRegistro: "Clase B (RIDAA)",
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
      id: "cap_1",
      orden: 1,
      titulo: "OBJETIVOS Y ALCANCES",
      contenido:
        "La presente Memoria Explicativa tiene por objetivo definir y justificar los criterios técnicos y normativos utilizados en el diseño de las instalaciones domiciliarias de agua potable y alcantarillado. El alcance comprende la red de agua fría, agua caliente sanitaria (ACS) y alcantarillado interior, desde las acometidas hasta cada punto de uso.",
    },
    {
      id: "cap_2",
      orden: 2,
      titulo: "NORMATIVA APLICABLE",
      contenido:
        "El diseño se rige por el Reglamento de Instalaciones Domiciliarias de Agua Potable y Alcantarillado (RIDAA), Resolución N°2625 de la SISS. El dimensionamiento de tuberías se realiza mediante el método de las Unidades de Equivalencia Hidráulica (UEH) para el Caudal Máximo Probable (QMP), conforme a NCh 2485.",
    },
    {
      id: "cap_3",
      orden: 3,
      titulo: "CRITERIOS DE DISEÑO",
      contenido:
        "Las tuberías de agua fría y caliente son de PVC o PPR para presión de trabajo ≥ 0.7 MPa. El alcantarillado es de PVC serie sanitaria con pendientes mínimas del 1% para tuberías ≥ 100 mm. Velocidad máxima en red interior: 2.0 m/s (NCh 2485 Art. 5.1.1). Presión residual mínima: 7.0 mca (RIDAA Art. 3.3).",
    },
  ],
  computos: [
    {
      id: "cm_1",
      item: "1.1",
      descripcion: "Tubería PVC 20mm Agua Fría (PN16)",
      unidad: "m",
      cantidad: 30,
      precioUnitarioCLP: 3500,
    },
    {
      id: "cm_2",
      item: "1.2",
      descripcion: "Tubería PVC 32mm Alimentador Principal",
      unidad: "m",
      cantidad: 12,
      precioUnitarioCLP: 6000,
    },
    {
      id: "cm_3",
      item: "2.1",
      descripcion: "Tubería PVC 110mm Alcantarillado Interior",
      unidad: "m",
      cantidad: 25,
      precioUnitarioCLP: 9500,
    },
    {
      id: "cm_4",
      item: "2.2",
      descripcion: "Medidor de Agua Potable (MAP) + Instalación",
      unidad: "Gl",
      cantidad: 1,
      precioUnitarioCLP: 65000,
    },
  ],
};

// ── Cálculo Hunter — State ────────────────────────────────────────────────────

interface SanitarioEstado {
  artefactos: Artefacto[];
  presionEntrada: number;
}
const ESTADO_INICIAL_SANITARIO: SanitarioEstado = {
  artefactos: [
    { id: gid(), tipo: "Lavamanos", ueh: 1.0, qiL: 0.1, cantidad: 3 },
    { id: gid(), tipo: "Ducha", ueh: 2.0, qiL: 0.15, cantidad: 2 },
    { id: gid(), tipo: "Inodoro cisterna", ueh: 3.0, qiL: 0.1, cantidad: 2 },
    { id: gid(), tipo: "Lavaplatos", ueh: 3.0, qiL: 0.2, cantidad: 1 },
    { id: gid(), tipo: "Lavadora", ueh: 6.0, qiL: 0.2, cantidad: 1 },
  ],
  presionEntrada: 20,
};

type SanitarioTab = "calculo" | "alcantarillado" | "memoria";

// ── Tramo alcantarillado interior ────────────────────────────────────────────
let _tId = 0;
const tId = () => `t${++_tId}`;

const TRAMOS_DEFAULT: SewerTramo[] = [
  {
    id: tId(),
    nudoOrigen: "A-1",
    nudoDestino: "A-2",
    longitudM: 4.5,
    pendientePercent: 2,
    diametroMm: 110,
    uehAcumuladas: 8,
    cotaTerrenoOrigen: 102.5,
    cotaTerrenoDestino: 102.4,
  },
  {
    id: tId(),
    nudoOrigen: "A-2",
    nudoDestino: "A-3",
    longitudM: 6.0,
    pendientePercent: 1.5,
    diametroMm: 110,
    uehAcumuladas: 18,
    cotaTerrenoOrigen: 102.4,
    cotaTerrenoDestino: 102.3,
  },
  {
    id: tId(),
    nudoOrigen: "A-3",
    nudoDestino: "A-CAS",
    longitudM: 8.0,
    pendientePercent: 1,
    diametroMm: 160,
    uehAcumuladas: 30,
    cotaTerrenoOrigen: 102.3,
    cotaTerrenoDestino: 102.2,
  },
];

export default function SanitarioPage() {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [flashIds, setFlashIds] = useState<Set<string>>(new Set());
  const { requirePro } = useProGate();
  const { exportPdf: exportarPDF, exporting: exportingPDF } =
    useMemoExport("sanitario");

  // ── Persistencia — Firestore via estadoHerramientaService ─────────────────
  const { proyectoId, proyecto } = useProyectoActivo();
  // ── Memoria RIDAA state ───────────────────────────────────────────────────
  const params = useParams();
  const projectIdParam = (params?.id as string) ?? proyectoId;
  const [sanTab, setSanTab] = useState<SanitarioTab>("calculo");
  const [isExporting, setIsExporting] = useState(false);
  // Alcantarillado interior
  const [tramos, setTramos] = useState<SewerTramo[]>(TRAMOS_DEFAULT);
  const tramosAudit = useMemo(() => SewerEngine.auditTramos(tramos), [tramos]);
  const addTramo = () =>
    setTramos((prev) => [
      ...prev,
      {
        id: tId(),
        nudoOrigen: "X-1",
        nudoDestino: "CAS",
        longitudM: 5,
        pendientePercent: 2,
        diametroMm: 110,
        uehAcumuladas: 5,
        cotaTerrenoOrigen: 100,
        cotaTerrenoDestino: 99.9,
      },
    ]);
  const removeTramo = (id: string) =>
    setTramos((prev) => prev.filter((t) => t.id !== id));
  const updateTramo = <K extends keyof SewerTramo>(
    id: string,
    field: K,
    val: SewerTramo[K],
  ) =>
    setTramos((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: val } : t)),
    );
  const { estado: docState, setEstado: setDocState } =
    useEstadoHerramienta<MemoriaSanitariaState>(
      projectIdParam,
      "memoria-sanitario",
      defaultMemoria,
    );

  const indexadoDinamico = useMemo(
    () => [...docState.capitulos].sort((a, b) => a.orden - b.orden),
    [docState.capitulos],
  );
  const calculosFinancieros = useMemo(() => {
    const subtotal = docState.computos.reduce(
      (acc, c) => acc + c.cantidad * c.precioUnitarioCLP,
      0,
    );
    const iva = subtotal * 0.19;
    return { subtotal, iva, total: subtotal + iva };
  }, [docState.computos]);
  const googleMapsUrl = useMemo(
    () =>
      `https://maps.google.com/?q=${docState.proyecto.latitud},${docState.proyecto.longitud}`,
    [docState.proyecto.latitud, docState.proyecto.longitud],
  );

  const updateMeta = (field: keyof MetadatosDocumento, val: string) =>
    setDocState((s) => ({ ...s, metadatos: { ...s.metadatos, [field]: val } }));
  const updateProyecto = (field: keyof ProyectoGeo, val: string) =>
    setDocState((s) => ({ ...s, proyecto: { ...s.proyecto, [field]: val } }));
  const updateCapituloSan = (
    id: string,
    field: keyof CapituloSan,
    val: string | number,
  ) =>
    setDocState((s) => ({
      ...s,
      capitulos: s.capitulos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c,
      ),
    }));
  const addCapituloSan = () => {
    const maxOrden = docState.capitulos.reduce(
      (m, c) => Math.max(m, c.orden),
      0,
    );
    setDocState((s) => ({
      ...s,
      capitulos: [
        ...s.capitulos,
        {
          id: uid(),
          orden: maxOrden + 1,
          titulo: "NUEVO CAPÍTULO",
          contenido: "Ingrese el contenido.",
        },
      ],
    }));
  };
  const deleteCapituloSan = (id: string) =>
    setDocState((s) => ({
      ...s,
      capitulos: s.capitulos.filter((c) => c.id !== id),
    }));
  const updateComputo = (
    id: string,
    field: keyof ComputoMetrico,
    val: string | number,
  ) =>
    setDocState((s) => ({
      ...s,
      computos: s.computos.map((c) =>
        c.id === id ? { ...c, [field]: val } : c,
      ),
    }));
  const addComputo = () =>
    setDocState((s) => ({
      ...s,
      computos: [
        ...s.computos,
        {
          id: uid(),
          item: `${s.computos.length + 1}.1`,
          descripcion: "Nueva partida",
          unidad: "Gl",
          cantidad: 1,
          precioUnitarioCLP: 0,
        },
      ],
    }));
  const deleteComputo = (id: string) =>
    setDocState((s) => ({
      ...s,
      computos: s.computos.filter((c) => c.id !== id),
    }));

  const generatePDF = async () => {
    setIsExporting(true);
    try {
      await exportMemoriaPDF({
        tituloDocumento: "MEMORIA EXPLICATIVA — INST. SANITARIAS",
        normativa: "RIDAA / NCh 2485",
        especialidadBadge: "SANITARIO",
        color: [13, 148, 136],
        codigoDocumento: docState.metadatos.codigoDocumento,
        revision: docState.metadatos.revision,
        fechaEmision: docState.metadatos.fechaEmision,
        calculista: docState.metadatos.instalador,
        rutCalculista: docState.metadatos.rutInstalador,
        registroSEREMI: docState.metadatos.claseRegistro,
        receptorITO: docState.metadatos.receptorITO,
        nombreProyecto: docState.proyecto.nombre,
        mandante: docState.proyecto.mandante,
        direccion: `${docState.proyecto.direccionCalle}, ${docState.proyecto.comuna}, ${docState.proyecto.region}`,
        kpis: [
          {
            label: "Caudal QMP",
            value: `${totales.qmp.toFixed(2)} L/s`,
            sub: "Hunter NCh 2485",
          },
          {
            label: "Total UEH",
            value: `${totales.totalUEH}`,
            sub: "Unidades equiv. hidráulica",
          },
          {
            label: "Diám. Arranque",
            value: `DN ${dArranque}`,
            sub: `v = ${velArranque.toFixed(2)} m/s`,
          },
          {
            label: "Presión Red",
            value: `${presionEntrada} mca`,
            sub: cumplePresion ? "≥ 10 mca ✓" : "< 10 mca ✗",
            ok: cumplePresion,
          },
        ],
        capitulos: indexadoDinamico.map((c) => ({
          orden: c.orden,
          titulo: c.titulo,
          contenido: c.contenido,
        })),
        computos: docState.computos,
        filename: `Memoria_Sanitaria_RIDAA_${docState.metadatos.codigoDocumento}.pdf`,
      });
    } catch (err) {
      console.error(err);
      toast.error("Ocurrió un error en la operación.");
    } finally {
      setIsExporting(false);
    }
  };

  const { estado, setEstado } = useEstadoHerramienta<SanitarioEstado>(
    proyectoId,
    "sanitario",
    ESTADO_INICIAL_SANITARIO,
  );
  const { artefactos, presionEntrada } = estado;

  const setArtefactos = useCallback(
    (fn: Artefacto[] | ((p: Artefacto[]) => Artefacto[])) =>
      setEstado((prev) => ({
        ...prev,
        artefactos: typeof fn === "function" ? fn(prev.artefactos) : fn,
      })),
    [setEstado],
  );
  const setPresionEntrada = useCallback(
    (n: number) => setEstado((prev) => ({ ...prev, presionEntrada: n })),
    [setEstado],
  );

  // ── Totales (INTACTO) ─────────────────────────────────────────────────────
  const totales = useMemo(() => {
    const totalUEH = artefactos.reduce((s, a) => s + a.ueh * a.cantidad, 0);
    const totalQi = artefactos.reduce((s, a) => s + a.qiL * a.cantidad, 0);
    const qmp = hunterQmp(totalUEH);
    return { totalUEH, totalQi, qmp };
  }, [artefactos]);

  // ── Selección de diámetro de arranque (INTACTO) ───────────────────────────
  const dArranque =
    DIAMETROS.find((d) => calcVelocidad(totales.qmp, d) <= VEL_MAX) ?? 25;
  const velArranque = calcVelocidad(totales.qmp, dArranque);
  const cumplePresion = presionEntrada >= PRES_MIN;

  // ── Advertencia fluxor (UEH=6 vs cisterna UEH=3 — error crítico frecuente)
  const tieneFluxor = artefactos.some((a) => a.tipo === "Inodoro fluxor");

  // ── Acciones ─────────────────────────────────────────────────────────────
  const addArtefacto = (tipo: string) => {
    const def =
      ARTEFACTOS_DEF.find((a) => a.tipo === tipo) ?? ARTEFACTOS_DEF[0];
    setArtefactos((prev) => [...prev, { id: gid(), ...def, cantidad: 1 }]);
  };

  /** updateCantidad: actualiza + dispara flash */
  const updateCantidad = (id: string, cantidad: number) => {
    setArtefactos((prev) =>
      prev.map((a) => (a.id === id ? { ...a, cantidad } : a)),
    );
    setFlashIds((prev) => new Set(prev).add(id));
    setTimeout(() => {
      setFlashIds((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }, 420);
  };

  const removeArtefacto = (id: string) =>
    setArtefactos((prev) => prev.filter((a) => a.id !== id));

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
        especialidad: "sanitario",
        normativaAplicable: ["NCh 2485:2006", "RIDDA — DS N°50"],
        descripcionProyecto:
          `Cálculo hidráulico de instalación de agua potable interior por Método Hunter (UEH). ` +
          `Total artefactos: ${artefactos.length}. UEH totales: ${totales.totalUEH.toFixed(1)}. ` +
          `Caudal simultáneo Hunter: ${totales.qmp.toFixed(3)} l/s. Diámetro arranque: DN ${dArranque} mm.`,
        parametrosDiseno: {
          "Método de cálculo": "Hunter (NCh 2485 Tabla 4)",
          "Velocidad máxima": `${VEL_MAX} m/s`,
          "Presión mínima RIDDA": `${PRES_MIN} mca`,
          "Presión de entrada": `${presionEntrada} mca`,
        },
        resultadosCalculo: [
          {
            descripcion: "UEH Totales",
            valor: totales.totalUEH.toFixed(1),
            unidad: "UEH",
            limiteNormativo: "—",
            normativa: "NCh 2485 Tabla 4",
            cumple: true,
          },
          {
            descripcion: "Caudal Simultáneo Hunter (Qmp)",
            valor: totales.qmp.toFixed(3),
            unidad: "l/s",
            limiteNormativo: "—",
            normativa: "NCh 2485 Art. 4.2",
            cumple: true,
          },
          {
            descripcion: `DN arranque — DN ${dArranque}`,
            valor: velArranque.toFixed(3),
            unidad: "m/s",
            limiteNormativo: `≤ ${VEL_MAX} m/s`,
            normativa: "NCh 2485 Art. 5.1.1",
            cumple: velArranque <= VEL_MAX,
          },
          {
            descripcion: "Presión residual en red",
            valor: String(presionEntrada),
            unidad: "mca",
            limiteNormativo: `≥ ${PRES_MIN} mca`,
            normativa: "RIDDA Art. 3.3",
            cumple: cumplePresion,
          },
          ...artefactos.map((a) => ({
            descripcion: `${a.tipo} × ${a.cantidad}`,
            valor: (a.ueh * a.cantidad).toFixed(1),
            unidad: "UEH",
            limiteNormativo: "—",
            normativa: "NCh 2485 Tabla 4",
            cumple: true,
          })),
        ],
        conclusiones: cumplePresion
          ? `La instalación cumple los requisitos normativos. Caudal de diseño: ${totales.qmp.toFixed(3)} l/s. DN arranque: DN ${dArranque} mm · V = ${velArranque.toFixed(2)} m/s. Presión entrada: ${presionEntrada} mca ≥ ${PRES_MIN} mca RIDDA.`
          : `OBSERVACIÓN: Presión de entrada ${presionEntrada} mca insuficiente (mín. ${PRES_MIN} mca RIDDA). Verificar red pública o instalar grupo de presión.`,
      },
      `MemoriaCalculo_Sanitario_${fecha.replace(/\//g, "-")}`,
    );
  }, [
    artefactos,
    totales,
    dArranque,
    velArranque,
    presionEntrada,
    cumplePresion,
  ]);

  // ════════════════════════════════════════════════════════════════════════
  //  RENDER
  // ════════════════════════════════════════════════════════════════════════

  return (
    <EngineeringPageShell
      proyectoId={projectIdParam}
      titulo="Sanitario Agua Potable"
      normativa="NCh 2485 · RIDDA"
      icon={Droplets}
      accent="#0891B2"
      nombreProyecto={proyecto?.nombre}
      tabs={[
        { id: "calculo", label: "⚗️ Cálculo Hunter" },
        { id: "alcantarillado", label: "🚰 Alcantarillado" },
        { id: "memoria", label: "📄 Memoria RIDAA" },
      ]}
      activeTab={sanTab}
      onTabChange={(id) => setSanTab(id as typeof sanTab)}
      actions={
        <div className="flex items-center gap-3">
          {/* Presión entrada */}
          <div className="hidden md:flex items-center gap-2 flex-shrink-0">
            <span
              className="text-[8px] font-black uppercase tracking-widest"
              style={{ color: "var(--text-muted)" }}
            >
              Presión entrada:
            </span>
            <input
              type="number"
              value={presionEntrada}
              min={0}
              max={80}
              onChange={(e) => setPresionEntrada(+e.target.value)}
              className="text-right focus:outline-none"
              style={{
                width: "52px",
                background: "var(--bg-elevated)",
                border: "1px solid var(--border-default)",
                borderRadius: "6px",
                padding: "3px 6px",
                fontFamily: MONO,
                fontSize: "11px",
                color: "var(--text-primary)",
                transition: "border-color 150ms",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#2D6BE4")}
              onBlur={(e) => (e.target.style.borderColor = "#E2E8F0")}
            />
            <span
              className="text-[9px] font-black"
              style={{ color: cumplePresion ? "#16A34A" : "#DC2626" }}
            >
              mca {cumplePresion ? "✓" : "✗"}
            </span>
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
                const fecha = new Date().toLocaleDateString("es-CL");
                exportarPDF(
                  {
                    projectName: "Proyecto",
                    clientName: "Sin especificar",
                    location: { lat: "0", lng: "0", address: "Sin especificar" },
                    date: fecha,
                    bomData: [],
                  },
                  `MemoriaCalculo_Sanitario_${fecha.replace(/\//g, "-")}.pdf`,
                );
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
        {sanTab === "calculo" && (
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
                    label: "Total UEH",
                    value: totales.totalUEH.toFixed(1),
                    sub: `${artefactos.reduce((s, a) => s + a.cantidad, 0)} artefactos instalados`,
                    icon: Activity,
                    accent: "#0891B2",
                    ok: true,
                  },
                  {
                    label: "Q Simultáneo Hunter",
                    value: `${totales.qmp.toFixed(3)} l/s`,
                    sub: `Qi máx: ${totales.totalQi.toFixed(2)} l/s · NCh 2485 Tabla 4`,
                    icon: Droplets,
                    accent: "#16A34A",
                    ok: true,
                  },
                  {
                    label: "DN Arranque",
                    value: `DN ${dArranque} mm`,
                    sub: `V = ${velArranque.toFixed(2)} m/s ≤ ${VEL_MAX} m/s ✓`,
                    icon: Gauge,
                    accent: "#2D6BE4",
                    ok: velArranque <= VEL_MAX,
                  },
                  {
                    label: "Presión Entrada",
                    value: `${presionEntrada} mca`,
                    sub: cumplePresion
                      ? `Cumple RIDDA ≥${PRES_MIN} mca`
                      : `Insuf. mín. ${PRES_MIN} mca`,
                    icon: Shield,
                    accent: cumplePresion ? "#16A34A" : "#DC2626",
                    ok: cumplePresion,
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
                          background: k.ok
                            ? "rgba(22,163,74,0.10)"
                            : "rgba(220,38,38,0.10)",
                          color: k.ok ? "#16A34A" : "#DC2626",
                        }}
                      >
                        {k.ok ? "OK" : "REV"}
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

              {/* ══ WARNINGS ════════════════════════════════════════════════════════ */}
              {!cumplePresion && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 flex items-start gap-3">
                  <AlertTriangle
                    size={13}
                    className="text-red-500 mt-0.5 flex-shrink-0"
                  />
                  <div>
                    <p className="text-[9px] font-black text-red-700 uppercase tracking-wider mb-0.5">
                      Presión insuficiente — RIDDA Art. 3.3
                    </p>
                    <p className="text-[10px] text-red-600">
                      Presión de entrada {presionEntrada} mca &lt; mínimo{" "}
                      {PRES_MIN} mca. Verificar red pública o instalar grupo de
                      presión (equipo de bombeo).
                    </p>
                  </div>
                </div>
              )}

              {tieneFluxor && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3">
                  <AlertTriangle
                    size={13}
                    className="text-amber-500 mt-0.5 flex-shrink-0"
                  />
                  <div>
                    <p className="text-[9px] font-black text-amber-700 uppercase tracking-wider mb-0.5">
                      Inodoro Fluxor detectado — UEH=6 (vs cisterna UEH=3)
                    </p>
                    <p className="text-[10px] text-amber-600">
                      El fluxor requiere presión mínima de 15 mca en el
                      artefacto y duplica las UEH vs cisterna. Confirmar presión
                      disponible en punto de instalación.
                    </p>
                  </div>
                </div>
              )}

              {/* ══ TABLA ARTEFACTOS ════════════════════════════════════════════════ */}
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
                      Artefactos Sanitarios
                    </p>
                    <p
                      className="text-[9px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {artefactos.length} tipo
                      {artefactos.length !== 1 ? "s" : ""} ·{" "}
                      {artefactos.reduce((s, a) => s + a.cantidad, 0)} unidades
                      · {totales.totalUEH.toFixed(1)} UEH total
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          addArtefacto(e.target.value);
                          e.target.value = "";
                        }
                      }}
                      defaultValue=""
                      className="focus:outline-none text-[9px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg cursor-pointer"
                      style={{
                        background: "rgba(8,145,178,0.08)",
                        border: "1px solid rgba(8,145,178,0.25)",
                        color: "#0E7490",
                      }}
                    >
                      <option value="" disabled>
                        + Agregar artefacto
                      </option>
                      {ARTEFACTOS_DEF.map((a) => (
                        <option key={a.tipo} value={a.tipo}>
                          {a.tipo} (UEH={a.ueh})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Tabla */}
                <div style={{ overflowX: "auto" }}>
                  <table
                    className="w-full border-collapse"
                    style={{ minWidth: "560px" }}
                  >
                    {/* Thead oscuro */}
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "#", w: "32px", a: "center" },
                          { h: "Artefacto", w: "auto", a: "left" },
                          { h: "UEH unit.", w: "72px", a: "right" },
                          { h: "qi (l/s)", w: "72px", a: "right" },
                          { h: "Cantidad", w: "72px", a: "right" },
                          { h: "UEH total", w: "80px", a: "right" },
                          { h: "qi tot. (l/s)", w: "84px", a: "right" },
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
                        {artefactos.map((a, i) => {
                          const isFlash = flashIds.has(a.id);
                          const isEven = i % 2 === 0;
                          const esFluxor = a.tipo === "Inodoro fluxor";
                          const rowBase = esFluxor
                            ? "#FFFBEB"
                            : isEven
                              ? "#FAFBFC"
                              : "#FFFFFF";

                          return (
                            <motion.tr
                              key={a.id}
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

                              {/* Tipo artefacto */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid #F1F5F9",
                                  minWidth: "160px",
                                }}
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className="text-[11px] font-semibold"
                                    style={{ color: "var(--text-primary)" }}
                                  >
                                    {a.tipo}
                                  </span>
                                  {esFluxor && (
                                    <span
                                      className="text-[7px] font-black px-1.5 py-0.5 rounded-full"
                                      style={{
                                        background: "#FEF3C7",
                                        color: "#D97706",
                                      }}
                                    >
                                      ⚠ FLUXOR
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* UEH unitaria (fija por norma) */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: MONO,
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    color: "#0891B2",
                                  }}
                                >
                                  {a.ueh.toFixed(1)}
                                </span>
                              </td>

                              {/* qi unitario (fijo por norma) */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: MONO,
                                    fontSize: "11px",
                                    color: "var(--text-muted)",
                                  }}
                                >
                                  {a.qiL.toFixed(2)}
                                </span>
                              </td>

                              {/* Cantidad — spreadsheet input */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <input
                                  type="number"
                                  min={1}
                                  value={a.cantidad}
                                  onChange={(e) =>
                                    updateCantidad(a.id, +e.target.value)
                                  }
                                  style={{ ...cellInput, width: "52px" }}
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

                              {/* UEH total — FLASH */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <FlashCell
                                  value={(a.ueh * a.cantidad).toFixed(1)}
                                  flash={isFlash}
                                  color="#0891B2"
                                  suffix=" UEH"
                                />
                              </td>

                              {/* qi total — FLASH */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid #F1F5F9",
                                }}
                              >
                                <FlashCell
                                  value={(a.qiL * a.cantidad).toFixed(3)}
                                  flash={isFlash}
                                  color="#64748B"
                                  suffix=" l/s"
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
                                  onClick={() => removeArtefacto(a.id)}
                                  style={{
                                    color: "#CBD5E1",
                                    display: "flex",
                                    margin: "0 auto",
                                    padding: "2px",
                                  }}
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

                      {artefactos.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-10 text-center">
                            <Droplets
                              size={22}
                              style={{ color: "#E2E8F0", margin: "0 auto 8px" }}
                            />
                            <p
                              className="text-[11px] font-bold"
                              style={{ color: "var(--text-muted)" }}
                            >
                              Sin artefactos. Selecciona uno en el menú de
                              arriba.
                            </p>
                          </td>
                        </tr>
                      )}

                      {/* Fila totales */}
                      {artefactos.length > 0 && (
                        <tr
                          style={{
                            background: "#0F172A",
                            borderTop: "2px solid #0891B2",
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
                              color: "#0891B2",
                            }}
                          >
                            TOTALES —{" "}
                            {artefactos.reduce((s, a) => s + a.cantidad, 0)}{" "}
                            unidades
                          </td>
                          <td
                            style={{ padding: "5px 8px", textAlign: "right" }}
                          >
                            <span
                              style={{
                                fontFamily: MONO,
                                fontSize: "11px",
                                fontWeight: 900,
                                color: "#0891B2",
                              }}
                            >
                              {totales.totalUEH.toFixed(1)} UEH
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
                                color: "var(--text-secondary)",
                              }}
                            >
                              {totales.totalQi.toFixed(3)} l/s
                            </span>
                          </td>
                          <td />
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ══ TABLA DIÁMETROS (VELOCIDAD) ══════════════════════════════════════ */}
              <div
                className="rounded-xl overflow-hidden border"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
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
                      Selección de Diámetro — Q ={" "}
                      <span style={{ color: "#16A34A", fontFamily: MONO }}>
                        {totales.qmp.toFixed(3)} l/s
                      </span>
                    </p>
                    <p
                      className="text-[9px]"
                      style={{ color: "var(--text-muted)" }}
                    >
                      DN mínimo:{" "}
                      <span
                        style={{
                          color: "var(--primary)",
                          fontWeight: 900,
                          fontFamily: MONO,
                        }}
                      >
                        DN {dArranque} mm
                      </span>{" "}
                      · V = {velArranque.toFixed(2)} m/s ≤ {VEL_MAX} m/s
                    </p>
                  </div>
                  <span
                    className="text-[8px] font-black uppercase tracking-widest px-2 py-1 rounded-lg"
                    style={{
                      background: "var(--bg-elevated)",
                      color: "var(--primary)",
                    }}
                  >
                    V = Q / A · A = π·d²/4
                  </span>
                </div>

                <div style={{ overflowX: "auto" }}>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "DN (mm)", a: "left" },
                          { h: "Área (cm²)", a: "right" },
                          { h: "Velocidad m/s", a: "right" },
                          { h: "≤ 2.0 m/s", a: "center" },
                        ].map(({ h, a }) => (
                          <th
                            key={h}
                            style={{
                              padding: "5px 12px",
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
                      {DIAMETROS.map((d, i) => {
                        const vel = calcVelocidad(totales.qmp, d);
                        const ok = vel <= VEL_MAX;
                        const isSel = ok && d === dArranque;
                        const area = (Math.PI * (d / 10) * (d / 10)) / 4;
                        const rowBase = isSel
                          ? "#EFF6FF"
                          : i % 2 === 0
                            ? "#FAFBFC"
                            : "#FFFFFF";

                        return (
                          <tr
                            key={d}
                            style={{
                              borderBottom: "1px solid var(--border-subtle)",
                              background: rowBase,
                              outline: isSel ? "2px solid #2D6BE4" : "none",
                              outlineOffset: "-1px",
                            }}
                            onMouseEnter={(e) =>
                              !isSel &&
                              (e.currentTarget.style.background = "#EEF4FF")
                            }
                            onMouseLeave={(e) =>
                              !isSel &&
                              (e.currentTarget.style.background = rowBase)
                            }
                          >
                            <td style={{ padding: "5px 12px" }}>
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "10px",
                                  fontWeight: 900,
                                  padding: "2px 8px",
                                  borderRadius: "4px",
                                  background: isSel
                                    ? "#DBEAFE"
                                    : ok
                                      ? "#DCFCE7"
                                      : "#F8FAFC",
                                  color: isSel
                                    ? "#1D4ED8"
                                    : ok
                                      ? "#16A34A"
                                      : "#94A3B8",
                                }}
                              >
                                DN {d}
                                {isSel ? " ← MÍNIMO" : ""}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                textAlign: "right",
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "10px",
                                  color: "var(--text-secondary)",
                                }}
                              >
                                {area.toFixed(2)} cm²
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                textAlign: "right",
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: MONO,
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: ok ? "#16A34A" : "#DC2626",
                                }}
                              >
                                {vel.toFixed(3)}
                              </span>
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                textAlign: "center",
                              }}
                            >
                              {ok ? (
                                <span
                                  className="flex items-center justify-center gap-1 text-[8px] font-black"
                                  style={{ color: "#16A34A" }}
                                >
                                  <CheckCircle2 size={10} /> Cumple
                                </span>
                              ) : (
                                <span
                                  className="flex items-center justify-center gap-1 text-[8px] font-black"
                                  style={{ color: "#DC2626" }}
                                >
                                  <AlertTriangle size={10} /> Excede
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
                style={{ background: "#F0FDFF", borderColor: "#A5F3FC" }}
              >
                <div className="flex items-start gap-3">
                  <Info
                    size={13}
                    style={{ color: "#0891B2", flexShrink: 0, marginTop: 1 }}
                  />
                  <div>
                    <p
                      className="text-[9px] font-black uppercase tracking-wider mb-2"
                      style={{ color: "#0E7490" }}
                    >
                      NCh 2485:2006 + RIDDA DS N°50 — Criterios normativos
                      aplicados
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-0.5">
                      {[
                        "Método Hunter: Q simultáneo por UEH — NCh 2485 Tabla 4",
                        "Velocidad máxima en red interior: 2.0 m/s — NCh 2485 Art. 5.1.1",
                        "Presión residual mínima en artefacto: 7.0 mca — RIDDA Art. 3.3",
                        "Tubería cobre tipo L recomendada para agua potable interior",
                        "UEH inodoro cisterna=3 · fluxor=6 (factor 2× — crítico para diseño)",
                        "Qi máx. = Σ (qi × cant.) · Qmp = Hunter(UEH_total)",
                      ].map((txt) => (
                        <p
                          key={txt}
                          className="text-[9px] font-medium flex items-start gap-1.5"
                          style={{ color: "#164E63" }}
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
                    <TrendingUp size={13} style={{ color: "#0891B2" }} />
                    <span
                      className="text-[10px] font-black uppercase tracking-widest"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Resumen de Demanda · NCh 2485 / RIDDA
                    </span>
                  </div>
                  <span
                    className="text-[9px] font-bold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Método Hunter · V.máx {VEL_MAX} m/s · P.mín {PRES_MIN} mca
                  </span>
                </div>

                {/* Tabla oscura de cierre */}
                <table className="w-full" style={{ background: "#1A2540" }}>
                  <tbody>
                    {[
                      {
                        label: "Total UEH (artefactos)",
                        val: `${totales.totalUEH.toFixed(1)} UEH`,
                        sub: `${artefactos.reduce((s, a) => s + a.cantidad, 0)} unidades · ${artefactos.length} tipos`,
                        color: "#E2E8F0",
                      },
                      {
                        label: "Qi máximo instalado",
                        val: `${totales.totalQi.toFixed(3)} l/s`,
                        sub: "Caudal instantáneo máximo sin simultaneidad",
                        color: "var(--text-muted)",
                      },
                      {
                        label: "Q Simultáneo Hunter (Qmp)",
                        val: `${totales.qmp.toFixed(3)} l/s`,
                        sub: "Caudal de diseño — NCh 2485 Tabla 4",
                        color: "#0891B2",
                      },
                      {
                        label: "DN Arranque seleccionado",
                        val: `DN ${dArranque} mm`,
                        sub: `V = ${velArranque.toFixed(3)} m/s ≤ ${VEL_MAX} m/s`,
                        color: "var(--primary)",
                      },
                      {
                        label: "Presión de entrada",
                        val: `${presionEntrada} mca`,
                        sub: `RIDDA mínimo ${PRES_MIN} mca`,
                        color: cumplePresion ? "#94A3B8" : "#FCA5A5",
                      },
                      {
                        label: "Inodoro fluxor",
                        val: tieneFluxor ? "Presente" : "No",
                        sub: tieneFluxor
                          ? "Requiere presión ≥15 mca en artefacto"
                          : "Solo cisternas — OK",
                        color: tieneFluxor ? "#FCD34D" : "#94A3B8",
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

                {/* Bottom-line: Q Hunter + DN + Velocidad */}
                <div
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-5"
                  style={{
                    background:
                      "linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)",
                  }}
                >
                  {/* Izquierda */}
                  <div>
                    <p
                      className="text-[9px] font-black uppercase tracking-widest mb-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      CAUDAL DE DISEÑO — HUNTER
                    </p>
                    <p
                      className="text-[9px] font-semibold"
                      style={{ color: "#374151" }}
                    >
                      NCh 2485 Tabla 4 · Agua Potable Interior
                    </p>
                  </div>

                  {/* Centro: DN + velocidad */}
                  <div className="flex items-center gap-6">
                    <div className="text-center">
                      <p
                        className="text-[8px] font-black uppercase tracking-widest mb-1"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        DN Arranque
                      </p>
                      <p
                        className="font-black leading-none"
                        style={{
                          fontFamily: MONO,
                          fontSize: "clamp(16px, 2vw, 22px)",
                          color: "var(--primary)",
                          textShadow: "0 0 16px rgba(45,107,228,0.25)",
                        }}
                      >
                        DN {dArranque} mm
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
                        Velocidad
                      </p>
                      <p
                        className="font-black leading-none"
                        style={{
                          fontFamily: MONO,
                          fontSize: "clamp(16px, 2vw, 22px)",
                          color: velArranque <= VEL_MAX ? "#EAB308" : "#DC2626",
                          textShadow: `0 0 16px ${velArranque <= VEL_MAX ? "rgba(234,179,8,0.25)" : "rgba(220,38,38,0.25)"}`,
                        }}
                      >
                        {velArranque.toFixed(2)} m/s
                      </p>
                    </div>
                  </div>

                  {/* Derecha: Qmp grande */}
                  <div className="text-right">
                    <p
                      className="text-[9px] font-black uppercase tracking-widest mb-0.5"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Qmp HUNTER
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
                      {totales.qmp.toFixed(3)} l/s
                    </p>
                    <p
                      className="text-[9px] mt-1"
                      style={{
                        color: "var(--text-secondary)",
                        fontFamily: MONO,
                      }}
                    >
                      UEH: {totales.totalUEH.toFixed(1)} · P: {presionEntrada}{" "}
                      mca {cumplePresion ? "✓" : "✗"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            {/* fin px-4 */}
          </motion.div>
        )}

        {/* ═══════════ TAB: MEMORIA RIDAA ═══════════════════════════════ */}
        {sanTab === "memoria" && (
          <motion.div
            key="memoria"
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
                    <Droplets size={20} className="text-teal-500" /> Editor
                    Memoria Sanitaria
                  </h2>
                  <p
                    className="text-[10px] font-bold uppercase tracking-widest mt-1"
                    style={{ color: "var(--text-muted)" }}
                  >
                    Especificaciones Técnicas RIDAA / NCh 1200
                  </p>
                </div>
                <div className="space-y-10">
                  <section className="space-y-4">
                    <h3
                      className="text-xs font-black uppercase tracking-widest border-b pb-2"
                      style={{
                        color: "#0D9488",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      1. Metadatos del Documento
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      {(
                        [
                          {
                            field:
                              "codigoDocumento" as keyof MetadatosDocumento,
                            label: "Código Interno",
                          },
                          {
                            field: "revision" as keyof MetadatosDocumento,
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
                            value={docState.metadatos[field]}
                            onChange={(e) => updateMeta(field, e.target.value)}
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
                          value={docState.metadatos.fechaEmision}
                          onChange={(e) =>
                            updateMeta("fechaEmision", e.target.value)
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
                          Clase Registro
                        </label>
                        <input
                          type="text"
                          value={docState.metadatos.claseRegistro}
                          onChange={(e) =>
                            updateMeta("claseRegistro", e.target.value)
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
                          Instalador Sanitario (Firma)
                        </label>
                        <input
                          type="text"
                          value={docState.metadatos.instalador}
                          onChange={(e) =>
                            updateMeta("instalador", e.target.value)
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
                          value={docState.metadatos.rutInstalador}
                          onChange={(e) =>
                            updateMeta("rutInstalador", e.target.value)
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
                          value={docState.metadatos.receptorITO}
                          onChange={(e) =>
                            updateMeta("receptorITO", e.target.value)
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
                        color: "#0D9488",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <MapPin size={14} /> 2. Identificación y Georeferenciación
                    </h3>
                    <div className="space-y-3">
                      {(
                        [
                          {
                            field: "nombre" as keyof ProyectoGeo,
                            label: "Nombre del Proyecto",
                          },
                          {
                            field: "mandante" as keyof ProyectoGeo,
                            label: "Mandante / Propietario",
                          },
                          {
                            field: "direccionCalle" as keyof ProyectoGeo,
                            label: "Dirección del Inmueble",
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
                            value={docState.proyecto[field]}
                            onChange={(e) =>
                              updateProyecto(field, e.target.value)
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
                            value={docState.proyecto.latitud}
                            onChange={(e) =>
                              updateProyecto("latitud", e.target.value)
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
                            value={docState.proyecto.longitud}
                            onChange={(e) =>
                              updateProyecto("longitud", e.target.value)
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
                      <div
                        className="p-4 rounded-xl border"
                        style={{
                          background: "var(--bg-elevated)",
                          borderColor: "var(--border-default)",
                        }}
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <Navigation
                            size={12}
                            className="animate-pulse text-green-400"
                          />
                          <span className="text-[9px] font-black uppercase tracking-widest text-green-400">
                            GPS Vinculado
                          </span>
                        </div>
                        <a
                          href={googleMapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] font-mono text-blue-400 hover:text-blue-300 underline break-all"
                        >
                          {googleMapsUrl}
                        </a>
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
                        style={{ color: "#0D9488" }}
                      >
                        <BookOpen size={14} /> 3. Estructura Narrativa
                      </h3>
                      <button
                        onClick={addCapituloSan}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all"
                        style={{ background: "#0D9488", color: "#fff" }}
                      >
                        <Plus size={11} /> Capítulo
                      </button>
                    </div>
                    <div className="space-y-4">
                      {indexadoDinamico.map((cap, idx) => (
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
                              onClick={() => deleteCapituloSan(cap.id)}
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
                              updateCapituloSan(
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
                              updateCapituloSan(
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
                        style={{ color: "#0D9488" }}
                      >
                        <Calculator size={14} /> 4. Cómputos Métricos
                      </h3>
                      <button
                        onClick={addComputo}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest hover:scale-105 active:scale-95 transition-all"
                        style={{ background: "#0D9488", color: "#fff" }}
                      >
                        <Plus size={11} /> Partida
                      </button>
                    </div>
                    <div className="space-y-3">
                      {docState.computos.map((c) => (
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
                                updateComputo(c.id, "item", e.target.value)
                              }
                              className="w-16 rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                              placeholder="Ítem"
                            />
                            <input
                              type="text"
                              value={c.descripcion}
                              onChange={(e) =>
                                updateComputo(
                                  c.id,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              className="flex-1 rounded px-2 py-1.5 text-xs font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                              placeholder="Descripción"
                            />
                            <button
                              onClick={() => deleteComputo(c.id)}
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
                                updateComputo(c.id, "unidad", e.target.value)
                              }
                              className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                              placeholder="Unidad"
                            />
                            <input
                              type="number"
                              value={c.cantidad}
                              onChange={(e) =>
                                updateComputo(
                                  c.id,
                                  "cantidad",
                                  Number(e.target.value),
                                )
                              }
                              className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                              placeholder="Cant."
                            />
                            <input
                              type="number"
                              value={c.precioUnitarioCLP}
                              onChange={(e) =>
                                updateComputo(
                                  c.id,
                                  "precioUnitarioCLP",
                                  Number(e.target.value),
                                )
                              }
                              className="rounded px-2 py-1.5 text-xs font-mono font-bold outline-none"
                              style={{
                                background: "var(--bg-surface)",
                                border: "1px solid var(--border-subtle)",
                                color: "var(--text-primary)",
                              }}
                              placeholder="P. Unit. $"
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
                  <div className="flex items-start justify-between border-b-2 border-teal-500 pb-4 mb-10">
                    <div className="space-y-1 font-mono text-[10px] font-bold text-[var(--text-secondary)]">
                      <p>CÓDIGO: {docState.metadatos.codigoDocumento}</p>
                      <p>REV: {docState.metadatos.revision}</p>
                    </div>
                    <div className="text-center">
                      <h1 className="text-sm font-black uppercase tracking-widest text-[var(--text-primary)]">
                        MEMORIA EXPLICATIVA — SANITARIO RIDAA
                      </h1>
                      <p className="text-[9px] font-bold text-teal-500 uppercase tracking-widest mt-1">
                        NCh 1200 / SISS
                      </p>
                    </div>
                    <div className="space-y-1 font-mono text-[10px] font-bold text-[var(--text-secondary)] text-right">
                      <p>FECHA: {docState.metadatos.fechaEmision}</p>
                      <p>PÁGINA: 1 / N</p>
                    </div>
                  </div>

                  <div className="space-y-10">
                    <section>
                      <h2 className="text-xs font-black uppercase bg-teal-50 border-l-4 border-teal-500 p-2 mb-4 text-[var(--text-primary)]">
                        A. ANTECEDENTES DEL PROYECTO
                      </h2>
                      <div className="font-mono text-xs text-[var(--text-primary)] space-y-2 pl-2">
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Obra:
                          </span>{" "}
                          {docState.proyecto.nombre}
                        </p>
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Mandante:
                          </span>{" "}
                          {docState.proyecto.mandante}
                        </p>
                        <p>
                          <span className="text-[var(--text-muted)]">
                            Dirección:
                          </span>{" "}
                          {docState.proyecto.direccionCalle},{" "}
                          {docState.proyecto.comuna}, {docState.proyecto.region}
                        </p>
                        <p className="font-bold text-teal-600">
                          GPS: Lat {docState.proyecto.latitud}, Lng{" "}
                          {docState.proyecto.longitud}
                        </p>
                      </div>
                    </section>

                    <section>
                      <h2 className="text-xs font-black uppercase bg-teal-50 border-l-4 border-teal-500 p-2 mb-4 text-[var(--text-primary)]">
                        B. ÍNDICE
                      </h2>
                      <div className="font-mono text-xs text-[var(--text-primary)] space-y-2 pl-2">
                        {indexadoDinamico.map((cap) => (
                          <p key={"idx_" + cap.id}>
                            {cap.orden}. {cap.titulo}
                          </p>
                        ))}
                      </div>
                    </section>

                    <div className="space-y-8">
                      {indexadoDinamico.map((cap) => (
                        <section
                          key={"content_" + cap.id}
                          className="space-y-3"
                        >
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
                      <h2 className="text-xs font-black uppercase bg-teal-50 border-l-4 border-teal-500 p-2 mb-4 text-[var(--text-primary)]">
                        D. CÓMPUTOS MÉTRICOS
                      </h2>
                      <table className="w-full text-left border-collapse font-mono text-[10px]">
                        <thead>
                          <tr className="border-b-2 border-[var(--border-default)] text-[var(--text-primary)]">
                            <th className="py-2 pr-2">Ítem</th>
                            <th className="py-2 px-2">Descripción</th>
                            <th className="py-2 px-2 text-center">Unidad</th>
                            <th className="py-2 px-2 text-right">Cant.</th>
                            <th className="py-2 px-2 text-right">
                              P. Unit. ($)
                            </th>
                            <th className="py-2 pl-2 text-right font-black">
                              Total ($)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-[var(--text-primary)]">
                          {docState.computos.map((c) => (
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
                              $
                              {calculosFinancieros.subtotal.toLocaleString(
                                "es-CL",
                              )}
                            </span>
                          </div>
                          <div className="flex justify-between text-[var(--text-secondary)]">
                            <span>IVA (19%):</span>
                            <span>
                              ${calculosFinancieros.iva.toLocaleString("es-CL")}
                            </span>
                          </div>
                          <div className="flex justify-between font-black border-t pt-2 text-teal-600">
                            <span>TOTAL:</span>
                            <span>
                              $
                              {calculosFinancieros.total.toLocaleString(
                                "es-CL",
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    </section>

                    <section className="pt-20 pb-10 grid grid-cols-2 gap-10">
                      <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[var(--text-primary)]">
                          {docState.metadatos.instalador.toUpperCase()}
                        </p>
                        <p>RUT: {docState.metadatos.rutInstalador}</p>
                        <p>Registro: {docState.metadatos.claseRegistro}</p>
                        <p className="font-black text-[var(--text-primary)] pt-2 uppercase">
                          Instalador Sanitario (RIDAA)
                        </p>
                      </div>
                      <div className="border-t border-[var(--border-default)] pt-4 text-center space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                        <p className="font-bold text-[var(--text-primary)]">
                          {docState.metadatos.receptorITO.toUpperCase()}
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

        {sanTab === "alcantarillado" && (
          <motion.div
            key="alcantarillado"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div style={{ padding: "20px 24px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: 12,
                  marginBottom: 20,
                }}
              >
                {[
                  {
                    label: "Tramos",
                    value: tramos.length,
                    color: "#0891B2",
                    sub: "colectores interior",
                  },
                  {
                    label: "UEH máx.",
                    value: Math.max(0, ...tramos.map((t) => t.uehAcumuladas)),
                    color: "#D97706",
                    sub: "tramo más cargado",
                  },
                  {
                    label: "Tramos OK",
                    value: tramosAudit.filter((r) => r.isValid).length,
                    color: "#22C55E",
                    sub: `de ${tramos.length} totales`,
                  },
                  {
                    label: "Alertas",
                    value: tramosAudit.reduce(
                      (s, r) => s + r.warnings.length,
                      0,
                    ),
                    color: "#EF4444",
                    sub: "RIDAA / NCh 2702",
                  },
                ].map((k) => (
                  <div
                    key={k.label}
                    style={{
                      background: "var(--bg-surface)",
                      border: "1px solid var(--border-default)",
                      borderRadius: 10,
                      padding: "14px 18px",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--text-muted)",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        marginBottom: 6,
                      }}
                    >
                      {k.label}
                    </div>
                    <div
                      style={{
                        fontSize: "26px",
                        fontWeight: 800,
                        color: k.color,
                        fontFamily: MONO,
                        lineHeight: 1,
                      }}
                    >
                      {k.value}
                    </div>
                    <div
                      style={{
                        fontSize: "10px",
                        color: "var(--text-muted)",
                        marginTop: 4,
                      }}
                    >
                      {k.sub}
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  overflow: "hidden",
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    padding: "14px 18px",
                    borderBottom: "1px solid var(--border-default)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div style={{ fontSize: "12px", fontWeight: 700 }}>
                    Red de Alcantarillado Interior — RIDAA / NCh 2702
                  </div>
                  <button
                    onClick={addTramo}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "6px 14px",
                      borderRadius: 6,
                      fontSize: "11px",
                      fontWeight: 700,
                      cursor: "pointer",
                      background: "#0891B2",
                      color: "#fff",
                      border: "none",
                    }}
                  >
                    + Tramo
                  </button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: "11px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "var(--bg-elevated)" }}>
                        {[
                          "Origen",
                          "Destino",
                          "L (m)",
                          "Pend.%",
                          "DN mm",
                          "UEH",
                          "Cap. RIDAA",
                          "V Manning",
                          "Estado",
                          "",
                        ].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "8px 10px",
                              textAlign: "left",
                              fontSize: "9px",
                              fontWeight: 700,
                              color: "var(--text-muted)",
                              textTransform: "uppercase",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tramosAudit.map((r) => (
                        <tr
                          key={r.tramo.id}
                          style={{
                            borderBottom: "1px solid var(--border-subtle)",
                            background: !r.isValid
                              ? "#EF444408"
                              : "transparent",
                          }}
                        >
                          <td style={{ padding: "6px 10px" }}>
                            <input
                              value={r.tramo.nudoOrigen}
                              onChange={(e) =>
                                updateTramo(
                                  r.tramo.id,
                                  "nudoOrigen",
                                  e.target.value,
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: "11px",
                                fontFamily: MONO,
                                color: "var(--text-primary)",
                                width: 52,
                              }}
                            />
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <input
                              value={r.tramo.nudoDestino}
                              onChange={(e) =>
                                updateTramo(
                                  r.tramo.id,
                                  "nudoDestino",
                                  e.target.value,
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: "11px",
                                fontFamily: MONO,
                                color: "var(--text-primary)",
                                width: 52,
                              }}
                            />
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <input
                              type="number"
                              value={r.tramo.longitudM}
                              min={0.5}
                              step={0.5}
                              onChange={(e) =>
                                updateTramo(
                                  r.tramo.id,
                                  "longitudM",
                                  Number(e.target.value),
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: "11px",
                                fontFamily: MONO,
                                color: "var(--text-primary)",
                                width: 50,
                                textAlign: "right",
                              }}
                            />
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <input
                              type="number"
                              value={r.tramo.pendientePercent}
                              min={0.5}
                              step={0.5}
                              max={15}
                              onChange={(e) =>
                                updateTramo(
                                  r.tramo.id,
                                  "pendientePercent",
                                  Number(e.target.value),
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border:
                                  r.tramo.pendientePercent < 1
                                    ? "1px solid #EF4444"
                                    : "1px solid var(--border-default)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: "11px",
                                fontFamily: MONO,
                                color:
                                  r.tramo.pendientePercent < 1
                                    ? "#EF4444"
                                    : "var(--text-primary)",
                                width: 50,
                                textAlign: "right",
                              }}
                            />
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <select
                              value={r.tramo.diametroMm}
                              onChange={(e) =>
                                updateTramo(
                                  r.tramo.id,
                                  "diametroMm",
                                  Number(e.target.value),
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border: "1px solid var(--border-default)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: "11px",
                                fontFamily: MONO,
                                color: "var(--text-primary)",
                                cursor: "pointer",
                              }}
                            >
                              {[75, 110, 160, 200, 250].map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <input
                              type="number"
                              value={r.tramo.uehAcumuladas}
                              min={1}
                              step={1}
                              onChange={(e) =>
                                updateTramo(
                                  r.tramo.id,
                                  "uehAcumuladas",
                                  Number(e.target.value),
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                border: !r.isCapacitySufficient
                                  ? "1px solid #EF4444"
                                  : "1px solid var(--border-default)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: "11px",
                                fontFamily: MONO,
                                color: !r.isCapacitySufficient
                                  ? "#EF4444"
                                  : "var(--text-primary)",
                                width: 50,
                                textAlign: "right",
                              }}
                            />
                          </td>
                          <td
                            style={{
                              padding: "6px 10px",
                              fontFamily: MONO,
                              fontWeight: 700,
                              fontSize: "11px",
                              color: r.isCapacitySufficient
                                ? "#22C55E"
                                : "#EF4444",
                            }}
                          >
                            {r.capacidadUEH > 0 ? r.capacidadUEH : "—"}
                          </td>
                          <td
                            style={{
                              padding: "6px 10px",
                              fontFamily: MONO,
                              fontSize: "11px",
                              color:
                                r.velocidadEstimada < 0.6
                                  ? "#F97316"
                                  : r.velocidadEstimada > 3.0
                                    ? "#EF4444"
                                    : "#22C55E",
                            }}
                          >
                            {r.velocidadEstimada.toFixed(2)} m/s
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <span
                              style={{
                                fontSize: "10px",
                                fontWeight: 700,
                                padding: "2px 8px",
                                borderRadius: 4,
                                background: r.isValid
                                  ? "#22C55E22"
                                  : "#EF444422",
                                color: r.isValid ? "#22C55E" : "#EF4444",
                              }}
                            >
                              {r.isValid ? "✓ OK" : `✗ ${r.warnings.length}`}
                            </span>
                          </td>
                          <td style={{ padding: "6px 10px" }}>
                            <button
                              onClick={() => removeTramo(r.tramo.id)}
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                color: "#EF4444",
                                fontSize: "16px",
                                lineHeight: 1,
                              }}
                            >
                              ×
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {tramosAudit.some((r) => r.warnings.length > 0) && (
                <div
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid #EF444433",
                    borderRadius: 12,
                    padding: "16px 20px",
                    marginBottom: 16,
                  }}
                >
                  <div
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#EF4444",
                      marginBottom: 10,
                    }}
                  >
                    Alertas RIDAA / NCh 2702
                  </div>
                  {tramosAudit
                    .filter((r) => r.warnings.length > 0)
                    .map((r) => (
                      <div key={r.tramo.id} style={{ marginBottom: 8 }}>
                        <div
                          style={{
                            fontSize: "10px",
                            fontWeight: 700,
                            color: "var(--text-muted)",
                            marginBottom: 4,
                          }}
                        >
                          {r.tramo.nudoOrigen} → {r.tramo.nudoDestino} (Ø
                          {r.tramo.diametroMm}mm):
                        </div>
                        {r.warnings.map((w, wi) => (
                          <div
                            key={wi}
                            style={{
                              fontSize: "10.5px",
                              color: "#F97316",
                              paddingLeft: 12,
                              paddingBottom: 2,
                            }}
                          >
                            • {w}
                          </div>
                        ))}
                      </div>
                    ))}
                </div>
              )}

              <div
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 12,
                  padding: "16px 20px",
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    marginBottom: 12,
                  }}
                >
                  RIDAA Anexo N°5 — Capacidad UEH
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "11px",
                  }}
                >
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {[
                        "DN (mm)",
                        "Pend. 1%",
                        "Pend. 2%",
                        "Pend. 3%",
                        "Pend. 4%",
                      ].map((h) => (
                        <th
                          key={h}
                          style={{
                            padding: "7px 14px",
                            textAlign: "left",
                            fontSize: "9px",
                            fontWeight: 700,
                            color: "var(--text-muted)",
                            textTransform: "uppercase",
                          }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { dn: 75, p: [8, 12, 15, 18] },
                      { dn: 110, p: [24, 34, 42, 50] },
                      { dn: 160, p: [68, 95, 116, 135] },
                      { dn: 200, p: [140, 195, 240, 275] },
                      { dn: 250, p: [260, 370, 450, 520] },
                    ].map((row) => (
                      <tr
                        key={row.dn}
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        <td
                          style={{
                            padding: "6px 14px",
                            fontWeight: 700,
                            fontFamily: MONO,
                          }}
                        >
                          {row.dn}
                        </td>
                        {row.p.map((v, i) => (
                          <td
                            key={i}
                            style={{
                              padding: "6px 14px",
                              fontFamily: MONO,
                              color: "var(--text-secondary)",
                            }}
                          >
                            {v}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div
                  style={{
                    fontSize: "10px",
                    color: "var(--text-muted)",
                    marginTop: 10,
                  }}
                >
                  RIDAA Res. N°2625 SISS — Anexo N°5. V autolimpieza ≥ 0.6 m/s ·
                  V máx ≤ 3.0 m/s (Manning n=0.009 PVC)
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {sanTab === "calculo" && (
        <MemoriaPreview
          isOpen={previewOpen}
          onClose={() => setPreviewOpen(false)}
          especialidad="Sanitaria"
          normativa="NCh 2485:2006 / RIDDA DS N°50"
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
              contenido:
                "Cálculo hidráulico de instalación de agua potable interior por Método Hunter. Dimensionamiento según NCh 2485:2006 y RIDDA DS N°50.",
            },
            {
              titulo: "2. Normativa Aplicada",
              contenido: `NCh 2485:2006 — Instalaciones domiciliarias de agua potable. RIDDA Art. 3.3 — presión residual mínima ${PRES_MIN} mca. Velocidad máxima en red interior: ${VEL_MAX} m/s.`,
            },
            {
              titulo: "3. Artefactos Sanitarios",
              contenido:
                artefactos
                  .map(
                    (a) =>
                      `${a.tipo} × ${a.cantidad} = ${(a.ueh * a.cantidad).toFixed(1)} UEH`,
                  )
                  .join("\n") + `\nTOTAL: ${totales.totalUEH.toFixed(1)} UEH`,
            },
            {
              titulo: "4. Caudal de Diseño Hunter",
              contenido: `UEH totales: ${totales.totalUEH.toFixed(1)} | Qmp: ${totales.qmp.toFixed(3)} l/s | DN ${dArranque}mm | V = ${velArranque.toFixed(3)} m/s`,
            },
            {
              titulo: "5. Verificación de Presión",
              contenido: `Presión entrada: ${presionEntrada} mca | Mínimo RIDDA: ${PRES_MIN} mca | ${cumplePresion ? "CUMPLE" : "INSUFICIENTE"}`,
            },
          ]}
        />
      )}
    </EngineeringPageShell>
  );
}
