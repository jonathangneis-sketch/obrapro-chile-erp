"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  UserPlus,
  Save,
  Briefcase,
  FileText,
  AlertCircle,
  Calendar,
  Hash,
  ShieldCheck,
  Landmark,
  Phone,
  HeartHandshake,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Timestamp } from "firebase/firestore";
import { toast } from "sonner";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { useAuth } from "@/contexts/AuthContext";
import type { Trabajador } from "@/types/rrhh";
import { validarRUT } from "@/lib/security/rut";
import { sanitizeRUT, sanitizeString } from "@/lib/security/sanitize";
import { InputRut } from "@/components/ui/InputRut";

const AFPS = [
  "Capital",
  "Cuprum",
  "Habitat",
  "Modelo",
  "PlanVital",
  "ProVida",
  "Uno",
];

interface TrabajadorFormDrawerProps {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
  /**
   * Presente = modo edición. El formulario se prellena con su ficha y el
   * guardado va por PATCH /api/rrhh/trabajadores/{id} (servidor, con
   * auditoría) en vez de crear un trabajador nuevo.
   */
  trabajador?: Trabajador | null;
}

const ESTADO_INICIAL = {
  nombres: "",
  apellidos: "",
  rut: "",
  nacionalidad: "Chilena",
  fechaNacimiento: "",
  estadoCivil: "" as "" | NonNullable<Trabajador["estadoCivil"]>,
  sexo: "" as "" | NonNullable<Trabajador["sexo"]>,
  genero: "",
  profesion: "",
  cargo: "",
  tipoContrato: "indefinido" as Trabajador["tipoContrato"],
  jornada: "ordinaria" as NonNullable<Trabajador["jornada"]>,
  sueldoBase: "",
  fechaIngreso: "",
  afp: AFPS[0],
  prevision: "fonasa" as Trabajador["prevision"],
  planSalud: "",
  valorPlanSalud: "",
  aniosTrabajoPrevios: "",
  aniosTrabajoPreviosRespaldo: "",
  mutual: "achs" as Trabajador["mutual"],
  banco: "",
  tipoCuenta: "vista" as NonNullable<
    Trabajador["datosBancarios"]
  >["tipoCuenta"],
  numeroCuenta: "",
  emailPersonal: "",
  emailEmpresa: "",
  telefonoPersonal: "",
  telefonoEmpresa: "",
  direccion: "",
  comuna: "",
  ciudad: "",
  contactoNombre: "",
  contactoTelefono: "",
  contactoParentesco: "",
  asignacionTramo: "" as
    "" | NonNullable<Trabajador["asignacionFamiliar"]>["tramo"],
  numeroCargas: "0",
  discapacidad: false,
};

