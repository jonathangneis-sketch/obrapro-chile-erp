"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  Plus,
  Search,
  Users,
  HardHat,
  Building,
  Filter,
  X,
  FileText,
  AlertCircle,
  CheckCircle2,
  Clock,
} from "lucide-react";

// ─── Tipos locales (alineados con src/types/rrhh.ts) ──────────────────────────
interface TrabajadorDoc {
  id: string;
  nombre: string;
  rut: string;
  cargo: string;
  especialidad: string;
  contrato: "Indefinido" | "Plazo Fijo" | "Obra o Faena";
  sueldo_base: number;
  fechaIngreso: string;
  estado: "Activo" | "Inactivo" | "Licencia";
  afp: string;
  isapre: string;
  proyectoActual: string;
  organizationId: string;
}

// ─── Validación RUT chileno ────────────────────────────────────────────────────
function calcDigitoVerificador(rutNumero: string): string {
  const digits = rutNumero.replace(/\D/g, "").split("").reverse();
  const factors = [2, 3, 4, 5, 6, 7];
  const sum = digits.reduce((acc, d, i) => acc + parseInt(d) * factors[i % 6], 0);
  const rem = 11 - (sum % 11);
  if (rem === 11) return "0";
  if (rem === 10) return "K";
  return String(rem);
}

function validarRut(rut: string): boolean {
  const clean = rut.replace(/\./g, "").replace(/-/g, "").toUpperCase();
  if (clean.length < 2) return false;
  const numero = clean.slice(0, -1);
  const dv = clean.slice(-1);
  if (!/^\d+$/.test(numero)) return false;
  return calcDigitoVerificador(numero) === dv;
}

