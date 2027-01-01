"use client";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { contieneTexto } from "@/lib/utils/contieneTexto";
import {
  formatFechaConOpciones,
} from "@/lib/formato";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { timestampDesdeFecha } from "@/lib/utils/firestoreTimestamp";
import { Trabajador } from "@/types/rrhh";
import { rutDeFicha } from "@/lib/rut";
import { toast } from "sonner";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { listarDotacion } from "@/lib/services/dotacionClient";
import { esErrorPorPlan } from "@/lib/utils/errorConsultaApi";
import { AVISO_DOTACION_SIN_PLAN } from "@/lib/domain/billing/moduloAcceso";
import { B2BEmptyState, B2BErrorState } from "@/components/b2b/B2BStates";
import type { TrabajadorDotacion } from "@/lib/domain/hr/dotacionPublica";
import {
  HardHat,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle,
  Clock,
  Loader2,
  X,
  User,
  CalendarCheck,
} from "lucide-react";
import { B2BButton } from "@/components/b2b/B2BButton";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

const ESTADO_STYLES: Record<
  string,
  { bg: string; color: string; border: string }
> = {
  // Lo normal no se pinta: «Activo» va neutro y el color queda para lo que
  // pide atención (licencia, suspendido).
  activo: {
    bg: "var(--bg-elevated)",
    color: "var(--text-secondary)",
    border: "var(--border-default)",
  },
  licencia: {
    bg: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
    color: "var(--status-warning)",
    border: "color-mix(in srgb, var(--status-warning) 30%, transparent)",
  },
  suspendido: {
    bg: "color-mix(in srgb, var(--status-error) 10%, transparent)",
    color: "var(--status-error)",
    border: "color-mix(in srgb, var(--status-error) 30%, transparent)",
  },
  finiquitado: {
    bg: "var(--bg-base)",
    color: "var(--text-muted)",
    border: "var(--border-subtle)",
  },
};

const sty = {
  page: {
    padding: "1.5rem",
    maxWidth: 1600,
    margin: "0 auto",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1.5rem",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap" as const,
    gap: "1rem",
  },
  titleRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--text-primary)",
    fontSize: "1.25rem",
    fontWeight: 700,
  },
  subtitle: {
    color: "var(--text-secondary)",
    fontSize: "0.8rem",
    marginTop: "0.25rem",
  },
  search: {
    background: "var(--bg-surface)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.5rem",
    padding: "0.75rem",
    display: "flex",
    gap: "0.75rem",
    alignItems: "center",
  },
  searchInner: { flex: 1, minWidth: 0, position: "relative" as const },
  searchInput: {
    width: "100%",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.75rem 0.5rem 2.25rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
    boxSizing: "border-box" as const,
  },
  searchIcon: {
    position: "absolute" as const,
    left: "0.625rem",
    top: "50%",
    transform: "translateY(-50%)",
    color: "var(--text-muted)",
    pointerEvents: "none" as const,
  },
  filterBtn: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    color: "var(--text-secondary)",
    padding: "0.5rem 0.75rem",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    background: "var(--bg-base)",
    cursor: "pointer",
    fontSize: "0.8rem",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
    gap: "1rem",
  },
  card: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column" as const,
  },
  cardBody: {
    padding: "1rem",
    flex: 1,
    display: "flex",
    flexDirection: "column" as const,
    gap: "0.5rem",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "0.5rem",
  },
  tag: {
    fontSize: "0.65rem",
    padding: "0.15rem 0.5rem",
    borderRadius: "9999px",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    border: "1px solid",
  },
  mono: {
    fontFamily: "var(--font-mono, monospace)",
    fontSize: "0.7rem",
    color: "var(--text-muted)",
  },
  infoRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    background: "var(--bg-base)",
    borderRadius: "0.375rem",
    padding: "0.4rem 0.6rem",
  },
  metaRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: "0.5rem",
    fontSize: "0.75rem",
  },
  divider: { borderTop: "1px solid var(--border-subtle)", margin: "0.25rem 0" },
  emptyState: {
    textAlign: "center" as const,
    padding: "5rem 1rem",
    border: "2px dashed var(--border-subtle)",
    borderRadius: "0.75rem",
    background: "var(--bg-surface)",
  },
  primaryBtn: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    background: "var(--primary)",
    color: "#fff",
    padding: "0.5rem 1rem",
    borderRadius: "0.5rem",
    fontWeight: 600,
    fontSize: "0.875rem",
    border: "none",
    cursor: "pointer",
  },
  secondaryBtn: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    background: "var(--bg-base)",
    color: "var(--text-primary)",
    padding: "0.5rem 1rem",
    borderRadius: "0.5rem",
    fontWeight: 600,
    fontSize: "0.875rem",
    border: "1px solid var(--border-default)",
    textDecoration: "none",
  },
  headerActions: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: "0.75rem",
  },
  modal: {
    position: "fixed" as const,
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
  },
  modalBox: {
    background: "var(--bg-surface)",
    borderRadius: "0.75rem",
    border: "1px solid var(--border-default)",
    padding: "1.5rem",
    width: "min(560px, 90vw)",
    display: "flex",
    flexDirection: "column" as const,
    gap: "1rem",
    maxHeight: "90vh",
    overflowY: "auto" as const,
  },
  modalTitle: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "var(--text-primary)",
    fontWeight: 700,
    fontSize: "1rem",
  },
  label: {
    color: "var(--text-secondary)",
    fontSize: "0.75rem",
    fontWeight: 600,
    display: "block",
    marginBottom: "0.25rem",
  },
  input: {
    width: "100%",
    background: "var(--bg-base)",
    border: "1px solid var(--border-default)",
    borderRadius: "0.375rem",
    padding: "0.5rem 0.75rem",
    color: "var(--text-primary)",
    fontSize: "0.875rem",
    outline: "none",
    boxSizing: "border-box" as const,
  },
  // 2 columnas cuando caben (~2×200 px); en móvil, 1 sola.
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
    gap: "0.75rem",
  },
  checkRow: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
    fontSize: "0.8rem",
    color: "var(--text-primary)",
  },
};

