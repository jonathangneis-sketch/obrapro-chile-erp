"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  Search,
  Plus,
  Star,
  Phone,
  Mail,
  MapPin,
  ChevronDown,
  Loader2,
  AlertCircle,
  PackageSearch,
} from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useProveedores } from "@/hooks/useProveedores";
import { useScorecardProveedores } from "@/hooks/useScorecardProveedores";
import { validarRUT, formatearRUT } from "@/lib/services/abastecimientoService";
import { Proveedor, EspecialidadProveedor, EstadoProveedor, ESPECIALIDAD_LABELS } from "@/types/abastecimiento";
import { BackLink } from "@/components/kernel/BackLink";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { ScorecardChip, ScorecardDetalle } from "@/components/abastecimiento/proveedores/ScorecardResumen";

// ── Schema Zod ────────────────────────────────────────────────────────────────

const schema = z.object({
  razonSocial: z.string().min(3, "Mínimo 3 caracteres"),
  rut: z.string().refine(validarRUT, "RUT inválido"),
  giro: z.string().min(3, "Ingresa el giro"),
  especialidades: z.array(z.string()).min(1, "Elige al menos una"),
  condicionesPago: z.string().min(1, "Selecciona condición de pago"),
  contactoNombre: z.string().min(2, "Nombre requerido"),
  contactoEmail: z.string().email("Email inválido"),
  contactoTelefono: z.string().optional(),
  direccionComuna: z.string().optional(),
});
type FormData = z.infer<typeof schema>;
type FormErrors = Partial<Record<keyof FormData, string>>;

const emptyForm = (): FormData => ({
  razonSocial: "",
  rut: "",
  giro: "",
  especialidades: [],
  condicionesPago: "",
  contactoNombre: "",
  contactoEmail: "",
  contactoTelefono: "",
  direccionComuna: "",
});

// ── Estrellas ─────────────────────────────────────────────────────────────────

function Estrellas({
  value,
  max = 5,
  interactive = false,
  onRate,
}: {
  value: number;
  max?: number;
  interactive?: boolean;
  onRate?: (v: number) => void;
}) {
  const [hover, setHover] = useState(0);
  return (
    <div style={{ display: "flex", gap: 8 }}>
      {Array.from({ length: max }).map((_, i) => {
        const filled = (interactive ? hover || value : value) > i;
        return (
          <Star
            key={i}
            size={14}
            fill={filled ? "var(--status-warning)" : "none"}
            color={filled ? "var(--status-warning)" : "var(--border-default)"}
            style={{ cursor: interactive ? "pointer" : "default" }}
            onMouseEnter={() => interactive && setHover(i + 1)}
            onMouseLeave={() => interactive && setHover(0)}
            onClick={() => interactive && onRate?.(i + 1)}
          />
        );
      })}
    </div>
  );
}

const ESTADO_COLOR: Record<EstadoProveedor, string> = {
  activo: "var(--status-success)",
  inactivo: "var(--text-muted)",
  bloqueado: "var(--status-error)",
};
const ESTADO_LABEL: Record<EstadoProveedor, string> = {
  activo: "Activo",
  inactivo: "Inactivo",
  bloqueado: "Bloqueado",
};
const especialidades = Object.keys(
  ESPECIALIDAD_LABELS,
) as EspecialidadProveedor[];

// ── Estilos compartidos ───────────────────────────────────────────────────────

const inputSt: React.CSSProperties = {
  width: "100%",
  padding: "8px 8px",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  borderRadius: 7,
  color: "var(--text-primary)",
  fontSize: "var(--tipo-caption)",
  outline: "none",
};
const labelSt: React.CSSProperties = {
  fontSize: "var(--tipo-caption)",
  fontWeight: 600,
  color: "var(--text-secondary)",
};
const btnPrimSt: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 16px",
  borderRadius: 8,
  border: "none",
  background: "var(--primary)",
  color: "var(--text-inverse)",
  fontSize: "var(--tipo-caption)",
  fontWeight: 600,
  cursor: "pointer",
};
const btnSecSt: React.CSSProperties = {
  padding: "8px 16px",
  borderRadius: 8,
  fontSize: "var(--tipo-caption)",
  cursor: "pointer",
  background: "var(--bg-elevated)",
  border: "1px solid var(--border-default)",
  color: "var(--text-secondary)",
};

// ── Subcomponentes ────────────────────────────────────────────────────────────

