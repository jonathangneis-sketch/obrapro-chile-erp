"use client";

import React, { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { legalRepository } from "@/lib/repositories/LegalRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import {
  Plus,
  Search,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Clock,
  X,
  ChevronRight,
  Calendar,
  Building,
  Sparkles,
  Shield,
  AlertCircle,
  Timer,
  ChevronLeft,
} from "lucide-react";
import Link from "next/link";

// ─── Tipos ────────────────────────────────────────────────────────────────────
type TipoPermiso =
  | "Permiso de Edificación"
  | "Permiso de Demolición"
  | "Permiso de Ampliación"
  | "Permiso de Alteración"
  | "Recepción Final"
  | "Recepción Parcial"
  | "Cambio de Destino";

type EstadoHito =
  | "pendiente"
  | "en_proceso"
  | "aprobado"
  | "rechazado"
  | "observado";

interface HitoDOM {
  id: string;
  nombre: string;
  estado: EstadoHito;
  fecha?: string;
  observacion?: string;
}

interface PermisoDOM {
  id: string;
  organizationId: string;
  proyectoId: string;
  proyecto: string;
  tipo: TipoPermiso;
  estado: EstadoHito;
  fechaSolicitud: string;
  fechaVencimientoLegal: string; // Ley 21.718: 30 días hábiles DOM
  diasRestantes: number;
  numeroExpediente?: string;
  comunaDom: string;
  hitos: HitoDOM[];
  checklist: Record<string, boolean>;
}

// ─── Ley 21.718 — Plazos DOM ─────────────────────────────────────────────────
// La DOM tiene 30 días hábiles para responder (permisos de edificación)
const DIAS_HABILES_DOM = 30;

