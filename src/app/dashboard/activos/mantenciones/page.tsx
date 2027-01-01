"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/contexts/AuthContext";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { toast } from "sonner";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  diasHastaFecha,
  fechaISOLocal,
  formatFechaCL,
} from "@/lib/utils/fechaChile";
import {
  Plus,
  Wrench,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Truck,
  Search,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  mantencionRepository,
  type Mantencion,
  type Maquinaria,
  type TipoMantencion,
  type EstadoMantencion,
} from "@/lib/repositories/MantencionRepository";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

const estadoCfg: Record<
  EstadoMantencion,
  { color: string; icon: React.ElementType }
> = {
  Programada: { color: "var(--primary)", icon: Clock },
  "En Curso": { color: "var(--status-warning)", icon: Wrench },
  Completada: { color: "var(--status-success)", icon: CheckCircle2 },
  Vencida: { color: "var(--status-error)", icon: AlertTriangle },
};

const fmt = (d: string) => formatFechaCL(d);
const fmtCLP = (n: number) => (n ? formatCLPCanonical(n) : "—");

const st = {
  input: {
    width: "100%",
    padding: "8px 16px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 7,
    color: "var(--text-primary)",
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
  } as React.CSSProperties,
  label: {
    display: "block",
    marginBottom: 8,
    fontSize: 10,
    fontWeight: 700,
    color: "var(--text-muted)",
    textTransform: "uppercase" as const,
    letterSpacing: "0.07em",
  } as React.CSSProperties,
  textarea: {
    width: "100%",
    padding: "8px 16px",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: 7,
    color: "var(--text-primary)",
    fontSize: 13,
    outline: "none",
    resize: "vertical" as const,
    minHeight: 64,
    boxSizing: "border-box",
  } as React.CSSProperties,
};

const emptyForm = (): Omit<Mantencion, "id" | "organizationId"> => ({
  maquinariaId: "",
  maquinariaNombre: "",
  tipo: "Preventiva",
  descripcion: "",
  tecnico: "",
  fechaProgramada: fechaISOLocal(),
  fechaEjecucion: "",
  costoEstimado: 0,
  costoReal: 0,
  estado: "Programada",
  observaciones: "",
});

const accionBtnSt: React.CSSProperties = {
  padding: "4.0px 8px",
  fontSize: 11,
  fontWeight: 700,
  borderRadius: 6,
  cursor: "pointer",
  border: "1px solid var(--border-default)",
  background: "var(--bg-surface)",
  color: "var(--text-secondary)",
};

function diasHasta(fecha: string): number {
  return diasHastaFecha(fecha) ?? 0;
}

/**
 * "Vencida" no se guardaba nunca (nadie la escribía): se deriva. Una mantención
 * Programada cuya fecha ya pasó está vencida, aunque en Firestore diga Programada.
 */
function estadoEfectivo(m: Mantencion): EstadoMantencion {
  if (
    m.estado === "Programada" &&
    m.fechaProgramada &&
    diasHasta(m.fechaProgramada) < 0
  ) {
    return "Vencida";
  }
  return m.estado;
}

