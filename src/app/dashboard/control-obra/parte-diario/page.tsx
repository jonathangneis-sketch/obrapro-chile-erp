"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection, query, where, getDocs, addDoc, updateDoc,
  doc, serverTimestamp, orderBy, limit,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  HardHat, ChevronLeft, ChevronRight, Plus, Trash2,
  Sun, Cloud, CloudRain, Wind, Snowflake, Save,
  Users, Truck, ClipboardList, AlertTriangle,
  CheckCircle, Clock, BarChart2, Eye,
} from "lucide-react";
import type {
  ParteDiario, ActividadParte, LineaDotacion, LineaEquipo,
  CondicionClimatica, CategoriaPersonal, EstadoEquipo,
} from "@/lib/domain/obra/tipos";
import {
  CONDICION_CLIMATICA_LABELS,
  CATEGORIA_PERSONAL_LABELS,
} from "@/lib/domain/obra/tipos";

// ── Tipos locales ────────────────────────────────────────────────────────────
interface Proyecto { id: string; nombre: string; }

interface ParteDiarioDoc extends ParteDiario {
  firestoreId?: string;
}

// ── Constantes ────────────────────────────────────────────────────────────────
const CONDICIONES: CondicionClimatica[] = [
  "DESPEJADO", "NUBLADO", "LLUVIA_LEVE", "LLUVIA_FUERTE",
  "VIENTO_FUERTE", "NIEVE", "GRANIZO",
];

const CATEGORIAS: CategoriaPersonal[] = [
  "MAESTRO_PRIMERA", "MAESTRO_SEGUNDA", "AYUDANTE",
  "OPERADOR_MAQUINARIA", "CAPATAZ", "SUBCONTRATISTA",
];

const ESTADOS_EQUIPO: EstadoEquipo[] = [
  "OPERATIVO", "EN_MANTENCIÓN", "DETENIDO", "RETIRADO",
];

const ESTADOS_EQUIPO_LABELS: Record<EstadoEquipo, string> = {
  OPERATIVO:    "Operativo",
  "EN_MANTENCIÓN": "En mantención",
  DETENIDO:     "Detenido",
  RETIRADO:     "Retirado",
};

const CLIMA_ICON: Record<CondicionClimatica, React.ReactNode> = {
  DESPEJADO:      <Sun size={14} />,
  NUBLADO:        <Cloud size={14} />,
  LLUVIA_LEVE:    <CloudRain size={14} />,
  LLUVIA_FUERTE:  <CloudRain size={14} />,
  VIENTO_FUERTE:  <Wind size={14} />,
  NIEVE:          <Snowflake size={14} />,
  GRANIZO:        <CloudRain size={14} />,
};

const CLIMA_COLOR: Record<CondicionClimatica, string> = {
  DESPEJADO:      "#F59E0B",
  NUBLADO:        "#64748B",
  LLUVIA_LEVE:    "#3B82F6",
  LLUVIA_FUERTE:  "#1D4ED8",
  VIENTO_FUERTE:  "#7C3AED",
  NIEVE:          "#06B6D4",
  GRANIZO:        "#6B7280",
};

// ── Helpers ──────────────────────────────────────────────────────────────────
const hoy = () => new Date().toISOString().slice(0, 10);

const fmtFecha = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("es-CL", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });

const fmtCorta = (iso: string) =>
  new Date(iso + "T12:00:00").toLocaleDateString("es-CL", {
    day: "2-digit", month: "2-digit",
  });

const prevDay = (iso: string) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
};

