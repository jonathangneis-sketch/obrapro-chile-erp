"use client";

import React, { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { Timestamp } from "firebase/firestore";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { Trabajador, EstadoTrabajador } from "@/types/rrhh";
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

// ─── Validación RUT chileno ────────────────────────────────────────────────────
function calcDigitoVerificador(rutNumero: string): string {
  const digits = rutNumero.replace(/\D/g, "").split("").reverse();
  const factors = [2, 3, 4, 5, 6, 7];
  const sum = digits.reduce(
    (acc, d, i) => acc + parseInt(d) * factors[i % 6],
    0,
  );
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

const AFPS = [
  "Capital",
  "Cuprum",
  "Habitat",
  "PlanVital",
  "ProVida",
  "Modelo",
  "Uno",
];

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
        <div
          style={{
            fontSize: 22,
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

// ─── Badge estado ─────────────────────────────────────────────────────────────
function EstadoBadge({ estado }: { estado: EstadoTrabajador }) {
  const map: Record<
    EstadoTrabajador,
    { bg: string; color: string; label: string }
  > = {
    activo: {
      bg: "rgba(22,163,74,0.1)",
      color: "var(--status-success)",
      label: "Activo",
    },
    licencia: {
      bg: "rgba(217,119,6,0.1)",
      color: "var(--status-warning)",
      label: "Licencia",
    },
    inactivo: {
      bg: "rgba(220,38,38,0.08)",
      color: "var(--status-error)",
      label: "Inactivo",
    },
    finiquitado: {
      bg: "rgba(220,38,38,0.08)",
      color: "var(--status-error)",
      label: "Finiquitado",
    },
    suspendido: {
      bg: "var(--bg-elevated)",
      color: "var(--text-secondary)",
      label: "Suspendido",
    },
  };
  const cfg = map[estado] || {
    bg: "transparent",
    color: "var(--text-primary)",
    label: estado,
  };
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

  const [items, setItems] = useState<Trabajador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<string>("Todos");

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rutError, setRutError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const emptyForm = {
    nombres: "",
    apellidos: "",
    rut: "",
    cargoId: "Operario",
    tipoContrato: "por_faena" as Trabajador["tipoContrato"],
    sueldoBase: 550000,
    fechaIngresoStr: new Date().toISOString().split("T")[0],
    estado: "activo" as EstadoTrabajador,
    afp: "Modelo",
    prevision: "fonasa" as Trabajador["prevision"],
    mutual: "achs" as Trabajador["mutual"],
    proyectoId: "",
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
      const docs = await RRHHDocumentosRepository.listTrabajadores(
        sesion.organizationId,
      );
      const sortedDocs = [...docs].sort((a, b) =>
        (a.nombres || "").localeCompare(b.nombres || ""),
      );
      setItems(sortedDocs);
    } catch (e) {
      console.error("Error fetching trabajadores", e);
    } finally {
      setLoading(false);
    }
  }, [user, sesion]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    if (name === "rut") {
      setRutError(null);
      setForm((p) => ({ ...p, rut: value }));
      return;
    }
    setForm((p) => ({
      ...p,
      [name]: name === "sueldoBase" ? Number(value) : value,
    }));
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
      const fechaParts = form.fechaIngresoStr.split("-");
      const d = new Date(
        Number(fechaParts[0]),
        Number(fechaParts[1]) - 1,
        Number(fechaParts[2]),
        12,
        0,
        0,
      );

      const nuevoDoc: Omit<Trabajador, "id" | "organizationId"> = {
        nombres: form.nombres,
        apellidos: form.apellidos,
        rut: form.rut,
        cargoId: form.cargoId,
        tipoContrato: form.tipoContrato,
        sueldoBase: form.sueldoBase,
        fechaIngreso: Timestamp.fromDate(d),
        estado: form.estado,
        afp: form.afp,
        prevision: form.prevision,
        mutual: form.mutual,
        proyectoId: form.proyectoId || undefined,
      };

      const newId = await RRHHDocumentosRepository.crearTrabajador(
        sesion.organizationId,
        nuevoDoc,
      );

      const nuevo: Trabajador = {
        id: newId,
        ...nuevoDoc,
        organizationId: sesion.organizationId,
      };
      setItems((prev) =>
        [...prev, nuevo].sort((a, b) =>
          (a.nombres || "").localeCompare(b.nombres || ""),
        ),
      );
      setShowModal(false);
      setForm(emptyForm);
      setRutError(null);
    } catch (err) {
      console.error("Error guardando trabajador", err);
      toast.error(
        "No se pudo guardar el trabajador. No se registró nada — revisa los datos (RUT válido) e inténtalo de nuevo.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ── Filtros ────────────────────────────────────────────────────────────────
  const filtered = items.filter((it) => {
    const q = search.toLowerCase();
    const matchSearch =
      (it.nombres + " " + it.apellidos).toLowerCase().includes(q) ||
      it.rut.includes(q) ||
      it.cargoId.toLowerCase().includes(q);
    const matchEstado = filtroEstado === "Todos" || it.estado === filtroEstado;
    return matchSearch && matchEstado;
  });

  // ── KPIs ───────────────────────────────────────────────────────────────────
  const kpiActivos = items.filter((i) => i.estado === "activo").length;
  const kpiEnObra = items.filter((i) => i.proyectoId?.trim()).length;
  const kpiVigentes = items.filter(
    (i) => i.estado === "activo" || i.estado === "licencia",
  ).length;

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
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
          Cargando nómina...
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: 24, background: "transparent", minHeight: "100vh" }}>
      {/* ── Cabecera ── */}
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
              background: "rgba(45,107,228,0.1)",
              border: "1px solid rgba(45,107,228,0.2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Users size={22} color="var(--primary)" />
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
              Capital Humano
            </h1>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13px",
                margin: "4px 0 0 0",
              }}
            >
              Registro de trabajadores · Contratos · RUT validado · Ley 21.220
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            setShowModal(true);
            setForm(emptyForm);
            setRutError(null);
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
          Nuevo Trabajador
        </button>
      </motion.div>

      {/* ── KPIs ── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <KpiCard
          label="Trabajadores activos"
          value={kpiActivos}
          icon={CheckCircle2}
          color="var(--status-success)"
          delay={0.05}
        />
        <KpiCard
          label="Asignados en obra"
          value={kpiEnObra}
          icon={Building}
          color="var(--primary)"
          delay={0.1}
        />
        <KpiCard
          label="Contratos vigentes"
          value={kpiVigentes}
          icon={Clock}
          color="var(--status-warning)"
          delay={0.15}
        />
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
            placeholder="Buscar por nombre, RUT o cargo…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ ...inputStyle, paddingLeft: 32 }}
          />
        </div>
        {/* Filtro estado */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
            borderRadius: 7,
            padding: "0 12px",
          }}
        >
          <Filter size={13} color="var(--text-muted)" />
          <select
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            style={{
              background: "transparent",
              border: "none",
              outline: "none",
              color: "var(--text-primary)",
              fontSize: 13,
              padding: "8px 0",
              cursor: "pointer",
            }}
          >
            <option value="Todos">Todos los estados</option>
            <option value="activo">Activo</option>
            <option value="licencia">Licencia</option>
            <option value="inactivo">Inactivo</option>
            <option value="finiquitado">Finiquitado</option>
          </select>
        </div>
      </motion.div>

      {/* ── Tabla ── */}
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
          <Users
            size={28}
            color="var(--text-muted)"
            style={{ margin: "0 auto 10px" }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
            {items.length === 0
              ? "Sin trabajadores registrados."
              : "No hay resultados para esta búsqueda."}
          </p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ background: "var(--bg-elevated)" }}>
                {[
                  "Trabajador",
                  "RUT",
                  "Cargo",
                  "Proyecto",
                  "Contrato & Sueldo",
                  "Previsión",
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
                    borderTop: "1px solid var(--border-subtle)",
                    opacity: ["inactivo", "finiquitado"].includes(item.estado)
                      ? 0.55
                      : 1,
                  }}
                >
                  {/* Nombre */}
                  <td style={{ padding: "14px 16px" }}>
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 10 }}
                    >
                      <div
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: "50%",
                          background: "var(--primary-muted)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <HardHat size={14} color="var(--primary)" />
                      </div>
                      <div>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {item.nombres} {item.apellidos}
                        </div>
                        <div
                          style={{ fontSize: 10.5, color: "var(--text-muted)" }}
                        >
                          Ingreso:{" "}
                          {item.fechaIngreso
                            ? item.fechaIngreso
                                .toDate()
                                .toLocaleDateString("es-CL")
                            : "-"}
                        </div>
                      </div>
                    </div>
                  </td>
                  {/* RUT */}
                  <td
                    style={{
                      padding: "14px 16px",
                      fontSize: 12,
                      color: "var(--text-secondary)",
                      fontFamily: "var(--font-mono)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.rut}
                  </td>
                  {/* Cargo */}
                  <td style={{ padding: "14px 16px" }}>
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: "var(--text-primary)",
                      }}
                    >
                      {item.cargoId}
                    </div>
                  </td>
                  {/* Proyecto */}
                  <td style={{ padding: "14px 16px" }}>
                    {item.proyectoId ? (
                      <span
                        style={{
                          fontSize: 11,
                          color: "var(--primary)",
                          fontWeight: 600,
                          display: "flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Building size={11} />
                        {item.proyectoId}
                      </span>
                    ) : (
                      <span
                        style={{ fontSize: 11, color: "var(--text-muted)" }}
                      >
                        —
                      </span>
                    )}
                  </td>
                  {/* Contrato & sueldo */}
                  <td style={{ padding: "14px 16px" }}>
                    <div
                      style={{
                        fontSize: 10,
                        color: "var(--text-muted)",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                      }}
                    >
                      {item.tipoContrato.replace("_", " ")}
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: "var(--text-primary)",
                        fontWeight: 700,
                        fontFamily: "var(--font-mono)",
                        marginTop: 2,
                      }}
                    >
                      {formatCLP(item.sueldoBase)}
                    </div>
                  </td>
                  {/* Previsión */}
                  <td style={{ padding: "14px 16px" }}>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 3,
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          padding: "2px 6px",
                          background: "var(--bg-base)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 4,
                          color: "var(--text-secondary)",
                          width: "fit-content",
                        }}
                      >
                        AFP {item.afp}
                      </span>
                      <span
                        style={{
                          fontSize: 10,
                          padding: "2px 6px",
                          background: "var(--bg-base)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 4,
                          color: "var(--text-secondary)",
                          width: "fit-content",
                          textTransform: "uppercase",
                        }}
                      >
                        {item.prevision}
                      </span>
                    </div>
                  </td>
                  {/* Estado */}
                  <td style={{ padding: "14px 16px" }}>
                    <EstadoBadge estado={item.estado} />
                  </td>
                  {/* Acciones */}
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        onClick={() =>
                          router.push(
                            `/dashboard/rrhh/liquidaciones?id=${item.id}`,
                          )
                        }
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
                          whiteSpace: "nowrap",
                        }}
                        title="Ver Liquidaciones"
                      >
                        <FileText size={11} />
                        Liq.
                      </button>
                    </div>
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
            {filtered.length} de {items.length} trabajador
            {items.length !== 1 ? "es" : ""}
          </div>
        </motion.div>
      )}

      {/* ── Modal crear trabajador ── */}
      {mounted &&
        createPortal(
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
                  style={{
                    position: "fixed",
                    inset: 0,
                    background: "rgba(0,0,0,0.5)",
                    zIndex: 99998,
                  }}
                />
                {/* Panel Central */}
                <motion.div
                  key="panel"
                  initial={{ opacity: 0, x: "-50%", y: "-45%", scale: 0.95 }}
                  animate={{ opacity: 1, x: "-50%", y: "-50%", scale: 1 }}
                  exit={{ opacity: 0, x: "-50%", y: "-45%", scale: 0.95 }}
                  transition={{ type: "spring", damping: 25, stiffness: 300 }}
                  style={{
                    position: "fixed",
                    top: "50%",
                    left: "50%",
                    width: "90%",
                    maxWidth: 600,
                    maxHeight: "90vh",
                    background: "var(--bg-surface)",
                    borderRadius: 12,
                    border: "1px solid var(--border-subtle)",
                    boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
                    zIndex: 99999,
                    display: "flex",
                    flexDirection: "column",
                    overflow: "hidden",
                  }}
                >
                  {/* Header modal */}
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
                        Nuevo Trabajador
                      </h2>
                      <p
                        style={{
                          margin: "3px 0 0",
                          fontSize: 11,
                          color: "var(--text-muted)",
                        }}
                      >
                        Ficha de ingreso — datos laborales y previsión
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

                  {/* Body modal */}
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
                    {/* Sección identidad */}
                    <div>
                      <p
                        style={{
                          ...labelStyle,
                          fontSize: 9,
                          marginBottom: 12,
                          color: "var(--primary)",
                        }}
                      >
                        ● Datos personales
                      </p>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 14,
                        }}
                      >
                        <div>
                          <label style={labelStyle}>Nombres</label>
                          <input
                            name="nombres"
                            value={form.nombres}
                            onChange={handleChange}
                            required
                            placeholder="Ej. Juan Andrés"
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Apellidos</label>
                          <input
                            name="apellidos"
                            value={form.apellidos}
                            onChange={handleChange}
                            required
                            placeholder="Ej. Pérez González"
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>RUT</label>
                          <input
                            name="rut"
                            value={form.rut}
                            onChange={handleChange}
                            onBlur={handleRutBlur}
                            required
                            placeholder="12.345.678-9"
                            style={{
                              ...inputStyle,
                              borderColor: rutError
                                ? "var(--status-error)"
                                : undefined,
                            }}
                          />
                          {rutError && (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 5,
                                marginTop: 5,
                                fontSize: 11,
                                color: "var(--status-error)",
                              }}
                            >
                              <AlertCircle size={11} />
                              {rutError}
                            </div>
                          )}
                          {!rutError && form.rut && validarRut(form.rut) && (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 5,
                                marginTop: 5,
                                fontSize: 11,
                                color: "var(--status-success)",
                              }}
                            >
                              <CheckCircle2 size={11} />
                              RUT válido
                            </div>
                          )}
                        </div>
                        <div>
                          <label style={labelStyle}>Fecha de ingreso</label>
                          <input
                            name="fechaIngresoStr"
                            type="date"
                            value={form.fechaIngresoStr}
                            onChange={handleChange}
                            required
                            style={inputStyle}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Sección cargo */}
                    <div>
                      <p
                        style={{
                          ...labelStyle,
                          fontSize: 9,
                          marginBottom: 12,
                          color: "var(--primary)",
                        }}
                      >
                        ● Cargo
                      </p>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 14,
                        }}
                      >
                        <div>
                          <label style={labelStyle}>Cargo</label>
                          <input
                            name="cargoId"
                            value={form.cargoId}
                            onChange={handleChange}
                            required
                            placeholder="Ej. Maestro Primera"
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Proyecto asignado</label>
                          <input
                            name="proyectoId"
                            value={form.proyectoId}
                            onChange={handleChange}
                            placeholder="Opcional"
                            style={inputStyle}
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Estado</label>
                          <select
                            name="estado"
                            value={form.estado}
                            onChange={handleChange}
                            style={inputStyle}
                          >
                            <option value="activo">Activo</option>
                            <option value="licencia">Licencia médica</option>
                            <option value="inactivo">Inactivo</option>
                            <option value="finiquitado">Finiquitado</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Sección remuneraciones */}
                    <div>
                      <p
                        style={{
                          ...labelStyle,
                          fontSize: 9,
                          marginBottom: 12,
                          color: "var(--primary)",
                        }}
                      >
                        ● Remuneraciones y contrato
                      </p>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 14,
                        }}
                      >
                        <div>
                          <label style={labelStyle}>Tipo de contrato</label>
                          <select
                            name="tipoContrato"
                            value={form.tipoContrato}
                            onChange={handleChange}
                            style={inputStyle}
                          >
                            <option value="por_faena">Por Obra o Faena</option>
                            <option value="plazo_fijo">Plazo Fijo</option>
                            <option value="indefinido">Indefinido</option>
                            <option value="subcontrato">Subcontrato</option>
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>Sueldo base (CLP)</label>
                          <input
                            name="sueldoBase"
                            type="number"
                            value={form.sueldoBase}
                            onChange={handleChange}
                            required
                            min={550000}
                            step={10000}
                            style={inputStyle}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Sección previsión */}
                    <div>
                      <p
                        style={{
                          ...labelStyle,
                          fontSize: 9,
                          marginBottom: 12,
                          color: "var(--primary)",
                        }}
                      >
                        ● Previsión social
                      </p>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "1fr 1fr",
                          gap: 14,
                        }}
                      >
                        <div>
                          <label style={labelStyle}>AFP</label>
                          <select
                            name="afp"
                            value={form.afp}
                            onChange={handleChange}
                            style={inputStyle}
                          >
                            {AFPS.map((a) => (
                              <option key={a} value={a}>
                                {a}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>Sistema de salud</label>
                          <select
                            name="prevision"
                            value={form.prevision}
                            onChange={handleChange}
                            style={inputStyle}
                          >
                            <option value="fonasa">FONASA</option>
                            <option value="isapre">ISAPRE</option>
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>Mutual de Seguridad</label>
                          <select
                            name="mutual"
                            value={form.mutual}
                            onChange={handleChange}
                            style={inputStyle}
                          >
                            <option value="achs">ACHS</option>
                            <option value="ist">IST</option>
                            <option value="isl">ISL</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Footer botones */}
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
                        disabled={saving || !!rutError}
                        style={{
                          background:
                            saving || rutError
                              ? "var(--text-muted)"
                              : "var(--primary)",
                          color: "#fff",
                          border: "none",
                          borderRadius: 8,
                          padding: "9px 16px",
                          fontSize: 13,
                          fontWeight: 700,
                          cursor:
                            saving || rutError ? "not-allowed" : "pointer",
                        }}
                      >
                        {saving ? "Guardando…" : "Registrar Trabajador"}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