interface FormData {
  nombres: string;
  apellidos: string;
  rut: string;
  cargoId: string;
  tipoContrato: "indefinido" | "plazo_fijo" | "subcontrato" | "por_faena";
  sueldoBase: string;
  afp: string;
  prevision: "isapre" | "fonasa";
  /** Ver types/rrhh.ts — "museg" (Mutual de Seguridad CChC) agregado ago-2026. */
  mutual: "achs" | "ist" | "museg" | "isl";
  fechaIngreso: string;
  tieneODI: boolean;
  // ── Art. 10 Código del Trabajo (ago-2026) — mismos campos que
  // TrabajadorFormDrawer.tsx, para que las dos fichas de trabajador de la
  // app no diverjan. Todos opcionales.
  fechaNacimiento: string;
  estadoCivil: "" | NonNullable<Trabajador["estadoCivil"]>;
  jornada: NonNullable<Trabajador["jornada"]>;
  banco: string;
  tipoCuenta: NonNullable<Trabajador["datosBancarios"]>["tipoCuenta"];
  numeroCuenta: string;
  contactoNombre: string;
  contactoTelefono: string;
  contactoParentesco: string;
  asignacionTramo: "" | NonNullable<Trabajador["asignacionFamiliar"]>["tramo"];
  numeroCargas: string;
  discapacidad: boolean;
}

const emptyForm = (): FormData => ({
  nombres: "",
  apellidos: "",
  rut: "",
  cargoId: "",
  tipoContrato: "por_faena",
  sueldoBase: "",
  afp: "Habitat",
  prevision: "fonasa",
  mutual: "achs",
  fechaIngreso: fechaISOChile(),
  tieneODI: false,
  fechaNacimiento: "",
  estadoCivil: "",
  jornada: "ordinaria",
  banco: "",
  tipoCuenta: "vista",
  numeroCuenta: "",
  contactoNombre: "",
  contactoTelefono: "",
  contactoParentesco: "",
  asignacionTramo: "",
  numeroCargas: "0",
  discapacidad: false,
});


