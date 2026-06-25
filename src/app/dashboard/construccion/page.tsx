"use client";

/**
 * /construccion — Centro de Control de Obra
 * ═══════════════════════════════════════════════════════════════════════════
 * Módulo de Inspección Técnica de Obra (ITO), Protocolos de Calidad y
 * Seguridad en Faenas.
 *
 * Contenido basado en:
 *   - NCh 430:2008 (Hormigón Armado)
 *   - NCh 433:2009 mod.2012 (Diseño Sísmico)
 *   - RIDAA / NCh2485 (Instalaciones AP/AS)
 *   - RIC SEC (Instalaciones Eléctricas)
 *   - DS N°594/2000 MINSAL (Seguridad e Higiene en obra)
 *   - DS N°40/1969 MINTRAB / DS N°76/2007 (Prevención, Subcontratos)
 *   - Ley 16.744 (Accidentes del Trabajo)
 *   - ChileCubica.com (I.T.O., Procedimientos U.P.V., Salud y Seguridad)
 */

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  HardHat, ClipboardCheck, ShieldCheck, Activity, CheckCircle2,
  XCircle, Clock, AlertTriangle, ChevronRight, ChevronDown,
  Layers, Zap, Droplets, Home, Grid3X3, FlaskConical, Paintbrush2,
  ArrowDownCircle, BookOpen, BarChart3, Users, FileText, Info,
  CheckSquare, Square, MinusSquare, Camera, TrendingUp,
} from "lucide-react";
import {
  PROTOCOLOS_ITO,
  ETAPAS_OBRA,
  getProtocolosByEtapa,
  calcularAvance,
  type EtapaObra,
  type ItemChecklist,
  type EstadoItem,
  type ProtocoloITO,
} from "@/lib/data/checklistsObra";
import { cn } from "@/lib/utils";

// ─── Constantes de estilo (CSS variables — jamás colores estáticos) ───────────

const S = {
  base:    "var(--bg-base)",
  surface: "var(--bg-surface)",
  elev:    "var(--bg-elevated)",
  txt1:    "var(--text-primary)",
  txt2:    "var(--text-secondary)",
  muted:   "var(--text-muted)",
  border:  "var(--border-default)",
  subtle:  "var(--border-subtle)",
  primary: "var(--primary)",
  accent:  "var(--accent)",
} as const;

// ─── Mapa de íconos por etapa ──────────────────────────────────────────────────

const ICON_MAP: Record<string, React.ElementType> = {
  "hard-hat": HardHat,
  "layers": Layers,
  "grid": Grid3X3,
  "flask-conical": FlaskConical,
  "square": Grid3X3,
  "layout": Layers,
  "home": Home,
  "droplets": Droplets,
  "arrow-down-circle": ArrowDownCircle,
  "zap": Zap,
  "paintbrush": Paintbrush2,
  "check-circle": CheckCircle2,
};

function getIcon(key: string): React.ElementType {
  return ICON_MAP[key] ?? ClipboardCheck;
}

// ─── Colores semánticos de etapa ──────────────────────────────────────────────

const ETAPA_COLORS: Record<EtapaObra, string> = {
  "Obras Previas":  "#6366F1",
  "Fundaciones":    "#D97706",
  "Obra Gruesa":    "#2D6BE4",
  "Cubierta":       "#0891B2",
  "Instalaciones":  "#16A34A",
  "Terminaciones":  "#9333EA",
  "Recepción Final":"#16A34A",
};

// ─── Colores criticidad ───────────────────────────────────────────────────────

const CRIT_CONFIG = {
  "Crítico":     { color: "#DC2626", bg: "rgba(220,38,38,0.08)", label: "CRÍTICO" },
  "Importante":  { color: "#D97706", bg: "rgba(217,119,6,0.08)", label: "IMPORTANTE" },
  "Recomendado": { color: "#2D6BE4", bg: "rgba(45,107,228,0.08)", label: "RECOMENDADO" },
};

// ─── Tabs ─────────────────────────────────────────────────────────────────────

type Tab = "ito" | "seguridad" | "metodologias";

