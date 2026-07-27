"use client";
import { toast } from "sonner";

/**
 * INSTALACIÓN ELÉCTRICA — Planilla de Cálculo Profesional
 * Normativa: RIC N°3, RIC N°4, NCh Elec. 4/2003, DS 594 MINSAL
 *
 * Módulos:
 *  1. Tablero Eléctrico   — dimensionamiento multi-circuito, auditoría RIC completa
 *  2. Conductor Simple    — sección mínima, disjuntor, ducto, ΔV para un circuito
 *  3. Caída de Tensión    — verificación ΔV% con tabla comparativa de secciones
 *  4. Iluminación         — método de lúmenes, DS 594 MINSAL
 */

import React, {
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
} from "react";
import { useParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { sanitizeString, sanitizeNumber } from "@/lib/security/sanitize";
import {
  ChevronLeft,
  Zap,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronUp,
  FileDown,
  LayoutGrid,
  Cable,
  Plug,
  TrendingDown,
  Lightbulb,
  ShieldCheck,
  Workflow,
  FileText,
} from "lucide-react";
import {
  CalcLayout,
  CalcSection,
  CalcInputGrid,
  CalcField,
  CalcResultPanel,
  CalcResultRow,
  CalcKpiCard,
  CalcComplianceBanner,
  CalcTableWrapper,
  CalcWarning,
  inputCls as calcInputCls,
  selectCls as calcSelectCls,
} from "@/components/engineering/CalcLayout";
import {
  ElectricalEngine,
  RICCircuitInput,
  RICType,
  AlimentadorInput,
  BPCInput,
  BPCConductor,
  TipoEdificio,
} from "@/lib/engines/electric";
import { EngineeringPageShell } from "@/components/engineering/EngineeringPageShell";
import { CONDUCTORES_RIC_4 } from "@/lib/data/electricData";

const AISLACIONES = ["THHN", "THW", "EVA", "RZ1-K", "H07Z1-K", "NYA"];
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";
import type { ElectricalMemoPayload } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";

// ── Constantes ───────────────────────────────────────────────────────────────
const RHO_COPPER = 0.021; // Ω·mm²/m — cobre
const SECCIONES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
const TIPOS_RIC: RICType[] = [
  "ALUMBRADO",
  "ENCHUFES",
  "FUERZA",
  "IRVE",
  "INDUSTRIAL",
  "EMERGENCIA",
];
const MONO = "'JetBrains Mono', ui-monospace, monospace";

const RECINTOS_LUX = [
  { tipo: "Oficinas / Salas trabajo", luxMin: 500, norma: "DS 594 MINSAL" },
  { tipo: "Salas de reuniones", luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Aulas / Salas de clases", luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Recepción / Lobby", luxMin: 200, norma: "DS 594 MINSAL" },
  { tipo: "Pasillos / Circulaciones", luxMin: 100, norma: "DS 594 MINSAL" },
  { tipo: "Bodega / Almacenamiento", luxMin: 150, norma: "DS 594 MINSAL" },
  { tipo: "Taller / Maestranza", luxMin: 300, norma: "DS 594 MINSAL" },
  { tipo: "Baños / Vestuarios", luxMin: 150, norma: "DS 594 MINSAL" },
  { tipo: "Sala de máquinas", luxMin: 200, norma: "DS 594 MINSAL" },
  { tipo: "Estacionamiento cubierto", luxMin: 75, norma: "DS 594 MINSAL" },
];

// ── Tipos ────────────────────────────────────────────────────────────────────
type TabActiva =
  | "tablero"
  | "conductor"
  | "caida"
  | "iluminacion"
  | "alimentador"
  | "ip_bpc"
  | "diagrama"
  | "memoria_sec";

interface CircuitRow extends RICCircuitInput {
  _lid: string; // id local estable para React key
}

interface ConductorInput {
  nombre: string;
  tipo: RICType;
  potenciaW: number;
  longitudM: number;
  fases: 1 | 3;
  ubicacion: "INTERIOR" | "EXTERIOR" | "BNUP";
}

interface CaidaInput {
  seccionMm2: number;
  corrienteA: number;
  longitudM: number;
  fases: 1 | 3;
  voltaje: 220 | 380;
}

interface IluminacionInput {
  tipoRecinto: string;
  largo: number;
  ancho: number;
  alturaUtil: number;
  flujoPorArtefactoLm: number;
  factorUtilizacion: number;
  factorMantenimiento: number;
}

interface ElectricoEstado {
  tabActivo: TabActiva;
  nombreTablero: string;
  fasesTablero: 1 | 3;
  circuitos: CircuitRow[];
  conductor: ConductorInput;
  caida: CaidaInput;
  iluminacion: IluminacionInput;
  alimentador: AlimentadorInput;
  bpc: BPCInput;
  ipDust: number;
  ipWater: number;
}

// ── Helpers ──────────────────────────────────────────────────────────────────
let _seq = 1;
const gid = () => `e${_seq++}`;

function clamp(v: string): number {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ── Estado inicial ────────────────────────────────────────────────────────────
const INICIAL: ElectricoEstado = {
  tabActivo: "tablero",
  nombreTablero: "Tablero Distribución Principal",
  fasesTablero: 1,
  circuitos: [
    {
      _lid: gid(),
      id: "c1",
      name: "Alumbrado General",
      powerWatts: 800,
      lengthMeters: 15,
      cantidadCentros: 8,
      type: "ALUMBRADO",
      location: "INTERIOR",
      phases: 1,
    },
    {
      _lid: gid(),
      id: "c2",
      name: "Enchufes Sala",
      powerWatts: 1500,
      lengthMeters: 20,
      cantidadCentros: 4,
      type: "ENCHUFES",
      location: "INTERIOR",
      phases: 1,
    },
    {
      _lid: gid(),
      id: "c3",
      name: "Fuerza Cocina",
      powerWatts: 4000,
      lengthMeters: 8,
      cantidadCentros: 1,
      type: "FUERZA",
      location: "INTERIOR",
      phases: 1,
    },
  ],
  conductor: {
    nombre: "Circuito muestra",
    tipo: "ENCHUFES",
    potenciaW: 2000,
    longitudM: 25,
    fases: 1,
    ubicacion: "INTERIOR",
  },
  caida: {
    seccionMm2: 2.5,
    corrienteA: 10,
    longitudM: 20,
    fases: 1,
    voltaje: 220,
  },
  alimentador: {
    tipoEdificio: "VIVIENDA" as TipoEdificio,
    potenciaTotalW: 8000,
    longitudM: 20,
    fases: 1,
    temperaturaAmbC: 25,
    numCondDucto: 2,
  },
  bpc: {
    anchoBandejaMm: 150,
    altoBandejaMm: 50,
    conductores: [
      { seccionMm2: 6, cantidad: 3, descripcion: "Alimentador 3F+N" },
      { seccionMm2: 2.5, cantidad: 6, descripcion: "Circuitos terminales" },
    ] as BPCConductor[],
  },
  ipDust: 4,
  ipWater: 4,
  iluminacion: {
    tipoRecinto: "Oficinas / Salas trabajo",
    largo: 8,
    ancho: 6,
    alturaUtil: 2.2,
    flujoPorArtefactoLm: 3200,
    factorUtilizacion: 0.65,
    factorMantenimiento: 0.8,
  },
};

// ── UNIFILAR: Tipos y componentes (fusión desde diagrama-unifilar) ─────────────
// ── Tipos ─────────────────────────────────────────────────────────────────────

interface Emplazamiento {
  calle: string;
  numero: string;
  depto: string;
  comuna: string;
  provincia: string;
  region: string;
  lat: number;
  lng: number;
  rolSII: string;
}

interface Propietario {
  nombre: string;
  rut: string;
  telefono: string;
  email: string;
  tipo: "habitacional" | "comercial" | "industrial";
}

interface Profesional {
  nombre: string;
  rut: string;
  titulo: string;
  reg: string;
}

interface CircuitoUnifilar {
  id: string;
  nombre: string;
  tipo:
    | "alumbrado"
    | "enchufes"
    | "cocina"
    | "calefaccion"
    | "bomba"
    | "climatizacion"
    | "motor"
    | "otro";
  polos: 1 | 2 | 3;
  amperios: number;
  kA: number;
  cable: number;
  conduit: number;
  potenciaW: number;
}

// ── Estado inicial ────────────────────────────────────────────────────────────

const EMPTY_EMP: Emplazamiento = {
  calle: "",
  numero: "",
  depto: "",
  comuna: "",
  provincia: "",
  region: "",
  lat: -33.45,
  lng: -70.66,
  rolSII: "",
};

const EMPTY_PROP: Propietario = {
  nombre: "",
  rut: "",
  telefono: "",
  email: "",
  tipo: "habitacional",
};

const EMPTY_PROF: Profesional = {
  nombre: "",
  rut: "",
  titulo: "Instalador Autorizado Clase A",
  reg: "",
};

const DEFAULT_CIRCUITS_UNIFILAR: CircuitoUnifilar[] = [
  {
    id: "c1",
    nombre: "Alumbrado General",
    tipo: "alumbrado",
    polos: 1,
    amperios: 10,
    kA: 6,
    cable: 1.5,
    conduit: 20,
    potenciaW: 800,
  },
  {
    id: "c2",
    nombre: "Enchufes Dormitorios",
    tipo: "enchufes",
    polos: 1,
    amperios: 16,
    kA: 6,
    cable: 2.5,
    conduit: 20,
    potenciaW: 1500,
  },
  {
    id: "c3",
    nombre: "Cocina / Lavadora",
    tipo: "cocina",
    polos: 1,
    amperios: 20,
    kA: 6,
    cable: 4.0,
    conduit: 20,
    potenciaW: 3000,
  },
  {
    id: "c4",
    nombre: "Bomba / Exterior",
    tipo: "bomba",
    polos: 1,
    amperios: 16,
    kA: 6,
    cable: 2.5,
    conduit: 20,
    potenciaW: 1500,
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function formatRUT(rut: string): string {
  const clean = rut.replace(/[^0-9kK]/g, "").toUpperCase();
  if (clean.length < 2) return clean;
  const dv = clean.slice(-1);
  const nums = clean.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${nums}-${dv}`;
}

function totalKW(circuits: CircuitoUnifilar[]): number {
  return circuits.reduce((s, c) => s + c.potenciaW, 0) / 1000;
}

// ── SVG Diagram ───────────────────────────────────────────────────────────────

// Reparte un nombre de circuito en hasta 2 líneas cortando en espacios —
// evita elipsis a mitad de palabra en el rótulo del diagrama.
function wrapCircuitName(name: string, maxLen = 13): [string, string] {
  if (name.length <= maxLen) return [name, ""];
  const words = name.split(" ");
  let line1 = "";
  let line2 = "";
  for (const w of words) {
    const candidate = line1 ? `${line1} ${w}` : w;
    if (candidate.length <= maxLen && !line2) {
      line1 = candidate;
    } else {
      line2 = line2 ? `${line2} ${w}` : w;
    }
  }
  if (line2.length > maxLen) line2 = `${line2.slice(0, maxLen - 1)}…`;
  return [line1, line2];
}

function DiagramaSVG({ circuits }: { circuits: CircuitoUnifilar[] }) {
  const N = circuits.length;
  const COL_START = 190;
  const COL_STEP_MIN = 130;
  const W = Math.max(820, COL_START + N * COL_STEP_MIN + 60);
  const H = 600;
  const BAR_Y = 320;
  const COL_STEP = (W - COL_START - 60) / Math.max(N, 1);

  // Símbolo: Empalme (flecha red SEC)
  const Empalme = ({ x, y }: { x: number; y: number }) => (
    <g>
      <text
        x={x}
        y={y - 12}
        textAnchor="middle"
        fontSize={9}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        RED SEC
      </text>
      <polygon
        points={`${x},${y} ${x - 10},${y - 20} ${x + 10},${y - 20}`}
        fill="var(--primary)"
      />
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={y + 30}
        stroke="var(--primary)"
        strokeWidth={2.5}
      />
    </g>
  );

  // Símbolo: Medidor kWh
  const Medidor = ({ x, y }: { x: number; y: number }) => (
    <g>
      <line
        x1={x}
        y1={y - 14}
        x2={x}
        y2={y + 14}
        stroke="var(--text-primary)"
        strokeWidth={2}
      />
      <circle
        cx={x}
        cy={y}
        r={13}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={2}
      />
      <text
        x={x}
        y={y + 3.5}
        textAnchor="middle"
        fontSize={7.5}
        fill="var(--accent)"
        fontWeight="bold"
        fontFamily="JetBrains Mono,monospace"
      >
        kWh
      </text>
      <line
        x1={x}
        y1={y + 14}
        x2={x}
        y2={y + 28}
        stroke="var(--text-primary)"
        strokeWidth={2}
      />
    </g>
  );

  // Símbolo: Interruptor General IEC
  const IGSwitch = ({ x, y }: { x: number; y: number }) => (
    <g>
      <line
        x1={x}
        y1={y - 18}
        x2={x}
        y2={y + 18}
        stroke="var(--text-primary)"
        strokeWidth={2.5}
      />
      <circle cx={x} cy={y - 11} r={3} fill="var(--text-primary)" />
      <circle cx={x} cy={y + 11} r={3} fill="var(--text-primary)" />
      <line
        x1={x}
        y1={y - 11}
        x2={x + 14}
        y2={y - 5}
        stroke="var(--text-primary)"
        strokeWidth={2.5}
      />
    </g>
  );

  // Símbolo: Diferencial
  const Diferencial = ({ x, y }: { x: number; y: number }) => (
    <g>
      <rect
        x={x - 14}
        y={y - 14}
        width={28}
        height={28}
        rx={3}
        fill="none"
        stroke="#22c55e"
        strokeWidth={2}
      />
      <text
        x={x}
        y={y + 1.5}
        textAnchor="middle"
        fontSize={8}
        fill="#22c55e"
        fontFamily="JetBrains Mono,monospace"
      >
        ΔI
      </text>
    </g>
  );

  // Símbolo: Termomagnético (TM)
  const TM = ({
    x,
    y,
    amps,
    poles,
  }: {
    x: number;
    y: number;
    amps: number;
    poles: number;
  }) => (
    <g>
      <rect
        x={x - 11}
        y={y - 11}
        width={22}
        height={22}
        rx={2}
        fill="none"
        stroke="var(--primary)"
        strokeWidth={1.8}
      />
      <text
        x={x}
        y={y + 4}
        textAnchor="middle"
        fontSize={7.5}
        fill="var(--primary)"
        fontFamily="JetBrains Mono,monospace"
      >
        TM
      </text>
      <text
        x={x}
        y={y + 20}
        textAnchor="middle"
        fontSize={7}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        {poles}P·{amps}A
      </text>
    </g>
  );

  // Símbolo: Tierra
  const Tierra = ({ x, y }: { x: number; y: number }) => (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 10} stroke="#eab308" strokeWidth={2} />
      <line
        x1={x - 12}
        y1={y + 10}
        x2={x + 12}
        y2={y + 10}
        stroke="#eab308"
        strokeWidth={2.5}
      />
      <line
        x1={x - 8}
        y1={y + 15}
        x2={x + 8}
        y2={y + 15}
        stroke="#eab308"
        strokeWidth={2}
      />
      <line
        x1={x - 4}
        y1={y + 20}
        x2={x + 4}
        y2={y + 20}
        stroke="#eab308"
        strokeWidth={1.5}
      />
    </g>
  );

  // Símbolo: Carga (círculo con tipo)
  const Carga = ({ x, y, tipo }: { x: number; y: number; tipo: string }) => {
    const label: Record<string, string> = {
      alumbrado: "☀",
      enchufes: "⊕",
      cocina: "◎",
      bomba: "⊗",
      calefaccion: "~",
      climatizacion: "≋",
      motor: "M",
      otro: "◯",
    };
    return (
      <g>
        <circle
          cx={x}
          cy={y}
          r={13}
          fill="none"
          stroke="var(--text-secondary)"
          strokeWidth={1.8}
        />
        <text
          x={x}
          y={y + 4.5}
          textAnchor="middle"
          fontSize={11}
          fill="var(--text-primary)"
        >
          {label[tipo] ?? "◯"}
        </text>
      </g>
    );
  };

  // ── Cabezal vertical: empalme → medidor → IG → diferencial → barra ──────────
  // Coordenadas espaciadas para que ningún rótulo se solape.
  const igX = 90;
  const EMPALME_Y = 70;
  const MEDIDOR_Y = 145;
  const IG_Y = 220;
  const DIF_Y = 285;
  const LBL_X = igX + 34; // columna de rótulos a la derecha del cabezal
  const circY = BAR_Y + 70; // fila de termomagnéticos bajo la barra

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${W} ${H}`}
      style={{
        background: "var(--bg-surface)",
        borderRadius: 8,
        border: "1px solid var(--border-subtle)",
      }}
    >
      {/* Grilla de fondo */}
      <defs>
        <pattern id="grid" width={40} height={40} patternUnits="userSpaceOnUse">
          <path
            d="M 40 0 L 0 0 0 40"
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth={0.5}
            opacity={0.4}
          />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#grid)" />

      {/* Título */}
      <text
        x={16}
        y={26}
        fontSize={12}
        fill="var(--text-primary)"
        fontFamily="Sora,sans-serif"
        fontWeight={700}
      >
        ESQUEMA UNILINEAL — RIC D.S. 327
      </text>

      {/* ── Cabezal ─────────────────────────────────────────────────────── */}
      {/* Conductor troncal continuo empalme → barra */}
      <line
        x1={igX}
        y1={EMPALME_Y}
        x2={igX}
        y2={BAR_Y}
        stroke="var(--text-primary)"
        strokeWidth={2}
      />

      <Empalme x={igX} y={EMPALME_Y} />
      <Medidor x={igX} y={MEDIDOR_Y} />
      <IGSwitch x={igX} y={IG_Y} />
      <Diferencial x={igX} y={DIF_Y} />

      {/* Rótulos del cabezal, alineados en columna a la derecha */}
      <text x={LBL_X} y={MEDIDOR_Y + 3} fontSize={8.5} fill="var(--text-secondary)" fontFamily="JetBrains Mono,monospace">
        Medidor kWh
      </text>
      <text x={LBL_X} y={IG_Y + 3} fontSize={8.5} fill="var(--text-secondary)" fontFamily="JetBrains Mono,monospace">
        IG 2P·25A · 6kA
      </text>
      <text x={LBL_X} y={DIF_Y - 2} fontSize={8.5} fill="var(--text-secondary)" fontFamily="JetBrains Mono,monospace">
        Diferencial 2P·25A
      </text>
      <text x={LBL_X} y={DIF_Y + 9} fontSize={8} fill="var(--text-muted)" fontFamily="JetBrains Mono,monospace">
        30mA
      </text>

      {/* Puesta a tierra del cabezal (a la izquierda del troncal) */}
      <line
        x1={igX}
        y1={IG_Y}
        x2={igX - 40}
        y2={IG_Y}
        stroke="#eab308"
        strokeWidth={1.5}
        strokeDasharray="4,3"
      />
      <Tierra x={igX - 40} y={IG_Y} />

      {/* ── Barra de distribución ──────────────────────────────────────── */}
      <line
        x1={igX}
        y1={BAR_Y}
        x2={W - 40}
        y2={BAR_Y}
        stroke="var(--text-primary)"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <text
        x={igX}
        y={BAR_Y - 12}
        fontSize={8.5}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        BARRA DE DISTRIBUCIÓN
      </text>

      {/* ── Circuitos ──────────────────────────────────────────────────── */}
      {circuits.map((c, i) => {
        const cx = COL_START + i * COL_STEP + COL_STEP / 2;
        const [nom1, nom2] = wrapCircuitName(c.nombre);
        return (
          <g key={c.id}>
            {/* bajante desde barra hasta TM */}
            <line
              x1={cx}
              y1={BAR_Y}
              x2={cx}
              y2={circY - 11}
              stroke="var(--text-primary)"
              strokeWidth={1.8}
            />
            {/* TM */}
            <TM x={cx} y={circY} amps={c.amperios} poles={c.polos} />
            {/* cable hasta carga */}
            <line
              x1={cx}
              y1={circY + 11}
              x2={cx}
              y2={circY + 70}
              stroke="var(--text-secondary)"
              strokeWidth={1.5}
            />
            {/* Etiqueta sección de cable */}
            <text
              x={cx + 7}
              y={circY + 48}
              fontSize={7.5}
              fill="var(--text-muted)"
              fontFamily="JetBrains Mono,monospace"
            >
              {c.cable}mm²
            </text>
            {/* Carga */}
            <Carga x={cx} y={circY + 83} tipo={c.tipo} />
            {/* Nombre circuito (hasta 2 líneas) */}
            <text
              x={cx}
              y={circY + 112}
              textAnchor="middle"
              fontSize={8}
              fill="var(--text-secondary)"
              fontFamily="Inter,sans-serif"
              fontWeight={600}
            >
              {nom1}
            </text>
            {nom2 && (
              <text
                x={cx}
                y={circY + 122}
                textAnchor="middle"
                fontSize={8}
                fill="var(--text-secondary)"
                fontFamily="Inter,sans-serif"
                fontWeight={600}
              >
                {nom2}
              </text>
            )}
            {/* Potencia */}
            <text
              x={cx}
              y={circY + (nom2 ? 135 : 125)}
              textAnchor="middle"
              fontSize={7.5}
              fill="var(--text-muted)"
              fontFamily="JetBrains Mono,monospace"
            >
              {c.potenciaW} W
            </text>
          </g>
        );
      })}

      {/* Leyenda */}
      <text
        x={16}
        y={H - 16}
        fontSize={8.5}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        {`Circuitos: ${N}  ·  Potencia total: ${totalKW(circuits).toFixed(2)} kW  ·  IEC 60617 / RIC Chile`}
      </text>
    </svg>
  );
}

// ── Componente principal ─────────────────────────────────────────────────────
function ElectricoPageOld() {
  const { proyectoId, proyecto } = useProyectoActivo();
  const params = useParams();
  const projectIdParam = (params?.id as string) ?? proyectoId;
  const { requirePro } = useProGate();
  const { estado, setEstado } = useEstadoHerramienta<ElectricoEstado>(
    proyectoId,
    "electrico",
    INICIAL,
  );

  const {
    tabActivo,
    nombreTablero,
    fasesTablero,
    circuitos,
    conductor,
    caida,
    iluminacion,
    alimentador,
    bpc,
  } = estado;

  const [memoriaVisible, setMemoriaVisible] = useState(false);

  // ── UNIFILAR state ────────────────────────────────────────────────────────
  const [emp, setEmp] = useState<Emplazamiento>(EMPTY_EMP);
  const [prop, setProp] = useState<Propietario>(EMPTY_PROP);
  const [prof, setProf] = useState<Profesional>(EMPTY_PROF);
  const [unifilarCircuits, setUnifilarCircuits] = useState<CircuitoUnifilar[]>(
    DEFAULT_CIRCUITS_UNIFILAR,
  );
  const [geoQuery, setGeoQuery] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState("");

  const addUnifilarCircuit = () => {
    if (unifilarCircuits.length >= 48) return;
    setUnifilarCircuits((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2, 9),
        nombre: `Circuito ${prev.length + 1}`,
        tipo: "enchufes",
        polos: 1,
        amperios: 16,
        kA: 6,
        cable: 2.5,
        conduit: 20,
        potenciaW: 1500,
      },
    ]);
  };
  const removeUnifilarCircuit = (id: string) =>
    setUnifilarCircuits((prev) => prev.filter((c) => c.id !== id));
  const updateUnifilarCircuit = (
    id: string,
    key: keyof CircuitoUnifilar,
    val: CircuitoUnifilar[keyof CircuitoUnifilar],
  ) =>
    setUnifilarCircuits((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [key]: val } : c)),
    );
  const totalKWUnifilar = () =>
    unifilarCircuits.reduce((s, c) => s + c.potenciaW, 0) / 1000;

  // ── Setters parciales ─────────────────────────────────────────────────────
  const setTab = useCallback(
    (t: TabActiva) => setEstado((p) => ({ ...p, tabActivo: t })),
    [setEstado],
  );
  const setCircuitos = useCallback(
    (fn: CircuitRow[] | ((p: CircuitRow[]) => CircuitRow[])) =>
      setEstado((p) => ({
        ...p,
        circuitos: typeof fn === "function" ? fn(p.circuitos) : fn,
      })),
    [setEstado],
  );
  const setC = useCallback(
    (patch: Partial<ConductorInput>) =>
      setEstado((p) => ({ ...p, conductor: { ...p.conductor, ...patch } })),
    [setEstado],
  );
  const setD = useCallback(
    (patch: Partial<CaidaInput>) =>
      setEstado((p) => ({ ...p, caida: { ...p.caida, ...patch } })),
    [setEstado],
  );
  const setI = useCallback(
    (patch: Partial<IluminacionInput>) =>
      setEstado((p) => ({ ...p, iluminacion: { ...p.iluminacion, ...patch } })),
    [setEstado],
  );
  const setA = useCallback(
    (patch: Partial<AlimentadorInput>) =>
      setEstado((p) => ({ ...p, alimentador: { ...p.alimentador, ...patch } })),
    [setEstado],
  );
  const setBPC = useCallback(
    (patch: Partial<BPCInput>) =>
      setEstado((p) => ({ ...p, bpc: { ...p.bpc, ...patch } })),
    [setEstado],
  );

  // ── Cálculos Tablero ──────────────────────────────────────────────────────
  const tableroResult = useMemo(() => {
    if (!circuitos.length) return null;
    return ElectricalEngine.auditTablero({
      id: "T1",
      name: nombreTablero,
      phases: fasesTablero,
      circuits: circuitos.map((c) => ({
        id: c._lid,
        name: c.name,
        powerWatts: c.powerWatts,
        lengthMeters: c.lengthMeters,
        cantidadCentros: c.cantidadCentros,
        type: c.type,
        location: c.location,
        phases: c.phases,
      })),
    });
  }, [circuitos, nombreTablero, fasesTablero]);

  // ── Cálculos Conductor Simple ─────────────────────────────────────────────
  const conductorResult = useMemo(() => {
    if (conductor.potenciaW <= 0) return null;
    return ElectricalEngine.auditTablero({
      id: "TS",
      name: "Simple",
      phases: conductor.fases,
      circuits: [
        {
          id: "cs",
          name: conductor.nombre,
          powerWatts: conductor.potenciaW,
          lengthMeters: conductor.longitudM,
          cantidadCentros: 1,
          type: conductor.tipo,
          location: conductor.ubicacion,
          phases: conductor.fases,
        },
      ],
    });
  }, [conductor]);

  const cCirc = conductorResult?.computedTablero.circuits[0];
  const cAudit = conductorResult?.circuitResults[0];

  // ── Cálculos Caída de Tensión ─────────────────────────────────────────────
  const caidaResult = useMemo(() => {
    if (caida.seccionMm2 <= 0 || caida.corrienteA <= 0) return null;
    const k = caida.fases === 3 ? Math.sqrt(3) : 2;
    const vDrop =
      (k * caida.longitudM * caida.corrienteA * RHO_COPPER) / caida.seccionMm2;
    const pct = (vDrop / caida.voltaje) * 100;
    const condData = CONDUCTORES_RIC_4.find(
      (c) => c.seccionMm2 === caida.seccionMm2,
    );
    return {
      vDrop,
      pct,
      cumpleTerminal: pct <= 3.0,
      cumpleTotal: pct <= 5.0,
      iz: condData?.capacidadAmp ?? null,
    };
  }, [caida]);

  // ── Cálculos Alimentador ─────────────────────────────────────────────────
  const alimentadorResult = useMemo(() => {
    if (alimentador.potenciaTotalW <= 0) return null;
    return ElectricalEngine.calculateFeeder(alimentador);
  }, [alimentador]);

  // ── Cálculos IP ──────────────────────────────────────────────────────────
  const ipResult = useMemo(
    () => ElectricalEngine.calcIP(estado.ipDust, estado.ipWater),
    [estado.ipDust, estado.ipWater],
  );

  // ── Cálculos BPC ─────────────────────────────────────────────────────────
  const bpcResult = useMemo(() => {
    if (!bpc.conductores.length) return null;
    return ElectricalEngine.calcBPC(bpc);
  }, [bpc]);

  // ── Cálculos Iluminación ─────────────────────────────────────────────────
  const ilumResult = useMemo(() => {
    const area = iluminacion.largo * iluminacion.ancho;
    if (area <= 0 || iluminacion.flujoPorArtefactoLm <= 0) return null;
    const recinto =
      RECINTOS_LUX.find((r) => r.tipo === iluminacion.tipoRecinto) ??
      RECINTOS_LUX[0];
    const flujoNec =
      (recinto.luxMin * area) /
      (iluminacion.factorUtilizacion * iluminacion.factorMantenimiento);
    const n = Math.ceil(flujoNec / iluminacion.flujoPorArtefactoLm);
    const luxReal =
      (n *
        iluminacion.flujoPorArtefactoLm *
        iluminacion.factorUtilizacion *
        iluminacion.factorMantenimiento) /
      area;
    return {
      area,
      n,
      luxReal,
      flujoNec,
      luxMin: recinto.luxMin,
      norma: recinto.norma,
      cumple: luxReal >= recinto.luxMin,
      densidad: (n * 40) / area,
    };
  }, [iluminacion]);

  // ── Acciones circuitos ────────────────────────────────────────────────────
  const addCircuito = () => {
    const lid = gid();
    setCircuitos((p) => [
      ...p,
      {
        _lid: lid,
        id: lid,
        name: `Circuito ${p.length + 1}`,
        powerWatts: 1500,
        lengthMeters: 15,
        cantidadCentros: 4,
        type: "ENCHUFES",
        location: "INTERIOR",
        phases: 1,
      },
    ]);
  };

  const removeCircuito = (lid: string) =>
    setCircuitos((p) => p.filter((c) => c._lid !== lid));

  const updateCircuito = (
    lid: string,
    field: keyof CircuitRow,
    value: unknown,
  ) =>
    setCircuitos((p) =>
      p.map((c) => (c._lid === lid ? { ...c, [field]: value } : c)),
    );

  // ── Tabs config ───────────────────────────────────────────────────────────
  // Orden por flujo de trabajo: diseño → verificaciones → iluminación → entregables
  const TABS: {
    id: TabActiva;
    label: string;
    sub: string;
    icon: React.ElementType;
  }[] = [
    {
      id: "tablero",
      label: "Tablero Eléctrico",
      sub: "RIC N°4 · Multi-circuito",
      icon: LayoutGrid,
    },
    {
      id: "alimentador",
      label: "Alimentador",
      sub: "Factor Demanda · RIC N°3",
      icon: Cable,
    },
    {
      id: "conductor",
      label: "Conductor Simple",
      sub: "Sección + Protección",
      icon: Plug,
    },
    {
      id: "caida",
      label: "Caída de Tensión",
      sub: "RIC N°3 · ΔV%",
      icon: TrendingDown,
    },
    {
      id: "ip_bpc",
      label: "IP & BPC",
      sub: "Grados IP · Bandejas",
      icon: ShieldCheck,
    },
    {
      id: "iluminacion",
      label: "Iluminación",
      sub: "Método de Lúmenes",
      icon: Lightbulb,
    },
    {
      id: "diagrama",
      label: "Diagrama Unifilar",
      sub: "IEC 60617 · RIC D.S. 327",
      icon: Workflow,
    },
    {
      id: "memoria_sec",
      label: "Memoria SEC",
      sub: "D.S. 327 · Firmas",
      icon: FileText,
    },
  ];

  // ── Acciones BPC conductores ──────────────────────────────────────────────
  const addBPCCond = () =>
    setBPC({
      conductores: [
        ...bpc.conductores,
        { seccionMm2: 2.5, cantidad: 1, descripcion: "" },
      ],
    });

  const removeBPCCond = (idx: number) =>
    setBPC({ conductores: bpc.conductores.filter((_, i) => i !== idx) });

  const updateBPCCond = (idx: number, patch: Partial<BPCConductor>) =>
    setBPC({
      conductores: bpc.conductores.map((c, i) =>
        i === idx ? { ...c, ...patch } : c,
      ),
    });

  // ── Estilos compartidos ───────────────────────────────────────────────────
  const inputStyle: React.CSSProperties = {
    background: "var(--bg-elevated)",
    border: "1px solid var(--border-default)",
    borderRadius: "8px",
    padding: "7px 12px",
    fontSize: "13px",
    color: "var(--text-primary)",
    outline: "none",
    width: "100%",
  };

  const labelStyle: React.CSSProperties = {
    fontSize: "9px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color: "var(--text-muted)",
    display: "block",
    marginBottom: "4px",
  };

  // ── Exportar PDF ─────────────────────────────────────────────────────────
  const handleExportPDF = useCallback(async () => {
    try {
      const { ElectricalMemoGenerator } =
        await import("@/lib/services/pdf/generators/ElectricalMemoGenerator");

      // Datos del conductor (desde conductorResult)
      const condCirc = conductorResult?.computedTablero.circuits[0];
      const condAudit = conductorResult?.circuitResults[0];

      const payload: ElectricalMemoPayload = {
        projectName: nombreTablero,
        clientName: "ObraPro — Herramienta de cálculo",
        location: { lat: "-33.45", lng: "-70.66", address: "Chile" },
        auditResult: tableroResult,
        bomData: [],
        date: new Date().toLocaleDateString("es-CL"),
        // ── Cálculos complementarios ──────────────────────────────────────
        conductorData:
          condCirc && condAudit
            ? {
                nombre: conductor.nombre,
                tipo: conductor.tipo,
                potenciaW: conductor.potenciaW,
                longitudM: conductor.longitudM,
                fases: conductor.fases,
                seccionMm2: condCirc.sectionMm2,
                disyuntorAmp: condAudit.disyuntorAmpNominal,
                izCorregidaA: condAudit.cableAmpacityCorregida,
                voltageDropPct: condAudit.voltageDropPercent,
                cumple: condAudit.isValid,
                warnings: condAudit.warnings ?? [],
              }
            : undefined,
        caidaData: caidaResult
          ? {
              seccionMm2: caida.seccionMm2,
              corrienteA: caida.corrienteA,
              longitudM: caida.longitudM,
              fases: caida.fases,
              voltaje: caida.voltaje,
              vDrop: caidaResult.vDrop,
              pct: caidaResult.pct,
              cumpleTerminal: caidaResult.cumpleTerminal,
              cumpleTotal: caidaResult.cumpleTotal,
            }
          : undefined,
        ilumData: ilumResult
          ? {
              tipoRecinto: iluminacion.tipoRecinto,
              area: ilumResult.area,
              n: ilumResult.n,
              luxReal: ilumResult.luxReal,
              luxMin: ilumResult.luxMin,
              norma: ilumResult.norma,
              cumple: ilumResult.cumple,
            }
          : undefined,
        alimentadorData: alimentadorResult
          ? {
              ...alimentadorResult,
              tipoEdificio: alimentador.tipoEdificio,
              potenciaTotalW: alimentador.potenciaTotalW,
              fases: alimentador.fases,
            }
          : undefined,
        bpcData: bpcResult
          ? {
              ...bpcResult,
              anchoBandejaMm: bpc.anchoBandejaMm,
              altoBandejaMm: bpc.altoBandejaMm,
              conductores: bpc.conductores,
            }
          : undefined,
        ipData: ipResult,
      };

      const gen = new ElectricalMemoGenerator();
      gen.generate(payload);
      gen.save(
        `Memoria_Electrica_SEC_${nombreTablero.replace(/\s+/g, "_")}.pdf`,
      );
    } catch (err) {
      console.error("[ExportPDF] Error generando memoria eléctrica:", err);
      toast.error("Ocurrió un error en la operación.");
    }
  }, [
    nombreTablero,
    tableroResult,
    conductorResult,
    conductor,
    caidaResult,
    caida,
    ilumResult,
    iluminacion,
    alimentadorResult,
    alimentador,
    bpcResult,
    bpc,
    ipResult,
  ]);

  // ═════════════════════════════════════════════════════════════════════════
  return (
    <EngineeringPageShell
      proyectoId={projectIdParam}
      titulo="Instalación Eléctrica"
      normativa="RIC · SEC Chile"
      icon={Zap}
      accent="#2D6BE4"
      nombreProyecto={proyecto?.nombre}
      tabs={TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon }))}
      activeTab={tabActivo}
      onTabChange={(id) => setTab(id as TabActiva)}
      actions={
        <div className="flex items-center gap-3">
          {/* Quick KPIs */}
          {tableroResult && (
            <div
              className="hidden lg:flex items-center gap-5"
              style={{ fontSize: "10px", color: "var(--text-muted)" }}
            >
              <span>
                <b style={{ color: "var(--text-primary)", fontFamily: MONO }}>
                  {circuitos.length}
                </b>{" "}
                circuitos
              </span>
              <span>
                <b style={{ color: "#2D6BE4", fontFamily: MONO }}>
                  {(tableroResult.potenciaDemandadaWatts / 1000).toFixed(1)}
                </b>{" "}
                kW dem.
              </span>
              <span>
                <b style={{ color: "#FF6B2B", fontFamily: MONO }}>
                  {tableroResult.computedTablero.empalmeAmp}A
                </b>{" "}
                empalme
              </span>
              <span
                style={{
                  fontSize: "9px",
                  fontWeight: 900,
                  color: tableroResult.isValid ? "#16A34A" : "#DC2626",
                }}
              >
                {tableroResult.isValid ? "✓ CUMPLE RIC" : "✗ INFRACCIONES"}
              </span>
            </div>
          )}
          <button
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "6px 14px",
              borderRadius: "8px",
              fontSize: "10px",
              fontWeight: 900,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              background: "#2D6BE4",
              color: "#fff",
              border: "none",
              cursor: "pointer",
              flexShrink: 0,
            }}
            onClick={() => requirePro(handleExportPDF, "pdfExport")}
          >
            <FileDown size={11} /> Exportar PDF
          </button>
        </div>
      }
    >
      {/* ══ CONTENIDO ═══════════════════════════════════════════════════════ */}
      <div className="px-5 pt-4">
        <div className="flex flex-col gap-12">
          {/* ══════════════ TAB 1: TABLERO ═════════════════════════════════ */}
          {tabActivo === "tablero" && (
            <motion.div
              key="tablero"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-6"
            >
              <div id="tablero" />
              <CalcLayout
                left={
                  <>
                    {/* Config tablero */}
                    <CalcSection
                      title="Configuración del Tablero"
                      description="Nombre, sistema y circuitos — RIC N°4 Art. 4.4.1"
                      accent="#2D6BE4"
                    >
                      <CalcInputGrid cols={2}>
                        <CalcField label="Nombre del tablero">
                          <input
                            value={nombreTablero}
                            onChange={(e) => setEstado((p) => ({ ...p, nombreTablero: e.target.value }))}
                            className={calcInputCls}
                          />
                        </CalcField>
                        <CalcField label="Sistema">
                          <select
                            value={fasesTablero}
                            onChange={(e) => setEstado((p) => ({ ...p, fasesTablero: Number(e.target.value) as 1 | 3 }))}
                            className={calcSelectCls}
                          >
                            <option value={1}>Monofásico 220V</option>
                            <option value={3}>Trifásico 380V</option>
                          </select>
                        </CalcField>
                      </CalcInputGrid>
                    </CalcSection>

                    {/* Tabla de circuitos */}

                    <CalcTableWrapper
                      title="Circuitos del Tablero"
                      description="Sección, disjuntor y ducto calculados automáticamente — RIC N°4"
                      accent="#2D6BE4"
                      action={
                        <button
                          onClick={addCircuito}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2D6BE4]/10 border border-[#2D6BE4]/25 text-[#2D6BE4] rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-[#2D6BE4]/20 transition-colors"
                        >
                          <Plus size={11} /> Añadir Circuito
                        </button>
                      }
                    >
                  <table
                    className="w-full border-collapse"
                    style={{ minWidth: "900px" }}
                  >
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {[
                          { h: "Nombre", w: "auto", a: "left" },
                          { h: "Tipo", w: "110px", a: "left" },
                          { h: "P (W)", w: "72px", a: "right" },
                          { h: "L (m)", w: "60px", a: "right" },
                          { h: "Fases", w: "60px", a: "center" },
                          { h: "→ Secc.", w: "72px", a: "right" },
                          { h: "→ Disjuntor", w: "76px", a: "right" },
                          { h: "→ Ducto", w: "76px", a: "right" },
                          { h: "→ ΔV%", w: "64px", a: "right" },
                          { h: "OK", w: "44px", a: "center" },
                          { h: "", w: "36px", a: "center" },
                        ].map(({ h, w, a }) => (
                          <th
                            key={h || "del"}
                            style={{
                              width: w === "auto" ? undefined : w,
                              minWidth: w === "auto" ? "140px" : w,
                              padding: "5px 8px",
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
                      <AnimatePresence>
                        {circuitos.map((c, i) => {
                          const audit = tableroResult?.circuitResults.find(
                            (r) => r.circuitId === c._lid,
                          );
                          const comp =
                            tableroResult?.computedTablero.circuits.find(
                              (r) => r.id === c._lid,
                            );
                          const rowBase =
                            audit && !audit.isValid
                              ? "rgba(220,38,38,0.04)"
                              : i % 2 === 0
                                ? "var(--bg-elevated)"
                                : "var(--bg-surface)";

                          const cellInput: React.CSSProperties = {
                            background: "transparent",
                            border: "none",
                            outline: "none",
                            fontFamily: MONO,
                            fontSize: "11px",
                            color: "var(--text-primary)",
                            width: "100%",
                            padding: "1px 2px",
                          };

                          return (
                            <motion.tr
                              key={c._lid}
                              initial={{ opacity: 0, x: -4 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 4 }}
                              transition={{ duration: 0.12 }}
                              style={{
                                borderBottom: "1px solid var(--border-subtle)",
                                background: rowBase,
                                height: "38px",
                              }}
                            >
                              {/* Nombre */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                <input
                                  value={c.name}
                                  onChange={(e) =>
                                    updateCircuito(
                                      c._lid,
                                      "name",
                                      e.target.value,
                                    )
                                  }
                                  style={{
                                    ...cellInput,
                                    fontFamily: "'DM Sans', sans-serif",
                                    fontSize: "11px",
                                  }}
                                />
                              </td>
                              {/* Tipo */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                <select
                                  value={c.type}
                                  onChange={(e) =>
                                    updateCircuito(
                                      c._lid,
                                      "type",
                                      e.target.value as RICType,
                                    )
                                  }
                                  style={{
                                    ...cellInput,
                                    cursor: "pointer",
                                    fontSize: "10px",
                                  }}
                                >
                                  {TIPOS_RIC.map((t) => (
                                    <option key={t} value={t}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              {/* Potencia */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                <input
                                  type="number"
                                  value={c.powerWatts}
                                  min={1}
                                  onChange={(e) =>
                                    updateCircuito(
                                      c._lid,
                                      "powerWatts",
                                      clamp(e.target.value),
                                    )
                                  }
                                  style={{ ...cellInput, textAlign: "right" }}
                                />
                              </td>
                              {/* Longitud */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                <input
                                  type="number"
                                  value={c.lengthMeters}
                                  min={1}
                                  onChange={(e) =>
                                    updateCircuito(
                                      c._lid,
                                      "lengthMeters",
                                      clamp(e.target.value),
                                    )
                                  }
                                  style={{ ...cellInput, textAlign: "right" }}
                                />
                              </td>
                              {/* Fases */}
                              <td
                                style={{
                                  padding: "3px 6px",
                                  borderRight: "1px solid var(--border-subtle)",
                                  textAlign: "center",
                                }}
                              >
                                <select
                                  value={c.phases}
                                  onChange={(e) =>
                                    updateCircuito(
                                      c._lid,
                                      "phases",
                                      Number(e.target.value) as 1 | 3,
                                    )
                                  }
                                  style={{
                                    ...cellInput,
                                    cursor: "pointer",
                                    textAlign: "center",
                                  }}
                                >
                                  <option value={1}>1φ</option>
                                  <option value={3}>3φ</option>
                                </select>
                              </td>
                              {/* Resultados auto */}
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                {comp && (
                                  <span
                                    style={{
                                      fontFamily: MONO,
                                      fontSize: "11px",
                                      fontWeight: 700,
                                      color: "#2D6BE4",
                                    }}
                                  >
                                    {comp.sectionMm2} mm²
                                  </span>
                                )}
                              </td>
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                {comp && (
                                  <span
                                    style={{
                                      fontFamily: MONO,
                                      fontSize: "11px",
                                      fontWeight: 700,
                                      color: "#7C3AED",
                                    }}
                                  >
                                    {comp.disyuntorAmp} A
                                  </span>
                                )}
                              </td>
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                {comp && (
                                  <span
                                    style={{
                                      fontFamily: MONO,
                                      fontSize: "10px",
                                      color: "var(--text-secondary)",
                                    }}
                                  >
                                    {comp.canalizacionId.toUpperCase()}
                                  </span>
                                )}
                              </td>
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "right",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                {audit && (
                                  <span
                                    style={{
                                      fontFamily: MONO,
                                      fontSize: "11px",
                                      fontWeight: 700,
                                      color:
                                        audit.voltageDropPercent <= 3
                                          ? "#16A34A"
                                          : "#DC2626",
                                    }}
                                  >
                                    {audit.voltageDropPercent.toFixed(2)}%
                                  </span>
                                )}
                              </td>
                              <td
                                style={{
                                  padding: "3px 8px",
                                  textAlign: "center",
                                  borderRight: "1px solid var(--border-subtle)",
                                }}
                              >
                                {audit &&
                                  (audit.isValid ? (
                                    <CheckCircle2
                                      size={14}
                                      style={{
                                        color: "#16A34A",
                                        margin: "0 auto",
                                      }}
                                    />
                                  ) : (
                                    <AlertTriangle
                                      size={14}
                                      style={{
                                        color: "#DC2626",
                                        margin: "0 auto",
                                      }}
                                    />
                                  ))}
                              </td>
                              <td
                                style={{
                                  padding: "3px 6px",
                                  textAlign: "center",
                                }}
                              >
                                <button
                                  onClick={() => removeCircuito(c._lid)}
                                  style={{
                                    color: "var(--text-muted)",
                                    display: "flex",
                                    margin: "0 auto",
                                    background: "none",
                                    border: "none",
                                    cursor: "pointer",
                                  }}
                                  onMouseEnter={(e) =>
                                    (e.currentTarget.style.color = "#DC2626")
                                  }
                                  onMouseLeave={(e) =>
                                    (e.currentTarget.style.color =
                                      "var(--text-muted)")
                                  }
                                >
                                  <Trash2 size={11} />
                                  </button>
                              </td>
                            </motion.tr>
                          );
                        })}
                      </AnimatePresence>
                    </tbody>
                  </table>
                    </CalcTableWrapper>

                    {/* Advertencias de diferenciales */}
                    {tableroResult && tableroResult.diferentialWarnings.length > 0 && (
                      <div className="space-y-1.5">
                        {tableroResult.diferentialWarnings.map((w, i) => (
                          <CalcWarning key={i}>{w}</CalcWarning>
                        ))}
                      </div>
                    )}
                  </>
                }
                right={
                  <>
                    {tableroResult ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <CalcKpiCard label="P. Instalada" value={`${(tableroResult.potenciaTotalWatts / 1000).toFixed(1)} kW`} sub={`${circuitos.length} circuitos`} accent="#2D6BE4" idx={0} />
                          <CalcKpiCard label="P. Demandada" value={`${(tableroResult.potenciaDemandadaWatts / 1000).toFixed(1)} kW`} sub="Factor demanda RIC" accent="#7C3AED" idx={1} />
                          <CalcKpiCard label="Empalme" value={`${tableroResult.computedTablero.empalmeAmp} A`} sub={tableroResult.computedTablero.tipoEmpalme} accent="#FF6B2B" idx={2} />
                          <CalcKpiCard
                            label="Circuitos OK"
                            value={`${tableroResult.complianceSummary.compliantCircuits}/${tableroResult.complianceSummary.totalCircuits}`}
                            sub="Auditoría RIC N°4"
                            accent={tableroResult.isValid ? "#16A34A" : "#DC2626"}
                            idx={3}
                          />
                        </div>
                        <CalcComplianceBanner
                          cumple={tableroResult.isValid}
                          label="Auditoría RIC N°4"
                          detail={tableroResult.isValid ? `Todos los circuitos cumplen con RIC N°4. Empalme: ${tableroResult.computedTablero.empalmeAmp}A` : `${tableroResult.complianceSummary.infractions.length} infracciones detectadas.`}
                          norma="RIC N°4 · NCh Elec. 4/2003"
                        />
                        <CalcResultPanel title="Detalle por Circuito">
                          {tableroResult.circuitResults.map((r) => {
                            const circ = circuitos.find(c => c._lid === r.circuitId);
                            return (
                              <CalcResultRow
                                key={r.circuitId}
                                label={circ?.name ?? r.circuitId}
                                value={r.isValid ? "✓ OK" : "✗ Error"}
                                status={r.isValid ? "ok" : "error"}
                                mono
                              />
                            );
                          })}
                        </CalcResultPanel>
                      </>
                    ) : (
                      <CalcResultPanel title="Resultados" emptyText="Agrega circuitos para ver la auditoría RIC." />
                    )}
                  </>
                }
              />
            </motion.div>
          )}

          {/* ══════════════ TAB 2: CONDUCTOR SIMPLE ═══════════════════════ */}
          {tabActivo === "conductor" && (
            <motion.div key="conductor" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="conductor" />
              <CalcLayout
                left={
                  <CalcSection
                    title="Conductor Simple"
                    description="Sección mínima, disjuntor y ducto para un circuito — RIC N°4"
                    accent="#2D6BE4"
                  >
                    <CalcInputGrid cols={2}>
                      <CalcField label="Nombre" className="sm:col-span-2">
                        <input value={conductor.nombre} onChange={(e) => setC({ nombre: e.target.value })} className={calcInputCls} placeholder="Ej: Enchufe dormitorio" />
                      </CalcField>
                      <CalcField label="Tipo de circuito">
                        <select value={conductor.tipo} onChange={(e) => setC({ tipo: e.target.value as RICType })} className={calcSelectCls}>
                          {TIPOS_RIC.map((t) => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </CalcField>
                      <CalcField label="Potencia" unit="W">
                        <input type="number" value={conductor.potenciaW} min={1} onChange={(e) => setC({ potenciaW: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Longitud" unit="m">
                        <input type="number" value={conductor.longitudM} min={1} onChange={(e) => setC({ longitudM: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Sistema eléctrico">
                        <select value={conductor.fases} onChange={(e) => setC({ fases: Number(e.target.value) as 1 | 3 })} className={calcSelectCls}>
                          <option value={1}>Monofásico 220V</option>
                          <option value={3}>Trifásico 380V</option>
                        </select>
                      </CalcField>
                      <CalcField label="Ubicación">
                        <select value={conductor.ubicacion} onChange={(e) => setC({ ubicacion: e.target.value as "INTERIOR" | "EXTERIOR" | "BNUP" })} className={calcSelectCls}>
                          <option value="INTERIOR">Interior</option>
                          <option value="EXTERIOR">Exterior</option>
                          <option value="BNUP">BNUP</option>
                        </select>
                      </CalcField>
                    </CalcInputGrid>
                  </CalcSection>
                }
                right={
                  <>
                    {cCirc && cAudit ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <CalcKpiCard label="Sección mínima" value={`${cCirc.sectionMm2} mm²`} sub="H07Z1-K · RIC N°4" accent="#2D6BE4" idx={0} />
                          <CalcKpiCard label="Disjuntor" value={`${cCirc.disyuntorAmp} A`} sub={`Id=${cAudit.currentIn.toFixed(1)}A`} accent="#7C3AED" idx={1} />
                          <CalcKpiCard label="Ducto PVC" value={cCirc.canalizacionId.toUpperCase()} sub={`Ocup. ${cAudit.ocupacionDuctoPct.toFixed(0)}% ≤40%`} accent={cAudit.ocupacionDuctoPct <= 40 ? "#16A34A" : "#DC2626"} idx={2} />
                          <CalcKpiCard label="Caída δV" value={`${cAudit.voltageDropPercent.toFixed(2)}%`} sub="≤ 5.0% total acum." accent={cAudit.voltageDropPercent <= 5 ? "#16A34A" : "#DC2626"} idx={3} />
                        </div>
                        <CalcComplianceBanner
                          cumple={cAudit.isValid}
                          label="Circuito conforme RIC N°4"
                          detail={cAudit.isValid ? `Sección ${cCirc.sectionMm2}mm² · Disjuntor ${cCirc.disyuntorAmp}A · Regla de Oro OK` : `Advertencias: ${cAudit.warnings.join(" / ")}`}
                          norma="RIC N°4 · NCh Elec. 4/2003"
                        />
                        <CalcResultPanel title="Detalles técnicos">
                          <CalcResultRow label="Tierra (PE)" value={`${cAudit.groundWireMm2} mm²`} mono />
                          <CalcResultRow label="Ampacidad Iz" value={`${cAudit.cableAmpacityCorregida.toFixed(0)} A`} mono />
                          <CalcResultRow label="Corriente Id" value={`${cAudit.currentIn.toFixed(1)} A`} mono />
                          <CalcResultRow label="Ocupación ducto" value={`${cAudit.ocupacionDuctoPct.toFixed(0)}%`} status={cAudit.ocupacionDuctoPct <= 40 ? "ok" : "error"} mono />
                          <CalcResultRow label="IP Rating" value={cAudit.ipRating} mono />
                          <CalcResultRow label="Regla de Oro" value={cAudit.reglaOroOk ? "✓ OK" : "✗ Falla"} status={cAudit.reglaOroOk ? "ok" : "error"} mono />
                        </CalcResultPanel>
                      </>
                    ) : (
                      <CalcResultPanel title="Resultados" emptyText="Ingresa la potencia del circuito para calcular." />
                    )}
                  </>
                }
              />
            </motion.div>
          )}


          {/* ══════════════ TAB 3: CAÍDA DE TENSIÓN ═══════════════════════ */}
          {tabActivo === "caida" && (
            <motion.div key="caida" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="caida" />
              <CalcLayout
                left={
                  <CalcSection
                    title="Verificación Caída de Tensión"
                    description="Verificación ΔV% — RIC N°3 Art. 5.1.3 · Límite: ≤3% alimentador, ≤5% total acumulado"
                    accent="#2D6BE4"
                  >
                    <CalcInputGrid cols={2}>
                      <CalcField label="Sección conductor" unit="mm²">
                        <select value={caida.seccionMm2} onChange={(e) => setD({ seccionMm2: Number(e.target.value) })} className={calcSelectCls}>
                          {SECCIONES.map((s) => <option key={s} value={s}>{s} mm²</option>)}
                        </select>
                      </CalcField>
                      <CalcField label="Corriente Id" unit="A">
                        <input type="number" value={caida.corrienteA} min={0.1} step={0.5} onChange={(e) => setD({ corrienteA: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Longitud" unit="m">
                        <input type="number" value={caida.longitudM} min={1} onChange={(e) => setD({ longitudM: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Sistema eléctrico">
                        <select value={caida.fases} onChange={(e) => setD({ fases: Number(e.target.value) as 1 | 3 })} className={calcSelectCls}>
                          <option value={1}>Monofásico (k=2)</option>
                          <option value={3}>Trifásico (k=√3)</option>
                        </select>
                      </CalcField>
                      <CalcField label="Tensión nominal" unit="V">
                        <select value={caida.voltaje} onChange={(e) => setD({ voltaje: Number(e.target.value) as 220 | 380 })} className={calcSelectCls}>
                          <option value={220}>220 V</option>
                          <option value={380}>380 V</option>
                        </select>
                      </CalcField>
                    </CalcInputGrid>
                  </CalcSection>
                }
                right={
                  <>
                    {caidaResult ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <CalcKpiCard label="ΔV absoluta" value={`${caidaResult.vDrop.toFixed(3)} V`} sub="ΔV = ρ·L·I·k / S" accent="#2D6BE4" idx={0} />
                          <CalcKpiCard label="ΔV%" value={`${caidaResult.pct.toFixed(2)} %`} sub="Alimentador ≤3% · Total ≤5%" accent={caidaResult.cumpleTerminal ? "#16A34A" : caidaResult.cumpleTotal ? "#EAB308" : "#DC2626"} idx={1} />
                          <CalcKpiCard label="Margen libre" value={`${Math.max(0, 5 - caidaResult.pct).toFixed(2)} %`} sub="Disponible total acum." accent={caidaResult.cumpleTerminal ? "#16A34A" : "#EAB308"} idx={2} />
                          <CalcKpiCard label="Ampacidad Iz" value={caidaResult.iz ? `${caidaResult.iz} A` : "—"} sub="RIC N°4 Tabla 4.1 · 30°C" accent="#7C3AED" idx={3} />
                        </div>
                        <CalcComplianceBanner
                          cumple={caidaResult.cumpleTerminal}
                          label={caidaResult.cumpleTerminal ? "Cumple ≤3% alimentador" : caidaResult.cumpleTotal ? "Solo válido como terminal (≤5%)" : "Infracción — supera ≤5%"}
                          detail={`ΔV = ${caidaResult.pct.toFixed(2)}%${caidaResult.cumpleTerminal ? ` · Margen restante: ${(5 - caidaResult.pct).toFixed(2)}%` : ""}`}
                          norma="RIC N°3 Art. 5.1.3"
                        />
                        <CalcResultPanel title="Fórmula aplicada">
                          <CalcResultRow label="ρ cobre" value="0.021" unit="Ω·mm²/m" mono />
                          <CalcResultRow label="Factor k" value={caida.fases === 1 ? "2 (monofásico)" : "√3 (trifásico)"} mono />
                          <CalcResultRow label="Longitud L" value={caida.longitudM} unit="m" mono />
                          <CalcResultRow label="Corriente Id" value={caida.corrienteA} unit="A" mono />
                          <CalcResultRow label="Sección S" value={caida.seccionMm2} unit="mm²" mono />
                          <CalcResultRow label="ΔV calculado" value={caidaResult.vDrop.toFixed(4)} unit="V" status="info" highlight mono />
                        </CalcResultPanel>
                      </>
                    ) : (
                      <CalcResultPanel title="Resultados" emptyText="Ingresa los parámetros del circuito para calcular ΔV." />
                    )}
                  </>
                }
              />
            </motion.div>
          )}


          {/* ══════════════ TAB 4: ILUMINACIÓN ════════════════════════════ */}
          {tabActivo === "iluminacion" && (
            <motion.div key="iluminacion" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="iluminacion" />
              <CalcLayout
                left={
                  <CalcSection
                    title="Iluminación (Método Lúmenes)"
                    description="Cálculo de flujo luminoso y artefactos según DS 594 MINSAL / NCh Elec."
                    accent="#2D6BE4"
                  >
                    <CalcInputGrid cols={2}>
                      <CalcField label="Tipo de recinto" colSpan={2}>
                        <select value={iluminacion.tipoRecinto} onChange={(e) => setI({ tipoRecinto: e.target.value })} className={calcSelectCls}>
                          {RECINTOS_LUX.map((r) => (
                            <option key={r.tipo} value={r.tipo}>
                              {r.tipo} — mín. {r.luxMin} lux
                            </option>
                          ))}
                        </select>
                      </CalcField>
                      <CalcField label="Largo del recinto" unit="m">
                        <input type="number" value={iluminacion.largo} min={0.5} step={0.5} onChange={(e) => setI({ largo: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Ancho del recinto" unit="m">
                        <input type="number" value={iluminacion.ancho} min={0.5} step={0.5} onChange={(e) => setI({ ancho: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Altura útil" unit="m">
                        <input type="number" value={iluminacion.alturaUtil} min={0.5} step={0.1} onChange={(e) => setI({ alturaUtil: clamp(e.target.value) })} className={calcInputCls} />
                        <p className="text-[9px] text-[var(--text-muted)] mt-1.5 leading-tight">H entre luminaria y plano</p>
                      </CalcField>
                      <CalcField label="Flujo artefacto" unit="lm">
                        <input type="number" value={iluminacion.flujoPorArtefactoLm} min={100} onChange={(e) => setI({ flujoPorArtefactoLm: clamp(e.target.value) })} className={calcInputCls} />
                        <p className="text-[9px] text-[var(--text-muted)] mt-1.5 leading-tight">Panel 60W ≈ 4800 lm</p>
                      </CalcField>
                      <CalcField label="Factor utilización η">
                        <input type="number" value={iluminacion.factorUtilizacion} min={0.1} max={1} step={0.05} onChange={(e) => setI({ factorUtilizacion: clamp(e.target.value) })} className={calcInputCls} />
                        <p className="text-[9px] text-[var(--text-muted)] mt-1.5 leading-tight">0.5–0.8 típico</p>
                      </CalcField>
                      <CalcField label="Factor mant. fm">
                        <input type="number" value={iluminacion.factorMantenimiento} min={0.5} max={1} step={0.05} onChange={(e) => setI({ factorMantenimiento: clamp(e.target.value) })} className={calcInputCls} />
                        <p className="text-[9px] text-[var(--text-muted)] mt-1.5 leading-tight">0.7–0.9 típico</p>
                      </CalcField>
                    </CalcInputGrid>
                  </CalcSection>
                }
                right={
                  <>
                    {ilumResult ? (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <CalcKpiCard label="N° artefactos" value={String(ilumResult.n)} sub={`Flujo: ${(ilumResult.n * iluminacion.flujoPorArtefactoLm).toLocaleString("es-CL")} lm`} accent="#2D6BE4" idx={0} />
                          <CalcKpiCard label="Lux real" value={`${ilumResult.luxReal.toFixed(0)} lx`} sub={`Mín. ${ilumResult.luxMin} lux — ${ilumResult.norma}`} accent={ilumResult.cumple ? "#16A34A" : "#DC2626"} idx={1} />
                          <CalcKpiCard label="Área" value={`${ilumResult.area.toFixed(1)} m²`} sub={`${iluminacion.largo}m × ${iluminacion.ancho}m`} accent="#7C3AED" idx={2} />
                          <CalcKpiCard label="Densidad W/m²" value={`${ilumResult.densidad.toFixed(1)}`} sub="Estimado ~40W/artefacto" accent="#FF6B2B" idx={3} />
                        </div>
                        <CalcComplianceBanner
                          cumple={ilumResult.cumple}
                          label={ilumResult.cumple ? "Cumple nivel mínimo" : "No cumple mínimo"}
                          detail={ilumResult.cumple ? "DS 594 MINSAL — Nivel de iluminación adecuado" : "Debe aumentar cantidad de artefactos o flujo"}
                          norma="DS 594 MINSAL"
                        />
                        <CalcResultPanel title="Memoria de Cálculo">
                          <CalcResultRow label="E_mín (lux)" value={ilumResult.luxMin} mono />
                          <CalcResultRow label="Área A (m²)" value={ilumResult.area.toFixed(1)} mono />
                          <CalcResultRow label="Flujo necesario (lm)" value={ilumResult.flujoNec.toFixed(0)} mono />
                          <CalcResultRow label="N° artefactos" value={ilumResult.n} mono highlight status="info" />
                          <CalcResultRow label="Lux calculado" value={ilumResult.luxReal.toFixed(0)} mono highlight status={ilumResult.cumple ? "ok" : "error"} />
                        </CalcResultPanel>
                      </>
                    ) : (
                      <CalcResultPanel title="Resultados" emptyText="Ingresa las dimensiones y parámetros para calcular la iluminación." />
                    )}
                  </>
                }
              />
            </motion.div>
          )}


          {/* ══════════════ TAB 5: ALIMENTADOR ═══════════════════════════ */}
          {tabActivo === "alimentador" && (
            <motion.div key="alimentador" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="alimentador" />
              <CalcLayout
                left={
                  <CalcSection
                    title="Alimentador General"
                    description="Cálculo de dimensionamiento del alimentador general según RIC N°3 y N°4."
                    accent="#2D6BE4"
                  >
                    <CalcInputGrid cols={2}>
                      <CalcField label="Tipo de Edificio">
                        <select value={alimentador.tipoEdificio} onChange={(e) => setA({ tipoEdificio: e.target.value as any })} className={calcSelectCls}>
                          <option value="VIVIENDA">Vivienda (100% + 35%)</option>
                          <option value="COMERCIO">Comercio (100%/75%/50%)</option>
                          <option value="INDUSTRIAL">Industrial (100% sin red.)</option>
                          <option value="LUGAR_REUNION">Lugar Reunión (Oblig. LH)</option>
                        </select>
                      </CalcField>
                      <CalcField label="Potencia Total" unit="W">
                        <input type="number" value={alimentador.potenciaTotalW} min={100} onChange={(e) => setA({ potenciaTotalW: clamp(e.target.value) })} className={calcInputCls} />
                        {tableroResult && (
                          <button onClick={() => setA({ potenciaTotalW: tableroResult.potenciaTotalWatts })} className="text-[9px] text-[#2D6BE4] font-medium text-left mt-1 hover:underline">
                            ↑ Importar del tablero ({tableroResult.potenciaTotalWatts} W)
                          </button>
                        )}
                      </CalcField>
                      <CalcField label="Longitud" unit="m">
                        <input type="number" value={alimentador.longitudM} min={1} onChange={(e) => setA({ longitudM: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Sistema">
                        <select value={alimentador.fases} onChange={(e) => setA({ fases: Number(e.target.value) as 1 | 3 })} className={calcSelectCls}>
                          <option value={1}>Monofásico 220V</option>
                          <option value={3}>Trifásico 380V</option>
                        </select>
                      </CalcField>
                      <CalcField label="Temperatura Amb." unit="°C">
                        <input type="number" value={alimentador.temperaturaAmbC} min={10} max={60} onChange={(e) => setA({ temperaturaAmbC: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                      <CalcField label="Conductores en ducto">
                        <input type="number" value={alimentador.numCondDucto} min={1} max={20} onChange={(e) => setA({ numCondDucto: clamp(e.target.value) })} className={calcInputCls} />
                      </CalcField>
                    </CalcInputGrid>
                  </CalcSection>
                }
                right={
                  <>
                    {alimentadorResult ? (
                      <>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                          <CalcKpiCard label="Sección (RZ1-K)" value={`${alimentadorResult.seccionMm2} mm²`} sub="Por capacidad térmica" accent="#7C3AED" idx={0} />
                          <CalcKpiCard label="Disyuntor Gral." value={`${alimentadorResult.disyuntorAmp} A`} sub="Protección In" accent="#FF6B2B" idx={1} />
                          <CalcKpiCard label="Iz Corregida" value={`${alimentadorResult.izCorregidaA.toFixed(0)} A`} sub="Capacidad transporte" accent="#2D6BE4" idx={2} />
                          <CalcKpiCard label="ΔV calculada" value={`${alimentadorResult.voltageDropPct.toFixed(2)}%`} sub="Límite ≤ 3.0%" accent={alimentadorResult.cumpleVDrop ? "#16A34A" : "#DC2626"} idx={3} />
                        </div>
                        
                        {alimentadorResult.warnings.length > 0 && (
                          <div className="mb-4">
                            {alimentadorResult.warnings.map((w, i) => (
                              <CalcWarning key={i}>{w}</CalcWarning>
                            ))}
                          </div>
                        )}
                        
                        <CalcComplianceBanner
                          cumple={alimentadorResult.cumpleVDrop && alimentadorResult.warnings.length === 0}
                          label={(alimentadorResult.cumpleVDrop && alimentadorResult.warnings.length === 0) ? "Alimentador Conforme" : "Revisar Dimensionamiento"}
                          detail={(alimentadorResult.cumpleVDrop && alimentadorResult.warnings.length === 0) ? "Cumple caída de tensión y capacidad de transporte." : "Revise las advertencias normativas."}
                          norma="RIC N°3 / RIC N°4"
                        />
                        
                        <CalcResultPanel title="Memoria de Cálculo">
                          <CalcResultRow label="Potencia Instalada" value={(alimentador.potenciaTotalW/1000).toFixed(2)} unit="kW" mono />
                          <CalcResultRow label="Factor de Demanda" value={(alimentadorResult.factorDemanda * 100).toFixed(0)} unit="%" mono highlight />
                          <CalcResultRow label="Potencia Demandada" value={(alimentadorResult.potenciaDemandadaW/1000).toFixed(2)} unit="kW" mono />
                          <CalcResultRow label="Corriente de diseño Id" value={alimentadorResult.corrienteA.toFixed(1)} unit="A" mono />
                          <CalcResultRow label="Sección obligatoria" value={`${alimentadorResult.seccionMm2} mm² (${alimentadorResult.conductorTipo})`} mono />
                          <CalcResultRow label="Disyuntor In" value={alimentadorResult.disyuntorAmp} unit="A" mono />
                          <CalcResultRow label="Capacidad Iz (corr.)" value={alimentadorResult.izCorregidaA.toFixed(0)} unit="A" mono />
                          <CalcResultRow label="ΔV (%)" value={alimentadorResult.voltageDropPct.toFixed(2)} unit="%" highlight status={alimentadorResult.cumpleVDrop ? "ok" : "error"} mono />
                        </CalcResultPanel>
                      </>
                    ) : (
                      <CalcResultPanel title="Resultados" emptyText="Ingresa los datos para calcular el alimentador general." />
                    )}
                  </>
                }
              />
            </motion.div>
          )}

          {/* ══════════════ TAB 6: IP & BPC ════════════════════════════════ */}
          {tabActivo === "ip_bpc" && (
            <motion.div key="ip_bpc" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="ip_bpc" />
              <CalcLayout
                left={
                  <CalcSection
                    title="Grados IP & Bandejas Portaconductores"
                    description="Calculadora IP (IEC 60529) y cálculo de ocupación de bandejas (BPC) según RIC N°4."
                    accent="#2D6BE4"
                  >
                    <div className="space-y-6">
                      <div className="space-y-3">
                        <p className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)]">Calculadora Grado IP</p>
                        <CalcInputGrid cols={1}>
                          <CalcField label="Sólidos (0-6)" hint="Protección contra ingreso de sólidos">
                            <div className="flex items-center gap-3">
                              <input type="range" min={0} max={6} value={estado.ipDust} onChange={(e) => setEstado(p => ({ ...p, ipDust: Number(e.target.value) }))} className="w-full accent-[#2D6BE4]" />
                              <span className="text-[18px] font-black text-[#2D6BE4] font-mono w-6">{estado.ipDust}</span>
                            </div>
                          </CalcField>
                          <CalcField label="Agua (0-8)" hint="Protección contra ingreso de agua">
                            <div className="flex items-center gap-3">
                              <input type="range" min={0} max={8} value={estado.ipWater} onChange={(e) => setEstado(p => ({ ...p, ipWater: Number(e.target.value) }))} className="w-full accent-[#7C3AED]" />
                              <span className="text-[18px] font-black text-[#7C3AED] font-mono w-6">{estado.ipWater}</span>
                            </div>
                          </CalcField>
                        </CalcInputGrid>
                      </div>
                      
                      <div className="space-y-3 pt-4 border-t border-[var(--border-subtle)]">
                        <p className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)]">Bandeja Portaconductores (BPC)</p>
                        <CalcInputGrid cols={2}>
                          <CalcField label="Ancho bandeja" unit="mm">
                            <select value={bpc.anchoBandejaMm} onChange={(e) => setBPC({ anchoBandejaMm: Number(e.target.value) })} className={calcSelectCls}>
                              {[50, 100, 150, 200, 300, 400, 500, 600].map((w) => <option key={w} value={w}>{w} mm</option>)}
                            </select>
                          </CalcField>
                          <CalcField label="Alto bandeja" unit="mm">
                            <select value={bpc.altoBandejaMm} onChange={(e) => setBPC({ altoBandejaMm: Number(e.target.value) })} className={calcSelectCls}>
                              {[35, 50, 60, 75, 100, 150].map((h) => <option key={h} value={h}>{h} mm</option>)}
                            </select>
                          </CalcField>
                        </CalcInputGrid>
                        
                        <div className="pt-2">
                          <CalcTableWrapper
                            title="Conductores en bandeja"
                            description="Añade los conductores para calcular la ocupación útil."
                            action={
                              <button onClick={addBPCCond} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2D6BE4]/10 border border-[#2D6BE4]/25 text-[#2D6BE4] rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-[#2D6BE4]/20 transition-colors">
                                <Plus size={11} /> Añadir
                              </button>
                            }
                          >
                            <table className="w-full border-collapse">
                              <thead>
                                <tr className="bg-[#0F172A]">
                                  {["Descripción", "Sección", "Cant.", ""].map(h => (
                                    <th key={h} className="px-3 py-1.5 text-[8px] font-black uppercase tracking-wider text-[var(--text-secondary)] text-left border-r border-white/5">{h}</th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                <AnimatePresence>
                                  {bpc.conductores.map((c, i) => (
                                    <motion.tr key={i} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={i % 2 === 0 ? "bg-[var(--bg-elevated)]" : "bg-[var(--bg-surface)]"}>
                                      <td className="px-2 py-1"><input value={c.descripcion} onChange={(e) => updateBPCCond(i, { descripcion: e.target.value })} className="bg-transparent border-none outline-none text-[10px] text-[var(--text-primary)] w-full" placeholder="Circuito..." /></td>
                                      <td className="px-2 py-1">
                                        <select value={c.seccionMm2} onChange={(e) => updateBPCCond(i, { seccionMm2: Number(e.target.value) })} className="bg-transparent border-none outline-none text-[10px] text-[var(--text-secondary)] w-full cursor-pointer">
                                          {SECCIONES.map(s => <option key={s} value={s}>{s} mm²</option>)}
                                        </select>
                                      </td>
                                      <td className="px-2 py-1"><input type="number" min={1} value={c.cantidad} onChange={(e) => updateBPCCond(i, { cantidad: Math.max(1, parseInt(e.target.value) || 1) })} className="bg-transparent border-none outline-none text-[11px] font-mono text-[var(--text-primary)] w-[40px] text-right" /></td>
                                      <td className="px-2 py-1 text-center">
                                        <button onClick={() => removeBPCCond(i)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors"><Trash2 size={10} /></button>
                                      </td>
                                    </motion.tr>
                                  ))}
                                </AnimatePresence>
                              </tbody>
                            </table>
                          </CalcTableWrapper>
                        </div>
                      </div>
                    </div>
                  </CalcSection>
                }
                right={
                  <>
                    <div className="grid grid-cols-2 gap-3 mb-4">
                      <CalcKpiCard label="Grado IP" value={ipResult.codigo} sub={ipResult.descripcion} accent="#2D6BE4" idx={0} />
                      {bpcResult && (
                        <CalcKpiCard label="Ocupación BPC" value={`${bpcResult.ocupacionPct.toFixed(1)} %`} sub={`${bpcResult.areaTransversalMm2.toFixed(1)} / ${(bpcResult.areaTotalMm2 * 0.4).toFixed(1)} mm²`} accent={bpcResult.cumple ? "#16A34A" : "#DC2626"} idx={1} />
                      )}
                    </div>

                    {bpcResult ? (
                      <>
                        <CalcComplianceBanner
                          cumple={bpcResult.cumple}
                          label={bpcResult.cumple ? "Ocupación BPC Conforme" : "Bandeja Saturada"}
                          detail={bpcResult.cumple ? "Cumple límite de 40% de ocupación para bandejas (RIC N°4 Art. 6.3.2)" : "Supera el 40% permitido. Debe aumentar el tamaño de la bandeja."}
                          norma="RIC N°4 Art 6.3.2"
                        />

                        <CalcResultPanel title="Desglose BPC">
                          <CalcResultRow label="Área total bandeja" value={bpcResult.areaTotalMm2} unit="mm²" mono />
                          <CalcResultRow label="Área útil (40%)" value={(bpcResult.areaTotalMm2 * 0.4).toFixed(1)} unit="mm²" mono />
                          <CalcResultRow label="Área ocupada (cables)" value={bpcResult.areaTransversalMm2.toFixed(1)} unit="mm²" mono />
                          <CalcResultRow label="Ocupación real" value={bpcResult.ocupacionPct.toFixed(2)} unit="%" highlight status={bpcResult.cumple ? "ok" : "error"} mono />
                        </CalcResultPanel>
                      </>
                    ) : (
                      <CalcResultPanel title="Desglose BPC" emptyText="Añade conductores a la bandeja para calcular la ocupación." />
                    )}
                  </>
                }
              />
            </motion.div>
          )}


          {/* ══════════════ TAB 7: DIAGRAMA UNIFILAR ═══════════════════════ */}
          {tabActivo === "diagrama" && (
            <motion.div key="diagrama" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="diagrama" />
              
              <CalcSection
                title="Configuración de Circuitos (Diagrama Unifilar)"
                description={`Tablero principal con ${unifilarCircuits.length} circuitos y ${totalKWUnifilar().toFixed(2)} kW de potencia instalada.`}
                accent="#2D6BE4"
                action={
                  <button onClick={addUnifilarCircuit} disabled={unifilarCircuits.length >= 48} className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2D6BE4]/10 border border-[#2D6BE4]/25 text-[#2D6BE4] rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-[#2D6BE4]/20 transition-colors disabled:opacity-50">
                    <Plus size={11} /> Agregar Circuito
                  </button>
                }
              >
                <div className="w-full overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
                        {["Nombre", "Tipo", "Polos", "In (A)", "Icc (kA)", "Sección (mm²)", "Conduit (mm)", "Potencia (W)", ""].map(h => (
                          <th key={h} className="px-3 py-2 text-[10px] font-black uppercase tracking-wider text-[var(--text-secondary)] text-left whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence>
                        {unifilarCircuits.map((c, i) => (
                          <motion.tr key={c.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`border-b border-[var(--border-subtle)] ${i % 2 === 0 ? "bg-[var(--bg-base)]" : "bg-[var(--bg-surface)]"}`}>
                            <td className="px-3 py-1.5">
                              <input value={c.nombre} onChange={(e) => updateUnifilarCircuit(c.id, "nombre", sanitizeString(e.target.value, 60))} className={calcInputCls} style={{ minWidth: 140, padding: "4px 8px" }} />
                            </td>
                            <td className="px-3 py-1.5">
                              <select value={c.tipo} onChange={(e) => updateUnifilarCircuit(c.id, "tipo", e.target.value as CircuitoUnifilar["tipo"])} className={calcSelectCls} style={{ minWidth: 120, padding: "4px 8px" }}>
                                {["alumbrado", "enchufes", "cocina", "bomba", "calefaccion", "climatizacion", "motor", "otro"].map(t => (
                                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                                ))}
                              </select>
                            </td>
                            {[
                              { key: "polos", min: 1, max: 3 },
                              { key: "amperios", min: 6, max: 400 },
                              { key: "kA", min: 4, max: 25 },
                              { key: "cable", min: 1.5, max: 240 },
                              { key: "conduit", min: 16, max: 110 },
                              { key: "potenciaW", min: 0, max: 50000 },
                            ].map(({ key, min, max }) => (
                              <td key={key} className="px-3 py-1.5">
                                <input type="number" min={min} max={max} value={c[key as keyof CircuitoUnifilar] as number} onChange={(e) => updateUnifilarCircuit(c.id, key as keyof CircuitoUnifilar, sanitizeNumber(e.target.value, min, max) as any)} className={calcInputCls} style={{ minWidth: 70, padding: "4px 8px", fontFamily: "monospace" }} />
                              </td>
                            ))}
                            <td className="px-3 py-1.5 text-center">
                              <button onClick={() => removeUnifilarCircuit(c.id)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors p-1"><Trash2 size={12} /></button>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              </CalcSection>
              
              <div className="bg-white rounded-2xl border border-[var(--border-default)] p-6 overflow-x-auto">
                <DiagramaSVG circuits={unifilarCircuits} />
              </div>
            </motion.div>
          )}


          {/* ══════════════ TAB 8: MEMORIA SEC ══════════════════════════════ */}
          {tabActivo === "memoria_sec" && (
            <motion.div key="memoria_sec" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }} className="space-y-6">
              <div id="memoria_sec" />
              <CalcSection
                title="Generación Memoria SEC"
                description="Datos del propietario y profesional a cargo para la generación automática de la Memoria Explicativa SEC (Anexo 1)."
                accent="#2D6BE4"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Datos propietario */}
                  <div className="space-y-4 p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-2">
                      <span>👤</span> Propietario
                    </h4>
                    <CalcInputGrid cols={2}>
                      <CalcField label="Nombre Completo">
                        <input type="text" value={prop.nombre} onChange={(e) => setProp(p => ({ ...p, nombre: sanitizeString(e.target.value, 200) }))} className={calcInputCls} placeholder="Ej. Juan Pérez" />
                      </CalcField>
                      <CalcField label="RUT">
                        <input type="text" value={prop.rut} onChange={(e) => setProp(p => ({ ...p, rut: sanitizeString(e.target.value, 20) }))} className={calcInputCls} placeholder="12.345.678-9" />
                      </CalcField>
                      <CalcField label="Teléfono">
                        <input type="text" value={prop.telefono} onChange={(e) => setProp(p => ({ ...p, telefono: sanitizeString(e.target.value, 20) }))} className={calcInputCls} placeholder="+56 9 1234 5678" />
                      </CalcField>
                      <CalcField label="Correo Electrónico">
                        <input type="email" value={prop.email} onChange={(e) => setProp(p => ({ ...p, email: sanitizeString(e.target.value, 100) }))} className={calcInputCls} placeholder="correo@ejemplo.com" />
                      </CalcField>
                      <div className="col-span-full">
                        <CalcField label="Tipo de Instalación">
                          <select value={prop.tipo} onChange={(e) => setProp(p => ({ ...p, tipo: e.target.value as any }))} className={calcSelectCls}>
                            <option value="habitacional">Habitacional</option>
                            <option value="comercial">Comercial</option>
                            <option value="industrial">Industrial</option>
                          </select>
                        </CalcField>
                      </div>
                    </CalcInputGrid>
                  </div>
                  
                  {/* Datos profesional */}
                  <div className="space-y-4 p-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]">
                    <h4 className="text-[11px] font-black uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-2">
                      <span>🔧</span> Profesional SEC
                    </h4>
                    <CalcInputGrid cols={2}>
                      <CalcField label="Nombre Completo">
                        <input type="text" value={prof.nombre} onChange={(e) => setProf(p => ({ ...p, nombre: sanitizeString(e.target.value, 200) }))} className={calcInputCls} placeholder="Ingeniero a cargo" />
                      </CalcField>
                      <CalcField label="RUT">
                        <input type="text" value={prof.rut} onChange={(e) => setProf(p => ({ ...p, rut: sanitizeString(e.target.value, 20) }))} className={calcInputCls} placeholder="12.345.678-9" />
                      </CalcField>
                      <div className="col-span-full">
                        <CalcField label="Título Profesional">
                          <input type="text" value={prof.titulo} onChange={(e) => setProf(p => ({ ...p, titulo: sanitizeString(e.target.value, 100) }))} className={calcInputCls} placeholder="Ingeniero Civil Eléctrico" />
                        </CalcField>
                      </div>
                      <div className="col-span-full">
                        <CalcField label="Registro SEC / REP">
                          <input type="text" value={prof.reg} onChange={(e) => setProf(p => ({ ...p, reg: sanitizeString(e.target.value, 50) }))} className={calcInputCls} placeholder="N° de Registro" />
                        </CalcField>
                      </div>
                    </CalcInputGrid>
                  </div>
                </div>
                
                <div className="mt-6 flex justify-end">
                  <button className="flex items-center gap-2 px-6 py-2.5 bg-[#2D6BE4] text-white rounded-xl text-[12px] font-black uppercase tracking-wider hover:bg-[#2D6BE4]/90 transition-all shadow-lg shadow-[#2D6BE4]/20">
                    Generar PDF Memoria
                  </button>
                </div>
              </CalcSection>
            </motion.div>
          )}
        </div>
      </div>
    </EngineeringPageShell>
  );
}


export default function ElectricoPage() {
  return <ElectricoPageOld />;
}