function calcularDiasRestantes(fechaSolicitud: string): number {
  const inicio = new Date(fechaSolicitud);
  const hoy = new Date();
  let habiles = 0;
  const cursor = new Date(inicio);
  while (cursor <= hoy) {
    const dia = cursor.getDay();
    if (dia !== 0 && dia !== 6) habiles++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return Math.max(0, DIAS_HABILES_DOM - habiles);
}

function fechaVencimiento(fechaSolicitud: string): string {
  const inicio = new Date(fechaSolicitud);
  let habiles = 0;
  const cursor = new Date(inicio);
  while (habiles < DIAS_HABILES_DOM) {
    cursor.setDate(cursor.getDate() + 1);
    const dia = cursor.getDay();
    if (dia !== 0 && dia !== 6) habiles++;
  }
  return cursor.toISOString().split("T")[0];
}

// ─── Checklist DOM por tipo ───────────────────────────────────────────────────
const CHECKLIST_BASE: Record<string, string[]> = {
  "Permiso de Edificación": [
    "Formulario MINVU F1 firmado",
    "Planos de arquitectura (escala 1:50)",
    "Planos de estructura con cálculo",
    "Planos de instalaciones eléctricas (RIC)",
    "Planos de instalaciones sanitarias (RIDAA)",
    "Memoria de cálculo estructural (NCh433)",
    "Certificado de informaciones previas vigente",
    "Fotocopia dominio vigente (CBR)",
    "Pago derechos municipales",
    "Estudio de impacto vial (si aplica)",
  ],
  "Recepción Final": [
    "Solicitud de recepción firmada",
    "Certificado de dotación agua potable",
    "Certificado de dotación alcantarillado",
    "Certificado SEC instalaciones eléctricas",
    "Informe favorable cuerpo de bomberos",
    "Declaración jurada de obra",
    "Fotografías de la obra terminada",
  ],
  "Permiso de Demolición": [
    "Formulario solicitud demolición",
    "Planos de demolición",
    "Certificado de dotaciones (agua/luz)",
    "Informe técnico firmado por profesional competente",
  ],
  "Permiso de Ampliación": [
    "Formulario MINVU F1",
    "Planos as-built del edificio existente",
    "Planos de ampliación proyectada",
    "Cálculo estructural de la ampliación",
    "Permisos previos vigentes",
  ],
};

// ─── Hitos estándar DOM ───────────────────────────────────────────────────────
const HITOS_BASE: Omit<HitoDOM, "id">[] = [
  { nombre: "Ingreso expediente DOM", estado: "pendiente" },
  { nombre: "Revisión formal documentos", estado: "pendiente" },
  { nombre: "Revisión técnica arquitectura", estado: "pendiente" },
  { nombre: "Revisión instalaciones (elec/sanit)", estado: "pendiente" },
  { nombre: "Observaciones DOM", estado: "pendiente" },
  { nombre: "Respuesta a observaciones", estado: "pendiente" },
  { nombre: "Emisión resolución/permiso", estado: "pendiente" },
];

// ─── Estilos base ─────────────────────────────────────────────────────────────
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

const HITO_COLOR: Record<EstadoHito, { dot: string; label: string }> = {
  pendiente: { dot: "var(--border-default)", label: "Pendiente" },
  en_proceso: { dot: "var(--status-warning)", label: "En Proceso" },
  aprobado: { dot: "var(--status-success)", label: "Aprobado" },
  rechazado: { dot: "var(--status-error)", label: "Rechazado" },
  observado: { dot: "var(--accent)", label: "Observado" },
};

const ESTADO_COLOR: Record<
  EstadoHito,
  { bg: string; color: string; border?: string }
> = {
  pendiente: {
    bg: "var(--bg-elevated)",
    color: "var(--text-muted)",
    border: "1px solid var(--border-subtle)",
  },
  en_proceso: { bg: "rgba(217,119,6,0.1)", color: "var(--status-warning)" },
  aprobado: { bg: "rgba(22,163,74,0.1)", color: "var(--status-success)" },
  rechazado: { bg: "rgba(220,38,38,0.08)", color: "var(--status-error)" },
  observado: { bg: "rgba(255,107,43,0.1)", color: "var(--accent)" },
};

function KpiCard({
  label,
  value,
  icon: Icon,
  color,
  delay,
}: {
  label: string;
  value: string | number;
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

function EstadoBadge({ estado }: { estado: EstadoHito }) {
  const s = ESTADO_COLOR[estado];
  const label = HITO_COLOR[estado].label;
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
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

// ─── Timeline de hitos ────────────────────────────────────────────────────────
function HitosTimeline({
  hitos,
  permisoId,
  onUpdate,
}: {
  hitos: HitoDOM[];
  permisoId: string;
  onUpdate: (id: string, hitos: HitoDOM[]) => void;
}) {
  const ciclar = async (idx: number) => {
    const orden: EstadoHito[] = [
      "pendiente",
      "en_proceso",
      "observado",
      "aprobado",
    ];
    const actual = hitos[idx].estado;
    const sig = orden[(orden.indexOf(actual) + 1) % orden.length];
    const nuevos = hitos.map((h, i) => (i === idx ? { ...h, estado: sig } : h));
    try {
      await legalRepository.updatePermisoHitos(permisoId, nuevos);
      onUpdate(permisoId, nuevos);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
      {hitos.map((hito, i) => {
        const cfg = HITO_COLOR[hito.estado];
        const done = hito.estado === "aprobado";
        return (
          <div
            key={hito.id}
            style={{ display: "flex", gap: 12, alignItems: "flex-start" }}
          >
            {/* Línea vertical */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                flexShrink: 0,
              }}
            >
              <button
                onClick={() => ciclar(i)}
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: "50%",
                  background: done ? cfg.dot : "var(--bg-elevated)",
                  border: `2px solid ${cfg.dot}`,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  padding: 0,
                }}
              >
                {done && <CheckCircle2 size={12} color="#fff" />}
              </button>
              {i < hitos.length - 1 && (
                <div
                  style={{
                    width: 2,
                    flex: 1,
                    minHeight: 18,
                    background: done ? cfg.dot : "var(--border-subtle)",
                    margin: "2px 0",
                  }}
                />
              )}
            </div>
            <div style={{ paddingBottom: i < hitos.length - 1 ? 12 : 0 }}>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: done ? 700 : 400,
                  color: done ? "var(--text-primary)" : "var(--text-secondary)",
                }}
              >
                {hito.nombre}
              </div>
              {hito.fecha && (
                <div
                  style={{
                    fontSize: 10,
                    color: "var(--text-muted)",
                    marginTop: 1,
                  }}
                >
                  {hito.fecha}
                </div>
              )}
              {hito.observacion && (
                <div
                  style={{ fontSize: 10, color: "var(--accent)", marginTop: 1 }}
                >
                  {hito.observacion}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Checklist ────────────────────────────────────────────────────────────────
function ChecklistDom({
  permiso,
  onUpdate,
}: {
  permiso: PermisoDOM;
  onUpdate: (id: string, cl: Record<string, boolean>) => void;
}) {
  const items =
    CHECKLIST_BASE[permiso.tipo] ?? CHECKLIST_BASE["Permiso de Edificación"];
  const cl = permiso.checklist ?? {};
  const completados = items.filter((k) => cl[k]).length;

  const toggle = async (key: string) => {
    const nuevo = { ...cl, [key]: !cl[key] };
    try {
      await legalRepository.updatePermisoChecklist(permiso.id, nuevo);
      onUpdate(permiso.id, nuevo);
    } catch (e) {
      console.error(e);
      toast.error(
        "No se pudo actualizar el checklist del permiso. El cambio no se guardó — vuelve a intentarlo.",
      );
    }
  };

  return (
    <div>
      <div
        style={{
          fontSize: 11,
          color: "var(--text-muted)",
          marginBottom: 10,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <span>Documentos requeridos</span>
        <span
          style={{
            fontWeight: 700,
            color:
              completados === items.length
                ? "var(--status-success)"
                : "var(--text-secondary)",
          }}
        >
          {completados}/{items.length}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {items.map((item) => (
          <label
            key={item}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 8,
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={!!cl[item]}
              onChange={() => toggle(item)}
              style={{
                marginTop: 2,
                accentColor: "var(--primary)",
                width: 13,
                height: 13,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 12,
                color: cl[item] ? "var(--text-muted)" : "var(--text-primary)",
                textDecoration: cl[item] ? "line-through" : "none",
              }}
            >
              {item}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

// ─── Alerta Ley 21.718 ────────────────────────────────────────────────────────
function AlertaLey({
  diasRestantes,
  estado,
}: {
  diasRestantes: number;
  estado: EstadoHito;
}) {
  if (estado === "aprobado" || estado === "rechazado") return null;
  const critico = diasRestantes <= 5;
  const advertencia = diasRestantes <= 10;
  if (!critico && !advertencia) return null;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 10px",
        background: critico ? "rgba(220,38,38,0.08)" : "rgba(217,119,6,0.08)",
        border: `1px solid ${critico ? "rgba(220,38,38,0.3)" : "rgba(217,119,6,0.3)"}`,
        borderRadius: 6,
        marginTop: 6,
      }}
    >
      <AlertTriangle
        size={12}
        color={critico ? "var(--status-error)" : "var(--status-warning)"}
      />
      <span
        style={{
          fontSize: 10,
          fontWeight: 700,
          color: critico ? "var(--status-error)" : "var(--status-warning)",
        }}
      >
        Ley 21.718 —{" "}
        {diasRestantes === 0
          ? "PLAZO VENCIDO"
          : `${diasRestantes} días hábiles restantes`}
      </span>
    </motion.div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function PermisosDomPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();

  const [permisos, setPermisos] = useState<PermisoDOM[]>([]);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"timeline" | "checklist">(
    "timeline",
  );
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const emptyForm = {
    proyecto: "",
    proyectoId: "",
    tipo: "Permiso de Edificación" as TipoPermiso,
    estado: "pendiente" as EstadoHito,
    fechaSolicitud: new Date().toISOString().split("T")[0],
    numeroExpediente: "",
    comunaDom: "",
  };
  const [form, setForm] = useState(emptyForm);

  const fetchData = useCallback(async () => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      const [snapDocs, proys] = await Promise.all([
        legalRepository.listPermisosDOM<Omit<PermisoDOM, "diasRestantes">>(
          sesion.organizationId,
        ),
        new ProjectRepository().listByOrganization(sesion.organizationId),
      ]);
      const docs = snapDocs
        .map((data) => {
          const dias = calcularDiasRestantes(data.fechaSolicitud);
          return { ...data, diasRestantes: dias };
        })
        .sort((a, b) => a.diasRestantes - b.diasRestantes);
      setPermisos(docs);
      setProyectos(proys.map((p) => ({ id: p.id, nombre: p.nombre })));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [user, sesion]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    setSaving(true);
    try {
      const venc = fechaVencimiento(form.fechaSolicitud);
      const dias = calcularDiasRestantes(form.fechaSolicitud);
      const hitos: HitoDOM[] = HITOS_BASE.map((h, i) => ({
        ...h,
        id: `hito_${i}`,
      }));
      const checklist: Record<string, boolean> = {};
      (CHECKLIST_BASE[form.tipo] ?? []).forEach((k) => {
        checklist[k] = false;
      });

      const data: Omit<PermisoDOM, "id"> = {
        organizationId: sesion.organizationId,
        proyectoId: form.proyectoId,
        proyecto: form.proyecto,
        tipo: form.tipo,
        estado: form.estado,
        fechaSolicitud: form.fechaSolicitud,
        fechaVencimientoLegal: venc,
        diasRestantes: dias,
        numeroExpediente: form.numeroExpediente,
        comunaDom: form.comunaDom,
        hitos,
        checklist,
      };
      const newDoc = await legalRepository.savePermisoDOM(
        sesion.organizationId,
        data,
      );
      setPermisos((prev) => [newDoc as PermisoDOM, ...prev]);
      setShowModal(false);
      setForm(emptyForm);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const onUpdateHitos = (permisoId: string, nuevosHitos: HitoDOM[]) => {
    setPermisos((prev) =>
      prev.map((p) => (p.id === permisoId ? { ...p, hitos: nuevosHitos } : p)),
    );
  };

  const onUpdateChecklist = (
    permisoId: string,
    cl: Record<string, boolean>,
  ) => {
    setPermisos((prev) =>
      prev.map((p) => (p.id === permisoId ? { ...p, checklist: cl } : p)),
    );
  };

  const filtered = permisos.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.proyecto.toLowerCase().includes(q) ||
      p.tipo.toLowerCase().includes(q) ||
      (p.comunaDom ?? "").toLowerCase().includes(q)
    );
  });

  // KPIs
  const vigentes = permisos.filter(
    (p) => p.estado === "en_proceso" || p.estado === "pendiente",
  ).length;
  const venciendo = permisos.filter(
    (p) =>
      p.diasRestantes <= 10 &&
      p.estado !== "aprobado" &&
      p.estado !== "rechazado",
  ).length;
  const aprobados = permisos.filter((p) => p.estado === "aprobado").length;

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
          Cargando permisos DOM...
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
        <div>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 22,
              fontWeight: 700,
              color: "var(--text-primary)",
              margin: 0,
            }}
          >
            Permisos DOM
          </h1>
          <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 4 }}>
            Ley 21.718 — DOM tiene 30 días hábiles para responder · OGUC / MINVU
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={() => router.push("/dashboard/ia/chat")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "var(--bg-surface)",
              color: "var(--text-secondary)",
              border: "1px solid var(--border-default)",
              borderRadius: 8,
              padding: "9px 14px",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Sparkles size={13} color="var(--accent)" />
            Asistente IA
          </button>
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
            Nuevo Permiso
          </button>
        </div>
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
          label="Permisos vigentes"
          value={vigentes}
          icon={FileText}
          color="var(--primary)"
          delay={0.05}
        />
        <KpiCard
          label="Venciendo en 10 días"
          value={venciendo}
          icon={AlertTriangle}
          color="var(--status-warning)"
          delay={0.1}
        />
        <KpiCard
          label="Permisos aprobados"
          value={aprobados}
          icon={Shield}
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
          placeholder="Buscar por proyecto, tipo o comuna…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ ...inputSt, paddingLeft: 32 }}
        />
      </div>

      {/* Lista */}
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
            {permisos.length === 0
              ? "Sin permisos DOM registrados."
              : "Sin resultados."}
          </p>
        </motion.div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {filtered.map((permiso, i) => {
            const expanded = expandedId === permiso.id;
            const checkItems = CHECKLIST_BASE[permiso.tipo] ?? [];
            const checkDone = checkItems.filter(
              (k) => permiso.checklist?.[k],
            ).length;
            const hitosAprobados = (permiso.hitos ?? []).filter(
              (h) => h.estado === "aprobado",
            ).length;

            return (
              <motion.div
                key={permiso.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: 12,
                  overflow: "hidden",
                }}
              >
                {/* Header */}
                <div style={{ padding: "14px 18px" }}>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 180px 160px 120px 120px auto",
                      gap: 14,
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: "var(--text-primary)",
                        }}
                      >
                        {permiso.proyecto}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "var(--text-muted)",
                          marginTop: 2,
                        }}
                      >
                        {permiso.tipo}
                      </div>
                      {permiso.numeroExpediente && (
                        <div
                          style={{
                            fontSize: 10,
                            color: "var(--text-muted)",
                            fontFamily: "var(--font-mono)",
                            marginTop: 2,
                          }}
                        >
                          Exp: {permiso.numeroExpediente}
                        </div>
                      )}
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 10,
                          color: "var(--text-muted)",
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        DOM
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Building size={11} />
                        {permiso.comunaDom || "—"}
                      </div>
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 10,
                          color: "var(--text-muted)",
                          fontWeight: 700,
                          textTransform: "uppercase",
                        }}
                      >
                        Solicitud
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Calendar size={11} />
                        {new Date(permiso.fechaSolicitud).toLocaleDateString(
                          "es-CL",
                        )}
                      </div>
                      <AlertaLey
                        diasRestantes={permiso.diasRestantes}
                        estado={permiso.estado}
                      />
                    </div>
                    <div>
                      <div
                        style={{
                          fontSize: 10,
                          color: "var(--text-muted)",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          marginBottom: 3,
                        }}
                      >
                        Hitos
                      </div>
                      <div
                        style={{ fontSize: 12, color: "var(--text-secondary)" }}
                      >
                        {hitosAprobados}/{(permiso.hitos ?? []).length}
                      </div>
                      <div
                        style={{
                          fontSize: 10,
                          color: "var(--text-muted)",
                          marginTop: 2,
                        }}
                      >
                        Doc: {checkDone}/{checkItems.length}
                      </div>
                    </div>
                    <EstadoBadge estado={permiso.estado} />
                    <button
                      onClick={() =>
                        setExpandedId(expanded ? null : permiso.id)
                      }
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                        background: "var(--bg-elevated)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 6,
                        padding: "6px 10px",
                        fontSize: 11,
                        color: "var(--text-secondary)",
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {expanded ? "Cerrar" : "Ver detalle"}
                      <ChevronRight
                        size={11}
                        style={{
                          transform: expanded
                            ? "rotate(90deg)"
                            : "rotate(0deg)",
                          transition: "0.15s",
                        }}
                      />
                    </button>
                  </div>
                </div>

                {/* Panel expandible */}
                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      key="body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      style={{ overflow: "hidden" }}
                    >
                      <div
                        style={{ borderTop: "1px solid var(--border-subtle)" }}
                      >
                        {/* Tabs */}
                        <div
                          style={{
                            display: "flex",
                            borderBottom: "1px solid var(--border-subtle)",
                            padding: "0 18px",
                          }}
                        >
                          {(["timeline", "checklist"] as const).map((tab) => (
                            <button
                              key={tab}
                              onClick={() => setActiveTab(tab)}
                              style={{
                                padding: "10px 16px",
                                fontSize: 12,
                                fontWeight: 600,
                                border: "none",
                                background: "transparent",
                                cursor: "pointer",
                                color:
                                  activeTab === tab
                                    ? "var(--primary)"
                                    : "var(--text-muted)",
                                borderBottom: `2px solid ${activeTab === tab ? "var(--primary)" : "transparent"}`,
                                marginBottom: -1,
                              }}
                            >
                              {tab === "timeline"
                                ? "Timeline DOM"
                                : "Checklist Documentos"}
                            </button>
                          ))}
                        </div>
                        <div
                          style={{
                            padding: "16px 18px",
                            background: "var(--bg-base)",
                          }}
                        >
                          {activeTab === "timeline" ? (
                            <HitosTimeline
                              hitos={permiso.hitos ?? []}
                              permisoId={permiso.id}
                              onUpdate={onUpdateHitos}
                            />
                          ) : (
                            <ChecklistDom
                              permiso={permiso}
                              onUpdate={onUpdateChecklist}
                            />
                          )}
                        </div>
                        {/* Alerta vencimiento legal */}
                        <div
                          style={{
                            padding: "10px 18px",
                            borderTop: "1px solid var(--border-subtle)",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                            background: "var(--bg-surface)",
                          }}
                        >
                          <Timer size={12} color="var(--text-muted)" />
                          <span
                            style={{ fontSize: 11, color: "var(--text-muted)" }}
                          >
                            Vencimiento legal (Ley 21.718):{" "}
                            <b style={{ color: "var(--text-secondary)" }}>
                              {new Date(
                                permiso.fechaVencimientoLegal,
                              ).toLocaleDateString("es-CL")}
                            </b>
                            {permiso.diasRestantes > 0 ? (
                              <>
                                {" "}
                                —{" "}
                                <b style={{ color: "var(--status-success)" }}>
                                  {permiso.diasRestantes} días hábiles restantes
                                </b>
                              </>
                            ) : (
                              <>
                                {" "}
                                —{" "}
                                <b style={{ color: "var(--status-error)" }}>
                                  PLAZO VENCIDO
                                </b>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal nuevo permiso */}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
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
                    zIndex: 9999,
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
                    width: 500,
                    background: "var(--bg-surface)",
                    borderLeft: "1px solid var(--border-subtle)",
                    zIndex: 10000,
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
                        Nuevo Permiso DOM
                      </h2>
                      <p
                        style={{
                          margin: "3px 0 0",
                          fontSize: 11,
                          color: "var(--text-muted)",
                        }}
                      >
                        Genera automáticamente hitos y checklist según tipo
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
                      gap: 18,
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
                        ● Identificación
                      </p>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 12,
                        }}
                      >
                        <div style={{ gridColumn: "span 2" }}>
                          <label style={labelSt}>Proyecto</label>
                          <select
                            value={form.proyectoId}
                            onChange={(e) => {
                              const p = proyectos.find((x) => x.id === e.target.value);
                              setForm((prev) => ({
                                ...prev,
                                proyectoId: e.target.value,
                                proyecto: p?.nombre ?? "",
                              }));
                            }}
                            required
                            style={inputSt}
                          >
                            <option value="">Selecciona un proyecto…</option>
                            {proyectos.map((p) => (
                              <option key={p.id} value={p.id}>{p.nombre}</option>
                            ))}
                          </select>
                        </div>
                        <div style={{ gridColumn: "span 2" }}>
                          <label style={labelSt}>Tipo de permiso</label>
                          <select
                            value={form.tipo}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                tipo: e.target.value as TipoPermiso,
                              }))
                            }
                            style={inputSt}
                          >
                            {(
                              [
                                "Permiso de Edificación",
                                "Permiso de Demolición",
                                "Permiso de Ampliación",
                                "Permiso de Alteración",
                                "Recepción Final",
                                "Recepción Parcial",
                                "Cambio de Destino",
                              ] as TipoPermiso[]
                            ).map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label style={labelSt}>Comuna DOM</label>
                          <input
                            value={form.comunaDom}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                comunaDom: e.target.value,
                              }))
                            }
                            required
                            placeholder="Ej. Vitacura"
                            style={inputSt}
                          />
                        </div>
                        <div>
                          <label style={labelSt}>N° Expediente</label>
                          <input
                            value={form.numeroExpediente}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                numeroExpediente: e.target.value,
                              }))
                            }
                            placeholder="Opcional"
                            style={inputSt}
                          />
                        </div>
                        <div>
                          <label style={labelSt}>Fecha solicitud</label>
                          <input
                            type="date"
                            value={form.fechaSolicitud}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                fechaSolicitud: e.target.value,
                              }))
                            }
                            required
                            style={inputSt}
                          />
                        </div>
                        <div>
                          <label style={labelSt}>Estado inicial</label>
                          <select
                            value={form.estado}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                estado: e.target.value as EstadoHito,
                              }))
                            }
                            style={inputSt}
                          >
                            <option value="pendiente">Pendiente</option>
                            <option value="en_proceso">En Proceso</option>
                            <option value="observado">Con Observaciones</option>
                          </select>
                        </div>
                      </div>
                    </div>
                    {/* Preview vencimiento */}
                    {form.fechaSolicitud && (
                      <div
                        style={{
                          background: "var(--bg-base)",
                          borderRadius: 10,
                          padding: 14,
                          border: "1px solid var(--border-subtle)",
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <AlertCircle size={16} color="var(--status-warning)" />
                        <div>
                          <div
                            style={{
                              fontSize: 12,
                              fontWeight: 700,
                              color: "var(--text-primary)",
                            }}
                          >
                            Vencimiento Ley 21.718
                          </div>
                          <div
                            style={{
                              fontSize: 11,
                              color: "var(--text-muted)",
                              marginTop: 2,
                            }}
                          >
                            La DOM debe responder antes del{" "}
                            <b style={{ color: "var(--status-warning)" }}>
                              {new Date(
                                fechaVencimiento(form.fechaSolicitud),
                              ).toLocaleDateString("es-CL")}
                            </b>{" "}
                            ({calcularDiasRestantes(form.fechaSolicitud)} días
                            hábiles restantes)
                          </div>
                        </div>
                      </div>
                    )}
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
                        disabled={saving}
                        style={{
                          background: saving
                            ? "var(--text-muted)"
                            : "var(--primary)",
                          color: "#fff",
                          border: "none",
                          borderRadius: 8,
                          padding: "9px 16px",
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: saving ? "not-allowed" : "pointer",
                        }}
                      >
                        {saving ? "Guardando…" : "Registrar Permiso"}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.getElementById("modal-root")!,
        )}
    </div>
  );
}