const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
  { id: "ito",          label: "Checklists ITO",   icon: ClipboardCheck },
  { id: "seguridad",    label: "Seguridad en Obra", icon: ShieldCheck },
  { id: "metodologias", label: "Metodologías",      icon: BarChart3 },
];

// ─── Datos Seguridad e Higiene ───────────────────────────────────────────────

const NORMAS_SEGURIDAD = [
  {
    codigo: "DS N°594/2000",
    titulo: "Condiciones Sanitarias en Lugares de Trabajo",
    organismo: "MINSAL",
    color: "#DC2626",
    puntos_clave: [
      "1 WC + 1 urinario por cada 15 trabajadores varones; 1 WC × 15 trabajadoras",
      "Agua potable disponible y gratuita en obra (red o camión certificado SISS)",
      "Iluminación mínima: 300 lux zonas de trabajo; 100 lux circulaciones",
      "Temperatura operativa: 18–26°C si el proceso lo permite",
      "Botiquín de primeros auxilios completo según tabla MINSAL",
      "Baño para comer separado de zonas de trabajo (mínimo 1.0 m² × persona)",
    ],
  },
  {
    codigo: "Ley 16.744/1968",
    titulo: "Accidentes del Trabajo y Enfermedades Profesionales",
    organismo: "MINTRAB + Mutuales",
    color: "#D97706",
    puntos_clave: [
      "Afiliación obligatoria a Mutual: ACHS, IST o Mutual CChC",
      "Tasa de cotización construcción: 0.9% + adicional 1.7% (promedio) s/imponible",
      "Todo accidente grave: notificación a Mutual en 24h + investigación en 5 días",
      "Accidente fatal: paralización inmediata del frente de trabajo + aviso SEREMI Salud",
      "Derecho del trabajador a atención médica gratuita en la Mutual desde el primer día",
    ],
  },
  {
    codigo: "DS N°40/1969",
    titulo: "Reglamento de Prevención de Riesgos Profesionales",
    organismo: "MINTRAB",
    color: "#2D6BE4",
    puntos_clave: [
      "Empresas con >10 trabajadores: Departamento de Prevención de Riesgos obligatorio",
      "Comité Paritario de Higiene y Seguridad: 1 por faena con >25 trabajadores",
      "RIOHS (Reglamento Interno) actualizado y entregado a cada trabajador al ingreso",
      "Registro de accidentes en Libro de Faenas: fecha, circunstancias, testigos",
      "Difusión de procedimientos de trabajo seguro para trabajos de alto riesgo",
    ],
  },
  {
    codigo: "DS N°76/2007",
    titulo: "Art. 66bis — Empresas Contratistas y Subcontratistas",
    organismo: "MINTRAB",
    color: "#7C3AED",
    puntos_clave: [
      "El mandante debe verificar el Programa de Prevención del contratista ANTES del inicio",
      "Responsabilidad solidaria del mandante en accidentes si no verificó cumplimiento",
      "Sistema de Gestión de Seguridad unificado si hay >50 trabajadores en conjunto",
      "Coordinación de emergencias entre mandante, contratista y subcontratistas",
      "El contratista general responde solidariamente por los subcontratistas",
    ],
  },
];

// EPP obligatorio en construcción
const EPP_OBLIGATORIO = [
  { item: "Casco de seguridad", norma: "NCh 461 / ANSI Z89", color: "#2D6BE4" },
  { item: "Calzado de seguridad con punta de acero", norma: "NCh 1511 / EN ISO 20345", color: "#D97706" },
  { item: "Arnés de seguridad (trabajos en altura ≥ 1.8m)", norma: "NCh 1258 / EN 361", color: "#DC2626" },
  { item: "Guantes de cuero o resistentes a cortes", norma: "EN 388", color: "#16A34A" },
  { item: "Lentes de seguridad (trabajos con proyecciones)", norma: "NCh 1154 / ANSI Z87", color: "#0891B2" },
  { item: "Protector auditivo (>85 dBA)", norma: "DS 594 Art. 75 / DS 28/2022", color: "#9333EA" },
  { item: "Chaleco reflectante (trabajos viales o noche)", norma: "DS 10/2010 MOP", color: "#D97706" },
  { item: "Respirador (polvo de sílice, pinturas, soldadura)", norma: "NCh 1159 / EN 149", color: "#DC2626" },
];