/** Formatea una fecha (Timestamp de Firestore o Date) al `yyyy-MM-dd` que espera un `<input type="date">`. */
function fechaInput(t: unknown): string {
  if (!t) return "";
  const d = (t as { toDate?: () => Date }).toDate
    ? (t as { toDate: () => Date }).toDate()
    : new Date(t as string);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Reconstruye el estado del formulario a partir de una ficha existente, para el modo edición. */
function formDesdeTrabajador(t: Trabajador): typeof ESTADO_INICIAL {
  return {
    ...ESTADO_INICIAL,
    nombres: t.nombres ?? "",
    apellidos: t.apellidos ?? "",
    rut: t.rut ?? "",
    nacionalidad: t.nacionalidad ?? "Chilena",
    fechaNacimiento: fechaInput(t.fechaNacimiento),
    estadoCivil: t.estadoCivil ?? "",
    sexo: t.sexo ?? "",
    genero: t.genero ?? "",
    profesion: t.profesion ?? "",
    cargo: t.cargoId ?? "",
    tipoContrato: t.tipoContrato ?? "indefinido",
    jornada: t.jornada ?? "ordinaria",
    sueldoBase: t.sueldoBase != null ? String(t.sueldoBase) : "",
    fechaIngreso: fechaInput(t.fechaIngreso),
    afp: t.afp ?? AFPS[0],
    prevision: t.prevision ?? "fonasa",
    planSalud: t.planSalud ?? "",
    valorPlanSalud: t.valorPlanSalud != null ? String(t.valorPlanSalud) : "",
    aniosTrabajoPrevios:
      t.aniosTrabajoPrevios != null ? String(t.aniosTrabajoPrevios) : "",
    aniosTrabajoPreviosRespaldo: t.aniosTrabajoPreviosRespaldo ?? "",
    mutual: t.mutual ?? "achs",
    banco: t.datosBancarios?.banco ?? "",
    tipoCuenta: t.datosBancarios?.tipoCuenta ?? "vista",
    numeroCuenta: t.datosBancarios?.numeroCuenta ?? "",
    emailPersonal: t.emailPersonal ?? "",
    emailEmpresa: t.emailEmpresa ?? "",
    telefonoPersonal: t.telefonoPersonal ?? "",
    telefonoEmpresa: t.telefonoEmpresa ?? "",
    direccion: t.direccion ?? "",
    comuna: t.comuna ?? "",
    ciudad: t.ciudad ?? "",
    contactoNombre: t.contactoEmergencia?.nombre ?? "",
    contactoTelefono: t.contactoEmergencia?.telefono ?? "",
    contactoParentesco: t.contactoEmergencia?.parentesco ?? "",
    asignacionTramo: t.asignacionFamiliar?.tramo ?? "",
    numeroCargas:
      t.asignacionFamiliar?.numeroCargas != null
        ? String(t.asignacionFamiliar.numeroCargas)
        : "0",
    discapacidad: t.discapacidad ?? false,
  };
}

export default function TrabajadorFormDrawer({
  isOpen,
  organizationId,
  onClose,
  onSaved,
  trabajador = null,
}: TrabajadorFormDrawerProps) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(ESTADO_INICIAL);
  const [mounted, setMounted] = useState(false);
  const modoEdicion = trabajador != null;

  useEffect(() => setMounted(true), []);

  // Se prellena (o se limpia) cada vez que el drawer se abre, no en cada
  // render: si se hiciera en cada render, un cambio del usuario en un campo
  // se pisaría solo con lo que trae `trabajador`.
  useEffect(() => {
    if (!isOpen) return;
    setForm(trabajador ? formDesdeTrabajador(trabajador) : ESTADO_INICIAL);
  }, [isOpen, trabajador]);

  const set = <K extends keyof typeof ESTADO_INICIAL>(
    key: K,
    value: (typeof ESTADO_INICIAL)[K],
  ) => setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) {
      toast.error(
        "No se pudo identificar tu organización. Vuelve a iniciar sesión.",
      );
      return;
    }
    if (!validarRUT(form.rut)) {
      toast.error(
        "El RUT ingresado no es válido (dígito verificador incorrecto).",
      );
      return;
    }
    const sueldo = Number(form.sueldoBase);
    if (!sueldo || sueldo <= 0) {
      toast.error("Ingresa un sueldo base válido.");
      return;
    }
    if (!form.fechaIngreso) {
      toast.error("Ingresa la fecha de ingreso.");
      return;
    }

    const rutId = sanitizeRUT(form.rut).toUpperCase();

    if (modoEdicion && trabajador) {
      if (!user) {
        toast.error("Tu sesión expiró. Vuelve a iniciar sesión.");
        return;
      }
      setLoading(true);
      try {
        // Solo los campos que el endpoint PATCH acepta
        // (`CAMPOS_EDITABLES_TRABAJADOR`). `jornada` y `discapacidad` no están
        // en esa lista todavía — se completan solo al registrar, por eso esos
        // dos inputs quedan deshabilitados en modo edición.
        const cambios: Record<string, unknown> = {
          rut: rutId,
          nombres: sanitizeString(form.nombres, 100),
          apellidos: sanitizeString(form.apellidos, 100),
          cargoId: sanitizeString(form.cargo, 100),
          tipoContrato: form.tipoContrato,
          fechaIngreso: `${form.fechaIngreso}T00:00:00`,
          sueldoBase: sueldo,
          afp: form.afp,
          prevision: form.prevision,
          planSalud: sanitizeString(form.planSalud, 100) || null,
          valorPlanSalud: form.valorPlanSalud
            ? Number(form.valorPlanSalud)
            : null,
          aniosTrabajoPrevios: form.aniosTrabajoPrevios
            ? Math.min(
                10,
                Math.max(0, Math.round(Number(form.aniosTrabajoPrevios))),
              )
            : null,
          aniosTrabajoPreviosRespaldo:
            sanitizeString(form.aniosTrabajoPreviosRespaldo, 120) || null,
          mutual: form.mutual,
          nacionalidad: form.nacionalidad.trim()
            ? sanitizeString(form.nacionalidad, 60)
            : null,
          fechaNacimiento: form.fechaNacimiento
            ? `${form.fechaNacimiento}T00:00:00`
            : null,
          estadoCivil: form.estadoCivil || null,
          sexo: form.sexo || null,
          genero: sanitizeString(form.genero, 40) || null,
          profesion: sanitizeString(form.profesion, 100) || null,
          emailPersonal: sanitizeString(form.emailPersonal, 100) || null,
          emailEmpresa: sanitizeString(form.emailEmpresa, 100) || null,
          telefonoPersonal: sanitizeString(form.telefonoPersonal, 30) || null,
          telefonoEmpresa: sanitizeString(form.telefonoEmpresa, 30) || null,
          direccion: sanitizeString(form.direccion, 150) || null,
          comuna: sanitizeString(form.comuna, 60) || null,
          ciudad: sanitizeString(form.ciudad, 60) || null,
          datosBancarios: form.numeroCuenta.trim()
            ? {
                banco: sanitizeString(form.banco, 60),
                tipoCuenta: form.tipoCuenta,
                numeroCuenta: sanitizeString(form.numeroCuenta, 40),
              }
            : null,
          contactoEmergencia: form.contactoNombre.trim()
            ? {
                nombre: sanitizeString(form.contactoNombre, 100),
                telefono: sanitizeString(form.contactoTelefono, 30),
                parentesco: sanitizeString(form.contactoParentesco, 40),
              }
            : null,
          asignacionFamiliar: form.asignacionTramo
            ? {
                tramo: form.asignacionTramo,
                numeroCargas: Math.max(0, Number(form.numeroCargas) || 0),
              }
            : null,
        };
        const idToken = await user.getIdToken();
        const res = await fetch(`/api/rrhh/trabajadores/${trabajador.id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify(cambios),
        });
        const data: { ok?: boolean; error?: string } = await res
          .json()
          .catch(() => ({}));
        if (!res.ok || !data.ok) {
          toast.error(data.error || "No se pudo guardar el cambio.");
          return;
        }
        toast.success(
          `${form.nombres} ${form.apellidos} actualizado correctamente.`,
        );
        onSaved();
      } catch (error) {
        console.error("Error actualizando trabajador:", error);
        toast.error("No se pudo guardar el cambio. Inténtalo de nuevo.");
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const data: Omit<Trabajador, "id" | "organizationId"> = {
        rut: rutId,
        nombres: sanitizeString(form.nombres, 100),
        apellidos: sanitizeString(form.apellidos, 100),
        cargoId: sanitizeString(form.cargo, 100),
        tipoContrato: form.tipoContrato,
        jornada: form.jornada,
        fechaIngreso: Timestamp.fromDate(
          new Date(`${form.fechaIngreso}T00:00:00`),
        ),
        sueldoBase: sueldo,
        afp: form.afp,
        prevision: form.prevision,
        mutual: form.mutual,
        estado: "activo",
        seguridad: {
          tieneODI: false,
          fechaODI: Timestamp.now(),
          eppEntregado: false,
          fechaEntregaEPP: Timestamp.now(),
        },
        // ── Art. 10 Código del Trabajo — todos opcionales, solo se
        // incluyen si el usuario cargó algo (evita guardar objetos
        // anidados vacíos en Firestore).
        ...(form.nacionalidad.trim() && {
          nacionalidad: sanitizeString(form.nacionalidad, 60),
        }),
        ...(form.fechaNacimiento && {
          fechaNacimiento: Timestamp.fromDate(
            new Date(`${form.fechaNacimiento}T00:00:00`),
          ),
        }),
        ...(form.estadoCivil && { estadoCivil: form.estadoCivil }),
        ...(form.sexo && { sexo: form.sexo as Trabajador["sexo"] }),
        ...(form.genero.trim() && { genero: sanitizeString(form.genero, 40) }),
        ...(form.profesion.trim() && {
          profesion: sanitizeString(form.profesion, 100),
        }),
        ...(form.emailPersonal.trim() && {
          emailPersonal: sanitizeString(form.emailPersonal, 100),
        }),
        ...(form.emailEmpresa.trim() && {
          emailEmpresa: sanitizeString(form.emailEmpresa, 100),
        }),
        ...(form.telefonoPersonal.trim() && {
          telefonoPersonal: sanitizeString(form.telefonoPersonal, 30),
        }),
        ...(form.telefonoEmpresa.trim() && {
          telefonoEmpresa: sanitizeString(form.telefonoEmpresa, 30),
        }),
        ...(form.direccion.trim() && {
          direccion: sanitizeString(form.direccion, 150),
        }),
        ...(form.comuna.trim() && { comuna: sanitizeString(form.comuna, 60) }),
        ...(form.ciudad.trim() && { ciudad: sanitizeString(form.ciudad, 60) }),
        ...(form.planSalud.trim() && {
          planSalud: sanitizeString(form.planSalud, 100),
        }),
        ...(form.valorPlanSalud && {
          valorPlanSalud: Number(form.valorPlanSalud),
        }),
        ...(form.aniosTrabajoPrevios && {
          aniosTrabajoPrevios: Math.min(
            10,
            Math.max(0, Math.round(Number(form.aniosTrabajoPrevios))),
          ),
        }),
        ...(form.aniosTrabajoPreviosRespaldo.trim() && {
          aniosTrabajoPreviosRespaldo: sanitizeString(
            form.aniosTrabajoPreviosRespaldo,
            120,
          ),
        }),
        ...(form.numeroCuenta.trim() && {
          datosBancarios: {
            banco: sanitizeString(form.banco, 60),
            tipoCuenta: form.tipoCuenta,
            numeroCuenta: sanitizeString(form.numeroCuenta, 40),
          },
        }),
        ...(form.contactoNombre.trim() && {
          contactoEmergencia: {
            nombre: sanitizeString(form.contactoNombre, 100),
            telefono: sanitizeString(form.contactoTelefono, 30),
            parentesco: sanitizeString(form.contactoParentesco, 40),
          },
        }),
        ...(form.asignacionTramo && {
          asignacionFamiliar: {
            tramo: form.asignacionTramo,
            numeroCargas: Math.max(0, Number(form.numeroCargas) || 0),
          },
        }),
        ...(form.discapacidad && { discapacidad: true }),
      };
      await RRHHDocumentosRepository.crearTrabajador(organizationId, data);
      toast.success(
        `${data.nombres} ${data.apellidos} registrado correctamente.`,
      );
      setForm(ESTADO_INICIAL);
      onSaved();
    } catch (error) {
      console.error("Error guardando trabajador:", error);
      toast.error(
        "No se pudo guardar el trabajador. Revisa los datos e inténtalo de nuevo.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          {/* Backdrop con Blur */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-md"
          />

          {/* Modal Central Premium */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{
              type: "spring",
              damping: 30,
              stiffness: 400,
              mass: 0.8,
            }}
            className="relative w-full max-w-4xl max-h-[90dvh] bg-[var(--bg-surface)] rounded-none shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            {/* Header del Modal */}
            <div className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 shrink-0 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shadow-inner border border-[var(--primary)]/20">
                  <UserPlus size={22} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)] break-words">
                    {modoEdicion ? "Editar Trabajador" : "Registrar Trabajador"}
                  </h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">
                    {modoEdicion
                      ? "Corrige los datos de la ficha de Capital Humano"
                      : "Ingresa los datos para la ficha de Capital Humano"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 p-2.5 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>

            {/* Formulario Scrolleable Interno */}
            <form
              onSubmit={handleSave}
              className="flex-1 overflow-y-auto flex flex-col"
            >
              <div className="p-4 sm:p-8 space-y-10">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                  {/* COLUMNA IZQUIERDA: IDENTIFICACIÓN */}
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                      <FileText size={16} className="text-[var(--primary)]" />
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                        Identificación Legal
                      </h3>
                    </div>

                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Nombres
                          </label>
                          <input
                            type="text"
                            placeholder="Ej. Juan Carlos"
                            required
                            value={form.nombres}
                            onChange={(e) =>
                              set(
                                "nombres",
                                sanitizeString(e.target.value, 100),
                              )
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Apellidos
                          </label>
                          <input
                            type="text"
                            placeholder="Ej. Pérez Soto"
                            required
                            value={form.apellidos}
                            onChange={(e) =>
                              set(
                                "apellidos",
                                sanitizeString(e.target.value, 100),
                              )
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                          RUT
                        </label>
                        <div className="relative">
                          <Hash
                            size={16}
                            className="absolute left-3.5 top-[22px] -translate-y-1/2 text-[var(--text-muted)] pointer-events-none z-10"
                          />
                          <InputRut
                            value={form.rut}
                            onChange={(valor) => set("rut", valor)}
                            aria-label="RUT del trabajador"
                            className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Nacionalidad
                          </label>
                          <input
                            type="text"
                            placeholder="Chilena"
                            value={form.nacionalidad}
                            onChange={(e) =>
                              set("nacionalidad", e.target.value)
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Fecha de Nacimiento
                          </label>
                          <input
                            type="date"
                            value={form.fechaNacimiento}
                            onChange={(e) =>
                              set("fechaNacimiento", e.target.value)
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                          Estado Civil
                        </label>
                        <select
                          value={form.estadoCivil}
                          onChange={(e) =>
                            set(
                              "estadoCivil",
                              e.target.value as typeof form.estadoCivil,
                            )
                          }
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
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

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Sexo
                          </label>
                          <select
                            value={form.sexo}
                            onChange={(e) =>
                              set("sexo", e.target.value as typeof form.sexo)
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          >
                            <option value="">Sin especificar</option>
                            <option value="masculino">Masculino</option>
                            <option value="femenino">Femenino</option>
                          </select>
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Género
                          </label>
                          <input
                            type="text"
                            placeholder="Hombre, Mujer..."
                            value={form.genero}
                            onChange={(e) => set("genero", e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                          Profesión / Oficio
                        </label>
                        <input
                          type="text"
                          placeholder="Ej. Constructor Civil, Jornalero"
                          value={form.profesion}
                          onChange={(e) => set("profesion", e.target.value)}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* COLUMNA DERECHA: CONTRATACIÓN */}
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                      <Briefcase size={16} className="text-[var(--primary)]" />
                      <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                        Datos de Contratación
                      </h3>
                    </div>

                    <div className="space-y-5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Cargo / Especialidad
                          </label>
                          <input
                            type="text"
                            placeholder="Ej. Trazador Nivel 1"
                            required
                            value={form.cargo}
                            onChange={(e) => set("cargo", e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Tipo de Contrato
                          </label>
                          <select
                            value={form.tipoContrato}
                            onChange={(e) =>
                              set(
                                "tipoContrato",
                                e.target.value as Trabajador["tipoContrato"],
                              )
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          >
                            <option value="plazo_fijo">
                              Directo (Plazo Fijo)
                            </option>
                            <option value="indefinido">
                              Directo (Indefinido)
                            </option>
                            <option value="por_faena">
                              Directo (Por Obra/Faena)
                            </option>
                            <option value="subcontrato">Subcontrato</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Sueldo Base ($)
                          </label>
                          <input
                            type="number"
                            placeholder="Ej. 850000"
                            required
                            min={1}
                            value={form.sueldoBase}
                            onChange={(e) => set("sueldoBase", e.target.value)}
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono font-bold focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                            Fecha de Ingreso
                          </label>
                          <div className="relative">
                            <Calendar
                              size={16}
                              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none"
                            />
                            <input
                              type="date"
                              required
                              value={form.fechaIngreso}
                              onChange={(e) =>
                                set("fechaIngreso", e.target.value)
                              }
                              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                          Jornada{" "}
                          {modoEdicion && (
                            <span className="font-normal normal-case text-[var(--text-muted)]">
                              (no editable aún desde aquí)
                            </span>
                          )}
                        </label>
                        <select
                          value={form.jornada}
                          disabled={modoEdicion}
                          onChange={(e) =>
                            set(
                              "jornada",
                              e.target.value as typeof form.jornada,
                            )
                          }
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-50"
                        >
                          <option value="ordinaria">Ordinaria</option>
                          <option value="parcial">Parcial</option>
                          <option value="excepcional">
                            Excepcional (Art. 38 — turnos/faena)
                          </option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                {/* FILA INTERMEDIA: CONTACTO Y UBICACIÓN */}
                <section className="space-y-6 pt-4 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <Phone size={16} className="text-[var(--primary)]" />
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Contacto y Ubicación
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Email Personal
                      </label>
                      <input
                        type="email"
                        placeholder="Ej. juan@gmail.com"
                        value={form.emailPersonal}
                        onChange={(e) => set("emailPersonal", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Email Empresa
                      </label>
                      <input
                        type="email"
                        placeholder="Ej. juan.perez@empresa.com"
                        value={form.emailEmpresa}
                        onChange={(e) => set("emailEmpresa", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Teléfono Personal
                      </label>
                      <input
                        type="tel"
                        placeholder="+56 9 1234 5678"
                        value={form.telefonoPersonal}
                        onChange={(e) =>
                          set("telefonoPersonal", e.target.value)
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Teléfono Empresa
                      </label>
                      <input
                        type="tel"
                        placeholder="+56 9 8765 4321"
                        value={form.telefonoEmpresa}
                        onChange={(e) => set("telefonoEmpresa", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Dirección
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Pasaje los alerces 123"
                        value={form.direccion}
                        onChange={(e) => set("direccion", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Comuna
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Santiago"
                        value={form.comuna}
                        onChange={(e) => set("comuna", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                  </div>
                </section>

                {/* FILA INFERIOR: PREVISIÓN (Ocupa todo el ancho) */}
                <section className="space-y-6 pt-4 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <ShieldCheck size={16} className="text-[var(--primary)]" />
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Previsión y Seguridad Social
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        AFP
                      </label>
                      <select
                        value={form.afp}
                        onChange={(e) => set("afp", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      >
                        {AFPS.map((afp) => (
                          <option key={afp} value={afp}>
                            {afp}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Previsión Salud
                      </label>
                      <select
                        value={form.prevision}
                        onChange={(e) =>
                          set(
                            "prevision",
                            e.target.value as Trabajador["prevision"],
                          )
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      >
                        <option value="fonasa">Fonasa</option>
                        <option value="isapre">Isapre</option>
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Mutual
                      </label>
                      <select
                        value={form.mutual}
                        onChange={(e) =>
                          set("mutual", e.target.value as Trabajador["mutual"])
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      >
                        <option value="achs">ACHS</option>
                        <option value="museg">Mutual de Seguridad CChC</option>
                        <option value="ist">IST</option>
                        <option value="isl">
                          ISL (Instituto de Seguridad Laboral)
                        </option>
                      </select>
                    </div>
                  </div>

                  {form.prevision === "isapre" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                          Plan de Salud (Opcional)
                        </label>
                        <input
                          type="text"
                          placeholder="Nombre del plan"
                          value={form.planSalud}
                          onChange={(e) => set("planSalud", e.target.value)}
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                          Valor Plan (UF)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Ej. 2.5"
                          value={form.valorPlanSalud}
                          onChange={(e) =>
                            set("valorPlanSalud", e.target.value)
                          }
                          className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                        />
                      </div>
                    </div>
                  )}
                </section>

                {/* FERIADO PROGRESIVO (Art. 68) */}
                <section className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Feriado progresivo
                    </h3>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] normal-case tracking-normal">
                      (Art. 68 — opcional)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-2">
                      <label
                        htmlFor="anios-previos"
                        className="text-[12px] font-bold text-[var(--text-secondary)]"
                      >
                        Años con empleadores anteriores
                      </label>
                      <input
                        id="anios-previos"
                        type="number"
                        min={0}
                        max={10}
                        step={1}
                        placeholder="0 a 10"
                        value={form.aniosTrabajoPrevios}
                        onChange={(e) =>
                          set("aniosTrabajoPrevios", e.target.value)
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label
                        htmlFor="anios-previos-respaldo"
                        className="text-[12px] font-bold text-[var(--text-secondary)]"
                      >
                        Acreditado con
                      </label>
                      <input
                        id="anios-previos-respaldo"
                        type="text"
                        placeholder="Ej. certificado de cotizaciones AFP del 10-03-2026"
                        value={form.aniosTrabajoPreviosRespaldo}
                        onChange={(e) =>
                          set("aniosTrabajoPreviosRespaldo", e.target.value)
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] px-4 py-2.5 text-[14px] focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>
                  <p className="text-[12px] text-[var(--text-secondary)]">
                    Con 10 años de trabajo se gana un día más de feriado por
                    cada 3 años nuevos. De otros empleadores se pueden hacer
                    valer hasta 10 años, siempre acreditados. El saldo de
                    vacaciones lo suma solo.
                  </p>
                </section>

                {/* FILA INFERIOR: DATOS BANCARIOS + CONTACTO DE EMERGENCIA + ASIGNACIÓN FAMILIAR (Art. 10) */}
                <section className="space-y-6 pt-4 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-3 border-b border-[var(--border-subtle)] pb-3">
                    <Landmark size={16} className="text-[var(--primary)]" />
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.15em] text-[var(--text-primary)]">
                      Pago, Contacto de Emergencia y Asignación Familiar
                    </h3>
                    <span className="text-[10px] font-bold text-[var(--text-muted)] normal-case tracking-normal">
                      (opcional — se puede completar después)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Banco
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. BancoEstado"
                        value={form.banco}
                        onChange={(e) => set("banco", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Tipo de Cuenta
                      </label>
                      <select
                        value={form.tipoCuenta}
                        onChange={(e) =>
                          set(
                            "tipoCuenta",
                            e.target.value as typeof form.tipoCuenta,
                          )
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      >
                        <option value="vista">Cuenta Vista</option>
                        <option value="rut">CuentaRUT</option>
                        <option value="corriente">Cuenta Corriente</option>
                        <option value="ahorro">Cuenta de Ahorro</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        N° de Cuenta
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. 00123456789"
                        value={form.numeroCuenta}
                        onChange={(e) => set("numeroCuenta", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <Phone size={12} /> Contacto de Emergencia
                      </label>
                      <input
                        type="text"
                        placeholder="Nombre completo"
                        value={form.contactoNombre}
                        onChange={(e) => set("contactoNombre", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Teléfono
                      </label>
                      <input
                        type="tel"
                        placeholder="+56 9 1234 5678"
                        value={form.contactoTelefono}
                        onChange={(e) =>
                          set("contactoTelefono", e.target.value)
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Parentesco
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Cónyuge, Madre"
                        value={form.contactoParentesco}
                        onChange={(e) =>
                          set("contactoParentesco", e.target.value)
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
                        <HeartHandshake size={12} /> Asignación Familiar — Tramo
                      </label>
                      <select
                        value={form.asignacionTramo}
                        onChange={(e) =>
                          set(
                            "asignacionTramo",
                            e.target.value as typeof form.asignacionTramo,
                          )
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all"
                      >
                        <option value="">Sin asignación</option>
                        <option value="A">Tramo A</option>
                        <option value="B">Tramo B</option>
                        <option value="C">Tramo C</option>
                        <option value="D">Tramo D (sin derecho)</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[12px] font-bold text-[var(--text-secondary)]">
                        N° de Cargas
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        disabled={!form.asignacionTramo}
                        value={form.numeroCargas}
                        onChange={(e) => set("numeroCargas", e.target.value)}
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[14px] font-mono focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all disabled:opacity-40"
                      />
                    </div>
                    <label className="flex items-center gap-2.5 pb-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={form.discapacidad}
                        disabled={modoEdicion}
                        onChange={(e) => set("discapacidad", e.target.checked)}
                        className="w-4 h-4 rounded accent-[var(--primary)] disabled:opacity-50"
                      />
                      <span className="text-[12px] font-bold text-[var(--text-secondary)]">
                        Trabajador con discapacidad (Ley 21.015){" "}
                        {modoEdicion && (
                          <span className="font-normal text-[var(--text-muted)]">
                            — no editable aún
                          </span>
                        )}
                      </span>
                    </label>
                  </div>
                </section>

                {/* ALERTA INFORMATIVA */}
                <div className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-4 flex items-start gap-4">
                  <div className="w-8 h-8 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle size={16} />
                  </div>
                  <div>
                    <h4 className="text-[13px] font-bold text-[var(--text-primary)]">
                      Validación en tiempo real
                    </h4>
                    <p className="text-[12px] text-[var(--text-secondary)] mt-1 leading-relaxed">
                      El RUT se valida automáticamente. Asegúrate de que los
                      datos de previsión y AFP sean exactos para evitar cruces
                      negativos con Previred.
                    </p>
                  </div>
                </div>
              </div>

              {/* FOOTER DEL MODAL */}
              <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] p-4 sm:p-6 sticky bottom-0 flex flex-wrap items-center justify-end gap-3 mt-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex items-center justify-center gap-2 px-8 py-2.5 text-[13px] font-bold text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 rounded-xl shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all disabled:opacity-50 min-w-[140px]"
                >
                  {loading ? (
                    <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-white rounded-full animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {loading
                    ? modoEdicion
                      ? "Guardando..."
                      : "Registrando..."
                    : modoEdicion
                      ? "Guardar Cambios"
                      : "Confirmar Registro"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