function Field({
  label,
  children,
  error,
}: {
  label: string;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <div>
      <label style={labelSt}>{label}</label>
      <div style={{ marginTop: 4.0 }}>{children}</div>
      {error && (
        <p style={{ color: "var(--status-error)", fontSize: "var(--tipo-caption)", marginTop: 3.0 }}>{error}</p>
      )}
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
  mono,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
      <span style={{ color: "var(--text-muted)", marginTop: 1.0, flexShrink: 0 }}>{icon}</span>
      <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
        <p
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-muted)",
            margin: "0 0 1.0px",
          }}
        >
          {label}
        </p>
        <p
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-primary)",
            margin: 0,
            fontFamily: mono ? "var(--font-mono)" : undefined,
          }}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

// ── Página principal ──────────────────────────────────────────────────────────

export default function ProveedoresPage() {
  const {
    proveedores,
    loading,
    error,
    filtros,
    setFiltros,
    crear,
    actualizar,
    evaluar,
    eliminar,
  } = useProveedores();

  // Score medido a partir de recepciones de OC reales, junto a la
  // calificación manual de estrellas — no la reemplaza (ver cabecera de
  // `scorecardProveedor.ts`). Se calcula sobre el proyecto activo: no existe
  // hoy una forma de leer movimientos de bodega de todos los proyectos de la
  // organización de una sola vez (ver comentario en el hook).
  const { scorecards, proyectoId: proyectoScorecard } =
    useScorecardProveedores(proveedores);

  const [modalOpen, setModalOpen] = useState(false);
  const [detalle, setDetalle] = useState<Proveedor | null>(null);
  const [proveedorABloquear, setProveedorABloquear] = useState<Proveedor | null>(null);
  const [bloqueando, setBloqueando] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm());
  const [errors, setErrors] = useState<FormErrors>({});
  // Antes solo existía alta: el repositorio y el hook ya soportaban
  // `actualizar()`, pero ningún botón de esta página lo invocaba, así que un
  // proveedor mal cargado (RUT, contacto) no se podía corregir (hallazgo de
  // auditoría 2026-08-19). `editandoId` !== null reusa el mismo modal/form
  // en modo edición en vez de duplicar el formulario.
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const formFromProveedor = (p: Proveedor): FormData => ({
    razonSocial: p.razonSocial,
    rut: p.rut,
    giro: p.giro,
    especialidades: p.especialidades,
    condicionesPago: p.condicionesPago,
    contactoNombre: p.contacto.nombre,
    contactoEmail: p.contacto.email,
    contactoTelefono: p.contacto.telefono,
    direccionComuna: p.direccion.comuna,
  });

  const abrirEdicion = (p: Proveedor) => {
    setForm(formFromProveedor(p));
    setErrors({});
    setSaveError(null);
    setEditandoId(p.id);
    setModalOpen(true);
  };

  const set = (field: keyof FormData, value: unknown) =>
    setForm((f) => ({ ...f, [field]: value }));

  const validate = (): boolean => {
    const result = schema.safeParse(form);
    if (result.success) {
      setErrors({});
      return true;
    }
    const errs: FormErrors = {};
    result.error.issues.forEach((issue) => {
      const key = issue.path[0] as keyof FormData;
      if (!errs[key]) errs[key] = issue.message;
    });
    setErrors(errs);
    return false;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setSaveError(null);
    try {
      const datosBase = {
        razonSocial: form.razonSocial,
        rut: formatearRUT(form.rut),
        giro: form.giro,
        especialidades: form.especialidades as EspecialidadProveedor[],
        condicionesPago: form.condicionesPago,
        contacto: {
          nombre: form.contactoNombre,
          email: form.contactoEmail,
          telefono: form.contactoTelefono ?? "",
        },
        direccion: {
          calle: editandoId ? (detalle?.direccion.calle ?? "") : "",
          comuna: form.direccionComuna ?? "",
          region: editandoId ? (detalle?.direccion.region ?? "") : "",
        },
      };
      if (editandoId) {
        await actualizar(editandoId, datosBase);
        setDetalle((p) => (p && p.id === editandoId ? { ...p, ...datosBase } : p));
      } else {
        await crear({ ...datosBase, estado: "activo" });
      }
      setModalOpen(false);
      setForm(emptyForm());
      setErrors({});
      setEditandoId(null);
    } catch (e) {
      setSaveError(mensajeErrorUsuario(e));
    } finally {
      setSaving(false);
    }
  };

  const closeModal = () => {
    setModalOpen(false);
    setForm(emptyForm());
    setErrors({});
    setEditandoId(null);
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8" style={{ background: "transparent", display: "flex", flexDirection: "column", gap: "24px" }}>
      <BackLink href="/dashboard/abastecimiento" label="Volver a Abastecimiento" />
      <EncabezadoPagina
        className="mb-0!"
        seccion="Abastecimiento"
        icono={Building2}
        titulo="Proveedores"
        descripcion={`${proveedores.length} registrado${proveedores.length !== 1 ? "s" : ""}`}
        acciones={
          <button onClick={() => setModalOpen(true)} style={{ ...btnPrimSt, justifyContent: "center" }}>
            <Plus size={14} aria-hidden /> Nuevo Proveedor
          </button>
        }
      />

      {/* Filtros */}
      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <div style={{ position: "relative", flex: "2 1 220px", minWidth: 0 }}>
          <Search
            aria-hidden
            size={14}
            style={{
              position: "absolute",
              left: 10,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-muted)",
            }}
          />
          <input aria-label="Buscar por RUT, Razón Social o Rubro…"
            value={filtros.search}
            onChange={(e) => setFiltros({ search: e.target.value })}
            placeholder="Buscar por RUT, Razón Social o Rubro…"
            style={{
              ...inputSt,
              paddingLeft: 32,
              width: "100%",
              boxSizing: "border-box",
            }}
          />
        </div>
        <select
          aria-label="Filtrar por especialidad"
          value={filtros.especialidad}
          onChange={(e) =>
            setFiltros({
              especialidad: e.target.value as EspecialidadProveedor | "",
            })
          }
          style={{ ...inputSt, width: "auto", flex: "1 1 200px", minWidth: 0 }}
        >
          <option value="">Todas las especialidades</option>
          {especialidades.map((e) => (
            <option key={e} value={e}>
              {ESPECIALIDAD_LABELS[e]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar por estado"
          value={filtros.estado}
          onChange={(e) =>
            setFiltros({ estado: e.target.value as EstadoProveedor | "" })
          }
          style={{ ...inputSt, width: "auto", flex: "1 1 200px", minWidth: 0 }}
        >
          <option value="">Todos los estados</option>
          {(["activo", "inactivo", "bloqueado"] as EstadoProveedor[]).map(
            (s) => (
              <option key={s} value={s}>
                {ESTADO_LABEL[s]}
              </option>
            ),
          )}
        </select>
      </div>

      {/* Error global */}
      {error && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: 16,
            background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
            border: "1px solid color-mix(in srgb, var(--status-error) 30%, transparent)",
            borderRadius: 8,
            color: "var(--status-error)",
            marginBottom: 16,
          }}
        >
          <AlertCircle size={14} aria-hidden /> {error}
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <div style={{ display: "flex", justifyContent: "center", padding: 64 }}>
          <Loader2
            size={24}
            style={{
              color: "var(--primary)",
              animation: "spin 1s linear infinite",
            }}
          />
        </div>
      ) : proveedores.length === 0 ? (
        <div style={{ textAlign: "center", padding: "64px 24px" }}>
          <PackageSearch
            size={40}
            style={{
              color: "var(--text-muted)",
              margin: "0 auto 16px",
              display: "block",
            }}
          />
          <p
            style={{
              color: "var(--text-muted)",
              fontSize: "var(--tipo-cuerpo)",
              margin: "0 0 16px",
            }}
          >
            No hay proveedores registrados
          </p>
          <button onClick={() => setModalOpen(true)} style={btnPrimSt}>
            Agregar el primero
          </button>
        </div>
      ) : (
        <AnimatePresence>
          {proveedores.map((prov, i) => (
            <motion.div
              key={prov.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15, delay: i * 0.025 }}
              style={{ marginBottom: 8 }}
            >
              <div
                onClick={() => setDetalle(prov)}
                style={{
                  background: "var(--bg-surface)",
                  border: "1px solid var(--border-default)",
                  borderRadius: 16,
                  cursor: "pointer",
                  padding: "16px 16px",
                  boxShadow: "var(--shadow-card)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                  {/* Ícono */}
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      background: "var(--bg-elevated)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <Building2 size={16} style={{ color: "var(--primary)" }} />
                  </div>

                  {/* Nombre + RUT */}
                  <div style={{ flex: "1 1 160px", minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "var(--tipo-caption)",
                        fontWeight: 600,
                        color: "var(--text-primary)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {prov.razonSocial}
                    </div>
                    <div
                      style={{
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-muted)",
                        fontFamily: "var(--font-mono)",
                      }}
                    >
                      {prov.rut}
                    </div>
                  </div>

                  {/* Especialidades */}
                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      flex: 1,
                      justifyContent: "center",
                    }}
                  >
                    {prov.especialidades.slice(0, 2).map((esp) => (
                      <span
                        key={esp}
                        style={{
                          fontSize: "var(--tipo-caption)",
                          padding: "2.0px 8px",
                          borderRadius: 99,
                          background: "var(--bg-elevated)",
                          color: "var(--text-secondary)",
                          fontWeight: 500,
                        }}
                      >
                        {ESPECIALIDAD_LABELS[esp]}
                      </span>
                    ))}
                    {prov.especialidades.length > 2 && (
                      <span
                        style={{ fontSize: "var(--tipo-caption)", color: "var(--text-muted)" }}
                      >
                        +{prov.especialidades.length - 2}
                      </span>
                    )}
                  </div>

                  {/* Evaluación */}
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <Estrellas value={prov.evaluacion} />
                    <div
                      style={{
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-muted)",
                        marginTop: 2.0,
                      }}
                    >
                      {prov.evaluacion > 0
                        ? `${prov.evaluacion}/5`
                        : "Sin calificar"}
                    </div>
                  </div>

                  {/* Score medido (cumplimiento de plazo + completitud) */}
                  <div style={{ flexShrink: 0 }}>
                    <ScorecardChip scorecard={scorecards[prov.id]} />
                  </div>

                  {/* Estado */}
                  <span
                    style={{
                      fontSize: "var(--tipo-caption)",
                      fontWeight: 600,
                      padding: "3.0px 8px",
                      borderRadius: 99,
                      flexShrink: 0,
                      background: `color-mix(in srgb, ${ESTADO_COLOR[prov.estado]} 10%, transparent)`,
                      color: ESTADO_COLOR[prov.estado],
                      border: `1px solid color-mix(in srgb, ${ESTADO_COLOR[prov.estado]} 20%, transparent)`,
                    }}
                  >
                    {ESTADO_LABEL[prov.estado]}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      )}

      {/* Modal nuevo proveedor */}
      <Dialog open={modalOpen} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent
          style={{
            background: "var(--bg-surface)",
            maxWidth: "min(540px, calc(100vw - 2rem))",
            maxHeight: "90dvh",
            overflowY: "auto",
          }}
        >
          <DialogHeader>
            <DialogTitle style={{ color: "var(--text-primary)" }}>
              {editandoId ? "Editar Proveedor" : "Nuevo Proveedor"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={onSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 16 }}
          >
            <Field label="Razón Social *" error={errors.razonSocial}>
              <input aria-label="Razón social"
                value={form.razonSocial}
                onChange={(e) => set("razonSocial", e.target.value)}
                placeholder="Empresa S.A."
                style={inputSt}
              />
            </Field>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
                gap: 16,
              }}
            >
              <Field label="RUT *" error={errors.rut}>
                <input
                  value={form.rut}
                  onChange={(e) => set("rut", e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value)
                      set("rut", formatearRUT(e.target.value));
                  }}
                  placeholder="12.345.678-9"
                  style={inputSt}
                />
              </Field>
              <Field label="Giro *" error={errors.giro}>
                <input aria-label="Giro"
                  value={form.giro}
                  onChange={(e) => set("giro", e.target.value)}
                  placeholder="Comercio al por mayor"
                  style={inputSt}
                />
              </Field>
            </div>

            {/* Especialidades */}
            <div>
              <label style={labelSt}>Especialidades *</label>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 8,
                }}
              >
                {especialidades.map((esp) => {
                  const sel = form.especialidades.includes(esp);
                  return (
                    <button
                      key={esp}
                      type="button"
                      onClick={() =>
                        set(
                          "especialidades",
                          sel
                            ? form.especialidades.filter((x) => x !== esp)
                            : [...form.especialidades, esp],
                        )
                      }
                      style={{
                        padding: "4.0px 8px",
                        borderRadius: 99,
                        fontSize: "var(--tipo-caption)",
                        fontWeight: 500,
                        cursor: "pointer",
                        border: `1px solid ${sel ? "var(--primary)" : "var(--border-default)"}`,
                        background: sel
                          ? "var(--primary)"
                          : "var(--bg-elevated)",
                        color: sel ? "var(--text-inverse)" : "var(--text-secondary)",
                      }}
                    >
                      {ESPECIALIDAD_LABELS[esp]}
                    </button>
                  );
                })}
              </div>
              {errors.especialidades && (
                <p style={{ color: "var(--status-error)", fontSize: "var(--tipo-caption)", marginTop: 4.0 }}>
                  {errors.especialidades}
                </p>
              )}
            </div>

            <Field label="Condiciones de Pago *" error={errors.condicionesPago}>
              <select
                value={form.condicionesPago}
                onChange={(e) => set("condicionesPago", e.target.value)}
                style={inputSt}
              >
                <option value="">Seleccionar…</option>
                {["contado", "30 días", "60 días", "90 días"].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>

            {/* Contacto */}
            <div
              style={{
                paddingTop: 8,
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              <p style={{ ...labelSt, marginBottom: 8 }}>Contacto</p>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
                  gap: 16,
                }}
              >
                <Field label="Nombre *" error={errors.contactoNombre}>
                  <input aria-label="Nombre del contacto"
                    value={form.contactoNombre}
                    onChange={(e) => set("contactoNombre", e.target.value)}
                    placeholder="Juan Pérez"
                    style={inputSt}
                  />
                </Field>
                <Field label="Email *" error={errors.contactoEmail}>
                  <input aria-label="Correo del contacto"
                    type="email"
                    value={form.contactoEmail}
                    onChange={(e) => set("contactoEmail", e.target.value)}
                    placeholder="juan@empresa.cl"
                    style={inputSt}
                  />
                </Field>
                <Field label="Teléfono">
                  <input
                    value={form.contactoTelefono}
                    onChange={(e) => set("contactoTelefono", e.target.value)}
                    placeholder="+56 9 1234 5678"
                    style={inputSt}
                  />
                </Field>
                <Field label="Comuna">
                  <input aria-label="Comuna"
                    value={form.direccionComuna}
                    onChange={(e) => set("direccionComuna", e.target.value)}
                    placeholder="Santiago"
                    style={inputSt}
                  />
                </Field>
              </div>
            </div>

            {saveError && (
              <p style={{ color: "var(--status-error)", fontSize: "var(--tipo-caption)" }}>{saveError}</p>
            )}

            <DialogFooter>
              <button type="button" onClick={closeModal} style={btnSecSt}>
                Cancelar
              </button>
              <button type="submit" disabled={saving} style={btnPrimSt}>
                {saving ? (
                  <Loader2
                    size={14}
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                ) : (
                  <Plus size={14} />
                )}
                {saving ? "Guardando…" : editandoId ? "Guardar Cambios" : "Crear Proveedor"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Panel detalle */}
      <Sheet
        open={!!detalle}
        onOpenChange={(open: boolean) => !open && setDetalle(null)}
      >
        <SheetContent
          style={{
            background: "var(--bg-surface)",
            width: "min(380px, 100vw)",
            maxWidth: "100vw",
            borderLeft: "1px solid var(--border-default)",
            overflowY: "auto",
            // Encima de la barra de navegación móvil (z-60, fija abajo): el
            // Sheet va al final del body, así que con el mismo z la tapa.
            zIndex: 60,
          }}
        >
          {detalle && (
            <>
              <SheetHeader>
                <SheetTitle
                  style={{ color: "var(--text-primary)", fontSize: "var(--tipo-cuerpo)", paddingRight: 32, overflowWrap: "anywhere" }}
                >
                  {detalle.razonSocial}
                </SheetTitle>
              </SheetHeader>
              <div
                style={{
                  marginTop: 24,
                  padding: "0 16px 16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 16,
                }}
              >
                <InfoRow
                  icon={<Building2 size={13} />}
                  label="RUT"
                  value={detalle.rut}
                  mono
                />
                <InfoRow
                  icon={<ChevronDown size={13} />}
                  label="Giro"
                  value={detalle.giro}
                />
                <InfoRow
                  icon={<Phone size={13} />}
                  label="Teléfono"
                  value={detalle.contacto.telefono || "—"}
                />
                <InfoRow
                  icon={<Mail size={13} />}
                  label="Email"
                  value={detalle.contacto.email}
                />
                <InfoRow
                  icon={<MapPin size={13} />}
                  label="Comuna"
                  value={detalle.direccion.comuna || "—"}
                />
                <InfoRow
                  icon={<Star size={13} />}
                  label="Pago"
                  value={detalle.condicionesPago}
                />

                {/* Score medido (cumplimiento de plazo, completitud) */}
                <div
                  style={{
                    paddingTop: 16,
                    borderTop: "1px solid var(--border-subtle)",
                  }}
                >
                  <p style={labelSt}>Desempeño medido</p>
                  <div style={{ marginTop: 8 }}>
                    <ScorecardDetalle scorecard={scorecards[detalle.id]} />
                  </div>
                  {!proyectoScorecard && (
                    <p
                      style={{
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-muted)",
                        marginTop: 8,
                      }}
                    >
                      Elige un proyecto para calcular el desempeño medido a
                      partir de sus recepciones de OC.
                    </p>
                  )}
                </div>

                {/* Evaluación */}
                <div
                  style={{
                    paddingTop: 16,
                    borderTop: "1px solid var(--border-subtle)",
                  }}
                >
                  <p style={labelSt}>
                    Calificación ({detalle.nEvaluaciones} reseña
                    {detalle.nEvaluaciones !== 1 ? "s" : ""})
                  </p>
                  <div style={{ marginTop: 8 }}>
                    <Estrellas
                      value={detalle.evaluacion}
                      interactive
                      onRate={async (r) => {
                        try {
                          await evaluar(detalle.id, r);
                        } catch (e) {
                          toast.error(
                            mensajeErrorUsuario(e, "No se pudo registrar la calificación"),
                          );
                          return;
                        }
                        toast.success("Calificación registrada");
                        setDetalle((p) =>
                          p
                            ? {
                                ...p,
                                evaluacion:
                                  Math.round(
                                    ((p.evaluacion * p.nEvaluaciones + r) /
                                      (p.nEvaluaciones + 1)) *
                                      10,
                                  ) / 10,
                                nEvaluaciones: p.nEvaluaciones + 1,
                              }
                            : null,
                        );
                      }}
                    />
                    <p
                      style={{
                        fontSize: "var(--tipo-caption)",
                        color: "var(--text-muted)",
                        marginTop: 4.0,
                      }}
                    >
                      Click para calificar
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 24 }}>
                  <button
                    onClick={() => abrirEdicion(detalle)}
                    style={{
                      padding: "8px 16px",
                      borderRadius: 8,
                      border: "1px solid var(--border-default)",
                      background: "transparent",
                      color: "var(--text-primary)",
                      fontSize: "var(--tipo-caption)",
                      cursor: "pointer",
                    }}
                  >
                    Editar
                  </button>
                  {detalle.estado === "activo" ? (
                    <button
                      type="button"
                      onClick={() => setProveedorABloquear(detalle)}
                      style={{
                        padding: "8px 16px",
                        borderRadius: 8,
                        border: "1px solid var(--status-error)",
                        background: "transparent",
                        color: "var(--status-error)",
                        fontSize: "var(--tipo-caption)",
                        cursor: "pointer",
                      }}
                    >
                      Bloquear proveedor
                    </button>
                  ) : (
                    <button
                      onClick={async () => {
                        try {
                          await actualizar(detalle.id, { estado: "activo" });
                          toast.success("Proveedor reactivado");
                          setDetalle((p) => (p ? { ...p, estado: "activo" } : p));
                        } catch (e) {
                          toast.error(
                            mensajeErrorUsuario(e, "No se pudo reactivar al proveedor"),
                          );
                        }
                      }}
                      style={{
                        padding: "8px 16px",
                        borderRadius: 8,
                        border: "1px solid var(--status-success)",
                        background: "transparent",
                        color: "var(--status-success)",
                        fontSize: "var(--tipo-caption)",
                        cursor: "pointer",
                      }}
                    >
                      Reactivar proveedor
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <B2BConfirmModal
        abierto={proveedorABloquear !== null}
        onCerrar={() => setProveedorABloquear(null)}
        onConfirmar={async () => {
          if (!proveedorABloquear) return;
          setBloqueando(true);
          try {
            await eliminar(proveedorABloquear.id);
            toast.success("Proveedor bloqueado");
            setDetalle((p) =>
              p && p.id === proveedorABloquear.id ? { ...p, estado: "bloqueado" } : p,
            );
            setProveedorABloquear(null);
          } catch (e) {
            toast.error(
              mensajeErrorUsuario(e, "No se pudo bloquear al proveedor"),
            );
          } finally {
            setBloqueando(false);
          }
        }}
        titulo="Bloquear proveedor"
        mensaje={
          proveedorABloquear
            ? `¿Bloquear a ${proveedorABloquear.razonSocial}? No podrá recibir nuevas órdenes de compra hasta que lo reactives.`
            : ""
        }
        textoConfirmar="Bloquear proveedor"
        cargando={bloqueando}
      />

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