// ─── Datos Metodologías ───────────────────────────────────────────────────────

const METODOLOGIAS = [
  {
    id: "lean",
    titulo: "Lean Construction — Last Planner System®",
    descripcion: "Metodología basada en el Toyota Production System aplicada a la construcción. El Last Planner System reduce la variabilidad del flujo de trabajo midiendo el PPC (Porcentaje de Plan Completado) semanal.",
    color: "#2D6BE4",
    metricas: [
      { nombre: "PPC (Porcentaje de Plan Completado)", formula: "Tareas completadas / Tareas comprometidas × 100%", objetivo: "≥ 80% semanas consecutivas" },
      { nombre: "CNC (Causas de No Cumplimiento)", formula: "Clasificación de tareas no cumplidas por causa", objetivo: "Identificar la causa raíz con mayor frecuencia" },
    ],
    fases: ["Programa Maestro (Look-Ahead 6 semanas)", "Plan Intermedio (Look-Ahead 3 semanas)", "Plan Semanal (Last Planner)", "Análisis PPC Semanal"],
    referencia: "Glenn Ballard / Lean Construction Institute — Adoptado por CChC Chile 2018+",
  },
  {
    id: "evm",
    titulo: "Earned Value Management (EVM / Análisis del Valor Ganado)",
    descripcion: "Método de control de costos y plazos que integra el alcance, el costo y el cronograma en un único sistema de medición. Obligatorio en proyectos SERVIU y MOP sobre ciertos montos.",
    color: "#16A34A",
    metricas: [
      { nombre: "SPI (Índice de Desempeño del Cronograma)", formula: "EV / PV", objetivo: "SPI ≥ 1.0 (sobre plazo)" },
      { nombre: "CPI (Índice de Desempeño del Costo)", formula: "EV / AC", objetivo: "CPI ≥ 1.0 (bajo presupuesto)" },
      { nombre: "VAC (Variación al Completar)", formula: "BAC − EAC", objetivo: "VAC > 0 (bajo presupuesto)" },
      { nombre: "EAC (Estimación al Completar)", formula: "BAC / CPI", objetivo: "Proyección costo final" },
    ],
    fases: ["Definición de Línea Base (BAC por actividad)", "Registro mensual EV + AC", "Cálculo de índices SPI/CPI", "Reporte e informe de tendencia"],
    referencia: "PMI PMBOK 7a ed. / DS 250/2004 (proyectos públicos MOP)",
  },
  {
    id: "curva-s",
    titulo: "Curva S — Control de Avance Físico y Financiero",
    descripcion: "Representación gráfica del avance planificado vs. real. La forma de S refleja el arranque lento, aceleración y cierre de obra. Herramienta estándar de control en Chile para proyectos de infraestructura.",
    color: "#D97706",
    metricas: [
      { nombre: "Avance Físico (%)", formula: "Σ(Ponderación partida × % avance partida)", objetivo: "Línea real ≥ línea planificada" },
      { nombre: "Avance Financiero (%)", formula: "Costo acumulado ejecutado / Presupuesto total × 100%", objetivo: "Coherencia con avance físico" },
      { nombre: "Float (Holgura)", formula: "Fecha fin tardía − Fecha fin temprana", objetivo: "Identificar actividades en ruta crítica (Float = 0)" },
    ],
    fases: ["Elaborar línea base S (programación Gantt)", "Ingresar % avance real semanal", "Comparar desvío planificado vs. real", "Reportar a Mandante con proyección de término"],
    referencia: "Metodología CChC + Manual MOP / Software: MS Project, Primavera P6",
  },
  {
    id: "edp-curva",
    titulo: "Estado de Pago (EDP) — Gestión Financiera de Obras",
    descripcion: "El EDP es el instrumento de cobro mensual del contratista. Debe ser aprobado por el ITO antes del pago. En proyectos públicos, es obligatorio según DS 250/2004 Art. 60.",
    color: "#9333EA",
    metricas: [
      { nombre: "EDP N°", formula: "Correlativo mensual", objetivo: "Uno por período facturado" },
      { nombre: "Retención estándar", formula: "5% de cada EDP", objetivo: "Liberada en Recepción Final" },
      { nombre: "Anticipo estándar", formula: "Hasta 20% del monto total", objetivo: "Recuperar proporcional en cada EDP" },
    ],
    fases: ["ITO certifica % avance", "Contratista emite EDP + factura", "Mandante revisa en ≤ 15 días hábiles", "Pago o rechazo fundado por escrito"],
    referencia: "CChC Contrato Tipo §4 / DS 250/2004 Art. 60 (públicos)",
  },
];