function formatearRut(rut: string): string {
  const clean = rut.replace(/\./g, "").replace(/-/g, "").toUpperCase();
  if (clean.length < 2) return rut;
  const numero = clean.slice(0, -1);
  const dv = clean.slice(-1);
  const formatted = numero.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${formatted}-${dv}`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatCLP = (val: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(val);

const ESPECIALIDADES = [
  "Eléctrica",
  "Sanitaria",
  "Gas",
  "Térmica",
  "Estructural",
  "Arquitectura",
  "Civil",
  "Mecánica",
  "Seguridad",
  "Administración",
];

const AFPS = ["Capital", "Cuprum", "Habitat", "PlanVital", "ProVida", "Modelo", "Uno"];
const ISAPRES = ["FONASA", "Banmédica", "Colmena", "Consalud", "Cruz Blanca", "Nueva Masvida", "Vida Tres"];

// ─── Estilos base ─────────────────────────────────────────────────────────────
const inputStyle: React.CSSProperties = {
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

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 5,
  fontSize: 10,
  fontWeight: 700,
  color: "var(--text-muted)",
  textTransform: "uppercase",
  letterSpacing: "0.07em",
};

// ─── Componente KPI ───────────────────────────────────────────────────────────
function KpiCard({
  label,
  value,
  icon: Icon,
  color,
  delay,
}: {
  label: string;
  value: number;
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
        <div style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-mono)", lineHeight: 1 }}>
          {value}
        </div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>{label}</div>
      </div>
    </motion.div>
  );
}

// ─── Badge estado ─────────────────────────────────────────────────────────────
function EstadoBadge({ estado }: { estado: TrabajadorDoc["estado"] }) {
  const map: Record<TrabajadorDoc["estado"], { bg: string; color: string; label: string }> = {
    Activo: { bg: "rgba(22,163,74,0.1)", color: "var(--status-success)", label: "Activo" },
    Licencia: { bg: "rgba(217,119,6,0.1)", color: "var(--status-warning)", label: "Licencia" },
    Inactivo: { bg: "rgba(220,38,38,0.08)", color: "var(--status-error)", label: "Inactivo" },
  };
  const cfg = map[estado];
  return (
    <span
      style={{
        padding: "3px 8px",
        background: cfg.bg,
        color: cfg.color,
        borderRadius: 4,
        fontSize: 10,
        fontWeight: 800,
        textTransform: "uppercase",
        letterSpacing: "0.06em",
        whiteSpace: "nowrap",
      }}
    >
      {cfg.label}
    </span>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────────
export default function TrabajadoresPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<TrabajadorDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("Todos");
  const [filtroEspec, setFiltroEspec] = useState<string>("Todas");

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rutError, setRutError] = useState<string | null>(null);

  const emptyForm = {
    nombre: "",
    rut: "",
    cargo: "",
    especialidad: "Civil",
    contrato: "Obra o Faena" as TrabajadorDoc["contrato"],
    sueldo_base: 550000,
    fechaIngreso: new Date().toISOString().split("T")[0],
    estado: "Activo" as TrabajadorDoc["estado"],
    afp: "Modelo",
    isapre: "FONASA",
    proyectoActual: "",
  };
  const [form, setForm] = useState(emptyForm);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    if (isGuest || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    try {
      const snap = await getDocs(
        query(
          collection(db, "trabajadores"),
          where("organizationId", "==", sesion.organizationId)
        )
      );
      const docs = snap.docs
        .map((d) => ({ id: d.id, ...d.data() } as TrabajadorDoc))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
      setItems(docs);
    } catch (e) {
      console.error("Error fetching trabajadores", e);
    } finally {
      setLoading(false);
    }
  }, [user, sesion]);

  useEffect(() => { void fetchData(); }, [fetchData]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === "rut") {
      setRutError(null);
      setForm((p) => ({ ...p, rut: value }));
      return;
    }
    setForm((p) => ({ ...p, [name]: name === "sueldo_base" ? Number(value) : value }));
  };

  const handleRutBlur = () => {
    if (!form.rut) return;
    const formatted = formatearRut(form.rut);
    setForm((p) => ({ ...p, rut: formatted }));
    if (!validarRut(formatted)) {
      setRutError("RUT inválido — verifica el dígito verificador");
    } else {
      setRutError(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    if (!validarRut(form.rut)) {
      setRutError("RUT inválido — verifica el dígito verificador");
      return;
    }
    setSaving(true);
    try {
      const docRef = await addDoc(collection(db, "trabajadores"), {
        ...form,
        organizationId: sesion.organizationId,
        creadoEn: serverTimestamp(),
      });
      const nuevo: TrabajadorDoc = { id: docRef.id, ...form, organizationId: sesion.organizationId };
      setItems((prev) => [...prev, nuevo].sort((a, b) => a.nombre.localeCompare(b.nombre)));
      setShowModal(false);
      setForm(emptyForm);
      setRutError(null);
    } catch (err) {
      console.error("Error guardando trabajador", err);
    } finally {
      setSaving(false);
    }
  };

  // ── Filtros ────────────────────────────────────────────────────────────────
  const filtered = items.filter((it) => {
    const q = search.toLowerCase();
    const matchSearch =
      it.nombre.toLowerCase().includes(q) ||
      it.rut.includes(q) ||
      it.cargo.toLowerCase().includes(q);
    const matchEstado = filtroEstado === "Todos" || it.estado === filtroEstado;
    const matchEspec = filtroEspec === "Todas" || it.especialidad === filtroEspec;
    return matchSearch && matchEstado && matchEspec;
  });

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const kpiActivos = items.filter((i) => i.estado === "Activo").length;
  const kpiEnObra = items.filter((i) => i.proyectoActual?.trim()).length;
  const kpiVigentes = items.filter((i) => i.estado === "Activo" || i.estado === "Licencia").length;

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <p style={{ color: "var(--text-muted)", fontSize: 13 }}>Cargando nómina...</p>
      </div>
    );
  }

  return (
    <div style={{ padding: 24, background: "var(--bg-base)", minHeight: "100vh" }}>
      {/* ── Cabecera ── */}
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        style={{ marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <div style={{
              width: "48px", height: "48px", borderRadius: "16px",
              background: "rgba(45,107,228,0.1)", border: "1px solid rgba(45,107,228,0.2)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <Users size={22} color="var(--primary)" />
          </div>
          <div>
            <h1 style={{ fontSize: "30px", fontWeight: 900, color: "var(--text-primary)", letterSpacing: "-0.03em", margin: 0 }}>
              Capital Humano
            </h1>
            <p style={{ color: "var(--text-secondary)", fontSize: "13px", margin: "4px 0 0 0" }}>
              Registro de trabajadores · Contratos · RUT validado · Ley 21.220
            </p>
          </div>
        </div>
        <button
          onClick={() => { setShowModal(true); setForm(emptyForm); setRutError(null); }}
          style={{
            display: "flex", alignItems: "center", gap: 7,
            background: "var(--primary)", color: "#fff",
            border: "none", borderRadius: 8, padding: "9px 16px",
            fontSize: 13, fontWeight: 700, cursor: "pointer",
          }}
        >
          <Plus size={15} />
          Nuevo Trabajador
        </button>
      </motion.div>

      {/* ── KPIs ── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 20 }}>
        <KpiCard label="Trabajadores activos" value={kpiActivos} icon={CheckCircle2} color="var(--status-success)" delay={0.05} />
        <KpiCard label="Asignados en obra" value={kpiEnObra} icon={Building} color="var(--primary)" delay={0.1} />
        <KpiCard label="Contratos vigentes" value={kpiVigentes} icon={Clock} color="var(--status-warning)" delay={0.15} />
      </div>

      {/* ── Barra de filtros ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.15 }}
        style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}
      >
        {/* Búsqueda */}
        <div style={{ position: "relative", flex: "1 1 260px" }}>
          <Search size={13} color="var(--text-muted)" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
          <input
            type="text"
            placeholder="Buscar por nombre, RUT o cargo…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inputStyle, paddingLeft: 32 }}
          />
        </div>
        {/* Filtro estado */}
        <div style={{ display: "flex", alignItems: "center", gap: 7, background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: 7, padding: "0 12px" }}>
          <Filter size={13} color="var(--text-muted)" />
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            style={{ background: "transparent", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 13, padding: "8px 0", cursor: "pointer" }}
          >
            <option value="Todos">Todos los estados</option>
            <option value="Activo">Activo</option>
            <option value="Licencia">Licencia</option>
            <option value="Inactivo">Inactivo</option>
          </select>
        </div>
        {/* Filtro especialidad */}
        <div style={{ display: "flex", alignItems: "center", gap: 7, background: "var(--bg-surface)", border: "1px solid var(--border-default)", borderRadius: 7, padding: "0 12px" }}>
          <HardHat size={13} color="var(--text-muted)" />
          <select
            value={filtroEspec}
            onChange={(e) => setFiltroEspec(e.target.value)}
            style={{ background: "transparent", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 13, padding: "8px 0", cursor: "pointer" }}
          >
            <option value="Todas">Todas las especialidades</option>
            {ESPECIALIDADES.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>
      </motion.div>

      {/* ── Tabla ── */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{ padding: 56, textAlign: "center", background: "var(--bg-surface)", border: "1px dashed var(--border-default)", borderRadius: 12 }}
        >
          <Users size={28} color="var(--text-muted)" style={{ margin: "0 auto 10px" }} />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
            {items.length === 0 ? "Sin trabajadores registrados." : "No hay resultados para esta búsqueda."}
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 12, overflow: "hidden" }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {["Trabajador", "RUT", "Cargo / Especialidad", "Proyecto", "Contrato & Sueldo", "Previsión", "Estado", ""].map((h) => (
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
                    borderTop: "1px solid var(--border-subtle)",
                    opacity: item.estado === "Inactivo" ? 0.55 : 1,
                  }}
                >
                  {/* Nombre */}
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div style={{
                        width: 30, height: 30, borderRadius: "50%",
                        background: "var(--primary-muted)",
                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                      }}>
                        <HardHat size={14} color="var(--primary)" />
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)" }}>{item.nombre}</div>
                        <div style={{ fontSize: 10.5, color: "var(--text-muted)" }}>
                          Ingreso: {new Date(item.fechaIngreso).toLocaleDateString("es-CL")}
                        </div>
                      </div>
                    </div>
                  </td>
                  {/* RUT */}
                  <td style={{ padding: "14px 16px", fontSize: 12, color: "var(--text-secondary)", fontFamily: "var(--font-mono)", whiteSpace: "nowrap" }}>
                    {item.rut}
                  </td>
                  {/* Cargo / Especialidad */}
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-primary)" }}>{item.cargo}</div>
                    <div style={{ fontSize: 10.5, color: "var(--text-muted)", marginTop: 2 }}>{item.especialidad}</div>
                  </td>
                  {/* Proyecto */}
                  <td style={{ padding: "14px 16px" }}>
                    {item.proyectoActual ? (
                      <span style={{ fontSize: 11, color: "var(--primary)", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                        <Building size={11} />{item.proyectoActual}
                      </span>
                    ) : (
                      <span style={{ fontSize: 11, color: "var(--text-muted)" }}>—</span>
                    )}
                  </td>
                  {/* Contrato & sueldo */}
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ fontSize: 10, color: "var(--text-muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>{item.contrato}</div>
                    <div style={{ fontSize: 13, color: "var(--text-primary)", fontWeight: 700, fontFamily: "var(--font-mono)", marginTop: 2 }}>
                      {formatCLP(item.sueldo_base)}
                    </div>
                  </td>
                  {/* Previsión */}
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--bg-base)", border: "1px solid var(--border-subtle)", borderRadius: 4, color: "var(--text-secondary)", width: "fit-content" }}>AFP {item.afp}</span>
                      <span style={{ fontSize: 10, padding: "2px 6px", background: "var(--bg-base)", border: "1px solid var(--border-subtle)", borderRadius: 4, color: "var(--text-secondary)", width: "fit-content" }}>{item.isapre}</span>
                    </div>
                  </td>
                  {/* Estado */}
                  <td style={{ padding: "14px 16px" }}>
                    <EstadoBadge estado={item.estado} />
                  </td>
                  {/* Acciones */}
                  <td style={{ padding: "14px 16px" }}>
                    <button
                      onClick={() => router.push(`/dashboard/rrhh/liquidaciones?id=${item.id}`)}
                      style={{
                        display: "flex", alignItems: "center", gap: 5,
                        background: "var(--bg-base)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 6, padding: "5px 10px",
                        fontSize: 11, fontWeight: 600,
                        color: "var(--text-secondary)",
                        cursor: "pointer", whiteSpace: "nowrap",
                      }}
                    >
                      <FileText size={11} />
                      Liquidaciones
                    </button>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          <div style={{ padding: "8px 14px", borderTop: "1px solid var(--border-subtle)", fontSize: 11, color: "var(--text-muted)" }}>
            {filtered.length} de {items.length} trabajador{items.length !== 1 ? "es" : ""}
          </div>
        </motion.div>
      )}

      {/* ── Modal crear trabajador ── */}
      <AnimatePresence>
        {showModal && (
          <>
            {/* Overlay */}
            <motion.div
              key="overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 999 }}
            />
            {/* Panel */}
            <motion.div
              key="panel"
              initial={{ opacity: 0, x: "100%" }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              style={{
                position: "fixed", top: 0, right: 0, bottom: 0,
                width: 520, background: "var(--bg-surface)",
                borderLeft: "1px solid var(--border-subtle)",
                zIndex: 1000, display: "flex", flexDirection: "column",
              }}
            >
              {/* Header modal */}
              <div style={{ padding: "20px 24px", borderBottom: "1px solid var(--border-subtle)", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: "var(--text-primary)", fontFamily: "var(--font-display)" }}>
                    Nuevo Trabajador
                  </h2>
                  <p style={{ margin: "3px 0 0", fontSize: 11, color: "var(--text-muted)" }}>Ficha de ingreso — datos laborales y previsión</p>
                </div>
                <button onClick={() => setShowModal(false)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-muted)", padding: 4 }}>
                  <X size={18} />
                </button>
              </div>

              {/* Body modal */}
              <form onSubmit={handleSave} style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 20 }}>

                {/* Sección identidad */}
                <div>
                  <p style={{ ...labelStyle, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Datos personales</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div style={{ gridColumn: "span 2" }}>
                      <label style={labelStyle}>Nombre completo</label>
                      <input name="nombre" value={form.nombre} onChange={handleChange} required placeholder="Ej. Juan Pérez González" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>RUT</label>
                      <input
                        name="rut" value={form.rut}
                        onChange={handleChange}
                        onBlur={handleRutBlur}
                        required placeholder="12.345.678-9"
                        style={{ ...inputStyle, borderColor: rutError ? "var(--status-error)" : undefined }}
                      />
                      {rutError && (
                        <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 5, fontSize: 11, color: "var(--status-error)" }}>
                          <AlertCircle size={11} />{rutError}
                        </div>
                      )}
                      {!rutError && form.rut && validarRut(form.rut) && (
                        <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 5, fontSize: 11, color: "var(--status-success)" }}>
                          <CheckCircle2 size={11} />RUT válido
                        </div>
                      )}
                    </div>
                    <div>
                      <label style={labelStyle}>Fecha de ingreso</label>
                      <input name="fechaIngreso" type="date" value={form.fechaIngreso} onChange={handleChange} required style={inputStyle} />
                    </div>
                  </div>
                </div>

                {/* Sección cargo */}
                <div>
                  <p style={{ ...labelStyle, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Cargo y especialidad</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Cargo</label>
                      <input name="cargo" value={form.cargo} onChange={handleChange} required placeholder="Ej. Maestro Primera" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Especialidad</label>
                      <select name="especialidad" value={form.especialidad} onChange={handleChange} style={inputStyle}>
                        {ESPECIALIDADES.map((e) => <option key={e} value={e}>{e}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Proyecto asignado</label>
                      <input name="proyectoActual" value={form.proyectoActual} onChange={handleChange} placeholder="Opcional" style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>Estado</label>
                      <select name="estado" value={form.estado} onChange={handleChange} style={inputStyle}>
                        <option value="Activo">Activo</option>
                        <option value="Licencia">Licencia médica</option>
                        <option value="Inactivo">Inactivo</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Sección remuneraciones */}
                <div>
                  <p style={{ ...labelStyle, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Remuneraciones y contrato</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div>
                      <label style={labelStyle}>Tipo de contrato</label>
                      <select name="contrato" value={form.contrato} onChange={handleChange} style={inputStyle}>
                        <option value="Obra o Faena">Por Obra o Faena</option>
                        <option value="Plazo Fijo">Plazo Fijo</option>
                        <option value="Indefinido">Indefinido</option>
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Sueldo base (CLP)</label>
                      <input name="sueldo_base" type="number" value={form.sueldo_base} onChange={handleChange} required min={550000} step={10000} style={inputStyle} />
                    </div>
                  </div>
                </div>

                {/* Sección previsión */}
                <div>
                  <p style={{ ...labelStyle, fontSize: 9, marginBottom: 12, color: "var(--primary)" }}>● Previsión social</p>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div>
                      <label style={labelStyle}>AFP</label>
                      <select name="afp" value={form.afp} onChange={handleChange} style={inputStyle}>
                        {AFPS.map((a) => <option key={a} value={a}>{a}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Sistema de salud</label>
                      <select name="isapre" value={form.isapre} onChange={handleChange} style={inputStyle}>
                        {ISAPRES.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Footer botones */}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, paddingTop: 8, borderTop: "1px solid var(--border-subtle)", marginTop: "auto" }}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{ background: "transparent", color: "var(--text-secondary)", border: "1px solid var(--border-default)", borderRadius: 8, padding: "9px 16px", fontSize: 13, fontWeight: 600, cursor: "pointer" }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !!rutError}
                    style={{
                      background: saving || rutError ? "var(--text-muted)" : "var(--primary)",
                      color: "#fff", border: "none", borderRadius: 8, padding: "9px 16px",
                      fontSize: 13, fontWeight: 700,
                      cursor: saving || rutError ? "not-allowed" : "pointer",
                    }}
                  >
                    {saving ? "Guardando…" : "Registrar Trabajador"}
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
