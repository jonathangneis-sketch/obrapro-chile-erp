"use client";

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
} from "lucide-react";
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
import { useProyectoActivo } from "@/hooks/useProyectoActivo";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useProGate } from "@/hooks/useProGate";
import type { ElectricalMemoPayload } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";

// ── Constantes ───────────────────────────────────────────────────────────────
const RHO_COPPER = 0.021; // Ω·mm²/m — cobre
const SECCIONES = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50];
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

function DiagramaSVG({ circuits }: { circuits: CircuitoUnifilar[] }) {
  const N = circuits.length;
  const W = Math.max(700, 120 + N * 90);
  const H = 520;
  const BAR_Y = 160;
  const COL_START = 120;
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
      <text
        x={x + 20}
        y={y + 4}
        fontSize={8.5}
        fill="var(--text-secondary)"
        fontFamily="JetBrains Mono,monospace"
      >
        IG 25A/6kA
      </text>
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
      <text
        x={x + 32}
        y={y - 4}
        fontSize={7.5}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        2P·25A
      </text>
      <text
        x={x + 32}
        y={y + 6}
        fontSize={7.5}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        30mA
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

  const circY = BAR_Y + 50;
  const igX = 64;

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
        x={12}
        y={20}
        fontSize={11}
        fill="var(--text-secondary)"
        fontFamily="Sora,sans-serif"
        fontWeight={600}
      >
        ESQUEMA UNILINEAL — RIC D.S. 327
      </text>

      {/* Empalme SEC → Medidor */}
      <Empalme x={igX} y={44} />
      <Medidor x={igX} y={102} />

      {/* IG */}
      <IGSwitch x={igX} y={140} />

      {/* Diferencial */}
      <line
        x1={igX}
        y1={158}
        x2={igX}
        y2={BAR_Y - 14}
        stroke="var(--text-primary)"
        strokeWidth={2}
      />
      <Diferencial x={igX} y={BAR_Y - 14} />

      {/* Tierra IG */}
      <line
        x1={igX}
        y1={BAR_Y}
        x2={igX}
        y2={BAR_Y + 6}
        stroke="var(--text-primary)"
        strokeWidth={2}
      />
      <Tierra x={igX + 30} y={BAR_Y - 10} />
      <line
        x1={igX}
        y1={BAR_Y - 8}
        x2={igX + 30}
        y2={BAR_Y - 8}
        stroke="#eab308"
        strokeWidth={1.5}
        strokeDasharray="4,3"
      />

      {/* Barra de distribución */}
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
        x={igX + 6}
        y={BAR_Y - 8}
        fontSize={8}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        BARRA DISTRIBUCIÓN
      </text>

      {/* Circuitos */}
      {circuits.map((c, i) => {
        const cx = COL_START + i * COL_STEP + COL_STEP / 2;
        return (
          <g key={c.id}>
            {/* bajante desde barra */}
            <line
              x1={cx}
              y1={BAR_Y}
              x2={cx}
              y2={circY}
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
              y2={circY + 60}
              stroke="var(--text-secondary)"
              strokeWidth={1.5}
            />
            {/* Carga */}
            <Carga x={cx} y={circY + 73} tipo={c.tipo} />
            {/* Etiqueta cable */}
            <text
              x={cx + 5}
              y={circY + 38}
              fontSize={7}
              fill="var(--text-muted)"
              fontFamily="JetBrains Mono,monospace"
            >
              {c.cable}mm²
            </text>
            {/* Nombre circuito */}
            <text
              x={cx}
              y={circY + 95}
              textAnchor="middle"
              fontSize={7.5}
              fill="var(--text-secondary)"
              fontFamily="Inter,sans-serif"
            >
              {c.nombre.length > 12 ? c.nombre.slice(0, 11) + "…" : c.nombre}
            </text>
            {/* Potencia */}
            <text
              x={cx}
              y={circY + 106}
              textAnchor="middle"
              fontSize={7}
              fill="var(--text-muted)"
              fontFamily="JetBrains Mono,monospace"
            >
              {c.potenciaW}W
            </text>
          </g>
        );
      })}

      {/* Leyenda */}
      <text
        x={12}
        y={H - 18}
        fontSize={8}
        fill="var(--text-muted)"
        fontFamily="JetBrains Mono,monospace"
      >
        {`Circuitos: ${N}  |  Potencia total: ${totalKW(circuits).toFixed(2)} kW  |  IEC 60617 / RIC Chile`}
      </text>
    </svg>
  );
}