// ─── Componentes auxiliares ───────────────────────────────────────────────────

function TagCriticidad({ c }: { c: ItemChecklist["criticidad"] }) {
  const cfg = CRIT_CONFIG[c];
  return (
    <span
      className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded"
      style={{ color: cfg.color, background: cfg.bg }}
    >
      {cfg.label}
    </span>
  );
}

function EstadoButton({
  estado, onChange,
}: {
  estado: EstadoItem;
  onChange: (e: EstadoItem) => void;
}) {
  const cycles: EstadoItem[] = ["Pendiente", "Aprobado", "Rechazado", "N/A"];
  const next = () => {
    const idx = cycles.indexOf(estado);
    onChange(cycles[(idx + 1) % cycles.length]);
  };
  const cfg: Record<EstadoItem, { icon: React.ElementType; color: string }> = {
    Pendiente: { icon: Square,        color: "var(--text-muted)" },
    Aprobado:  { icon: CheckCircle2,  color: "#16A34A" },
    Rechazado: { icon: XCircle,       color: "#DC2626" },
    "N/A":     { icon: MinusSquare,   color: "var(--text-muted)" },
  };
  const { icon: Icon, color } = cfg[estado];
  return (
    <button onClick={next} title={`Estado: ${estado} — clic para cambiar`}
      className="flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-semibold transition-all hover:opacity-80 active:scale-95"
      style={{ color, border: `1px solid ${color}22`, background: `${color}11` }}
    >
      <Icon size={12} />
      <span className="hidden sm:inline">{estado}</span>
    </button>
  );
}

// ─── Checklist interactivo ────────────────────────────────────────────────────