export default function MantencionesPage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<Mantencion[]>([]);
  const [maquinaria, setMaquinaria] = useState<Maquinaria[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<EstadoMantencion | "Todas">(
    "Todas",
  );
  const [mounted, setMounted] = useState(false);
  // Costo real al completar una mantención (antes: window.prompt nativo).
  const [costoPendiente, setCostoPendiente] = useState<Mantencion | null>(null);
  const [costoTexto, setCostoTexto] = useState("");
  const [completando, setCompletando] = useState(false);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);

  const isGuest = esSesionInvitada(user);
  const orgId = sesion?.organizationId;

  const fetchData = useCallback(async () => {
    if (isGuest || !orgId) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [mantData, maquinariaData] = await Promise.all([
        mantencionRepository.listByOrganization(orgId),
        mantencionRepository.listMaquinariaByOrganization(orgId),
      ]);
      setItems(mantData);
      setMaquinaria(maquinariaData);
    } catch {
      toast.error("Error al cargar mantenciones");
    } finally {
      setLoading(false);
    }
  }, [isGuest, orgId]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    if (name === "maquinariaId") {
      const maq = maquinaria.find((m) => m.id === value);
      setForm((p) => ({
        ...p,
        maquinariaId: value,
        maquinariaNombre: maq ? `${maq.patente} — ${maq.marcaModelo}` : "",
      }));
    } else {
      setForm((p) => ({
        ...p,
        [name]:
          name === "costoEstimado" || name === "costoReal"
            ? Number(value)
            : value,
      }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    if (!form.maquinariaId) {
      toast.error("Selecciona el equipo al que se le hará la mantención.");
      return;
    }
    if (!form.fechaProgramada) {
      toast.error("Indica la fecha programada.");
      return;
    }
    setSaving(true);
    try {
      await mantencionRepository.create(sesion.organizationId, form);
      toast.success("Mantención registrada.");
      setShowModal(false);
      setForm(emptyForm());
      void fetchData();
    } catch (err) {
      toast.error(mensajeErrorUsuario(err, "No se pudo guardar la mantención."));
    } finally {
      setSaving(false);
    }
  };

  const cambiarEstado = async (item: Mantencion, estado: EstadoMantencion) => {
    if (estado === "Completada") {
      // Pide el costo real en un diálogo propio (sin window.prompt).
      setCostoTexto(item.costoEstimado ? String(item.costoEstimado) : "");
      setCostoPendiente(item);
      return;
    }
    try {
      await mantencionRepository.actualizarEstado(item.id, estado);
      toast.success("Mantención en curso.");
      void fetchData();
    } catch (e) {
      toast.error(
        mensajeErrorUsuario(e, "No se pudo actualizar la mantención."),
      );
    }
  };

  const confirmarCompletada = async () => {
    const item = costoPendiente;
    if (!item || completando) return;
    const costoReal =
      costoTexto.trim() === ""
        ? item.costoReal
        : Number(costoTexto.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(costoReal) || costoReal < 0) {
      toast.error("El costo real debe ser un número mayor o igual a 0.");
      return;
    }
    setCompletando(true);
    try {
      // Cierra la mantención y actualiza `ultimaMantencion` de la máquina.
      await mantencionRepository.completar(item.id, item.maquinariaId, {
        fechaEjecucion: fechaISOLocal(),
        costoReal,
      });
      toast.success("Mantención completada.");
      setCostoPendiente(null);
      void fetchData();
    } catch (e) {
      toast.error(
        mensajeErrorUsuario(e, "No se pudo actualizar la mantención."),
      );
    } finally {
      setCompletando(false);
    }
  };

  const filtrados = useMemo(() => {
    let r = items;
    if (filtroEstado !== "Todas")
      r = r.filter((i) => estadoEfectivo(i) === filtroEstado);
    if (busqueda) {
      const t = busqueda.toLowerCase();
      r = r.filter(
        (i) =>
          contieneTexto(i.maquinariaNombre, t) ||
          contieneTexto(i.tipo, t) ||
          contieneTexto(i.tecnico, t),
      );
    }
    return r;
  }, [items, filtroEstado, busqueda]);

  const kpis = useMemo(
    () => ({
      total: items.length,
      programadas: items.filter((i) => i.estado === "Programada").length,
      vencidas: items.filter((i) => estadoEfectivo(i) === "Vencida").length,
      proximas: items.filter(
        (i) =>
          i.estado === "Programada" &&
          diasHasta(i.fechaProgramada) <= 7 &&
          diasHasta(i.fechaProgramada) >= 0,
      ).length,
    }),
    [items],
  );

  const ESTADOS: (EstadoMantencion | "Todas")[] = [
    "Todas",
    "Programada",
    "En Curso",
    "Completada",
    "Vencida",
  ];

  return (
    <div
      className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8"
      style={{ background: "transparent" }}
    >
      <EncabezadoPagina
        seccion="Activos y maquinaria"
        icono={Wrench}
        titulo="Mantenciones"
        descripcion="Mantenimiento preventivo y correctivo de maquinaria y equipos"
        acciones={
          <button
            onClick={() => setShowModal(true)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "8px 16px",
              background: "var(--primary)",
              color: "var(--text-inverse)",
              border: "none",
              fontSize: 13,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Plus size={16} aria-hidden /> Nueva Mantención
          </button>
        }
      />

      {/* KPIs */}
      <div
        className="grid grid-cols-1 @md:grid-cols-2 @5xl:grid-cols-4"
        style={{
          gap: 16,
          marginBottom: 24,
        }}
      >
        {[
          {
            label: "Total Mantenciones",
            value: kpis.total,
            color: "var(--primary)",
            Icon: Wrench,
          },
          {
            label: "Programadas",
            value: kpis.programadas,
            color: "var(--status-warning)",
            Icon: Clock,
          },
          {
            label: "Próximas (7 días)",
            value: kpis.proximas,
            color: "var(--accent)",
            Icon: AlertTriangle,
          },
          {
            label: "Vencidas",
            value: kpis.vencidas,
            color: "var(--status-error)",
            Icon: AlertTriangle,
          },
        ].map(({ label, value, color, Icon }) => (
          <motion.div
            data-kpi
            key={label}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: "var(--bg-surface)",
              border: "1px solid var(--border-subtle)",
              borderRadius: 12,
              padding: "16px 16px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 9,
                background: `color-mix(in srgb, ${color} 10%, transparent)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon size={17} color={color} aria-hidden />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontSize: 21,
                  fontWeight: 800,
                  color: "var(--text-primary)",
                  fontFamily: "var(--font-mono)",
                  lineHeight: 1,
                }}
              >
                {value}
              </div>
              <div
                style={{
                  fontSize: 10.5,
                  color: "var(--text-muted)",
                  marginTop: 2.0,
                }}
              >
                {label}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filtros */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}
      >
        <div className="w-full @md:w-72" style={{ position: "relative" }}>
          <Search
            aria-hidden
            size={13}
            color="var(--text-muted)"
            style={{ position: "absolute", left: 10, top: 10 }}
          />
          <input aria-label="Buscar por equipo, técnico..."
            type="text"
            placeholder="Buscar por equipo, técnico..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ ...st.input, width: "100%", paddingLeft: 32 }}
          />
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ESTADOS.map((e) => (
            <button
              key={e}
              onClick={() => setFiltroEstado(e)}
              style={{
                padding: "8px 16px",
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
                border: "1px solid var(--border-default)",
                background:
                  filtroEstado === e ? "var(--primary)" : "var(--bg-surface)",
                color:
                  filtroEstado === e
                    ? "var(--text-inverse)"
                    : "var(--text-secondary)",
              }}
            >
              {e}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla */}
      {loading ? (
        <div
          style={{
            padding: 40,
            textAlign: "center",
            color: "var(--text-muted)",
            fontSize: 14,
          }}
        >
          Cargando mantenciones...
        </div>
      ) : filtrados.length === 0 ? (
        <div
          style={{
            padding: "56px 0",
            textAlign: "center",
            background: "var(--bg-surface)",
            border: "1px dashed var(--border-default)",
            borderRadius: 12,
          }}
        >
          <Wrench
            aria-hidden
            size={30}
            color="var(--text-muted)"
            style={{ margin: "0 auto 8px" }}
          />
          <p style={{ color: "var(--text-muted)", fontSize: 13, margin: 0 }}>
            {items.length === 0
              ? "No hay mantenciones registradas."
              : "Sin resultados para los filtros aplicados."}
          </p>
        </div>
      ) : (
        <div
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <div className="overflow-x-auto">
            <table
              style={{
                width: "100%",
                minWidth: 960,
                borderCollapse: "collapse",
              }}
            >
              <thead>
                <tr style={{ background: "var(--bg-elevated)" }}>
                  {[
                    "Equipo",
                    "Tipo",
                    "Técnico",
                    "F. Programada",
                    "F. Ejecución",
                    "Costo Est.",
                    "Estado",
                    "Días",
                    "Acciones",
                  ].map((h) => (
                    <th
                      key={h}
                      style={{
                        padding: "8px 16px",
                        textAlign: "left",
                        fontSize: 9.5,
                        fontWeight: 900,
                        fontFamily: "var(--font-mono)",
                        color: "var(--text-muted)",
                        textTransform: "uppercase",
                        letterSpacing: "0.07em",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtrados.map((item, i) => {
                  const estadoVista = estadoEfectivo(item);
                  const cfg = estadoCfg[estadoVista];
                  const StatusIcon = cfg.icon;
                  const dias = diasHasta(item.fechaProgramada);
                  const diasColor =
                    dias < 0
                      ? "var(--status-error)"
                      : dias <= 7
                        ? "var(--status-warning)"
                        : "var(--text-muted)";
                  return (
                    <motion.tr
                      key={item.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: i * 0.025 }}
                      style={{
                        borderTop: "1px solid var(--border-subtle)",
                        background:
                          i % 2 === 0 ? "var(--bg-surface)" : "var(--bg-base)",
                      }}
                    >
                      <td style={{ padding: "8px 16px" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <Truck
                            size={13}
                            color="var(--text-muted)"
                            aria-hidden
                          />
                          <div>
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 600,
                                color: "var(--text-primary)",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {item.maquinariaNombre || "—"}
                            </div>
                            {item.descripcion && (
                              <div
                                style={{
                                  fontSize: 10.5,
                                  color: "var(--text-muted)",
                                  marginTop: 1.0,
                                }}
                              >
                                {item.descripcion}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "8px 16px" }}>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            padding: "3.0px 8px",
                            borderRadius: 4,
                            background: "var(--bg-elevated)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {item.tipo}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          fontSize: 12,
                          color: "var(--text-secondary)",
                        }}
                      >
                        {item.tecnico || "—"}
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {fmt(item.fechaProgramada)}
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {fmt(item.fechaEjecucion)}
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          fontSize: 12,
                          fontFamily: "var(--font-mono)",
                          color: "var(--text-primary)",
                          whiteSpace: "nowrap",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmtCLP(item.costoEstimado)}
                      </td>
                      <td style={{ padding: "8px 16px" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            fontSize: 10,
                            fontWeight: 800,
                            padding: "3.0px 8px",
                            borderRadius: 4,
                            background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`,
                            color: cfg.color,
                          }}
                        >
                          <StatusIcon size={11} aria-hidden />
                          {estadoVista}
                        </span>
                      </td>
                      <td
                        style={{
                          padding: "8px 16px",
                          fontSize: 11,
                          fontWeight: 700,
                          fontFamily: "var(--font-mono)",
                          color: diasColor,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {item.estado === "Completada"
                          ? "✓"
                          : dias < 0
                            ? `${Math.abs(dias)}d venc.`
                            : dias === 0
                              ? "HOY"
                              : `${dias}d`}
                      </td>
                      <td
                        style={{ padding: "8px 16px", whiteSpace: "nowrap" }}
                      >
                        {item.estado !== "Completada" && (
                          <div style={{ display: "flex", gap: 8 }}>
                            {item.estado === "Programada" && (
                              <button
                                onClick={() =>
                                  void cambiarEstado(item, "En Curso")
                                }
                                style={accionBtnSt}
                              >
                                Iniciar
                              </button>
                            )}
                            <button
                              onClick={() =>
                                void cambiarEstado(item, "Completada")
                              }
                              style={{
                                ...accionBtnSt,
                                color: "var(--status-success)",
                                borderColor: "var(--status-success)",
                              }}
                            >
                              Completar
                            </button>
                          </div>
                        )}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {showModal && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                style={{
                  position: "fixed",
                  inset: 0,
                  background: "color-mix(in srgb, var(--ink) 55%, transparent)",
                  zIndex: 9999,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 24,
                }}
                onClick={(e) =>
                  e.target === e.currentTarget && setShowModal(false)
                }
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  style={{
                    background: "var(--bg-surface)",
                    border: "1px solid var(--border-default)",
                    borderRadius: 14,
                    padding: 32,
                    width: "100%",
                    maxWidth: 640,
                    maxHeight: "90dvh",
                    overflowY: "auto",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 24,
                    }}
                  >
                    <h2
                      style={{
                        fontSize: 16,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        margin: 0,
                      }}
                    >
                      Nueva Mantención
                    </h2>
                    <button
                      onClick={() => setShowModal(false)}
                      aria-label="Cerrar"
                      style={{
                        background: "none",
                        border: "none",
                        color: "var(--text-muted)",
                        cursor: "pointer",
                        fontSize: 18,
                      }}
                    >
                      ✕
                    </button>
                  </div>
                  <form onSubmit={handleSave}>
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2"
                      style={{
                        gap: 16,
                        marginBottom: 16,
                      }}
                    >
                      <div className="sm:col-span-2">
                        <label htmlFor="mantenciones-equipo-maquinaria" style={st.label}>Equipo / Maquinaria</label>
                        <select id="mantenciones-equipo-maquinaria"
                          name="maquinariaId"
                          value={form.maquinariaId}
                          onChange={handleChange}
                          style={st.input}
                        >
                          <option value="">— Seleccionar equipo —</option>
                          {maquinaria.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.patente} — {m.marcaModelo}
                            </option>
                          ))}
                        </select>
                        {maquinaria.length === 0 && (
                          <p
                            style={{
                              fontSize: 11,
                              color: "var(--text-muted)",
                              marginTop: 4.0,
                            }}
                          >
                            Registra equipos en Activos → Maquinaria primero.
                          </p>
                        )}
                      </div>
                      <div>
                        <label htmlFor="mantenciones-tipo-de-mantencion" style={st.label}>Tipo de Mantención</label>
                        <select id="mantenciones-tipo-de-mantencion"
                          name="tipo"
                          value={form.tipo}
                          onChange={handleChange}
                          style={st.input}
                        >
                          {(
                            [
                              "Preventiva",
                              "Correctiva",
                              "Revisión Técnica",
                              "Cambio Aceite",
                              "Otro",
                            ] as TipoMantencion[]
                          ).map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="mantenciones-estado" style={st.label}>Estado</label>
                        <select id="mantenciones-estado"
                          name="estado"
                          value={form.estado}
                          onChange={handleChange}
                          style={st.input}
                        >
                          {(
                            [
                              "Programada",
                              "En Curso",
                              "Completada",
                              "Vencida",
                            ] as EstadoMantencion[]
                          ).map((e) => (
                            <option key={e}>{e}</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="mantenciones-descripcion-del-trabajo" style={st.label}>Descripción del Trabajo</label>
                        <input id="mantenciones-descripcion-del-trabajo"
                          name="descripcion"
                          value={form.descripcion}
                          onChange={handleChange}
                          style={st.input}
                          placeholder="ej: Cambio filtros, revisión frenos..."
                        />
                      </div>
                      <div>
                        <label htmlFor="mantenciones-tecnico-responsable" style={st.label}>Técnico Responsable</label>
                        <input id="mantenciones-tecnico-responsable"
                          name="tecnico"
                          value={form.tecnico}
                          onChange={handleChange}
                          style={st.input}
                          placeholder="Nombre del técnico"
                        />
                      </div>
                      <div>
                        <label htmlFor="mantenciones-fecha-programada" style={st.label}>Fecha Programada</label>
                        <input id="mantenciones-fecha-programada"
                          type="date"
                          name="fechaProgramada"
                          value={form.fechaProgramada}
                          onChange={handleChange}
                          style={st.input}
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="mantenciones-fecha-ejecucion-real" style={st.label}>Fecha Ejecución Real</label>
                        <input id="mantenciones-fecha-ejecucion-real"
                          type="date"
                          name="fechaEjecucion"
                          value={form.fechaEjecucion}
                          onChange={handleChange}
                          style={st.input}
                        />
                      </div>
                      <div>
                        <label htmlFor="mantenciones-costo-estimado-clp" style={st.label}>Costo Estimado (CLP)</label>
                        <input id="mantenciones-costo-estimado-clp"
                          type="number"
                          name="costoEstimado"
                          value={form.costoEstimado || ""}
                          onChange={handleChange}
                          style={st.input}
                          min="0"
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <label htmlFor="mantenciones-costo-real-clp" style={st.label}>Costo Real (CLP)</label>
                        <input id="mantenciones-costo-real-clp"
                          type="number"
                          name="costoReal"
                          value={form.costoReal || ""}
                          onChange={handleChange}
                          style={st.input}
                          min="0"
                          placeholder="0"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="mantenciones-observaciones" style={st.label}>Observaciones</label>
                        <textarea id="mantenciones-observaciones"
                          name="observaciones"
                          value={form.observaciones}
                          onChange={handleChange}
                          style={st.textarea}
                          placeholder="Repuestos utilizados, incidencias..."
                        />
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "flex-end",
                        gap: 8,
                        paddingTop: 16,
                        borderTop: "1px solid var(--border-subtle)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setShowModal(false)}
                        style={{
                          padding: "8px 16px",
                          background: "transparent",
                          border: "1px solid var(--border-default)",
                          color: "var(--text-secondary)",
                          borderRadius: 8,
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
                          padding: "8px 24px",
                          background: "var(--primary)",
                          color: "var(--text-inverse)",
                          border: "none",
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 700,
                          cursor: saving ? "not-allowed" : "pointer",
                          opacity: saving ? 0.7 : 1,
                        }}
                      >
                        {saving ? "Guardando..." : "Registrar Mantención"}
                      </button>
                    </div>
                  </form>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      <B2BModal
        abierto={costoPendiente !== null}
        onCerrar={() => {
          if (!completando) setCostoPendiente(null);
        }}
        titulo="Completar mantención"
        descripcion={
          costoPendiente
            ? `Costo real de la mantención de ${costoPendiente.maquinariaNombre} (CLP, neto). Déjalo vacío si no lo conoces.`
            : undefined
        }
        tamano="sm"
        pie={
          <>
            <B2BButton
              type="button"
              variant="outline"
              onClick={() => setCostoPendiente(null)}
              disabled={completando}
            >
              Cancelar
            </B2BButton>
            <B2BButton
              type="button"
              onClick={() => void confirmarCompletada()}
              disabled={completando}
            >
              {completando ? "Guardando…" : "Completar"}
            </B2BButton>
          </>
        }
      >
        <label
          htmlFor="costo-real-mantencion"
          className="block text-cuerpo font-bold mb-2"
          style={{ color: "var(--text-primary)" }}
        >
          Costo real (CLP, neto)
        </label>
        <input
          id="costo-real-mantencion"
          type="text"
          inputMode="numeric"
          value={costoTexto}
          onChange={(e) => setCostoTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void confirmarCompletada();
            }
          }}
          className="w-full p-4 border text-cuerpo"
          style={{
            borderRadius: "var(--radius-md)",
            background: "var(--bg-elevated)",
            borderColor: "var(--border-default)",
            color: "var(--text-primary)",
          }}
          autoFocus
        />
      </B2BModal>
    </div>
  );
}