// ── Componente principal ─────────────────────────────────────────────────────
export default function ElectricoPage() {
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
  const TABS: { id: TabActiva; label: string; sub: string }[] = [
    {
      id: "tablero",
      label: "Tablero Eléctrico",
      sub: "RIC N°4 · Multi-circuito",
    },
    { id: "conductor", label: "Conductor Simple", sub: "Sección + Protección" },
    { id: "caida", label: "Caída de Tensión", sub: "RIC N°3 · ΔV%" },
    { id: "iluminacion", label: "Iluminación", sub: "Método de Lúmenes" },
    {
      id: "alimentador",
      label: "Alimentador",
      sub: "Factor Demanda · RIC N°3",
    },
    { id: "ip_bpc", label: "IP & BPC", sub: "Grados IP · Bandejas" },
    {
      id: "diagrama",
      label: "Diagrama Unifilar",
      sub: "IEC 60617 · RIC D.S. 327",
    },
    { id: "memoria_sec", label: "Memoria SEC", sub: "D.S. 327 · Firmas" },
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
      tabs={TABS.map((t) => ({ id: t.id, label: t.label }))}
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
          {true && (
            <motion.div
              key="tablero"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="tablero"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  1. Tablero Eléctrico y Auditoría RIC N°4
                </h3>
              </div>
              {/* Config tablero */}
              <div
                className="flex flex-wrap items-end gap-4 rounded-xl border p-4"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <div style={{ flex: "2 1 200px" }}>
                  <label style={labelStyle}>Nombre del tablero</label>
                  <input
                    value={nombreTablero}
                    onChange={(e) =>
                      setEstado((p) => ({
                        ...p,
                        nombreTablero: e.target.value,
                      }))
                    }
                    style={inputStyle}
                  />
                </div>
                <div style={{ flex: "0 0 140px" }}>
                  <label style={labelStyle}>Sistema</label>
                  <select
                    value={fasesTablero}
                    onChange={(e) =>
                      setEstado((p) => ({
                        ...p,
                        fasesTablero: Number(e.target.value) as 1 | 3,
                      }))
                    }
                    style={inputStyle}
                  >
                    <option value={1}>Monofásico</option>
                    <option value={3}>Trifásico</option>
                  </select>
                </div>
              </div>

              {/* KPIs */}
              {tableroResult && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {[
                    {
                      label: "P. Instalada",
                      val: `${(tableroResult.potenciaTotalWatts / 1000).toFixed(1)} kW`,
                      sub: `${circuitos.length} circuitos`,
                      accent: "#2D6BE4",
                      ok: true,
                    },
                    {
                      label: "P. Demandada",
                      val: `${(tableroResult.potenciaDemandadaWatts / 1000).toFixed(1)} kW`,
                      sub: "Factor demanda — RIC N°4 Art. 4.4.1",
                      accent: "#7C3AED",
                      ok: true,
                    },
                    {
                      label: "Empalme",
                      val: `${tableroResult.computedTablero.empalmeAmp} A`,
                      sub: tableroResult.computedTablero.tipoEmpalme,
                      accent: "#FF6B2B",
                      ok: true,
                    },
                    {
                      label: "Estado RIC",
                      val: tableroResult.isValid
                        ? "CUMPLE"
                        : `${tableroResult.complianceSummary.infractions.length} infr.`,
                      sub: `${tableroResult.complianceSummary.compliantCircuits}/${tableroResult.complianceSummary.totalCircuits} circuitos OK`,
                      accent: tableroResult.isValid ? "#16A34A" : "#DC2626",
                      ok: tableroResult.isValid,
                    },
                  ].map((k, i) => (
                    <motion.div
                      key={k.label}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="rounded-xl border p-3"
                      style={{
                        background: "var(--bg-surface)",
                        borderColor: "var(--border-default)",
                        borderTop: `2px solid ${k.accent}`,
                      }}
                    >
                      <p
                        style={{
                          fontSize: "8px",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                          color: "var(--text-muted)",
                          marginBottom: "2px",
                        }}
                      >
                        {k.label}
                      </p>
                      <p
                        style={{
                          fontSize: "15px",
                          fontWeight: 900,
                          color: k.accent,
                          fontFamily: MONO,
                          lineHeight: 1,
                          marginBottom: "2px",
                        }}
                      >
                        {k.val}
                      </p>
                      <p
                        style={{ fontSize: "8px", color: "var(--text-muted)" }}
                      >
                        {k.sub}
                      </p>
                    </motion.div>
                  ))}
                </div>
              )}

              {/* Tabla de circuitos */}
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
                      style={{
                        fontSize: "11px",
                        fontWeight: 900,
                        color: "var(--text-primary)",
                      }}
                    >
                      Circuitos del Tablero
                    </p>
                    <p style={{ fontSize: "9px", color: "var(--text-muted)" }}>
                      Selección automática de sección, disjuntor y ducto — RIC
                      N°4
                    </p>
                  </div>
                  <button
                    onClick={addCircuito}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "5px 12px",
                      borderRadius: "8px",
                      fontSize: "10px",
                      fontWeight: 900,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                      background: "rgba(45,107,228,0.10)",
                      border: "1px solid rgba(45,107,228,0.25)",
                      color: "#2D6BE4",
                      cursor: "pointer",
                    }}
                  >
                    <Plus size={11} /> Añadir
                  </button>
                </div>

                <div style={{ overflowX: "auto" }}>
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
                </div>
              </div>

              {/* Omnipolar + advertencias de diferenciales */}
              {tableroResult &&
                (tableroResult.requiresOmnipolar ||
                  tableroResult.diferentialWarnings.length > 0) && (
                  <div
                    className="rounded-xl border p-4 space-y-2"
                    style={{
                      background: "rgba(255,107,43,0.06)",
                      borderColor: "rgba(255,107,43,0.4)",
                    }}
                  >
                    {tableroResult.diferentialWarnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <AlertTriangle
                          size={12}
                          style={{
                            color: "#FF6B2B",
                            flexShrink: 0,
                            marginTop: 1,
                          }}
                        />
                        <p style={{ fontSize: "9px", color: "#FF6B2B" }}>{w}</p>
                      </div>
                    ))}
                  </div>
                )}
            </motion.div>
          )}

          {/* ══════════════ TAB 2: CONDUCTOR SIMPLE ═══════════════════════ */}
          {true && (
            <motion.div
              key="conductor"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="conductor"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  2. Conductor Simple
                </h3>
              </div>
              {/* Inputs */}
              <div
                className="rounded-xl border p-5"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 900,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "var(--text-secondary)",
                    marginBottom: "16px",
                  }}
                >
                  Datos del Circuito — RIC N°4
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label style={labelStyle}>Nombre</label>
                    <input
                      value={conductor.nombre}
                      onChange={(e) => setC({ nombre: e.target.value })}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Tipo circuito</label>
                    <select
                      value={conductor.tipo}
                      onChange={(e) =>
                        setC({ tipo: e.target.value as RICType })
                      }
                      style={inputStyle}
                    >
                      {TIPOS_RIC.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Potencia (W)</label>
                    <input
                      type="number"
                      value={conductor.potenciaW}
                      min={1}
                      onChange={(e) =>
                        setC({ potenciaW: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Longitud (m)</label>
                    <input
                      type="number"
                      value={conductor.longitudM}
                      min={1}
                      onChange={(e) =>
                        setC({ longitudM: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Sistema</label>
                    <select
                      value={conductor.fases}
                      onChange={(e) =>
                        setC({ fases: Number(e.target.value) as 1 | 3 })
                      }
                      style={inputStyle}
                    >
                      <option value={1}>Monofásico 220V</option>
                      <option value={3}>Trifásico 380V</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Ubicación</label>
                    <select
                      value={conductor.ubicacion}
                      onChange={(e) =>
                        setC({
                          ubicacion: e.target.value as
                            | "INTERIOR"
                            | "EXTERIOR"
                            | "BNUP",
                        })
                      }
                      style={inputStyle}
                    >
                      <option value="INTERIOR">Interior</option>
                      <option value="EXTERIOR">Exterior</option>
                      <option value="BNUP">BNUP</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Resultados */}
              {cCirc && cAudit && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      {
                        label: "Sección mínima",
                        val: `${cCirc.sectionMm2} mm²`,
                        sub: `H07Z1-K · RIC N°4`,
                        accent: "#2D6BE4",
                        ok: true,
                      },
                      {
                        label: "Disjuntor",
                        val: `${cCirc.disyuntorAmp} A`,
                        sub: `Id=${cAudit.currentIn.toFixed(1)}A — Regla de Oro`,
                        accent: "#7C3AED",
                        ok: cAudit.reglaOroOk,
                      },
                      {
                        label: "Ducto PVC",
                        val: cCirc.canalizacionId.toUpperCase(),
                        sub: `Ocup. ${cAudit.ocupacionDuctoPct.toFixed(0)}% ≤40%`,
                        accent: "#FF6B2B",
                        ok: cAudit.ocupacionDuctoPct <= 40,
                      },
                      {
                        label: "Caída tensión",
                        val: `${cAudit.voltageDropPercent.toFixed(2)} %`,
                        sub: "Total acum. ≤ 5.0% — RIC N°3 Art. 5.1.3",
                        accent:
                          cAudit.voltageDropPercent <= 5
                            ? "#16A34A"
                            : "#DC2626",
                        ok: cAudit.voltageDropPercent <= 5,
                      },
                    ].map((k, i) => (
                      <motion.div
                        key={k.label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: k.ok
                            ? "var(--border-default)"
                            : "rgba(220,38,38,0.4)",
                          borderTop: `2px solid ${k.accent}`,
                        }}
                      >
                        <p
                          style={{
                            fontSize: "8px",
                            fontWeight: 900,
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                            color: "var(--text-muted)",
                            marginBottom: "2px",
                          }}
                        >
                          {k.label}
                        </p>
                        <p
                          style={{
                            fontSize: "22px",
                            fontWeight: 900,
                            color: k.accent,
                            fontFamily: MONO,
                            lineHeight: 1,
                            marginBottom: "2px",
                          }}
                        >
                          {k.val}
                        </p>
                        <p
                          style={{
                            fontSize: "8px",
                            color: "var(--text-muted)",
                          }}
                        >
                          {k.sub}
                        </p>
                      </motion.div>
                    ))}
                  </div>

                  {/* Detalles adicionales */}
                  <div
                    className="rounded-xl border p-5"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
                      {[
                        {
                          label: "Tierra (PE)",
                          val: `${cAudit.groundWireMm2} mm²`,
                        },
                        {
                          label: "Ampacidad Iz",
                          val: `${cAudit.cableAmpacityCorregida.toFixed(0)} A`,
                        },
                        {
                          label: "Corriente Id",
                          val: `${cAudit.currentIn.toFixed(1)} A`,
                        },
                        {
                          label: "Ocup. ducto",
                          val: `${cAudit.ocupacionDuctoPct.toFixed(0)}%`,
                        },
                        { label: "IP", val: cAudit.ipRating },
                        {
                          label: "Regla de Oro",
                          val: cAudit.reglaOroOk ? "✓ OK" : "✗ Falla",
                        },
                      ].map(({ label, val }) => (
                        <div key={label}>
                          <p
                            style={{
                              fontSize: "8px",
                              fontWeight: 900,
                              textTransform: "uppercase",
                              letterSpacing: "0.1em",
                              color: "var(--text-muted)",
                            }}
                          >
                            {label}
                          </p>
                          <p
                            style={{
                              fontSize: "13px",
                              fontWeight: 900,
                              color: "var(--text-primary)",
                              fontFamily: MONO,
                              marginTop: "2px",
                            }}
                          >
                            {val}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {cAudit.warnings.length > 0 && (
                    <div
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{
                        background: "rgba(220,38,38,0.04)",
                        borderColor: "rgba(220,38,38,0.3)",
                      }}
                    >
                      {cAudit.warnings.map((w, i) => (
                        <p
                          key={i}
                          className="flex items-start gap-2"
                          style={{ fontSize: "9px", color: "#DC2626" }}
                        >
                          <AlertTriangle
                            size={10}
                            style={{ flexShrink: 0, marginTop: 1 }}
                          />
                          {w}
                        </p>
                      ))}
                    </div>
                  )}

                  {cAudit.warnings.length === 0 && (
                    <div
                      className="rounded-xl border p-4 flex items-center gap-3"
                      style={{
                        background: "rgba(22,163,74,0.05)",
                        borderColor: "rgba(22,163,74,0.3)",
                      }}
                    >
                      <CheckCircle2
                        size={16}
                        style={{ color: "#16A34A", flexShrink: 0 }}
                      />
                      <p
                        style={{
                          fontSize: "10px",
                          fontWeight: 900,
                          color: "#16A34A",
                        }}
                      >
                        Circuito conforme — Regla de Oro, ΔV y ocupación ducto
                        dentro de límites RIC N°4.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 3: CAÍDA DE TENSIÓN ═══════════════════════ */}
          {true && (
            <motion.div
              key="caida"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="caida"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  3. Caída de Tensión
                </h3>
              </div>
              {/* Inputs */}
              <div
                className="rounded-xl border p-5"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 900,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "var(--text-secondary)",
                    marginBottom: "16px",
                  }}
                >
                  Verificación ΔV — RIC N°3 Art. 5.1.3
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label style={labelStyle}>Sección conductor (mm²)</label>
                    <select
                      value={caida.seccionMm2}
                      onChange={(e) =>
                        setD({ seccionMm2: Number(e.target.value) })
                      }
                      style={inputStyle}
                    >
                      {SECCIONES.map((s) => (
                        <option key={s} value={s}>
                          {s} mm²
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Corriente Id (A)</label>
                    <input
                      type="number"
                      value={caida.corrienteA}
                      min={0.1}
                      step={0.5}
                      onChange={(e) =>
                        setD({ corrienteA: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Longitud (m)</label>
                    <input
                      type="number"
                      value={caida.longitudM}
                      min={1}
                      onChange={(e) =>
                        setD({ longitudM: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Sistema</label>
                    <select
                      value={caida.fases}
                      onChange={(e) =>
                        setD({ fases: Number(e.target.value) as 1 | 3 })
                      }
                      style={inputStyle}
                    >
                      <option value={1}>Monofásico (k=2)</option>
                      <option value={3}>Trifásico (k=√3)</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Tensión nominal (V)</label>
                    <select
                      value={caida.voltaje}
                      onChange={(e) =>
                        setD({ voltaje: Number(e.target.value) as 220 | 380 })
                      }
                      style={inputStyle}
                    >
                      <option value={220}>220 V</option>
                      <option value={380}>380 V</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* KPI resultado */}
              {caidaResult && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      {
                        label: "ΔV absoluta",
                        val: `${caidaResult.vDrop.toFixed(3)} V`,
                        sub: "ΔV = ρ·L·I·k / S",
                        accent: "#2D6BE4",
                        ok: true,
                      },
                      {
                        label: "ΔV% circuito",
                        val: `${caidaResult.pct.toFixed(2)} %`,
                        sub: "Alimentador ≤ 3.0% · Terminal: total ≤ 5.0%",
                        accent: caidaResult.cumpleTerminal
                          ? "#16A34A"
                          : caidaResult.cumpleTotal
                            ? "#EAB308"
                            : "#DC2626",
                        ok: caidaResult.cumpleTotal,
                      },
                      {
                        label: "Margen restante",
                        val: `${Math.max(0, 5 - caidaResult.pct).toFixed(2)} %`,
                        sub: "Disponible para terminal si este es alimentador",
                        accent: caidaResult.cumpleTerminal
                          ? "#16A34A"
                          : "#EAB308",
                        ok: caidaResult.cumpleTotal,
                      },
                      {
                        label: "Ampacidad Iz",
                        val: caidaResult.iz ? `${caidaResult.iz} A` : "—",
                        sub: "RIC N°4 Tabla 4.1 · 30°C",
                        accent: "#7C3AED",
                        ok: true,
                      },
                    ].map((k, i) => (
                      <motion.div
                        key={k.label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: k.ok
                            ? "var(--border-default)"
                            : "rgba(220,38,38,0.4)",
                          borderTop: `2px solid ${k.accent}`,
                        }}
                      >
                        <p
                          style={{
                            fontSize: "8px",
                            fontWeight: 900,
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                            color: "var(--text-muted)",
                            marginBottom: "2px",
                          }}
                        >
                          {k.label}
                        </p>
                        <p
                          style={{
                            fontSize: "24px",
                            fontWeight: 900,
                            color: k.accent,
                            fontFamily: MONO,
                            lineHeight: 1,
                            marginBottom: "2px",
                          }}
                        >
                          {k.val}
                        </p>
                        <p
                          style={{
                            fontSize: "8px",
                            color: "var(--text-muted)",
                          }}
                        >
                          {k.sub}
                        </p>
                      </motion.div>
                    ))}
                  </div>

                  {/* Diagnóstico */}
                  <div
                    className="rounded-xl border p-4 flex items-start gap-3"
                    style={{
                      background: caidaResult.cumpleTerminal
                        ? "rgba(22,163,74,0.05)"
                        : "rgba(220,38,38,0.05)",
                      borderColor: caidaResult.cumpleTerminal
                        ? "rgba(22,163,74,0.3)"
                        : "rgba(220,38,38,0.3)",
                    }}
                  >
                    {caidaResult.cumpleTerminal ? (
                      <CheckCircle2
                        size={16}
                        style={{
                          color: "#16A34A",
                          flexShrink: 0,
                          marginTop: 1,
                        }}
                      />
                    ) : (
                      <AlertTriangle
                        size={16}
                        style={{
                          color: "#DC2626",
                          flexShrink: 0,
                          marginTop: 1,
                        }}
                      />
                    )}
                    <div>
                      <p
                        style={{
                          fontSize: "10px",
                          fontWeight: 900,
                          color: caidaResult.cumpleTerminal
                            ? "#16A34A"
                            : "#DC2626",
                        }}
                      >
                        {caidaResult.cumpleTerminal
                          ? "Cumple límite alimentador ≤3%"
                          : caidaResult.cumpleTotal
                            ? "Supera ≤3% — válido solo como circuito terminal (≤5% acum.)"
                            : "Infracción — supera ≤5% acumulado máximo"}
                      </p>
                      <p
                        style={{
                          fontSize: "9px",
                          color: "var(--text-secondary)",
                          marginTop: "2px",
                        }}
                      >
                        {caidaResult.cumpleTerminal
                          ? `ΔV = ${caidaResult.pct.toFixed(2)}% ≤ 3.0% — Alimentador conforme RIC N°3 Art. 5.1.3. Margen restante para circuito terminal: ${(5 - caidaResult.pct).toFixed(2)}%.`
                          : caidaResult.cumpleTotal
                            ? `ΔV = ${caidaResult.pct.toFixed(2)}% — Supera ≤3% del alimentador. Válido solo si este es el circuito terminal y el alimentador tiene ΔV ≤ ${(5 - caidaResult.pct).toFixed(2)}%.`
                            : `ΔV = ${caidaResult.pct.toFixed(2)}% > 5.0% — Infracción RIC N°3 Art. 5.1.3. Aumentar sección o reducir longitud.`}
                      </p>
                      <p
                        style={{
                          fontSize: "9px",
                          color: "var(--text-muted)",
                          marginTop: "6px",
                          fontFamily: MONO,
                        }}
                      >
                        ΔV = 0.021 × {caida.longitudM} × {caida.corrienteA} ×{" "}
                        {caida.fases === 1 ? "2" : "√3"} / {caida.seccionMm2} ={" "}
                        {caidaResult.vDrop.toFixed(4)} V →{" "}
                        {caidaResult.pct.toFixed(2)}%
                      </p>
                    </div>
                  </div>

                  {/* Tabla comparativa secciones */}
                  <div
                    className="rounded-xl overflow-hidden border"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div
                      className="px-4 py-2.5 border-b"
                      style={{
                        background: "var(--bg-elevated)",
                        borderColor: "var(--border-default)",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "11px",
                          fontWeight: 900,
                          color: "var(--text-primary)",
                        }}
                      >
                        Comparativa de secciones — Id = {caida.corrienteA} A · L
                        = {caida.longitudM} m
                      </p>
                    </div>
                    <div style={{ overflowX: "auto" }}>
                      <table className="w-full border-collapse">
                        <thead>
                          <tr style={{ background: "#0F172A" }}>
                            {[
                              "Sección",
                              "Ampacidad",
                              "ΔV (V)",
                              "ΔV%",
                              "Terminal ≤3%",
                              "Total ≤5%",
                            ].map((h) => (
                              <th
                                key={h}
                                style={{
                                  padding: "5px 12px",
                                  fontSize: "7.5px",
                                  fontWeight: 900,
                                  letterSpacing: "0.1em",
                                  textTransform: "uppercase",
                                  color: "var(--text-secondary)",
                                  textAlign: "right",
                                  borderRight:
                                    "1px solid rgba(255,255,255,0.04)",
                                }}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {SECCIONES.map((s, i) => {
                            const k = caida.fases === 3 ? Math.sqrt(3) : 2;
                            const vd =
                              (k *
                                caida.longitudM *
                                caida.corrienteA *
                                RHO_COPPER) /
                              s;
                            const p = (vd / caida.voltaje) * 100;
                            const okT = p <= 3;
                            const ok5 = p <= 5;
                            const isSel = s === caida.seccionMm2;
                            const cond = CONDUCTORES_RIC_4.find(
                              (c) => c.seccionMm2 === s,
                            );
                            const rowBase = isSel
                              ? "rgba(45,107,228,0.08)"
                              : i % 2 === 0
                                ? "var(--bg-elevated)"
                                : "var(--bg-surface)";

                            return (
                              <tr
                                key={s}
                                style={{
                                  borderBottom:
                                    "1px solid var(--border-subtle)",
                                  background: rowBase,
                                  outline: isSel ? "1px solid #2D6BE4" : "none",
                                  outlineOffset: "-1px",
                                }}
                              >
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
                                      fontWeight: isSel ? 900 : 600,
                                      color: isSel
                                        ? "#2D6BE4"
                                        : "var(--text-primary)",
                                    }}
                                  >
                                    {s} mm²{isSel ? " ◀" : ""}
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
                                    {cond?.capacidadAmp ?? "—"} A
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
                                    {vd.toFixed(3)}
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
                                      color: okT
                                        ? "#16A34A"
                                        : ok5
                                          ? "#EAB308"
                                          : "#DC2626",
                                    }}
                                  >
                                    {p.toFixed(2)}%
                                  </span>
                                </td>
                                <td
                                  style={{
                                    padding: "5px 12px",
                                    textAlign: "right",
                                  }}
                                >
                                  {okT ? (
                                    <CheckCircle2
                                      size={12}
                                      style={{
                                        color: "#16A34A",
                                        marginLeft: "auto",
                                      }}
                                    />
                                  ) : (
                                    <AlertTriangle
                                      size={12}
                                      style={{
                                        color: "#DC2626",
                                        marginLeft: "auto",
                                      }}
                                    />
                                  )}
                                </td>
                                <td
                                  style={{
                                    padding: "5px 12px",
                                    textAlign: "right",
                                  }}
                                >
                                  {ok5 ? (
                                    <CheckCircle2
                                      size={12}
                                      style={{
                                        color: "#16A34A",
                                        marginLeft: "auto",
                                      }}
                                    />
                                  ) : (
                                    <AlertTriangle
                                      size={12}
                                      style={{
                                        color: "#DC2626",
                                        marginLeft: "auto",
                                      }}
                                    />
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 4: ILUMINACIÓN ════════════════════════════ */}
          {true && (
            <motion.div
              key="iluminacion"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="iluminacion"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  4. Iluminación (Método Lúmenes)
                </h3>
              </div>
              <div
                className="rounded-xl border p-5"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 900,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "var(--text-secondary)",
                    marginBottom: "16px",
                  }}
                >
                  Método de Lúmenes — DS 594 MINSAL / NCh Elec
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label style={labelStyle}>Tipo de recinto</label>
                    <select
                      value={iluminacion.tipoRecinto}
                      onChange={(e) => setI({ tipoRecinto: e.target.value })}
                      style={inputStyle}
                    >
                      {RECINTOS_LUX.map((r) => (
                        <option key={r.tipo} value={r.tipo}>
                          {r.tipo} — mín. {r.luxMin} lux
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Largo del recinto (m)</label>
                    <input
                      type="number"
                      value={iluminacion.largo}
                      min={0.5}
                      step={0.5}
                      onChange={(e) => setI({ largo: clamp(e.target.value) })}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Ancho del recinto (m)</label>
                    <input
                      type="number"
                      value={iluminacion.ancho}
                      min={0.5}
                      step={0.5}
                      onChange={(e) => setI({ ancho: clamp(e.target.value) })}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Altura útil (m)</label>
                    <input
                      type="number"
                      value={iluminacion.alturaUtil}
                      min={0.5}
                      step={0.1}
                      onChange={(e) =>
                        setI({ alturaUtil: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: "8px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      H entre luminaria y plano de trabajo
                    </p>
                  </div>
                  <div>
                    <label style={labelStyle}>Flujo por artefacto (lm)</label>
                    <input
                      type="number"
                      value={iluminacion.flujoPorArtefactoLm}
                      min={100}
                      onChange={(e) =>
                        setI({ flujoPorArtefactoLm: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: "8px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      Panel 60W ≈ 4800 lm · Downlight 15W ≈ 1200 lm
                    </p>
                  </div>
                  <div>
                    <label style={labelStyle}>Factor utilización η</label>
                    <input
                      type="number"
                      value={iluminacion.factorUtilizacion}
                      min={0.1}
                      max={1}
                      step={0.05}
                      onChange={(e) =>
                        setI({ factorUtilizacion: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: "8px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      0.5–0.8 según geometría y reflectancias
                    </p>
                  </div>
                  <div>
                    <label style={labelStyle}>Factor mantenimiento fm</label>
                    <input
                      type="number"
                      value={iluminacion.factorMantenimiento}
                      min={0.5}
                      max={1}
                      step={0.05}
                      onChange={(e) =>
                        setI({ factorMantenimiento: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: "8px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      0.7–0.9 · depreciación lúmenes y suciedad
                    </p>
                  </div>
                </div>
              </div>

              {ilumResult && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      {
                        label: "N° artefactos",
                        val: String(ilumResult.n),
                        sub: `Flujo total: ${(ilumResult.n * iluminacion.flujoPorArtefactoLm).toLocaleString("es-CL")} lm`,
                        accent: "#2D6BE4",
                      },
                      {
                        label: "Lux real",
                        val: `${ilumResult.luxReal.toFixed(0)} lx`,
                        sub: `Mínimo ${ilumResult.luxMin} lux — ${ilumResult.norma}`,
                        accent: ilumResult.cumple ? "#16A34A" : "#DC2626",
                      },
                      {
                        label: "Área",
                        val: `${ilumResult.area.toFixed(1)} m²`,
                        sub: `${iluminacion.largo}m × ${iluminacion.ancho}m`,
                        accent: "#7C3AED",
                      },
                      {
                        label: "Densidad",
                        val: `${ilumResult.densidad.toFixed(1)} W/m²`,
                        sub: "Estimado ~40W/artefacto",
                        accent: "#FF6B2B",
                      },
                    ].map((k, i) => (
                      <motion.div
                        key={k.label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: "var(--border-default)",
                          borderTop: `2px solid ${k.accent}`,
                        }}
                      >
                        <p
                          style={{
                            fontSize: "8px",
                            fontWeight: 900,
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                            color: "var(--text-muted)",
                            marginBottom: "2px",
                          }}
                        >
                          {k.label}
                        </p>
                        <p
                          style={{
                            fontSize: "24px",
                            fontWeight: 900,
                            color: k.accent,
                            fontFamily: MONO,
                            lineHeight: 1,
                            marginBottom: "2px",
                          }}
                        >
                          {k.val}
                        </p>
                        <p
                          style={{
                            fontSize: "8px",
                            color: "var(--text-muted)",
                          }}
                        >
                          {k.sub}
                        </p>
                      </motion.div>
                    ))}
                  </div>

                  {/* Memoria de cálculo */}
                  <div
                    className="rounded-xl border p-5"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "10px",
                        fontWeight: 900,
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                        color: "var(--text-secondary)",
                        marginBottom: "12px",
                      }}
                    >
                      Memoria de Cálculo — Método de Lúmenes
                    </p>
                    <div
                      className="space-y-1.5"
                      style={{ fontFamily: MONO, fontSize: "10px" }}
                    >
                      {[
                        `E_mín = ${ilumResult.luxMin} lux  [${iluminacion.tipoRecinto} — ${ilumResult.norma}]`,
                        `A = ${iluminacion.largo} × ${iluminacion.ancho} = ${ilumResult.area.toFixed(1)} m²`,
                        `Φ_nec = (E × A) / (η × fm) = (${ilumResult.luxMin} × ${ilumResult.area.toFixed(1)}) / (${iluminacion.factorUtilizacion} × ${iluminacion.factorMantenimiento}) = ${ilumResult.flujoNec.toFixed(0)} lm`,
                        `N = ⌈ Φ_nec / Φ_artefacto ⌉ = ⌈ ${ilumResult.flujoNec.toFixed(0)} / ${iluminacion.flujoPorArtefactoLm} ⌉ = ${ilumResult.n} artefactos`,
                        `E_real = (N × Φ × η × fm) / A = (${ilumResult.n} × ${iluminacion.flujoPorArtefactoLm} × ${iluminacion.factorUtilizacion} × ${iluminacion.factorMantenimiento}) / ${ilumResult.area.toFixed(1)} = ${ilumResult.luxReal.toFixed(0)} lux`,
                      ].map((line, i) => (
                        <p
                          key={i}
                          style={{
                            color:
                              i === 4
                                ? ilumResult.cumple
                                  ? "#16A34A"
                                  : "#DC2626"
                                : "var(--text-secondary)",
                          }}
                        >
                          {line}
                        </p>
                      ))}
                    </div>
                    <div
                      className="mt-4 flex items-center gap-2"
                      style={{
                        fontSize: "9px",
                        fontWeight: 900,
                        color: ilumResult.cumple ? "#16A34A" : "#DC2626",
                      }}
                    >
                      {ilumResult.cumple ? (
                        <>
                          <CheckCircle2 size={12} /> Cumple nivel mínimo de
                          iluminación DS 594 MINSAL
                        </>
                      ) : (
                        <>
                          <AlertTriangle size={12} /> No cumple — aumentar
                          artefactos o flujo luminoso
                        </>
                      )}
                    </div>
                  </div>

                  {/* Tabla niveles de referencia */}
                  <div
                    className="rounded-xl overflow-hidden border"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div
                      className="px-4 py-2.5 border-b"
                      style={{
                        background: "var(--bg-elevated)",
                        borderColor: "var(--border-default)",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "11px",
                          fontWeight: 900,
                          color: "var(--text-primary)",
                        }}
                      >
                        Niveles de iluminación — DS 594 MINSAL
                      </p>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr style={{ background: "#0F172A" }}>
                          {["Tipo de recinto", "Lux mínimo", "Norma"].map(
                            (h) => (
                              <th
                                key={h}
                                style={{
                                  padding: "5px 12px",
                                  fontSize: "7.5px",
                                  fontWeight: 900,
                                  letterSpacing: "0.1em",
                                  textTransform: "uppercase",
                                  color: "var(--text-secondary)",
                                  textAlign: "left",
                                  borderRight:
                                    "1px solid rgba(255,255,255,0.04)",
                                }}
                              >
                                {h}
                              </th>
                            ),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {RECINTOS_LUX.map((r, i) => {
                          const isSel = r.tipo === iluminacion.tipoRecinto;
                          return (
                            <tr
                              key={r.tipo}
                              style={{
                                borderBottom: "1px solid var(--border-subtle)",
                                background: isSel
                                  ? "rgba(45,107,228,0.08)"
                                  : i % 2 === 0
                                    ? "var(--bg-elevated)"
                                    : "var(--bg-surface)",
                                outline: isSel ? "1px solid #2D6BE4" : "none",
                                outlineOffset: "-1px",
                              }}
                            >
                              <td
                                style={{
                                  padding: "5px 12px",
                                  fontSize: "10px",
                                  fontWeight: isSel ? 700 : 400,
                                  color: isSel
                                    ? "#2D6BE4"
                                    : "var(--text-primary)",
                                }}
                              >
                                {r.tipo}
                                {isSel ? " ◀" : ""}
                              </td>
                              <td
                                style={{
                                  padding: "5px 12px",
                                  fontFamily: MONO,
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: "#EAB308",
                                }}
                              >
                                {r.luxMin} lux
                              </td>
                              <td
                                style={{
                                  padding: "5px 12px",
                                  fontSize: "9px",
                                  color: "var(--text-muted)",
                                }}
                              >
                                {r.norma}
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
          )}

          {/* ══════════════ TAB 5: ALIMENTADOR ═══════════════════════════ */}
          {true && (
            <motion.div
              key="alimentador"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="alimentador"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  5. Alimentador General
                </h3>
              </div>
              <div
                className="rounded-xl border p-5"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 900,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "var(--text-secondary)",
                    marginBottom: "16px",
                  }}
                >
                  Alimentador Principal — RIC N°3 Tabla 3.1 · Factor de Demanda
                </p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <label style={labelStyle}>Tipo de edificio</label>
                    <select
                      value={alimentador.tipoEdificio}
                      onChange={(e) =>
                        setA({ tipoEdificio: e.target.value as TipoEdificio })
                      }
                      style={inputStyle}
                    >
                      <option value="VIVIENDA">Vivienda (100% + 35%)</option>
                      <option value="COMERCIO">Comercio (100%/75%/50%)</option>
                      <option value="INDUSTRIAL">
                        Industrial (100% — sin reducción)
                      </option>
                      <option value="LUGAR_REUNION">
                        Lugar de Reunión (100% + LH obligatorio)
                      </option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>
                      Potencia instalada total (W)
                    </label>
                    <input
                      type="number"
                      value={alimentador.potenciaTotalW}
                      min={100}
                      onChange={(e) =>
                        setA({ potenciaTotalW: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    {tableroResult && (
                      <button
                        onClick={() =>
                          setA({
                            potenciaTotalW: tableroResult.potenciaTotalWatts,
                          })
                        }
                        style={{
                          fontSize: "8px",
                          color: "#2D6BE4",
                          background: "none",
                          border: "none",
                          cursor: "pointer",
                          marginTop: "2px",
                          padding: 0,
                        }}
                      >
                        ↑ Importar del tablero (
                        {tableroResult.potenciaTotalWatts} W)
                      </button>
                    )}
                  </div>
                  <div>
                    <label style={labelStyle}>Longitud alimentador (m)</label>
                    <input
                      type="number"
                      value={alimentador.longitudM}
                      min={1}
                      onChange={(e) =>
                        setA({ longitudM: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>Sistema</label>
                    <select
                      value={alimentador.fases}
                      onChange={(e) =>
                        setA({ fases: Number(e.target.value) as 1 | 3 })
                      }
                      style={inputStyle}
                    >
                      <option value={1}>Monofásico 220V</option>
                      <option value={3}>Trifásico 380V</option>
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Temperatura ambiente (°C)</label>
                    <input
                      type="number"
                      value={alimentador.temperaturaAmbC}
                      min={10}
                      max={60}
                      onChange={(e) =>
                        setA({ temperaturaAmbC: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: "8px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      f_t aplicado si &gt; 30°C — RIC N°4 Tabla 4.2
                    </p>
                  </div>
                  <div>
                    <label style={labelStyle}>N° conductores en ducto</label>
                    <input
                      type="number"
                      value={alimentador.numCondDucto}
                      min={1}
                      max={20}
                      onChange={(e) =>
                        setA({ numCondDucto: clamp(e.target.value) })
                      }
                      style={inputStyle}
                    />
                    <p
                      style={{
                        fontSize: "8px",
                        color: "var(--text-muted)",
                        marginTop: "2px",
                      }}
                    >
                      f_n aplicado si ≥4 conductores — RIC N°4 Tabla 4.3
                    </p>
                  </div>
                </div>
              </div>

              {alimentadorResult && (
                <div className="space-y-3">
                  {/* Factor demanda display */}
                  <div
                    className="rounded-xl border p-4 flex items-center gap-6"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div>
                      <p
                        style={{
                          fontSize: "8px",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                          color: "var(--text-muted)",
                        }}
                      >
                        P. Instalada
                      </p>
                      <p
                        style={{
                          fontSize: "18px",
                          fontWeight: 900,
                          color: "var(--text-primary)",
                          fontFamily: MONO,
                        }}
                      >
                        {(alimentador.potenciaTotalW / 1000).toFixed(2)} kW
                      </p>
                    </div>
                    <div
                      style={{ fontSize: "22px", color: "var(--text-muted)" }}
                    >
                      ×
                    </div>
                    <div>
                      <p
                        style={{
                          fontSize: "8px",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                          color: "var(--text-muted)",
                        }}
                      >
                        Factor Demanda
                      </p>
                      <p
                        style={{
                          fontSize: "18px",
                          fontWeight: 900,
                          color: "#7C3AED",
                          fontFamily: MONO,
                        }}
                      >
                        {(alimentadorResult.factorDemanda * 100).toFixed(0)}%
                      </p>
                    </div>
                    <div
                      style={{ fontSize: "22px", color: "var(--text-muted)" }}
                    >
                      =
                    </div>
                    <div>
                      <p
                        style={{
                          fontSize: "8px",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                          color: "var(--text-muted)",
                        }}
                      >
                        P. Demandada
                      </p>
                      <p
                        style={{
                          fontSize: "18px",
                          fontWeight: 900,
                          color: "#2D6BE4",
                          fontFamily: MONO,
                        }}
                      >
                        {(alimentadorResult.potenciaDemandadaW / 1000).toFixed(
                          2,
                        )}{" "}
                        kW
                      </p>
                    </div>
                    <div style={{ marginLeft: "auto", textAlign: "right" }}>
                      <p
                        style={{ fontSize: "8px", color: "var(--text-muted)" }}
                      >
                        {alimentadorResult.normRef}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      {
                        label: "Corriente Id",
                        val: `${alimentadorResult.corrienteA.toFixed(1)} A`,
                        sub: "Corriente de diseño demandada",
                        accent: "#2D6BE4",
                        ok: true,
                      },
                      {
                        label: "Sección RZ1-K",
                        val: `${alimentadorResult.seccionMm2} mm²`,
                        sub: "Obligatorio RZ1-K — sin empalmes",
                        accent: "#7C3AED",
                        ok: true,
                      },
                      {
                        label: "Disjuntor gral.",
                        val: `${alimentadorResult.disyuntorAmp} A`,
                        sub: `Iz_corr = ${alimentadorResult.izCorregidaA.toFixed(0)}A`,
                        accent: "#FF6B2B",
                        ok: true,
                      },
                      {
                        label: "ΔV alimentador",
                        val: `${alimentadorResult.voltageDropPct.toFixed(2)}%`,
                        sub: "Límite ≤ 3.0% — RIC N°3 Art. 5.1.3",
                        accent: alimentadorResult.cumpleVDrop
                          ? "#16A34A"
                          : "#DC2626",
                        ok: alimentadorResult.cumpleVDrop,
                      },
                    ].map((k, i) => (
                      <motion.div
                        key={k.label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: k.ok
                            ? "var(--border-default)"
                            : "rgba(220,38,38,0.4)",
                          borderTop: `2px solid ${k.accent}`,
                        }}
                      >
                        <p
                          style={{
                            fontSize: "8px",
                            fontWeight: 900,
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                            color: "var(--text-muted)",
                            marginBottom: "2px",
                          }}
                        >
                          {k.label}
                        </p>
                        <p
                          style={{
                            fontSize: "22px",
                            fontWeight: 900,
                            color: k.accent,
                            fontFamily: MONO,
                            lineHeight: 1,
                            marginBottom: "2px",
                          }}
                        >
                          {k.val}
                        </p>
                        <p
                          style={{
                            fontSize: "8px",
                            color: "var(--text-muted)",
                          }}
                        >
                          {k.sub}
                        </p>
                      </motion.div>
                    ))}
                  </div>

                  {alimentadorResult.warnings.length > 0 && (
                    <div
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{
                        background:
                          alimentador.tipoEdificio === "LUGAR_REUNION"
                            ? "rgba(220,38,38,0.05)"
                            : "rgba(234,179,8,0.05)",
                        borderColor:
                          alimentador.tipoEdificio === "LUGAR_REUNION"
                            ? "rgba(220,38,38,0.3)"
                            : "rgba(234,179,8,0.3)",
                      }}
                    >
                      {alimentadorResult.warnings.map((w, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <AlertTriangle
                            size={11}
                            style={{
                              color:
                                alimentador.tipoEdificio === "LUGAR_REUNION"
                                  ? "#DC2626"
                                  : "#EAB308",
                              flexShrink: 0,
                              marginTop: 1,
                            }}
                          />
                          <p
                            style={{
                              fontSize: "9px",
                              color:
                                alimentador.tipoEdificio === "LUGAR_REUNION"
                                  ? "#DC2626"
                                  : "#92400E",
                            }}
                          >
                            {w}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Tabla de factores de demanda por tipo */}
                  <div
                    className="rounded-xl overflow-hidden border"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div
                      className="px-4 py-2.5 border-b"
                      style={{
                        background: "var(--bg-elevated)",
                        borderColor: "var(--border-default)",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "11px",
                          fontWeight: 900,
                          color: "var(--text-primary)",
                        }}
                      >
                        Tabla de Factores de Demanda — RIC N°3 Tabla 3.1
                      </p>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr style={{ background: "#0F172A" }}>
                          {[
                            "Tipo edificio",
                            "Tramo 1",
                            "Tramo 2",
                            "Tramo 3",
                            "Material",
                          ].map((h) => (
                            <th
                              key={h}
                              style={{
                                padding: "5px 12px",
                                fontSize: "7.5px",
                                fontWeight: 900,
                                letterSpacing: "0.1em",
                                textTransform: "uppercase",
                                color: "var(--text-secondary)",
                                textAlign: "left",
                                borderRight: "1px solid rgba(255,255,255,0.04)",
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          {
                            tipo: "VIVIENDA",
                            t1: "100% ≤3 kW",
                            t2: "35% excedente",
                            t3: "—",
                            mat: "RZ1-K / H07Z1-K",
                            sel: alimentador.tipoEdificio === "VIVIENDA",
                          },
                          {
                            tipo: "COMERCIO",
                            t1: "100% ≤3 kW",
                            t2: "75% 3–10 kW",
                            t3: "50% >10 kW",
                            mat: "RZ1-K / H07Z1-K",
                            sel: alimentador.tipoEdificio === "COMERCIO",
                          },
                          {
                            tipo: "INDUSTRIAL",
                            t1: "100%",
                            t2: "—",
                            t3: "—",
                            mat: "RZ1-K recomendado",
                            sel: alimentador.tipoEdificio === "INDUSTRIAL",
                          },
                          {
                            tipo: "LUGAR REUNIÓN",
                            t1: "100%",
                            t2: "—",
                            t3: "—",
                            mat: "RZ1-K / H07Z1-K OBLIGATORIO",
                            sel: alimentador.tipoEdificio === "LUGAR_REUNION",
                          },
                        ].map((r, i) => (
                          <tr
                            key={r.tipo}
                            style={{
                              borderBottom: "1px solid var(--border-subtle)",
                              background: r.sel
                                ? "rgba(45,107,228,0.08)"
                                : i % 2 === 0
                                  ? "var(--bg-elevated)"
                                  : "var(--bg-surface)",
                              outline: r.sel ? "1px solid #2D6BE4" : "none",
                              outlineOffset: "-1px",
                            }}
                          >
                            <td
                              style={{
                                padding: "5px 12px",
                                fontSize: "10px",
                                fontWeight: r.sel ? 700 : 400,
                                color: r.sel
                                  ? "#2D6BE4"
                                  : "var(--text-primary)",
                              }}
                            >
                              {r.tipo}
                              {r.sel ? " ◀" : ""}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontFamily: MONO,
                                fontSize: "10px",
                                color: "#16A34A",
                              }}
                            >
                              {r.t1}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontFamily: MONO,
                                fontSize: "10px",
                                color: "var(--text-secondary)",
                              }}
                            >
                              {r.t2}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontFamily: MONO,
                                fontSize: "10px",
                                color: "var(--text-muted)",
                              }}
                            >
                              {r.t3}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontSize: "9px",
                                color:
                                  r.tipo === "LUGAR REUNIÓN"
                                    ? "#DC2626"
                                    : "var(--text-secondary)",
                                fontWeight:
                                  r.tipo === "LUGAR REUNIÓN" ? 700 : 400,
                              }}
                            >
                              {r.mat}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ══════════════ TAB 6: IP & BPC ════════════════════════════════ */}
          {true && (
            <motion.div
              key="ip_bpc"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-6"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="ip_bpc"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  6. Grados IP & BPC
                </h3>
              </div>
              {/* ── IP CALCULATOR ── */}
              <div className="space-y-3">
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 900,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "var(--text-secondary)",
                  }}
                >
                  Calculadora Grado IP — IEC 60529
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div
                    className="rounded-xl border p-5 space-y-4"
                    style={{
                      background: "var(--bg-surface)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <div>
                      <label style={labelStyle}>
                        Primera cifra — Protección contra sólidos (0–6)
                      </label>
                      <div className="flex items-center gap-3 mt-1">
                        <input
                          type="range"
                          min={0}
                          max={6}
                          value={estado.ipDust}
                          onChange={(e) =>
                            setEstado((p) => ({
                              ...p,
                              ipDust: Number(e.target.value),
                            }))
                          }
                          style={{ flex: 1, accentColor: "#2D6BE4" }}
                        />
                        <span
                          style={{
                            fontSize: "22px",
                            fontWeight: 900,
                            color: "#2D6BE4",
                            fontFamily: MONO,
                            minWidth: "28px",
                          }}
                        >
                          {estado.ipDust}
                        </span>
                      </div>
                      <div className="flex justify-between mt-1">
                        {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                          <span
                            key={n}
                            style={{
                              fontSize: "7px",
                              color:
                                n === estado.ipDust
                                  ? "#2D6BE4"
                                  : "var(--text-muted)",
                              fontFamily: MONO,
                              fontWeight: n === estado.ipDust ? 900 : 400,
                            }}
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>
                        Segunda cifra — Protección contra agua (0–8)
                      </label>
                      <div className="flex items-center gap-3 mt-1">
                        <input
                          type="range"
                          min={0}
                          max={8}
                          value={estado.ipWater}
                          onChange={(e) =>
                            setEstado((p) => ({
                              ...p,
                              ipWater: Number(e.target.value),
                            }))
                          }
                          style={{ flex: 1, accentColor: "#2D6BE4" }}
                        />
                        <span
                          style={{
                            fontSize: "22px",
                            fontWeight: 900,
                            color: "#7C3AED",
                            fontFamily: MONO,
                            minWidth: "28px",
                          }}
                        >
                          {estado.ipWater}
                        </span>
                      </div>
                      <div className="flex justify-between mt-1">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <span
                            key={n}
                            style={{
                              fontSize: "7px",
                              color:
                                n === estado.ipWater
                                  ? "#7C3AED"
                                  : "var(--text-muted)",
                              fontFamily: MONO,
                              fontWeight: n === estado.ipWater ? 900 : 400,
                            }}
                          >
                            {n}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Resultado IP */}
                  <div
                    className="rounded-xl border p-5 flex flex-col justify-center items-center"
                    style={{
                      background: "rgba(45,107,228,0.06)",
                      borderColor: "#2D6BE4",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "9px",
                        fontWeight: 900,
                        textTransform: "uppercase",
                        letterSpacing: "0.2em",
                        color: "var(--text-muted)",
                        marginBottom: "8px",
                      }}
                    >
                      Grado de Protección
                    </p>
                    <p
                      style={{
                        fontSize: "52px",
                        fontWeight: 900,
                        color: "#2D6BE4",
                        fontFamily: MONO,
                        lineHeight: 1,
                        marginBottom: "8px",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      {ipResult.codigo}
                    </p>
                    <p
                      style={{
                        fontSize: "10px",
                        color: "var(--text-secondary)",
                        textAlign: "center",
                        marginBottom: "12px",
                      }}
                    >
                      {ipResult.descripcion}
                    </p>
                    <div
                      style={{
                        background: "var(--bg-elevated)",
                        borderRadius: "8px",
                        padding: "8px 14px",
                        width: "100%",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "8px",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          letterSpacing: "0.1em",
                          color: "var(--text-muted)",
                          marginBottom: "4px",
                        }}
                      >
                        Aplicaciones típicas
                      </p>
                      {ipResult.aplicaciones.map((a, i) => (
                        <p
                          key={i}
                          style={{
                            fontSize: "9px",
                            color: "var(--text-secondary)",
                          }}
                        >
                          • {a}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Tabla referencia IP */}
                <div
                  className="rounded-xl overflow-hidden border"
                  style={{
                    background: "var(--bg-surface)",
                    borderColor: "var(--border-default)",
                  }}
                >
                  <div
                    className="px-4 py-2.5 border-b"
                    style={{
                      background: "var(--bg-elevated)",
                      borderColor: "var(--border-default)",
                    }}
                  >
                    <p
                      style={{
                        fontSize: "11px",
                        fontWeight: 900,
                        color: "var(--text-primary)",
                      }}
                    >
                      Referencia rápida — Grados IP habituales en instalaciones
                    </p>
                  </div>
                  <table className="w-full border-collapse">
                    <thead>
                      <tr style={{ background: "#0F172A" }}>
                        {["IP", "Sólidos", "Agua", "Uso típico"].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "5px 12px",
                              fontSize: "7.5px",
                              fontWeight: 900,
                              letterSpacing: "0.1em",
                              textTransform: "uppercase",
                              color: "var(--text-secondary)",
                              textAlign: "left",
                              borderRight: "1px solid rgba(255,255,255,0.04)",
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        {
                          ip: "IP20",
                          s: "0 — sin prot.",
                          a: "0 — sin prot.",
                          uso: "Tableros interiores secos",
                        },
                        {
                          ip: "IP44",
                          s: "4 — alambre fino",
                          a: "4 — proyección",
                          uso: "Interior general, talleres",
                        },
                        {
                          ip: "IP54",
                          s: "5 — polvo",
                          a: "4 — proyección",
                          uso: "Zonas húmedas, exteriores cubiertos",
                        },
                        {
                          ip: "IP55",
                          s: "5 — polvo",
                          a: "5 — chorro bajo presión",
                          uso: "Lavados industriales",
                        },
                        {
                          ip: "IP65",
                          s: "6 — estanco",
                          a: "5 — chorro bajo presión",
                          uso: "Exterior, polvo fino, luminarias viales",
                        },
                        {
                          ip: "IP67",
                          s: "6 — estanco",
                          a: "7 — inmersión 1m/30min",
                          uso: "Sótanos inundables, fosas",
                        },
                        {
                          ip: "IP68",
                          s: "6 — estanco",
                          a: "8 — inmersión continua",
                          uso: "Piscinas, pozos, marina",
                        },
                      ].map((r, i) => {
                        const isSel = r.ip === ipResult.codigo;
                        return (
                          <tr
                            key={r.ip}
                            style={{
                              borderBottom: "1px solid var(--border-subtle)",
                              background: isSel
                                ? "rgba(45,107,228,0.08)"
                                : i % 2 === 0
                                  ? "var(--bg-elevated)"
                                  : "var(--bg-surface)",
                              outline: isSel ? "1px solid #2D6BE4" : "none",
                              outlineOffset: "-1px",
                            }}
                          >
                            <td
                              style={{
                                padding: "5px 12px",
                                fontFamily: MONO,
                                fontSize: "11px",
                                fontWeight: 900,
                                color: isSel
                                  ? "#2D6BE4"
                                  : "var(--text-primary)",
                              }}
                            >
                              {r.ip}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontSize: "9px",
                                color: "var(--text-secondary)",
                              }}
                            >
                              {r.s}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontSize: "9px",
                                color: "var(--text-secondary)",
                              }}
                            >
                              {r.a}
                            </td>
                            <td
                              style={{
                                padding: "5px 12px",
                                fontSize: "9px",
                                color: "var(--text-secondary)",
                              }}
                            >
                              {r.uso}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* ── BPC CALCULATOR ── */}
              <div className="space-y-3">
                <p
                  style={{
                    fontSize: "11px",
                    fontWeight: 900,
                    textTransform: "uppercase",
                    letterSpacing: "0.1em",
                    color: "var(--text-secondary)",
                  }}
                >
                  Bandeja Portaconductores — RIC N°4 Art. 6.3 · Ocupación ≤ 40%
                </p>

                <div
                  className="rounded-xl border p-5"
                  style={{
                    background: "var(--bg-surface)",
                    borderColor: "var(--border-default)",
                  }}
                >
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <label style={labelStyle}>Ancho bandeja (mm)</label>
                      <select
                        value={bpc.anchoBandejaMm}
                        onChange={(e) =>
                          setBPC({ anchoBandejaMm: Number(e.target.value) })
                        }
                        style={inputStyle}
                      >
                        {[50, 100, 150, 200, 300, 400, 500, 600].map((w) => (
                          <option key={w} value={w}>
                            {w} mm
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Alto bandeja (mm)</label>
                      <select
                        value={bpc.altoBandejaMm}
                        onChange={(e) =>
                          setBPC({ altoBandejaMm: Number(e.target.value) })
                        }
                        style={inputStyle}
                      >
                        {[35, 50, 60, 75, 100, 150].map((h) => (
                          <option key={h} value={h}>
                            {h} mm
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Tabla conductores BPC */}
                  <div
                    className="rounded-lg overflow-hidden border"
                    style={{ borderColor: "var(--border-default)" }}
                  >
                    <div
                      className="flex items-center justify-between px-3 py-2 border-b"
                      style={{
                        background: "var(--bg-elevated)",
                        borderColor: "var(--border-default)",
                      }}
                    >
                      <p
                        style={{
                          fontSize: "10px",
                          fontWeight: 900,
                          color: "var(--text-secondary)",
                        }}
                      >
                        Conductores en bandeja
                      </p>
                      <button
                        onClick={addBPCCond}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "3px 10px",
                          borderRadius: "6px",
                          fontSize: "9px",
                          fontWeight: 900,
                          textTransform: "uppercase",
                          background: "rgba(45,107,228,0.10)",
                          border: "1px solid rgba(45,107,228,0.25)",
                          color: "#2D6BE4",
                          cursor: "pointer",
                        }}
                      >
                        <Plus size={10} /> Añadir
                      </button>
                    </div>
                    <table className="w-full border-collapse">
                      <thead>
                        <tr style={{ background: "#0F172A" }}>
                          {[
                            "Descripción",
                            "Sección (mm²)",
                            "Cantidad",
                            "Área total (mm²)",
                            "",
                          ].map((h) => (
                            <th
                              key={h}
                              style={{
                                padding: "4px 8px",
                                fontSize: "7.5px",
                                fontWeight: 900,
                                letterSpacing: "0.1em",
                                textTransform: "uppercase",
                                color: "var(--text-secondary)",
                                textAlign: "left",
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {bpc.conductores.map((c, i) => {
                          const od =
                            [
                              1.5, 5.5, 2.5, 6.5, 4, 7.5, 6, 9, 10, 11, 16,
                              13.5, 25, 16.5, 35, 19, 50, 22.5,
                            ].reduce(
                              (acc: Record<number, number>, v, idx, arr) => {
                                if (idx % 2 === 0) acc[v] = arr[idx + 1];
                                return acc;
                              },
                              {},
                            )[c.seccionMm2] ??
                            Math.sqrt(c.seccionMm2) * 2.5 + 2;
                          const area = Math.PI * (od / 2) ** 2 * c.cantidad;
                          return (
                            <tr
                              key={i}
                              style={{
                                borderBottom: "1px solid var(--border-subtle)",
                                background:
                                  i % 2 === 0
                                    ? "var(--bg-elevated)"
                                    : "var(--bg-surface)",
                                height: "34px",
                              }}
                            >
                              <td style={{ padding: "2px 8px" }}>
                                <input
                                  value={c.descripcion ?? ""}
                                  placeholder="Descripción"
                                  onChange={(e) =>
                                    updateBPCCond(i, {
                                      descripcion: e.target.value,
                                    })
                                  }
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    outline: "none",
                                    fontSize: "10px",
                                    color: "var(--text-primary)",
                                    width: "100%",
                                  }}
                                />
                              </td>
                              <td style={{ padding: "2px 6px" }}>
                                <select
                                  value={c.seccionMm2}
                                  onChange={(e) =>
                                    updateBPCCond(i, {
                                      seccionMm2: Number(e.target.value),
                                    })
                                  }
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    outline: "none",
                                    fontSize: "10px",
                                    color: "var(--text-secondary)",
                                    cursor: "pointer",
                                  }}
                                >
                                  {SECCIONES.map((s) => (
                                    <option key={s} value={s}>
                                      {s} mm²
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: "2px 6px" }}>
                                <input
                                  type="number"
                                  min={1}
                                  value={c.cantidad}
                                  onChange={(e) =>
                                    updateBPCCond(i, {
                                      cantidad: Math.max(
                                        1,
                                        parseInt(e.target.value) || 1,
                                      ),
                                    })
                                  }
                                  style={{
                                    background: "transparent",
                                    border: "none",
                                    outline: "none",
                                    fontFamily: MONO,
                                    fontSize: "11px",
                                    color: "var(--text-primary)",
                                    width: "50px",
                                    textAlign: "right",
                                  }}
                                />
                              </td>
                              <td style={{ padding: "2px 8px" }}>
                                <span
                                  style={{
                                    fontFamily: MONO,
                                    fontSize: "10px",
                                    color: "#2D6BE4",
                                  }}
                                >
                                  {area.toFixed(1)}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: "2px 6px",
                                  textAlign: "center",
                                }}
                              >
                                <button
                                  onClick={() => removeBPCCond(i)}
                                  style={{
                                    color: "var(--text-muted)",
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
                                  <Trash2 size={10} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Resultado BPC */}
                {bpcResult && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[
                      {
                        label: "Área conductores",
                        val: `${bpcResult.areaTotalMm2.toFixed(0)} mm²`,
                        sub: "Suma secciones transversales",
                        accent: "#2D6BE4",
                      },
                      {
                        label: "Área transversal BPC",
                        val: `${bpcResult.areaTransversalMm2.toFixed(0)} mm²`,
                        sub: `${bpc.anchoBandejaMm} × ${bpc.altoBandejaMm} mm`,
                        accent: "#7C3AED",
                      },
                      {
                        label: "Ocupación",
                        val: `${bpcResult.ocupacionPct.toFixed(1)} %`,
                        sub: "Límite ≤ 40% — RIC N°4 Art. 6.3",
                        accent: bpcResult.cumple ? "#16A34A" : "#DC2626",
                      },
                    ].map((k, i) => (
                      <motion.div
                        key={k.label}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="rounded-xl border p-4"
                        style={{
                          background: "var(--bg-surface)",
                          borderColor: "var(--border-default)",
                          borderTop: `2px solid ${k.accent}`,
                        }}
                      >
                        <p
                          style={{
                            fontSize: "8px",
                            fontWeight: 900,
                            textTransform: "uppercase",
                            letterSpacing: "0.1em",
                            color: "var(--text-muted)",
                            marginBottom: "2px",
                          }}
                        >
                          {k.label}
                        </p>
                        <p
                          style={{
                            fontSize: "22px",
                            fontWeight: 900,
                            color: k.accent,
                            fontFamily: MONO,
                            lineHeight: 1,
                            marginBottom: "2px",
                          }}
                        >
                          {k.val}
                        </p>
                        <p
                          style={{
                            fontSize: "8px",
                            color: "var(--text-muted)",
                          }}
                        >
                          {k.sub}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                )}

                {bpcResult && !bpcResult.cumple && (
                  <div
                    className="rounded-xl border p-4 flex items-start gap-3"
                    style={{
                      background: "rgba(220,38,38,0.05)",
                      borderColor: "rgba(220,38,38,0.3)",
                    }}
                  >
                    <AlertTriangle
                      size={14}
                      style={{ color: "#DC2626", flexShrink: 0, marginTop: 1 }}
                    />
                    <p style={{ fontSize: "9px", color: "#DC2626" }}>
                      {bpcResult.warnings[0]}
                    </p>
                  </div>
                )}
                {bpcResult && bpcResult.cumple && (
                  <div
                    className="rounded-xl border p-4 flex items-center gap-3"
                    style={{
                      background: "rgba(22,163,74,0.05)",
                      borderColor: "rgba(22,163,74,0.3)",
                    }}
                  >
                    <CheckCircle2
                      size={14}
                      style={{ color: "#16A34A", flexShrink: 0 }}
                    />
                    <p
                      style={{
                        fontSize: "9px",
                        color: "#16A34A",
                        fontWeight: 700,
                      }}
                    >
                      Bandeja conforme — {bpcResult.ocupacionPct.toFixed(1)}% ≤
                      40% — RIC N°4 Art. 6.3
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ══════════════ TAB 7: DIAGRAMA UNIFILAR ═══════════════════════ */}
          {true && (
            <motion.div
              key="diagrama"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="diagrama"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  7. Diagrama Unifilar
                </h3>
              </div>
              {/* Tablero config */}
              <div
                className="rounded-xl border p-5 space-y-4"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-default)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: 900,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      color: "var(--text-secondary)",
                      margin: 0,
                    }}
                  >
                    ⚡ Circuitos del tablero — {unifilarCircuits.length}{" "}
                    circuitos · {totalKWUnifilar().toFixed(2)} kW
                  </p>
                  <button
                    onClick={addUnifilarCircuit}
                    disabled={unifilarCircuits.length >= 48}
                    style={{
                      background: "var(--primary)",
                      color: "#fff",
                      border: "none",
                      borderRadius: 6,
                      padding: "6px 14px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                    }}
                  >
                    <Plus size={13} /> Agregar
                  </button>
                </div>
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      fontSize: 11,
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          borderBottom: "1px solid var(--border-subtle)",
                        }}
                      >
                        {[
                          "Nombre",
                          "Tipo",
                          "Polos",
                          "A",
                          "kA",
                          "mm²",
                          "Conduit",
                          "W",
                          "",
                        ].map((h) => (
                          <th
                            key={h}
                            style={{
                              padding: "6px 8px",
                              color: "var(--text-muted)",
                              fontFamily: "JetBrains Mono,monospace",
                              fontWeight: 500,
                              textAlign: "left",
                              fontSize: 10,
                            }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {unifilarCircuits.map((c) => (
                        <tr
                          key={c.id}
                          style={{
                            borderBottom: "1px solid var(--border-subtle)",
                          }}
                        >
                          <td style={{ padding: "4px 8px" }}>
                            <input
                              value={c.nombre}
                              onChange={(e) =>
                                updateUnifilarCircuit(
                                  c.id,
                                  "nombre",
                                  sanitizeString(e.target.value, 60),
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                color: "var(--text-primary)",
                                border: "1px solid var(--border-subtle)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: 11,
                                width: 130,
                              }}
                            />
                          </td>
                          <td style={{ padding: "4px 8px" }}>
                            <select
                              value={c.tipo}
                              onChange={(e) =>
                                updateUnifilarCircuit(
                                  c.id,
                                  "tipo",
                                  e.target.value as CircuitoUnifilar["tipo"],
                                )
                              }
                              style={{
                                background: "var(--bg-elevated)",
                                color: "var(--text-primary)",
                                border: "1px solid var(--border-subtle)",
                                borderRadius: 4,
                                padding: "3px 6px",
                                fontSize: 11,
                              }}
                            >
                              {[
                                "alumbrado",
                                "enchufes",
                                "cocina",
                                "bomba",
                                "calefaccion",
                                "climatizacion",
                                "motor",
                                "otro",
                              ].map((t) => (
                                <option key={t} value={t}>
                                  {t.charAt(0).toUpperCase() + t.slice(1)}
                                </option>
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
                            <td key={key} style={{ padding: "4px 8px" }}>
                              <input
                                type="number"
                                min={min}
                                max={max}
                                value={
                                  c[key as keyof CircuitoUnifilar] as number
                                }
                                onChange={(e) =>
                                  updateUnifilarCircuit(
                                    c.id,
                                    key as keyof CircuitoUnifilar,
                                    sanitizeNumber(
                                      e.target.value,
                                      min,
                                      max,
                                    ) as CircuitoUnifilar[keyof CircuitoUnifilar],
                                  )
                                }
                                style={{
                                  background: "var(--bg-elevated)",
                                  color: "var(--text-primary)",
                                  border: "1px solid var(--border-subtle)",
                                  borderRadius: 4,
                                  padding: "3px 6px",
                                  fontSize: 11,
                                  width: 58,
                                }}
                              />
                            </td>
                          ))}
                          <td style={{ padding: "4px 8px" }}>
                            <button
                              onClick={() => removeUnifilarCircuit(c.id)}
                              style={{
                                background: "transparent",
                                border: "none",
                                cursor: "pointer",
                                color: "#ef4444",
                                padding: 2,
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SVG Diagram */}
              <DiagramaSVG circuits={unifilarCircuits} />
            </motion.div>
          )}

          {/* ══════════════ TAB 8: MEMORIA SEC ══════════════════════════════ */}
          {true && (
            <motion.div
              key="memoria_sec"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.15 }}
              className="space-y-4"
            >
              {/* SECTION HEADER INJECTED */}
              <div
                id="memoria_sec"
                className="mt-8 mb-6 pb-2 border-b border-[var(--border-default)] /10"
              >
                <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)]">
                  8. Memoria SEC
                </h3>
              </div>
              {/* Datos propietario + profesional */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div
                  className="rounded-xl border p-5 space-y-3"
                  style={{
                    background: "var(--bg-surface)",
                    borderColor: "var(--border-default)",
                  }}
                >
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: 900,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      color: "var(--text-secondary)",
                      margin: 0,
                    }}
                  >
                    👤 Propietario
                  </p>
                  {[
                    ["Nombre completo", "nombre", "text"],
                    ["RUT", "rut", "text"],
                    ["Teléfono", "telefono", "text"],
                    ["Correo", "email", "email"],
                  ].map(([label, key, type]) => (
                    <label
                      key={key}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      <span
                        style={{ color: "var(--text-muted)", fontSize: 10 }}
                      >
                        {label}
                      </span>
                      <input
                        type={type}
                        value={
                          (prop as unknown as Record<string, string>)[
                            key as string
                          ]
                        }
                        onChange={(e) =>
                          setProp((x) => ({
                            ...x,
                            [key as string]: sanitizeString(
                              e.target.value,
                              200,
                            ),
                          }))
                        }
                        style={{
                          background: "var(--bg-elevated)",
                          color: "var(--text-primary)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 6,
                          padding: "6px 10px",
                          fontSize: 12,
                        }}
                      />
                    </label>
                  ))}
                  <label
                    style={{ display: "flex", flexDirection: "column", gap: 4 }}
                  >
                    <span style={{ color: "var(--text-muted)", fontSize: 10 }}>
                      Tipo instalación
                    </span>
                    <select
                      value={prop.tipo}
                      onChange={(e) =>
                        setProp((x) => ({
                          ...x,
                          tipo: e.target.value as Propietario["tipo"],
                        }))
                      }
                      style={{
                        background: "var(--bg-elevated)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 6,
                        padding: "6px 10px",
                        fontSize: 12,
                      }}
                    >
                      <option value="habitacional">Habitacional</option>
                      <option value="comercial">Comercial</option>
                      <option value="industrial">Industrial</option>
                    </select>
                  </label>
                </div>
                <div
                  className="rounded-xl border p-5 space-y-3"
                  style={{
                    background: "var(--bg-surface)",
                    borderColor: "var(--border-default)",
                  }}
                >
                  <p
                    style={{
                      fontSize: "11px",
                      fontWeight: 900,
                      textTransform: "uppercase",
                      letterSpacing: "0.1em",
                      color: "var(--text-secondary)",
                      margin: 0,
                    }}
                  >
                    🔧 Profesional SEC
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      ["Nombre", "nombre"],
                      ["RUT", "rut"],
                      ["Título", "titulo"],
                      ["Reg. SEC / REP", "reg"],
                    ].map(([label, key]) => (
                      <label
                        key={key}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 4,
                        }}
                      >
                        <span
                          style={{ color: "var(--text-muted)", fontSize: 10 }}
                        >
                          {label}
                        </span>
                        <input
                          value={
                            (prof as unknown as Record<string, string>)[
                              key as string
                            ]
                          }
                          onChange={(e) =>
                            setProf((x) => ({
                              ...x,
                              [key as string]: sanitizeString(
                                e.target.value,
                                200,
                              ),
                            }))
                          }
                          style={{
                            background: "var(--bg-elevated)",
                            color: "var(--text-primary)",
                            border: "1px solid var(--border-subtle)",
                            borderRadius: 6,
                            padding: "6px 10px",
                            fontFamily: "var(--font-mono)",
                            fontSize: 12,
                          }}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </EngineeringPageShell>
  );
}
