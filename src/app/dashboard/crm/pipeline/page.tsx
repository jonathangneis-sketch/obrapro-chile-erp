"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { PantallaError } from "@/components/ui/PantallaError";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";
import { toast } from "sonner";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { validarRut, formatearRut } from "@/lib/utils";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { CRMRepository } from "@/lib/repositories/CRMRepo";
import { OportunidadComercial, EtapaPipeline } from "@/types/crm";
import {
  Plus,
  GripVertical,
  Building,
  DollarSign,
  Calendar,
  Target,
  X,
  TrendingUp,
  FileSpreadsheet,
} from "lucide-react";
import { esSesionInvitada } from "@/lib/auth/sesionInvitada";

const ETAPAS: EtapaPipeline[] = [
  "lead",
  "contacto",
  "presupuesto_enviado",
  "negociacion",
  "contrato_firmado",
  "perdido",
];

const ETAPA_META: Record<
  EtapaPipeline,
  {
    label: string;
    color: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
    badgeBg: string;
  }
> = {
  lead: {
    label: "Lead Inicial",
    color: "var(--status-info)",
    bgClass: "bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)]",
    borderClass:
      "border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]",
    textClass: "text-[var(--status-info)]",
    badgeBg: "color-mix(in srgb, var(--status-info) 10%, transparent)",
  },
  contacto: {
    label: "Contacto",
    color: "var(--accent)",
    bgClass: "bg-[color-mix(in_srgb,var(--status-warning)_5%,transparent)]",
    borderClass:
      "border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
    textClass: "text-[var(--status-warning)]",
    badgeBg: "color-mix(in srgb, var(--accent) 10%, transparent)",
  },
  presupuesto_enviado: {
    label: "Presupuesto Enviado",
    color: "var(--status-warning)",
    bgClass: "bg-[color-mix(in_srgb,var(--status-warning)_5%,transparent)]",
    borderClass:
      "border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]",
    textClass: "text-[var(--status-warning)]",
    badgeBg: "color-mix(in srgb, var(--status-warning) 10%, transparent)",
  },
  negociacion: {
    label: "Negociación",
    color: "var(--primary)",
    bgClass: "bg-[color-mix(in_srgb,var(--primary)_5%,transparent)]",
    borderClass: "border-[color-mix(in_srgb,var(--primary)_20%,transparent)]",
    textClass: "text-[var(--primary)]",
    badgeBg: "color-mix(in srgb, var(--primary) 10%, transparent)",
  },
  contrato_firmado: {
    label: "Contrato Firmado",
    color: "var(--status-success)",
    bgClass: "bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)]",
    borderClass:
      "border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]",
    textClass: "text-[var(--status-success)]",
    badgeBg: "color-mix(in srgb, var(--status-success) 10%, transparent)",
  },
  perdido: {
    label: "Perdido",
    color: "var(--status-error)",
    bgClass: "bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)]",
    borderClass:
      "border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]",
    textClass: "text-[var(--status-error)]",
    badgeBg: "color-mix(in srgb, var(--status-error) 10%, transparent)",
  },
};

interface FormState {
  nombreProyecto: string;
  clienteRazonSocial: string;
  rutCliente: string;
  descripcion: string;
  montoEstimadoNeto: string;
  probabilidadExito: string;
  etapaActual: EtapaPipeline;
  fechaEstimadaCierre: string;
}

const emptyForm = (): FormState => ({
  nombreProyecto: "",
  clienteRazonSocial: "",
  rutCliente: "",
  descripcion: "",
  montoEstimadoNeto: "",
  probabilidadExito: "50",
  etapaActual: "lead",
  fechaEstimadaCierre: "",
});

const inputClasses =
  "w-full min-w-0 px-4 py-3 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors";
const labelClasses =
  "block mb-2 text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider";

const formatCLP = (val: number) => formatCLPCanonical(val);