const nextDay = (iso: string) => {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

function parteVacio(proyectoId: string, organizationId: string, fecha: string, autor: string): ParteDiario {
  const now = new Date().toISOString();
  return {
    fecha, proyectoId, organizationId,
    condicionClimatica: "DESPEJADO",
    trabajoCompleto: true,
    dotacion: [], equipos: [], actividades: [],
    incidentes: "", observacionesCalidad: "", visitas: "",
    version: 1, razon: "Parte diario creado",
    creadoEn: now, creadoPor: autor,
    actualizadoEn: now, actualizadoPor: autor,
  };
}

// ── Sección ───────────────────────────────────────────────────────────────────
function Seccion({ icon, title, color = "#2D6BE4", children }: {
  icon: React.ReactNode; title: string; color?: string; children: React.ReactNode;
}) {
  return (
    <div style={{
      background: "var(--bg-surface)", border: "1px solid var(--border-subtle)",
      borderRadius: "12px", overflow: "hidden", marginBottom: "16px",
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: "10px",
        padding: "14px 18px", borderBottom: "1px solid var(--border-subtle)",
        background: `${color}08`,
      }}>
        <span style={{ color }}>{icon}</span>
        <span style={{
          fontSize: "13px", fontWeight: 700, color: "var(--text-primary)",
          letterSpacing: "-0.01em",
        }}>{title}</span>
      </div>
      <div style={{ padding: "18px" }}>
        {children}
      </div>
    </div>
  );
}

// ── Component principal ───────────────────────────────────────────────────────
export default function ParteDiarioPage() {
  const { user, sesion } = useAuth();
  const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");

  const [proyectos, setProyectos] = useState<Proyecto[]>([]);
  const [proyectoId, setProyectoId] = useState("");
  const [fecha, setFecha] = useState(hoy());
  const [parte, setParte] = useState<ParteDiarioDoc | null>(null);
  const [historial, setHistorial] = useState<ParteDiarioDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [modoVer, setModoVer] = useState(false);

  const autor = sesion ? (user?.displayName ?? user?.email ?? "Sistema") : "Sistema";

  // ── Cargar proyectos ───────────────────────────────────────────────────
  useEffect(() => {
    if (isGuest || !sesion?.organizationId) return;
    const load = async () => {
      try {
        const q = query(
          collection(db, "proyectos"),
          where("organizationId", "==", sesion.organizationId)
        );
        const snap = await getDocs(q);
        const ps = snap.docs.map(d => ({ id: d.id, nombre: (d.data().nombre as string) || d.id }));
        setProyectos(ps);
        if (ps.length > 0) setProyectoId(ps[0].id);
      } catch (err) { console.error(err); }
    };
    void load();
  }, [isGuest, sesion]);

  // ── Cargar parte del día + historial ──────────────────────────────────
  const cargarParte = useCallback(async () => {
    if (!sesion?.organizationId || !proyectoId) return;
    setLoading(true);
    try {
      // Parte del día seleccionado
      const q = query(
        collection(db, "partes_diarios"),
        where("organizationId", "==", sesion.organizationId),
        where("proyectoId", "==", proyectoId),
        where("fecha", "==", fecha)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        setParte({ ...(d.data() as ParteDiario), firestoreId: d.id });
        setModoVer(true);
      } else {
        setParte(parteVacio(proyectoId, sesion.organizationId, fecha, autor));
        setModoVer(false);
      }

      // Historial (últimos 15 partes del proyecto)
      const qh = query(
        collection(db, "partes_diarios"),
        where("organizationId", "==", sesion.organizationId),
        where("proyectoId", "==", proyectoId),
        orderBy("fecha", "desc"),
        limit(15)
      );
      const snapH = await getDocs(qh);
      setHistorial(snapH.docs.map(d => ({ ...(d.data() as ParteDiario), firestoreId: d.id })));
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [sesion, proyectoId, fecha, autor]);

  useEffect(() => { void cargarParte(); }, [cargarParte]);

  // ── Guardar ────────────────────────────────────────────────────────────
  const guardar = async () => {
    if (!parte || !sesion?.organizationId) return;
    setSaving(true);
    try {
      const payload = {
        ...parte,
        organizationId: sesion.organizationId,
        actualizadoEn: new Date().toISOString(),
        actualizadoPor: autor,
        _ts: serverTimestamp(),
      };
      delete (payload as { firestoreId?: string }).firestoreId;

      if (parte.firestoreId) {
        await updateDoc(doc(db, "partes_diarios", parte.firestoreId), payload);
      } else {
        const ref = await addDoc(collection(db, "partes_diarios"), payload);
        setParte(p => p ? { ...p, firestoreId: ref.id } : p);
      }
      setSaved(true);
      setModoVer(true);
      setTimeout(() => setSaved(false), 3000);
      void cargarParte();
    } catch (err) { console.error(err); }
    finally { setSaving(false); }
  };

  // ── Helpers dotación ──────────────────────────────────────────────────
  const agregarDotacion = () => {
    if (!parte) return;
    const nueva: LineaDotacion = { categoria: "AYUDANTE", cantidad: 1 };
    setParte(p => p ? { ...p, dotacion: [...p.dotacion, nueva] } : p);
  };

  const actualizarDotacion = (i: number, campo: keyof LineaDotacion, valor: unknown) => {
    if (!parte) return;
    const d = [...parte.dotacion];
    d[i] = { ...d[i], [campo]: valor };
    setParte(p => p ? { ...p, dotacion: d } : p);
  };

  const eliminarDotacion = (i: number) => {
    if (!parte) return;
    setParte(p => p ? { ...p, dotacion: p.dotacion.filter((_, idx) => idx !== i) } : p);
  };

  // ── Helpers equipos ───────────────────────────────────────────────────
  const agregarEquipo = () => {
    if (!parte) return;
    const nuevo: LineaEquipo = { nombre: "", tipo: "", estado: "OPERATIVO", horasOperacion: 0 };
    setParte(p => p ? { ...p, equipos: [...p.equipos, nuevo] } : p);
  };

  const actualizarEquipo = (i: number, campo: keyof LineaEquipo, valor: unknown) => {
    if (!parte) return;
    const e = [...parte.equipos];
    e[i] = { ...e[i], [campo]: valor };
    setParte(p => p ? { ...p, equipos: e } : p);
  };

  const eliminarEquipo = (i: number) => {
    if (!parte) return;
    setParte(p => p ? { ...p, equipos: p.equipos.filter((_, idx) => idx !== i) } : p);
  };

  // ── Helpers actividades ───────────────────────────────────────────────
  const agregarActividad = () => {
    if (!parte) return;
    const nueva: ActividadParte = { descripcion: "", unidad: "gl", cantidadEjecutada: 0 };
    setParte(p => p ? { ...p, actividades: [...p.actividades, nueva] } : p);
  };

  const actualizarActividad = (i: number, campo: keyof ActividadParte, valor: unknown) => {
    if (!parte) return;
    const a = [...parte.actividades];
    a[i] = { ...a[i], [campo]: valor };
    setParte(p => p ? { ...p, actividades: a } : p);
  };

  const eliminarActividad = (i: number) => {
    if (!parte) return;
    setParte(p => p ? { ...p, actividades: p.actividades.filter((_, idx) => idx !== i) } : p);
  };

  // ── Total dotación ────────────────────────────────────────────────────
  const totalPersonas = parte?.dotacion.reduce((s, d) => s + (d.cantidad || 0), 0) ?? 0;
  const totalHH = parte?.dotacion.reduce((s, d) => s + (d.cantidad || 0) * 8, 0) ?? 0;

  // ── UI ────────────────────────────────────────────────────────────────
  const inputStyle: React.CSSProperties = {
    padding: "7px 10px", borderRadius: "7px", fontSize: "12.5px",
    background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
    color: "var(--text-primary)", outline: "none", width: "100%",
  };

  const selectStyle: React.CSSProperties = { ...inputStyle, cursor: "pointer" };

  const btnRowStyle: React.CSSProperties = {
    display: "flex", gap: "8px", alignItems: "center",
    padding: "6px 10px", borderRadius: "6px", fontSize: "11.5px",
    fontWeight: 600, cursor: "pointer", border: "1px dashed var(--border-default)",
    background: "transparent", color: "var(--text-secondary)",
  };

  if (isGuest || !sesion) {
    return (
      <div style={{ padding: "48px 32px", textAlign: "center", color: "var(--text-muted)" }}>
        <HardHat size={36} style={{ marginBottom: "12px", opacity: 0.4 }} />
        <p style={{ fontSize: "14px" }}>Inicia sesión para acceder al Parte Diario.</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "var(--bg-base)", overflow: "hidden" }}>

      {/* ── Sidebar historial ─────────────────────────────────────────── */}
      <div style={{
        width: "200px", flexShrink: 0, borderRight: "1px solid var(--border-subtle)",
        background: "var(--bg-surface)", display: "flex", flexDirection: "column",
        overflow: "hidden",
      }}>
        <div style={{ padding: "16px 14px 10px", borderBottom: "1px solid var(--border-subtle)" }}>
          <div style={{ fontSize: "10px", fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            Historial
          </div>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
          {historial.length === 0 && (
            <p style={{ fontSize: "11px", color: "var(--text-muted)", textAlign: "center", padding: "20px 0" }}>
              Sin registros
            </p>
          )}
          {historial.map(h => (
            <button
              key={h.firestoreId ?? h.fecha}
              onClick={() => setFecha(h.fecha)}
              style={{
                width: "100%", textAlign: "left", padding: "8px 10px",
                borderRadius: "8px", marginBottom: "4px",
                background: h.fecha === fecha ? "rgba(45,107,228,0.10)" : "transparent",
                border: h.fecha === fecha ? "1px solid rgba(45,107,228,0.25)" : "1px solid transparent",
                cursor: "pointer",
              }}
            >
              <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>
                {fmtCorta(h.fecha)}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "2px" }}>
                <span style={{ color: CLIMA_COLOR[h.condicionClimatica] }}>
                  {CLIMA_ICON[h.condicionClimatica]}
                </span>
                <span style={{ fontSize: "10px", color: "var(--text-muted)" }}>
                  {h.dotacion.reduce((s, d) => s + d.cantidad, 0)} personas
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Contenido principal ───────────────────────────────────────── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* Header */}
        <div style={{
          padding: "16px 24px", borderBottom: "1px solid var(--border-subtle)",
          background: "var(--bg-surface)", flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
            {/* Icono + título */}
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{
                width: "32px", height: "32px", borderRadius: "9px",
                background: "linear-gradient(135deg, #2D6BE4, #1A4FC4)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <HardHat size={15} color="#fff" />
              </div>
              <div>
                <h1 style={{
                  fontFamily: "Sora, sans-serif", fontSize: "15px", fontWeight: 800,
                  color: "var(--text-primary)", margin: 0, letterSpacing: "-0.02em",
                }}>
                  Parte Diario
                </h1>
                <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: 0 }}>
                  Registro de avance diario de obra
                </p>
              </div>
            </div>

            {/* Proyecto */}
            <select
              value={proyectoId}
              onChange={e => setProyectoId(e.target.value)}
              style={{ ...selectStyle, width: "220px" }}
            >
              <option value="">— Seleccionar proyecto —</option>
              {proyectos.map(p => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>

            {/* Navegador de fecha */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginLeft: "auto" }}>
              <button
                onClick={() => setFecha(prevDay(fecha))}
                style={{
                  width: "28px", height: "28px", borderRadius: "7px",
                  border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                  cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                  color: "var(--text-secondary)",
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <input
                type="date"
                value={fecha}
                onChange={e => setFecha(e.target.value)}
                style={{ ...inputStyle, width: "140px", textAlign: "center" }}
              />
              <button
                onClick={() => setFecha(nextDay(fecha))}
                disabled={fecha >= hoy()}
                style={{
                  width: "28px", height: "28px", borderRadius: "7px",
                  border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                  cursor: fecha >= hoy() ? "not-allowed" : "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  color: fecha >= hoy() ? "var(--text-muted)" : "var(--text-secondary)",
                  opacity: fecha >= hoy() ? 0.4 : 1,
                }}
              >
                <ChevronRight size={14} />
              </button>
              <button
                onClick={() => setFecha(hoy())}
                style={{
                  padding: "5px 10px", borderRadius: "7px", fontSize: "11.5px", fontWeight: 600,
                  border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                  cursor: "pointer", color: "var(--text-secondary)",
                }}
              >
                Hoy
              </button>
            </div>

            {/* Botones acción */}
            {modoVer ? (
              <button
                onClick={() => setModoVer(false)}
                style={{
                  display: "flex", alignItems: "center", gap: "6px",
                  padding: "7px 14px", borderRadius: "8px", fontSize: "12px", fontWeight: 600,
                  border: "1px solid var(--border-default)", background: "var(--bg-elevated)",
                  cursor: "pointer", color: "var(--text-primary)",
                }}
              >
                <Eye size={13} /> Editar
              </button>
            ) : (
              <button
                onClick={guardar}
                disabled={saving || !proyectoId}
                style={{
                  display: "flex", alignItems: "center", gap: "6px",
                  padding: "7px 16px", borderRadius: "8px", fontSize: "12px", fontWeight: 700,
                  background: saved ? "#10B981" : "#2D6BE4", color: "#fff",
                  border: "none", cursor: saving ? "wait" : "pointer",
                  opacity: (!proyectoId) ? 0.5 : 1,
                  transition: "background 0.2s",
                }}
              >
                {saved ? <CheckCircle size={13} /> : <Save size={13} />}
                {saving ? "Guardando…" : saved ? "Guardado" : "Guardar parte"}
              </button>
            )}
          </div>

          {/* Fecha en texto */}
          <p style={{
            fontSize: "12px", color: "var(--text-muted)", margin: "8px 0 0",
            textTransform: "capitalize",
          }}>
            {fmtFecha(fecha)}
          </p>
        </div>

        {/* Body scroll */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
          {loading && (
            <div style={{ textAlign: "center", padding: "40px", color: "var(--text-muted)" }}>
              <Clock size={24} style={{ marginBottom: "8px", opacity: 0.4 }} />
              <p style={{ fontSize: "13px" }}>Cargando…</p>
            </div>
          )}

          {!loading && !proyectoId && (
            <div style={{ textAlign: "center", padding: "60px 20px", color: "var(--text-muted)" }}>
              <BarChart2 size={32} style={{ marginBottom: "12px", opacity: 0.3 }} />
              <p style={{ fontSize: "13px" }}>Selecciona un proyecto para ver o registrar el parte.</p>
            </div>
          )}

          {!loading && proyectoId && parte && (
            <>
              {/* ── Condiciones generales ────────────────────────────── */}
              <Seccion icon={<Sun size={15} />} title="Condiciones del día" color="#F59E0B">
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: "14px" }}>
                  {/* Clima */}
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      Condición climática
                    </label>
                    <select
                      disabled={modoVer}
                      value={parte.condicionClimatica}
                      onChange={e => setParte(p => p ? { ...p, condicionClimatica: e.target.value as CondicionClimatica } : p)}
                      style={{ ...selectStyle, opacity: modoVer ? 0.7 : 1 }}
                    >
                      {CONDICIONES.map(c => (
                        <option key={c} value={c}>{CONDICION_CLIMATICA_LABELS[c]}</option>
                      ))}
                    </select>
                  </div>

                  {/* Temperatura */}
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      Temperatura (°C)
                    </label>
                    <input
                      type="number"
                      disabled={modoVer}
                      value={parte.temperaturaCelsius ?? ""}
                      onChange={e => setParte(p => p ? { ...p, temperaturaCelsius: Number(e.target.value) } : p)}
                      placeholder="ej: 18"
                      style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                    />
                  </div>

                  {/* ¿Trabajó? */}
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      ¿Se trabajó?
                    </label>
                    <div style={{ display: "flex", gap: "8px" }}>
                      {[true, false].map(v => (
                        <button
                          key={String(v)}
                          disabled={modoVer}
                          onClick={() => setParte(p => p ? { ...p, trabajoCompleto: v } : p)}
                          style={{
                            flex: 1, padding: "7px", borderRadius: "7px", fontSize: "12px", fontWeight: 700,
                            cursor: modoVer ? "default" : "pointer",
                            background: parte.trabajoCompleto === v
                              ? (v ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.12)")
                              : "var(--bg-elevated)",
                            border: parte.trabajoCompleto === v
                              ? `1px solid ${v ? "#10B981" : "#EF4444"}`
                              : "1px solid var(--border-default)",
                            color: parte.trabajoCompleto === v
                              ? (v ? "#059669" : "#DC2626")
                              : "var(--text-secondary)",
                          }}
                        >
                          {v ? "Sí" : "No"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Razón de paro */}
                  {!parte.trabajoCompleto && (
                    <div>
                      <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                        Razón del paro
                      </label>
                      <input
                        type="text"
                        disabled={modoVer}
                        value={parte.razonParo ?? ""}
                        onChange={e => setParte(p => p ? { ...p, razonParo: e.target.value } : p)}
                        placeholder="ej: Lluvia fuerte"
                        style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                      />
                    </div>
                  )}
                </div>
              </Seccion>

              {/* ── Dotación ────────────────────────────────────────────── */}
              <Seccion icon={<Users size={15} />} title={`Dotación de personal — ${totalPersonas} personas · ${totalHH} HH`} color="#2D6BE4">
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {["Categoría", "Cantidad", "Empresa (si subcontrato)", "Observación", ""].map(h => (
                        <th key={h} style={{
                          padding: "7px 10px", textAlign: "left", fontSize: "10.5px",
                          fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parte.dotacion.map((d, i) => (
                      <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "6px 10px" }}>
                          <select
                            disabled={modoVer}
                            value={d.categoria}
                            onChange={e => actualizarDotacion(i, "categoria", e.target.value)}
                            style={{ ...selectStyle, opacity: modoVer ? 0.7 : 1 }}
                          >
                            {CATEGORIAS.map(c => (
                              <option key={c} value={c}>{CATEGORIA_PERSONAL_LABELS[c]}</option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: "6px 10px", width: "80px" }}>
                          <input
                            type="number" min={1}
                            disabled={modoVer}
                            value={d.cantidad}
                            onChange={e => actualizarDotacion(i, "cantidad", Number(e.target.value))}
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text"
                            disabled={modoVer}
                            value={d.empresa ?? ""}
                            onChange={e => actualizarDotacion(i, "empresa", e.target.value)}
                            placeholder="—"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text"
                            disabled={modoVer}
                            value={d.observacion ?? ""}
                            onChange={e => actualizarDotacion(i, "observacion", e.target.value)}
                            placeholder="—"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px", width: "36px" }}>
                          {!modoVer && (
                            <button
                              onClick={() => eliminarDotacion(i)}
                              style={{
                                width: "24px", height: "24px", borderRadius: "6px", border: "none",
                                background: "rgba(239,68,68,0.1)", color: "#DC2626",
                                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                              }}
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!modoVer && (
                  <button onClick={agregarDotacion} style={{ ...btnRowStyle, marginTop: "10px" }}>
                    <Plus size={12} /> Agregar fila
                  </button>
                )}
              </Seccion>

              {/* ── Equipos ──────────────────────────────────────────────── */}
              <Seccion icon={<Truck size={15} />} title={`Equipos y maquinaria — ${parte.equipos.length} registros`} color="#8B5CF6">
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {["Nombre / ID", "Tipo", "Estado", "HH operación", "Observación", ""].map(h => (
                        <th key={h} style={{
                          padding: "7px 10px", textAlign: "left", fontSize: "10.5px",
                          fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parte.equipos.map((eq, i) => (
                      <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text" disabled={modoVer}
                            value={eq.nombre}
                            onChange={e => actualizarEquipo(i, "nombre", e.target.value)}
                            placeholder="ej: Grúa GT-01"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text" disabled={modoVer}
                            value={eq.tipo}
                            onChange={e => actualizarEquipo(i, "tipo", e.target.value)}
                            placeholder="ej: Grúa torre"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px", width: "130px" }}>
                          <select
                            disabled={modoVer}
                            value={eq.estado}
                            onChange={e => actualizarEquipo(i, "estado", e.target.value)}
                            style={{ ...selectStyle, opacity: modoVer ? 0.7 : 1 }}
                          >
                            {ESTADOS_EQUIPO.map(s => (
                              <option key={s} value={s}>{ESTADOS_EQUIPO_LABELS[s]}</option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: "6px 10px", width: "90px" }}>
                          <input
                            type="number" min={0} step={0.5}
                            disabled={modoVer}
                            value={eq.horasOperacion}
                            onChange={e => actualizarEquipo(i, "horasOperacion", Number(e.target.value))}
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text" disabled={modoVer}
                            value={eq.observacion ?? ""}
                            onChange={e => actualizarEquipo(i, "observacion", e.target.value)}
                            placeholder="—"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px", width: "36px" }}>
                          {!modoVer && (
                            <button
                              onClick={() => eliminarEquipo(i)}
                              style={{
                                width: "24px", height: "24px", borderRadius: "6px", border: "none",
                                background: "rgba(239,68,68,0.1)", color: "#DC2626",
                                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                              }}
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!modoVer && (
                  <button onClick={agregarEquipo} style={{ ...btnRowStyle, marginTop: "10px" }}>
                    <Plus size={12} /> Agregar equipo
                  </button>
                )}
              </Seccion>

              {/* ── Actividades ───────────────────────────────────────────── */}
              <Seccion icon={<ClipboardList size={15} />} title={`Actividades ejecutadas — ${parte.actividades.length} registros`} color="#10B981">
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12.5px" }}>
                  <thead>
                    <tr style={{ background: "var(--bg-elevated)" }}>
                      {["Descripción", "Unidad", "Cantidad ejecutada", "Observación técnica", ""].map(h => (
                        <th key={h} style={{
                          padding: "7px 10px", textAlign: "left", fontSize: "10.5px",
                          fontWeight: 700, color: "var(--text-muted)", letterSpacing: "0.05em",
                          borderBottom: "1px solid var(--border-subtle)",
                        }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {parte.actividades.map((act, i) => (
                      <tr key={i} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text" disabled={modoVer}
                            value={act.descripcion}
                            onChange={e => actualizarActividad(i, "descripcion", e.target.value)}
                            placeholder="ej: Hormigonado losa nivel 3"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px", width: "80px" }}>
                          <select
                            disabled={modoVer}
                            value={act.unidad}
                            onChange={e => actualizarActividad(i, "unidad", e.target.value)}
                            style={{ ...selectStyle, opacity: modoVer ? 0.7 : 1 }}
                          >
                            {["m²", "m³", "ml", "kg", "ton", "gl", "un", "pt"].map(u => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>
                        </td>
                        <td style={{ padding: "6px 10px", width: "120px" }}>
                          <input
                            type="number" min={0} step={0.01}
                            disabled={modoVer}
                            value={act.cantidadEjecutada}
                            onChange={e => actualizarActividad(i, "cantidadEjecutada", Number(e.target.value))}
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px" }}>
                          <input
                            type="text" disabled={modoVer}
                            value={act.observacion ?? ""}
                            onChange={e => actualizarActividad(i, "observacion", e.target.value)}
                            placeholder="—"
                            style={{ ...inputStyle, opacity: modoVer ? 0.7 : 1 }}
                          />
                        </td>
                        <td style={{ padding: "6px 10px", width: "36px" }}>
                          {!modoVer && (
                            <button
                              onClick={() => eliminarActividad(i)}
                              style={{
                                width: "24px", height: "24px", borderRadius: "6px", border: "none",
                                background: "rgba(239,68,68,0.1)", color: "#DC2626",
                                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                              }}
                            >
                              <Trash2 size={11} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!modoVer && (
                  <button onClick={agregarActividad} style={{ ...btnRowStyle, marginTop: "10px" }}>
                    <Plus size={12} /> Agregar actividad
                  </button>
                )}
              </Seccion>

              {/* ── Observaciones e incidentes ─────────────────────────── */}
              <Seccion icon={<AlertTriangle size={15} />} title="Incidentes, calidad y visitas" color="#EF4444">
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      Incidentes / Accidentes (dejar vacío si sin novedad)
                    </label>
                    <textarea
                      disabled={modoVer}
                      value={parte.incidentes}
                      onChange={e => setParte(p => p ? { ...p, incidentes: e.target.value } : p)}
                      rows={3}
                      placeholder="Sin incidentes"
                      style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", opacity: modoVer ? 0.7 : 1 }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      Observaciones de calidad
                    </label>
                    <textarea
                      disabled={modoVer}
                      value={parte.observacionesCalidad}
                      onChange={e => setParte(p => p ? { ...p, observacionesCalidad: e.target.value } : p)}
                      rows={3}
                      placeholder="Sin observaciones de calidad"
                      style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", opacity: modoVer ? 0.7 : 1 }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      Observación ITO (si estuvo en obra)
                    </label>
                    <textarea
                      disabled={modoVer}
                      value={parte.observacionITO ?? ""}
                      onChange={e => setParte(p => p ? { ...p, observacionITO: e.target.value } : p)}
                      rows={3}
                      placeholder="—"
                      style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", opacity: modoVer ? 0.7 : 1 }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "11px", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: "5px" }}>
                      Visitas a la obra
                    </label>
                    <textarea
                      disabled={modoVer}
                      value={parte.visitas}
                      onChange={e => setParte(p => p ? { ...p, visitas: e.target.value } : p)}
                      rows={3}
                      placeholder="Nombre, cargo, empresa…"
                      style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit", opacity: modoVer ? 0.7 : 1 }}
                    />
                  </div>
                </div>
              </Seccion>

              {/* Pie — botón guardar repetido */}
              {!modoVer && (
                <div style={{ display: "flex", justifyContent: "flex-end", paddingBottom: "24px" }}>
                  <button
                    onClick={guardar}
                    disabled={saving || !proyectoId}
                    style={{
                      display: "flex", alignItems: "center", gap: "8px",
                      padding: "10px 24px", borderRadius: "9px", fontSize: "13px", fontWeight: 700,
                      background: saved ? "#10B981" : "#2D6BE4", color: "#fff",
                      border: "none", cursor: saving ? "wait" : "pointer",
                      transition: "background 0.2s",
                    }}
                  >
                    {saved ? <CheckCircle size={14} /> : <Save size={14} />}
                    {saving ? "Guardando…" : saved ? "Guardado" : "Guardar parte diario"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