function TrabajadorCard({ t }: { t: Trabajador }) {
  const est = ESTADO_STYLES[t.estado] ?? ESTADO_STYLES.finiquitado;
  const fechaStr =
    formatFechaConOpciones(t.fechaIngreso?.toDate?.()) ??
    String(t.fechaIngreso ?? "");
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={sty.card}
    >
      <div style={sty.cardBody}>
        <div style={sty.row}>
          <div style={{ minWidth: 0 }}>
            <h3
              style={{
                fontWeight: 700,
                color: "var(--text-primary)",
                fontSize: "0.875rem",
                lineHeight: 1.3,
              }}
            >
              {t.nombres} {t.apellidos}
            </h3>
            <span style={{ ...sty.mono, wordBreak: "break-all" }}>{rutDeFicha(t.rut, t.id) || "Sin RUT"}</span>
          </div>
          <span
            style={{
              ...sty.tag,
              background: est.bg,
              color: est.color,
              borderColor: est.border,
            }}
          >
            {t.estado}
          </span>
        </div>

        <div style={sty.infoRow}>
          <HardHat size={14} style={{ color: "var(--text-muted)" }} />
          <span
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: "var(--text-primary)",
            }}
          >
            {t.cargoId}
          </span>
        </div>

        <div style={sty.divider} />

        <div style={sty.metaRow}>
          {t.tieneODI ? (
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.25rem",
                color: "var(--status-success)",
                fontSize: "0.75rem",
                fontWeight: 600,
              }}
            >
              <CheckCircle size={13} /> ODI Al Día
            </span>
          ) : (
            <span
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.25rem",
                color: "var(--status-error)",
                fontSize: "0.75rem",
                fontWeight: 600,
              }}
            >
              <AlertTriangle size={13} /> Sin ODI
            </span>
          )}
          <span
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.25rem",
              color: "var(--text-muted)",
              fontSize: "0.75rem",
            }}
          >
            <Clock size={12} /> {fechaStr}
          </span>
        </div>
      </div>
    </motion.div>
  );
}