export default function CRMPipelinePage() {
  const { user, sesion } = useAuth();
  const [items, setItems] = useState<OportunidadComercial[]>([]);
  const [cargadoPara, setCargadoPara] = useState<string | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [reintento, setReintento] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<FormState>(emptyForm());
  const [dragOver, setDragOver] = useState<EtapaPipeline | null>(null);

  const orgId = sesion?.organizationId;
  const isGuest = esSesionInvitada(user);
  const claveCarga = !isGuest && orgId ? `${orgId}:${reintento}` : null;
  const loading = claveCarga !== null && cargadoPara !== claveCarga;

  useEffect(() => {
    if (!claveCarga || !orgId) return;
    let cancelado = false;

    const fetchData = async () => {
      try {
        const data = await CRMRepository.getOportunidades(orgId);
        if (!cancelado) {
          setErrorCarga(null);
          setItems(data);
        }
      } catch (error: unknown) {
        console.error("Error cargando pipeline", error);
        if (!cancelado) {
          setErrorCarga(
            mensajeErrorUsuario(error, "No se pudo cargar el pipeline de oportunidades."),
          );
        }
      } finally {
        if (!cancelado) {
          setCargadoPara(claveCarga);
        }
      }
    };
    void fetchData();
    return () => {
      cancelado = true;
    };
  }, [claveCarga, orgId]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sesion?.organizationId) return;
    const rut = formatearRut(formData.rutCliente);
    if (!validarRut(rut)) {
      toast.error(
        "El RUT del cliente no es válido. Revisa el dígito verificador.",
      );
      return;
    }
    const monto = Number(formData.montoEstimadoNeto);
    if (!Number.isFinite(monto) || monto < 0) {
      toast.error("El monto estimado debe ser un número mayor o igual a 0.");
      return;
    }
    const prob = Number(formData.probabilidadExito);
    if (!Number.isFinite(prob) || prob < 0 || prob > 100) {
      toast.error("La probabilidad de éxito debe estar entre 0 y 100.");
      return;
    }
    setSaving(true);
    try {
      const now = Date.now();
      const nueva: OportunidadComercial = {
        id: crypto.randomUUID(),
        organizationId: sesion.organizationId,
        nombreProyecto: formData.nombreProyecto,
        clienteRazonSocial: formData.clienteRazonSocial,
        rutCliente: rut,
        descripcion: formData.descripcion || undefined,
        montoEstimadoNeto: monto,
        probabilidadExito: prob,
        etapaActual: formData.etapaActual,
        fechaEstimadaCierre: formData.fechaEstimadaCierre,
        creadoEn: now,
        actualizadoEn: now,
      };
      await CRMRepository.saveOportunidad(sesion.organizationId, nueva);
      setItems((prev) => [...prev, nueva]);
      setShowForm(false);
      setFormData(emptyForm());
    } catch (error: unknown) {
      console.error("Error guardando oportunidad", error);
      toast.error("No se pudo guardar la oportunidad. Inténtalo nuevamente.");
    } finally {
      setSaving(false);
    }
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, id: string) => {
    e.dataTransfer.setData("opId", id);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (
    e: React.DragEvent<HTMLDivElement>,
    etapa: EtapaPipeline,
  ) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOver(etapa);
  };

  const handleDragLeave = () => setDragOver(null);

  const handleDrop = async (
    e: React.DragEvent<HTMLDivElement>,
    nuevaEtapa: EtapaPipeline,
  ) => {
    e.preventDefault();
    setDragOver(null);
    await moverOportunidad(e.dataTransfer.getData("opId"), nuevaEtapa);
  };

  // Compartido entre arrastrar (escritorio) y el selector de etapa (táctil/teclado).
  const moverOportunidad = async (id: string, nuevaEtapa: EtapaPipeline) => {
    if (!id || !sesion?.organizationId) return;
    const current = items.find((it) => it.id === id);
    if (!current || current.etapaActual === nuevaEtapa) return;

    const updated: OportunidadComercial = {
      ...current,
      etapaActual: nuevaEtapa,
      actualizadoEn: Date.now(),
    };
    setItems((prev) => prev.map((it) => (it.id === id ? updated : it)));

    try {
      await CRMRepository.saveOportunidad(sesion.organizationId, updated);
    } catch (error: unknown) {
      console.error("Error moviendo oportunidad", error);
      toast.error(mensajeErrorUsuario(error, "No se pudo mover la oportunidad. No se guardó el cambio."));
      setItems((prev) => prev.map((it) => (it.id === id ? current : it)));
    }
  };

  if (errorCarga) {
    return (
      <PantallaError
        titulo="No pudimos cargar el pipeline de oportunidades"
        mensaje={errorCarga}
        onReintentar={() => setReintento((n) => n + 1)}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50dvh] py-24 px-4 bg-transparent">
        <div className="flex flex-col items-center gap-4">
          <div
            className="w-8 h-8 border-4 border-[var(--primary)] border-t-transparent rounded-full animate-spin"
            aria-hidden
          />
          <p className="text-[14px] text-[var(--text-muted)] font-medium">
            Cargando pipeline...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 @xl:p-8 @5xl:p-10 min-h-full flex flex-col">
      {/* Header */}
      <EncabezadoPagina
        seccion="CRM"
        icono={Target}
        titulo="Pipeline comercial"
        descripcion="Gestión de prospectos y licitaciones con Drag & Drop."
        acciones={
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowForm(true)}
            className="flex shrink-0 items-center gap-2 px-6 py-3 bg-[var(--text-primary)] text-[var(--bg-surface)] font-bold text-[13px] transition-colors"
          >
            <Plus size={16} aria-hidden />
            Nueva Oportunidad
          </motion.button>
        }
      />

      {/* Form modal */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-none p-5 @xl:p-8 mb-10 relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-[var(--primary)]" />

            <button
              onClick={() => {
                setShowForm(false);
                setFormData(emptyForm());
              }}
              aria-label="Cerrar formulario"
              className="absolute top-4 right-4 @xl:top-6 @xl:right-6 p-2 rounded-full hover:bg-[var(--bg-base)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
            >
              <X size={20} aria-hidden />
            </button>

            <h2 className="pr-10 text-xl font-bold text-[var(--text-primary)] mb-6 @xl:mb-8 flex items-center gap-2">
              Registrar Oportunidad Comercial
            </h2>

            <form onSubmit={handleSave}>
              <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-4 @xl:gap-6 mb-8">
                <div className="@xl:col-span-2 @4xl:col-span-3">
                  <label htmlFor="pipeline-nombre-del-proyecto-licitacion" className={labelClasses}>
                    Nombre del Proyecto / Licitación
                  </label>
                  <input id="pipeline-nombre-del-proyecto-licitacion"
                    type="text"
                    name="nombreProyecto"
                    value={formData.nombreProyecto}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                    placeholder="ej. Construcción Galpón Industrial Las Condes"
                  />
                </div>
                <div>
                  <label htmlFor="pipeline-razon-social-cliente" className={labelClasses}>Razón Social Cliente</label>
                  <input id="pipeline-razon-social-cliente"
                    type="text"
                    name="clienteRazonSocial"
                    value={formData.clienteRazonSocial}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                    placeholder="Constructora ABC SpA"
                  />
                </div>
                <div>
                  <label htmlFor="pipeline-rut-cliente" className={labelClasses}>RUT Cliente</label>
                  <input id="pipeline-rut-cliente"
                    type="text"
                    name="rutCliente"
                    value={formData.rutCliente}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                    placeholder="76.123.456-7"
                  />
                </div>
                <div>
                  <label htmlFor="pipeline-monto-estimado-neto-clp" className={labelClasses}>
                    Monto Estimado Neto (CLP)
                  </label>
                  <div className="relative">
                    <DollarSign
                      size={16}
                      aria-hidden
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                    />
                    <input id="pipeline-monto-estimado-neto-clp"
                      type="number"
                      name="montoEstimadoNeto"
                      value={formData.montoEstimadoNeto}
                      onChange={handleChange}
                      className={`${inputClasses} pl-10`}
                      required
                      min="0"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="pipeline-probabilidad-exito" className={labelClasses}>Probabilidad Éxito (%)</label>
                  <input id="pipeline-probabilidad-exito"
                    type="number"
                    name="probabilidadExito"
                    value={formData.probabilidadExito}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                    min="0"
                    max="100"
                  />
                </div>
                <div>
                  <label htmlFor="pipeline-etapa-inicial" className={labelClasses}>Etapa Inicial</label>
                  <select id="pipeline-etapa-inicial"
                    name="etapaActual"
                    value={formData.etapaActual}
                    onChange={handleChange}
                    className={inputClasses}
                  >
                    {ETAPAS.map((e) => (
                      <option key={e} value={e}>
                        {ETAPA_META[e].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pipeline-fecha-estimada-cierre" className={labelClasses}>Fecha Estimada Cierre</label>
                  <input id="pipeline-fecha-estimada-cierre"
                    type="date"
                    name="fechaEstimadaCierre"
                    value={formData.fechaEstimadaCierre}
                    onChange={handleChange}
                    className={inputClasses}
                    required
                  />
                </div>
                <div className="@xl:col-span-2 @4xl:col-span-3">
                  <label htmlFor="pipeline-descripcion-opcional" className={labelClasses}>Descripción (opcional)</label>
                  <textarea id="pipeline-descripcion-opcional"
                    name="descripcion"
                    value={formData.descripcion}
                    onChange={handleChange}
                    className={`${inputClasses} resize-y min-h-[100px]`}
                    placeholder="Detalles adicionales sobre la licitación, contactos clave..."
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3 @xl:gap-4 pt-6 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false);
                    setFormData(emptyForm());
                  }}
                  className="px-6 py-3 rounded-full font-bold text-[13px] text-[var(--text-secondary)] hover:bg-[var(--bg-base)] transition-colors border border-[var(--border-default)]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`px-8 py-3 font-bold text-[13px] text-[var(--bg-surface)] bg-[var(--text-primary)] transition-transform ${
                    saving
                      ? "opacity-70 cursor-not-allowed"
                      : "hover:-translate-y-0.5"
                  }`}
                >
                  {saving ? "Guardando..." : "Guardar Oportunidad"}
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kanban board */}
      <div className="flex gap-4 @xl:gap-6 overflow-x-auto pb-8 items-start flex-1 w-full snap-x" tabIndex={0} role="region" aria-label="Embudo de oportunidades">
        {ETAPAS.map((etapa) => {
          const meta = ETAPA_META[etapa];
          const colItems = items.filter((it) => it.etapaActual === etapa);
          const totalValor = colItems.reduce(
            (acc, it) => acc + it.montoEstimadoNeto,
            0,
          );
          const isOver = dragOver === etapa;

          return (
            <div
              key={etapa}
              onDragOver={(e) => handleDragOver(e, etapa)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, etapa)}
              className={`shrink-0 w-[85%] @md:w-72 @7xl:w-80 snap-start rounded-none p-4 flex flex-col gap-4 border transition-colors duration-200 ${
                isOver
                  ? `${meta.bgClass} ${meta.borderClass}`
                  : "bg-[var(--bg-surface)] border-[var(--border-subtle)] shadow-sm"
              }`}
            >
              {/* Column header */}
              <div className="pb-3 flex flex-col gap-2 border-b border-[var(--border-subtle)]">
                <div className="flex justify-between items-center gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-2 h-2 shrink-0 rounded-full`}
                      style={{ backgroundColor: meta.color }}
                      aria-hidden
                    />
                    <h3
                      className={`text-[12px] font-black uppercase tracking-widest ${meta.textClass}`}
                    >
                      {meta.label}
                    </h3>
                  </div>
                  <span
                    className="shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-black"
                    style={{ background: meta.badgeBg, color: meta.color }}
                  >
                    {colItems.length}
                  </span>
                </div>
                {totalValor > 0 && (
                  <span className="text-[12px] font-mono font-semibold text-[var(--text-secondary)]">
                    {formatCLP(totalValor)}
                  </span>
                )}
              </div>

              {/* Cards */}
              <div className="flex flex-col gap-3 min-h-[150px]">
                <AnimatePresence>
                  {colItems.map((item) => (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      draggable
                      onDragStart={(e) =>
                        handleDragStart(
                          e as unknown as React.DragEvent<HTMLDivElement>,
                          item.id,
                        )
                      }
                      className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-2xl p-5 cursor-grab relative hover:border-[var(--border-default)] transition-colors group"
                    >
                      <GripVertical
                        size={14}
                        aria-hidden
                        className="absolute right-4 top-5 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity"
                      />

                      <h4 className="break-words text-[14px] font-bold text-[var(--text-primary)] mb-4 pr-6 leading-tight">
                        {item.nombreProyecto}
                      </h4>

                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[var(--text-secondary)] font-medium">
                          <div className="w-6 h-6 shrink-0 rounded-lg bg-[var(--primary)]/10 flex items-center justify-center">
                            <Building
                              size={12}
                              aria-hidden
                              className="text-[var(--primary)]"
                            />
                          </div>
                          <span className="truncate">
                            {item.clienteRazonSocial}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[var(--text-secondary)] font-medium">
                          <div className="w-6 h-6 shrink-0 rounded-lg bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] flex items-center justify-center">
                            <DollarSign
                              size={12}
                              aria-hidden
                              className="text-[var(--status-success)]"
                            />
                          </div>
                          <strong className="min-w-0 break-all text-[var(--text-primary)] font-mono tracking-tight tabular-nums">
                            {formatCLP(item.montoEstimadoNeto)}
                          </strong>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-3 border-t border-[var(--border-subtle)]/50">
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                            <Calendar size={12} aria-hidden />
                            {formatFechaCL(item.fechaEstimadaCierre)}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-md bg-[var(--accent)]/10 text-[var(--accent)]">
                            <Target size={11} aria-hidden />{" "}
                            {item.probabilidadExito}%
                          </div>
                        </div>
                        <select
                          aria-label={`Etapa de ${item.nombreProyecto}`}
                          value={item.etapaActual}
                          onChange={(ev) =>
                            void moverOportunidad(
                              item.id,
                              ev.target.value as EtapaPipeline,
                            )
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          {ETAPAS.map((et) => (
                            <option key={et} value={et}>
                              {ETAPA_META[et].label}
                            </option>
                          ))}
                        </select>
                        {item.etapaActual === "presupuesto_enviado" && (
                          <Link
                            href={`/dashboard/crm/propuestas?oportunidadId=${item.id}&cliente=${encodeURIComponent(item.clienteRazonSocial)}&proyecto=${encodeURIComponent(item.nombreProyecto)}&monto=${item.montoEstimadoNeto}`}
                            className="mt-1 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[var(--primary)] hover:underline py-1.5"
                          >
                            <FileSpreadsheet size={12} aria-hidden /> Generar
                            Propuesta
                          </Link>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>

                {colItems.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-24 border-2 border-dashed border-[var(--border-subtle)] rounded-2xl gap-2 bg-[var(--bg-base)]/50 opacity-50">
                    <TrendingUp
                      size={18}
                      aria-hidden
                      className="text-[var(--text-muted)]"
                    />
                    <span className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
                      Soltar aquí
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