function ChecklistCard({ protocolo }: { protocolo: ProtocoloITO }) {
  const [items, setItems] = useState(protocolo.items);
  const [expandido, setExpandido] = useState(false);
  const Icono = getIcon(protocolo.icon_key);
  const color = ETAPA_COLORS[protocolo.etapa];

  const avance = useMemo(() => {
    const total = items.length;
    const ok = items.filter(i => i.estado === "Aprobado" || i.estado === "N/A").length;
    return total > 0 ? Math.round((ok / total) * 100) : 0;
  }, [items]);

  const cambiarEstado = (id: string, estado: EstadoItem) => {
    setItems(prev => prev.map(it => it.id === id ? { ...it, estado } : it));
  };

  const rechazados = items.filter(i => i.estado === "Rechazado").length;

  return (
    <motion.div
      layout
      style={{ background: S.surface, border: `1px solid ${S.border}`, borderRadius: 16 }}
      className="overflow-hidden"
    >
      {/* Header */}
      <button
        className="w-full flex items-start gap-3 p-4 text-left hover:opacity-90 transition-opacity"
        onClick={() => setExpandido(!expandido)}
      >
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${color}18`, border: `1px solid ${color}33` }}>
          <Icono size={16} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color }}>
              {protocolo.etapa}
            </span>
            <span className="text-[9px] px-1.5 py-0.5 rounded-full"
              style={{ background: `${color}18`, color }}>
              {protocolo.duracion_estimada}
            </span>
            {rechazados > 0 && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold"
                style={{ background: "rgba(220,38,38,0.1)", color: "#DC2626" }}>
                {rechazados} rechazado{rechazados > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <h3 className="text-[13px] font-bold mt-0.5" style={{ color: S.txt1 }}>
            {protocolo.titulo}
          </h3>
          <p className="text-[11px] mt-0.5 line-clamp-2" style={{ color: S.txt2 }}>
            {protocolo.descripcion}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 flex-shrink-0">
          <span className="text-[15px] font-black" style={{ color: avance === 100 ? "#16A34A" : color }}>
            {avance}%
          </span>
          <div className="w-16 h-1.5 rounded-full" style={{ background: S.subtle }}>
            <div className="h-full rounded-full transition-all"
              style={{ width: `${avance}%`, background: avance === 100 ? "#16A34A" : color }} />
          </div>
          <ChevronDown size={14} style={{ color: S.muted, transform: expandido ? "rotate(180deg)" : "none", transition: "transform 0.2s" }} />
        </div>
      </button>

      {/* Responsible */}
      <div className="px-4 pb-2 flex items-center gap-1.5">
        <Users size={10} style={{ color: S.muted }} />
        <span className="text-[10px]" style={{ color: S.muted }}>Responsable: {protocolo.responsible}</span>
      </div>

      {/* Progress bar */}
      <div className="h-px mx-4" style={{ background: S.subtle }} />
      <div className="h-1 mx-0" style={{ background: S.subtle }}>
        <div className="h-full transition-all duration-500"
          style={{ width: `${avance}%`, background: avance === 100 ? "#16A34A" : color }} />
      </div>

      {/* Items expandibles */}
      <AnimatePresence>
        {expandido && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="p-4 space-y-2">
              {items.map((item) => (
                <div key={item.id}
                  className="flex items-start gap-2 p-2.5 rounded-xl transition-all"
                  style={{
                    background: item.estado === "Rechazado"
                      ? "rgba(220,38,38,0.04)"
                      : item.estado === "Aprobado"
                        ? "rgba(22,163,74,0.04)"
                        : S.elev,
                    border: `1px solid ${
                      item.estado === "Rechazado" ? "rgba(220,38,38,0.15)"
                      : item.estado === "Aprobado" ? "rgba(22,163,74,0.15)"
                      : S.subtle
                    }`,
                  }}
                >
                  <EstadoButton estado={item.estado} onChange={(e) => cambiarEstado(item.id, e)} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11.5px] leading-snug" style={{ color: S.txt1 }}>
                      {item.descripcion}
                    </p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <TagCriticidad c={item.criticidad} />
                      <span className="text-[9px]" style={{ color: S.muted }}>{item.referencia}</span>
                      {item.foto_requerida && (
                        <span className="flex items-center gap-0.5 text-[9px]" style={{ color: "#D97706" }}>
                          <Camera size={9} /> Foto requerida
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ─── Tab Seguridad ────────────────────────────────────────────────────────────

function TabSeguridad() {
  return (
    <div className="space-y-6">
      {/* EPP obligatorio */}
      <div style={{ background: S.surface, border: `1px solid ${S.border}`, borderRadius: 16 }} className="p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck size={16} style={{ color: "#DC2626" }} />
          <h3 className="text-[13px] font-bold" style={{ color: S.txt1 }}>EPP Obligatorio en Faena</h3>
          <span className="text-[9px] px-1.5 py-0.5 rounded font-bold ml-auto"
            style={{ background: "rgba(220,38,38,0.1)", color: "#DC2626" }}>DS 594 + NCh 461+</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {EPP_OBLIGATORIO.map((epp, i) => (
            <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl"
              style={{ background: S.elev, border: `1px solid ${S.subtle}` }}>
              <CheckCircle2 size={14} style={{ color: epp.color, flexShrink: 0, marginTop: 1 }} />
              <div>
                <p className="text-[11.5px] font-semibold" style={{ color: S.txt1 }}>{epp.item}</p>
                <p className="text-[10px]" style={{ color: S.muted }}>{epp.norma}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Normativa seguridad */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {NORMAS_SEGURIDAD.map((norma) => (
          <div key={norma.codigo}
            style={{ background: S.surface, border: `1px solid ${S.border}`, borderRadius: 16 }}
            className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                style={{ background: `${norma.color}18` }}>
                <FileText size={13} style={{ color: norma.color }} />
              </div>
              <div>
                <p className="text-[9px] font-black uppercase tracking-wider" style={{ color: norma.color }}>
                  {norma.organismo}
                </p>
                <p className="text-[11px] font-bold" style={{ color: S.txt1 }}>{norma.codigo}</p>
              </div>
            </div>
            <p className="text-[11.5px] font-semibold mb-3" style={{ color: S.txt2 }}>{norma.titulo}</p>
            <ul className="space-y-1.5">
              {norma.puntos_clave.map((p, i) => (
                <li key={i} className="flex items-start gap-2">
                  <ChevronRight size={10} style={{ color: norma.color, flexShrink: 0, marginTop: 2 }} />
                  <span className="text-[11px]" style={{ color: S.txt2 }}>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tab Metodologías ─────────────────────────────────────────────────────────

function TabMetodologias() {
  const [activa, setActiva] = useState("lean");
  const met = METODOLOGIAS.find(m => m.id === activa)!;

  return (
    <div className="space-y-4">
      {/* Selector */}
      <div className="flex gap-2 flex-wrap">
        {METODOLOGIAS.map((m) => (
          <button key={m.id}
            onClick={() => setActiva(m.id)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all"
            style={{
              background: activa === m.id ? m.color : S.elev,
              color: activa === m.id ? "#fff" : S.txt2,
              border: `1px solid ${activa === m.id ? m.color : S.subtle}`,
            }}
          >
            {m.titulo.split("—")[0].trim()}
          </button>
        ))}
      </div>

      {/* Detalle */}
      <AnimatePresence mode="wait">
        <motion.div key={activa}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.15 }}
          style={{ background: S.surface, border: `1px solid ${S.border}`, borderRadius: 16 }}
          className="p-5"
        >
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={16} style={{ color: met.color }} />
            <h3 className="text-[14px] font-bold" style={{ color: S.txt1 }}>{met.titulo}</h3>
          </div>
          <p className="text-[12px] leading-relaxed mb-4" style={{ color: S.txt2 }}>
            {met.descripcion}
          </p>

          {/* Métricas */}
          <h4 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: S.muted }}>
            Métricas clave
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4">
            {met.metricas.map((m, i) => (
              <div key={i} className="p-3 rounded-xl"
                style={{ background: S.elev, border: `1px solid ${S.subtle}` }}>
                <p className="text-[11px] font-bold" style={{ color: S.txt1 }}>{m.nombre}</p>
                <p className="text-[10.5px] font-mono mt-1" style={{ color: met.color }}>{m.formula}</p>
                <p className="text-[10px] mt-1" style={{ color: S.muted }}>Objetivo: {m.objetivo}</p>
              </div>
            ))}
          </div>

          {/* Fases */}
          <h4 className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: S.muted }}>
            Proceso de implementación
          </h4>
          <div className="flex gap-2 flex-wrap">
            {met.fases.map((f, i) => (
              <div key={i} className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl"
                style={{ background: `${met.color}12`, border: `1px solid ${met.color}30` }}>
                <span className="text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center"
                  style={{ background: met.color, color: "#fff" }}>{i + 1}</span>
                <span className="text-[10.5px]" style={{ color: S.txt2 }}>{f}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-start gap-1.5 p-2.5 rounded-xl"
            style={{ background: `${met.color}08`, border: `1px solid ${met.color}20` }}>
            <Info size={11} style={{ color: met.color, flexShrink: 0, marginTop: 1 }} />
            <p className="text-[10.5px]" style={{ color: S.muted }}>{met.referencia}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ─── Página principal ──────────────────────────────────────────────────────────

export default function ConstruccionPage() {
  const [tab, setTab] = useState<Tab>("ito");
  const [etapaFiltro, setEtapaFiltro] = useState<EtapaObra | "Todas">("Todas");

  const protocolosFiltrados = useMemo(() =>
    etapaFiltro === "Todas" ? PROTOCOLOS_ITO : PROTOCOLOS_ITO.filter(p => p.etapa === etapaFiltro),
    [etapaFiltro]
  );

  const totalItems = PROTOCOLOS_ITO.reduce((acc, p) => acc + p.items.length, 0);
  const totalCriticos = PROTOCOLOS_ITO.reduce(
    (acc, p) => acc + p.items.filter(i => i.criticidad === "Crítico").length, 0
  );

  return (
    <div className="min-h-screen pb-24" style={{ background: S.base, color: S.txt1 }}>
      <div className="max-w-5xl mx-auto p-4 md:p-6">

        {/* ── Header ── */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
          className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
              style={{ background: "rgba(217,119,6,0.12)", border: "1px solid rgba(217,119,6,0.25)" }}>
              <HardHat size={20} style={{ color: "#D97706" }} />
            </div>
            <div>
              <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: S.muted }}>
                ObraPro Chile — Módulo Obra
              </p>
              <h1 className="text-[20px] font-black tracking-tight" style={{ color: S.txt1 }}>
                Centro de Control de Obra
              </h1>
            </div>
          </div>
          <p className="text-[12px]" style={{ color: S.txt2 }}>
            Protocolos ITO, Checklists NCh430 · DS594 · RIDAA · RIC SEC — Normativa 2026 vigente
          </p>
        </motion.div>

        {/* ── KPIs ── */}
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Protocolos ITO", value: PROTOCOLOS_ITO.length, color: "#2D6BE4", icon: ClipboardCheck },
            { label: "Items totales", value: totalItems, color: "#16A34A", icon: CheckSquare },
            { label: "Items críticos", value: totalCriticos, color: "#DC2626", icon: AlertTriangle },
            { label: "Etapas cubiertas", value: ETAPAS_OBRA.length, color: "#D97706", icon: Layers },
          ].map((kpi) => (
            <div key={kpi.label}
              className="flex items-center gap-3 p-3 rounded-2xl"
              style={{ background: S.surface, border: `1px solid ${S.border}` }}>
              <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${kpi.color}18` }}>
                <kpi.icon size={15} style={{ color: kpi.color }} />
              </div>
              <div>
                <p className="text-[18px] font-black leading-none" style={{ color: kpi.color }}>{kpi.value}</p>
                <p className="text-[9.5px] mt-0.5" style={{ color: S.muted }}>{kpi.label}</p>
              </div>
            </div>
          ))}
        </motion.div>

        {/* ── Tabs ── */}
        <div className="flex gap-1 mb-5 p-1 rounded-2xl" style={{ background: S.surface, border: `1px solid ${S.border}` }}>
          {TABS.map((t) => (
            <button key={t.id}
              onClick={() => setTab(t.id)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[11px] font-bold transition-all"
              style={{
                background: tab === t.id ? S.primary : "transparent",
                color: tab === t.id ? "#fff" : S.txt2,
              }}
            >
              <t.icon size={13} />
              <span className="hidden sm:inline">{t.label}</span>
            </button>
          ))}
        </div>

        {/* ── Contenido ── */}
        <AnimatePresence mode="wait">
          <motion.div key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.15 }}
          >
            {tab === "ito" && (
              <div className="space-y-4">
                {/* Filtro por etapa */}
                <div className="flex gap-1.5 flex-wrap">
                  {(["Todas", ...ETAPAS_OBRA] as const).map((e) => {
                    const col = e === "Todas" ? S.primary : ETAPA_COLORS[e as EtapaObra];
                    const activo = etapaFiltro === e;
                    return (
                      <button key={e}
                        onClick={() => setEtapaFiltro(e as typeof etapaFiltro)}
                        className="px-2.5 py-1 rounded-xl text-[10px] font-bold transition-all"
                        style={{
                          background: activo ? col : S.elev,
                          color: activo ? "#fff" : S.txt2,
                          border: `1px solid ${activo ? col : S.subtle}`,
                        }}
                      >
                        {e}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-[10px]" style={{ color: S.muted }}>
                  <Info size={11} />
                  Clic en cada protocolo para expandir ítems. Estado interactivo — clic en el botón para cambiar Pendiente → Aprobado → Rechazado → N/A
                </div>

                {/* Lista de protocolos */}
                <div className="space-y-3">
                  {protocolosFiltrados.map((p) => (
                    <ChecklistCard key={p.id} protocolo={p} />
                  ))}
                </div>
              </div>
            )}

            {tab === "seguridad" && <TabSeguridad />}
            {tab === "metodologias" && <TabMetodologias />}
          </motion.div>
        </AnimatePresence>

      </div>
    </div>
  );
}