export function DirectorioPersonalView({ projectId }: { projectId: string }) {
  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [filtro, setFiltro] = useState("");
  const [loading, setLoading] = useState(true);
  // Una lista que no se pudo leer no se muestra como «No hay personal».
  const [sinLista, setSinLista] = useState<"plan" | "falla" | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [saving, setSaving] = useState(false);

  const { sesion } = useAuth();

  async function loadTrabajadores() {
    if (!sesion?.organizationId) return;
    setLoading(true);
    setSinLista(null);
    try {
      // Por el servidor: nómina ve la ficha completa; jefe de terreno y gerente
      // de proyecto reciben solo nombre, cargo y obra (sin sueldo ni banco).
      const data = await listarDotacion<TrabajadorDotacion & Partial<Trabajador>>(projectId);
      setTrabajadores(data as unknown as Trabajador[]);
    } catch (error: unknown) {
      if (esErrorPorPlan(error)) {
        setSinLista("plan");
        return;
      }
      console.error(error);
      setSinLista("falla");
      toast.error(mensajeErrorUsuario(error, "No se pudo cargar el personal."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTrabajadores();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, sesion?.organizationId]);

  const handleSubmit = async () => {
    if (
      !sesion?.organizationId ||
      !form.rut ||
      !form.nombres ||
      !form.apellidos
    )
      return;
    setSaving(true);
    try {
      const fechaDate = new Date(form.fechaIngreso + "T12:00:00");
      const ts = timestampDesdeFecha(fechaDate);

      await rrhhDocumentosApplicationService.crearTrabajador(sesion.organizationId, {
        proyectoId: projectId,
        nombres: form.nombres,
        apellidos: form.apellidos,
        rut: form.rut,
        cargoId: form.cargoId,
        tipoContrato: form.tipoContrato,
        jornada: form.jornada,
        sueldoBase: parseFloat(form.sueldoBase.replace(/\./g, "")) || 0,
        afp: form.afp,
        prevision: form.prevision,
        mutual: form.mutual,
        fechaIngreso: ts,
        tieneODI: form.tieneODI,
        seguridad: {
          tieneODI: form.tieneODI,
          fechaODI: ts,
          eppEntregado: false,
          fechaEntregaEPP: ts,
        },
        estado: "activo",
        // ── Art. 10 Código del Trabajo — opcionales, solo si se cargaron.
        ...(form.fechaNacimiento && {
          fechaNacimiento: timestampDesdeFecha(
            new Date(`${form.fechaNacimiento}T12:00:00`),
          ),
        }),
        ...(form.estadoCivil && { estadoCivil: form.estadoCivil }),
        ...(form.numeroCuenta.trim() && {
          datosBancarios: {
            banco: form.banco,
            tipoCuenta: form.tipoCuenta,
            numeroCuenta: form.numeroCuenta,
          },
        }),
        ...(form.contactoNombre.trim() && {
          contactoEmergencia: {
            nombre: form.contactoNombre,
            telefono: form.contactoTelefono,
            parentesco: form.contactoParentesco,
          },
        }),
        ...(form.asignacionTramo && {
          asignacionFamiliar: {
            tramo: form.asignacionTramo,
            numeroCargas: Math.max(0, Number(form.numeroCargas) || 0),
          },
        }),
        ...(form.discapacidad && { discapacidad: true }),
      });
      setShowModal(false);
      setForm(emptyForm());
      await loadTrabajadores();
    } catch (error: unknown) {
      console.error(error);
      toast.error(mensajeErrorUsuario(error, "No se pudo guardar el trabajador."));
    } finally {
      setSaving(false);
    }
  };

  const filtrados = trabajadores.filter(
    (t) =>
      filtro === "" ||
      `${t.nombres} ${t.apellidos}`
        .toLowerCase()
        .includes(filtro.toLowerCase()) ||
      contieneTexto(rutDeFicha(t.rut, t.id), filtro.toLowerCase()) ||
      contieneTexto(t.cargoId, filtro.toLowerCase()),
  );

  return (
    <div style={sty.page}>
      <EncabezadoPagina
        icono={HardHat}
        seccion="Obra · Recursos humanos"
        titulo="Directorio de personal"
        descripcion="Control de cuadrillas, cargos y prevención de riesgos en la obra."
        acciones={
          <>
            <Link
              href={`/dashboard/proyectos/${projectId}/ejecucion/rrhh/asistencia`}
              className="inline-flex min-h-10 items-center justify-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
            >
              <CalendarCheck size={14} aria-hidden /> Ver asistencia
            </Link>
            {sinLista !== "plan" && (
              <B2BButton icon={Plus} onClick={() => setShowModal(true)}>
                Fichar trabajador
              </B2BButton>
            )}
          </>
        }
      />

      {/* Búsqueda */}
      <div style={sty.search}>
        <div style={sty.searchInner}>
          <Search size={16} style={sty.searchIcon} />
          <input aria-label="Buscar por RUT, Nombre o Cargo..."
            type="text"
            placeholder="Buscar por RUT, Nombre o Cargo..."
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            style={sty.searchInput}
          />
        </div>
      </div>

      {/* Contenido */}
      {loading ? (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            padding: "3rem 0",
          }}
        >
          <Loader2
            size={32}
            className="animate-spin"
            style={{ color: "var(--text-muted)" }}
          />
        </div>
      ) : sinLista === "plan" ? (
        <B2BEmptyState titulo="Sin lista de personal" detalle={AVISO_DOTACION_SIN_PLAN} />
      ) : sinLista === "falla" ? (
        <B2BErrorState mensaje="No se pudo cargar el personal. Vuelve a entrar para intentarlo de nuevo." />
      ) : filtrados.length === 0 ? (
        <div style={sty.emptyState}>
          <User
            size={48}
            style={{ margin: "0 auto 1rem", color: "var(--text-muted)" }}
          />
          <h3
            style={{
              color: "var(--text-primary)",
              fontWeight: 700,
              fontSize: "1rem",
            }}
          >
            {trabajadores.length === 0
              ? "No hay personal asignado"
              : "Sin resultados"}
          </h3>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: "0.875rem",
              marginTop: "0.25rem",
            }}
          >
            {trabajadores.length === 0
              ? "Ficha al primer trabajador en este proyecto para comenzar el control."
              : "Intenta con otro término de búsqueda."}
          </p>
        </div>
      ) : (
        <div style={sty.grid}>
          <AnimatePresence>
            {filtrados.map((t) => (
              <TrabajadorCard key={t.id} t={t} />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modal Fichar Trabajador */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={sty.modal}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowModal(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              style={sty.modalBox}
            >
              <div style={sty.modalTitle}>
                <span>Fichar Nuevo Trabajador</span>
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    color: "var(--text-muted)",
                  }}
                >
                  <X size={20} />
                </button>
              </div>

              <div style={sty.formGrid}>
                <div>
                  <label htmlFor="directorio-personal-view-nombres" style={sty.label}>Nombres</label>
                  <input id="directorio-personal-view-nombres"
                    value={form.nombres}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, nombres: e.target.value }))
                    }
                    placeholder="Juan Carlos"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-apellidos" style={sty.label}>Apellidos</label>
                  <input id="directorio-personal-view-apellidos"
                    value={form.apellidos}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, apellidos: e.target.value }))
                    }
                    placeholder="Pérez González"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-rut-sin-puntos-con-guion" style={sty.label}>RUT (sin puntos, con guión)</label>
                  <input id="directorio-personal-view-rut-sin-puntos-con-guion"
                    value={form.rut}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, rut: e.target.value }))
                    }
                    placeholder="15123456-K"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-cargo" style={sty.label}>Cargo</label>
                  <input id="directorio-personal-view-cargo"
                    value={form.cargoId}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, cargoId: e.target.value }))
                    }
                    placeholder="Maestro Carpintero"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-tipo-contrato" style={sty.label}>Tipo Contrato</label>
                  <select id="directorio-personal-view-tipo-contrato"
                    value={form.tipoContrato}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        tipoContrato: e.target
                          .value as FormData["tipoContrato"],
                      }))
                    }
                    style={sty.input}
                  >
                    <option value="indefinido">Indefinido</option>
                    <option value="plazo_fijo">Plazo Fijo</option>
                    <option value="por_faena">Obra o Faena</option>
                    <option value="subcontrato">Subcontrato</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-sueldo-base-clp" style={sty.label}>Sueldo Base (CLP)</label>
                  <input id="directorio-personal-view-sueldo-base-clp"
                    type="number"
                    value={form.sueldoBase}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sueldoBase: e.target.value }))
                    }
                    placeholder="800000"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-afp" style={sty.label}>AFP</label>
                  <input id="directorio-personal-view-afp"
                    value={form.afp}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, afp: e.target.value }))
                    }
                    placeholder="Habitat"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-prevision-de-salud" style={sty.label}>Previsión de Salud</label>
                  <select id="directorio-personal-view-prevision-de-salud"
                    value={form.prevision}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        prevision: e.target.value as FormData["prevision"],
                      }))
                    }
                    style={sty.input}
                  >
                    <option value="fonasa">Fonasa</option>
                    <option value="isapre">Isapre</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-mutual-de-seguridad" style={sty.label}>Mutual de Seguridad</label>
                  <select id="directorio-personal-view-mutual-de-seguridad"
                    value={form.mutual}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        mutual: e.target.value as FormData["mutual"],
                      }))
                    }
                    style={sty.input}
                  >
                    <option value="achs">ACHS</option>
                    <option value="museg">Mutual de Seguridad CChC</option>
                    <option value="ist">IST</option>
                    {/* FIX (ago-2026): decía "ISL (CChC)" — error de hecho. ISL
                        (Instituto de Seguridad Laboral) es el organismo
                        ESTATAL, sin relación con la CChC — esa es la Mutual
                        de Seguridad, ya agregada arriba como opción propia. */}
                    <option value="isl">
                      ISL (Instituto de Seguridad Laboral)
                    </option>
                  </select>
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-fecha-de-ingreso" style={sty.label}>Fecha de Ingreso</label>
                  <input id="directorio-personal-view-fecha-de-ingreso"
                    type="date"
                    value={form.fechaIngreso}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, fechaIngreso: e.target.value }))
                    }
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-jornada" style={sty.label}>Jornada</label>
                  <select id="directorio-personal-view-jornada"
                    value={form.jornada}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        jornada: e.target.value as FormData["jornada"],
                      }))
                    }
                    style={sty.input}
                  >
                    <option value="ordinaria">Ordinaria</option>
                    <option value="parcial">Parcial</option>
                    <option value="excepcional">Excepcional (Art. 38)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-fecha-de-nacimiento" style={sty.label}>Fecha de Nacimiento</label>
                  <input id="directorio-personal-view-fecha-de-nacimiento"
                    type="date"
                    value={form.fechaNacimiento}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        fechaNacimiento: e.target.value,
                      }))
                    }
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-estado-civil" style={sty.label}>Estado Civil</label>
                  <select id="directorio-personal-view-estado-civil"
                    value={form.estadoCivil}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        estadoCivil: e.target.value as FormData["estadoCivil"],
                      }))
                    }
                    style={sty.input}
                  >
                    <option value="">Sin especificar</option>
                    <option value="soltero">Soltero/a</option>
                    <option value="casado">Casado/a</option>
                    <option value="conviviente_civil">
                      Conviviente Civil (AUC)
                    </option>
                    <option value="divorciado">Divorciado/a</option>
                    <option value="viudo">Viudo/a</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-banco" style={sty.label}>Banco</label>
                  <input id="directorio-personal-view-banco"
                    value={form.banco}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, banco: e.target.value }))
                    }
                    placeholder="BancoEstado"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-n-de-cuenta" style={sty.label}>N° de Cuenta</label>
                  <input id="directorio-personal-view-n-de-cuenta"
                    value={form.numeroCuenta}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, numeroCuenta: e.target.value }))
                    }
                    placeholder="00123456789"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-contacto-de-emergencia" style={sty.label}>Contacto de Emergencia</label>
                  <input id="directorio-personal-view-contacto-de-emergencia"
                    value={form.contactoNombre}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, contactoNombre: e.target.value }))
                    }
                    placeholder="Nombre completo"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-telefono-de-emergencia" style={sty.label}>Teléfono de Emergencia</label>
                  <input id="directorio-personal-view-telefono-de-emergencia"
                    value={form.contactoTelefono}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        contactoTelefono: e.target.value,
                      }))
                    }
                    placeholder="+56 9 1234 5678"
                    style={sty.input}
                  />
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-asignacion-familiar" style={sty.label}>Asignación Familiar</label>
                  <select id="directorio-personal-view-asignacion-familiar"
                    value={form.asignacionTramo}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        asignacionTramo: e.target
                          .value as FormData["asignacionTramo"],
                      }))
                    }
                    style={sty.input}
                  >
                    <option value="">Sin asignación</option>
                    <option value="A">Tramo A</option>
                    <option value="B">Tramo B</option>
                    <option value="C">Tramo C</option>
                    <option value="D">Tramo D (sin derecho)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="directorio-personal-view-n-de-cargas" style={sty.label}>N° de Cargas</label>
                  <input id="directorio-personal-view-n-de-cargas"
                    type="number"
                    min={0}
                    disabled={!form.asignacionTramo}
                    value={form.numeroCargas}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, numeroCargas: e.target.value }))
                    }
                    style={{
                      ...sty.input,
                      opacity: form.asignacionTramo ? 1 : 0.5,
                    }}
                  />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={sty.checkRow}>
                    <input
                      type="checkbox"
                      checked={form.tieneODI}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, tieneODI: e.target.checked }))
                      }
                    />
                    Tiene ODI firmado (Obligación de Informar riesgos)
                  </label>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={sty.checkRow}>
                    <input
                      type="checkbox"
                      checked={form.discapacidad}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          discapacidad: e.target.checked,
                        }))
                      }
                    />
                    Trabajador con discapacidad (Ley 21.015)
                  </label>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                }}
              >
                <button
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "0.375rem",
                    border: "1px solid var(--border-default)",
                    background: "var(--bg-base)",
                    color: "var(--text-secondary)",
                    cursor: "pointer",
                    fontSize: "0.875rem",
                  }}
                >
                  Cancelar
                </button>
                <button
                  onClick={() => void handleSubmit()}
                  disabled={
                    saving || !form.rut || !form.nombres || !form.apellidos
                  }
                  style={{
                    ...sty.primaryBtn,
                    opacity:
                      saving || !form.rut || !form.nombres || !form.apellidos
                        ? 0.5
                        : 1,
                  }}
                >
                  {saving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <Plus size={16} />
                  )}
                  Fichar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
