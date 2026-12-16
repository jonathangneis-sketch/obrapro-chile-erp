"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { BackLink } from "@/components/kernel/BackLink";
import { toast } from "sonner";
import React, { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { 
  Building2, 
  Target,
  FileText,
  DollarSign,
  Calendar,
  MapPin,
  Briefcase
} from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { motion } from "framer-motion";
import type { Proyecto } from "@/lib/domain/proyectos/models";
import { validarRut, formatearRut } from "@/lib/utils";
import { consultaDireccion, geocodificar } from "@/lib/services/geocodificacionService";
import { aFechaLocal } from "@/lib/utils/fechaChile";

export default function NuevoProyectoPage() {
  const { user, sesion } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [isLicitacion, setIsLicitacion] = useState(true);

  const [formData, setFormData] = useState({
    nombre: "",
    codigo: "",
    cliente: "",
    tipoProyecto: "EDIFICACION",
    direccion: "",
    comuna: "",
    region: "",
    modalidadContrato: "SUMA_ALZADA",
    moneda: "CLP" as "UF" | "CLP",
    presupuestoTotal: "",
    presupuestoMeta: "",
    fechaEntregaTerreno: "",
    plazoDias: "120",
    // Sin formulario de "edición de proyecto" propio en el sistema (solo
    // existe este de creación). rutObra/codigoActividadSII quedan
    // editables acá; se pueden dejar en blanco y completar después.
    rutObra: "",
    codigoActividadSII: "",
  });

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  /** YYYY-MM-DD de `inicio` + `dias`, en calendario local. */
  const sumarDiasISO = (inicio: string, dias: number): string | undefined => {
    const d = aFechaLocal(inicio);
    if (!d || dias <= 0) return undefined;
    d.setDate(d.getDate() + dias);
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${mm}-${dd}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !sesion?.organizationId) {
      toast.error("Tu sesión no tiene una empresa activa. Vuelve a iniciar sesión.");
      return;
    }

    const rutObra = formData.rutObra.trim();
    if (rutObra && !validarRut(formatearRut(rutObra))) {
      toast.error("El RUT de la obra no es válido. Revisa el dígito verificador.");
      return;
    }
    const presupuesto = Number(formData.presupuestoTotal);
    if (!Number.isFinite(presupuesto) || presupuesto <= 0) {
      toast.error("Ingresa un presupuesto oficial mayor a cero.");
      return;
    }

    setSaving(true);
    try {
      const idToken = await user.getIdToken();
      const plazoDias = Math.max(0, Math.round(Number(formData.plazoDias) || 0));
      const direccion = formData.direccion.trim() || "No especificada";

      // Coordenadas para el Mapa de Obras. Es un complemento: si el geocodificador
      // no responde, el proyecto se crea igual y el mapa lo ubica por comuna.
      const coordenadas = await geocodificar(
        consultaDireccion({ direccion, comuna: formData.comuna, region: formData.region }),
        idToken,
      );

      const presupuestoMeta = formData.presupuestoMeta ? Number(formData.presupuestoMeta) : undefined;
      const fechaInicio = !isLicitacion ? formData.fechaEntregaTerreno || undefined : undefined;

      const data: Partial<Omit<Proyecto, "id" | "organizationId" | "creadoEn" | "actualizadoEn">> = {
        nombre: formData.nombre.trim(),
        codigo: formData.codigo.trim() || `P-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`,
        estado: isLicitacion ? "EN_ESTUDIO" : "ACTIVO",
        tipoContrato: formData.modalidadContrato as Proyecto["tipoContrato"],
        tipoProyecto: formData.tipoProyecto as Proyecto["tipoProyecto"],
        mandante: formData.cliente.trim(),
        ubicacion: {
          region: formData.region.trim(),
          comuna: formData.comuna.trim(),
          direccion,
          ...(coordenadas ? { coordenadas } : {}),
        },
        plazoDias,
        fechaEntregaTerreno: fechaInicio,
        fechaInicio,
        fechaEntregaEstimada: fechaInicio ? sumarDiasISO(fechaInicio, plazoDias) : undefined,
        moneda: formData.moneda,
        presupuestoVenta: presupuesto,
        presupuestoMeta,
        // Sin estimación propia no se inventa un "70 %": queda en 0 hasta que el
        // estudio (cubicación + APU) entregue el costo directo real.
        costoDirectoEstimado: presupuestoMeta ?? 0,
        rutObra: rutObra ? formatearRut(rutObra) : undefined,
        codigoActividadSII: formData.codigoActividadSII.trim() || undefined,
      };

      // La creación pasa por POST /api/projects (Admin SDK): ahí se aplica el
      // límite de proyectos del plan, que el cliente no puede saltarse. Los
      // campos `undefined` se omiten solos al serializar el JSON.
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, data }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
        upgrade?: boolean;
      };

      if (!res.ok || !body.id) {
        if (body.upgrade) {
          toast.error(body.error ?? "Alcanzaste el límite de proyectos de tu plan.", {
            action: { label: "Ver planes", onClick: () => router.push("/dashboard/billing") },
          });
        } else {
          toast.error(body.error ?? "No se pudo crear el proyecto. Intenta nuevamente.");
        }
        return;
      }

      toast.success(isLicitacion ? "Estudio creado" : "Línea base creada", {
        description: "El proyecto quedó registrado en el ERP.",
      });
      router.push(`/dashboard/proyectos/${body.id}/resumen`);
    } catch (error) {
      console.error("Error creando proyecto", error);
      toast.error(
        mensajeErrorUsuario(error, "Error al crear el proyecto"),
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClasses =
    "w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-[13px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--status-info)] focus:ring-1 focus:ring-[var(--status-info)] transition-colors placeholder:text-[var(--text-muted)] placeholder:font-normal shadow-sm";
  const labelClasses =
    "block mb-1.5 text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider ml-1";

  return (
    <div className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)] font-inter selection:bg-[color-mix(in_srgb,var(--status-info)_30%,transparent)] relative overflow-hidden">
      
      <div className="relative z-10 mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <BackLink href="/dashboard/proyectos" label="Volver a Proyectos" />

        <EncabezadoPagina seccion="Proyectos" icono={Building2} titulo="Nuevo proyecto">
          <div className="mt-3 inline-flex items-center gap-3 border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5">
            <div className="h-2 w-2 animate-pulse bg-[var(--status-success)]" aria-hidden />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">Conectado a ERP</span>
          </div>
        </EncabezadoPagina>

        {/* ── TOGGLE TIPO PROYECTO ── */}
        <div className="flex justify-center mb-12">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1.5 rounded-3xl @xl:rounded-full flex flex-col @xl:inline-flex @xl:flex-row w-full max-w-xs @xl:w-auto @xl:max-w-none relative shadow-sm">
            <button
              type="button"
              onClick={() => setIsLicitacion(true)}
              className={cn(
                "px-4 @xl:px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-colors z-10 flex items-center justify-center gap-2 whitespace-nowrap",
                isLicitacion 
                  ? "text-[var(--bg-surface)] bg-[var(--text-primary)] shadow-md" 
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              <Target size={14} /> Licitación (Estudio)
            </button>
            <button
              type="button"
              onClick={() => setIsLicitacion(false)}
              className={cn(
                "px-4 @xl:px-8 py-2.5 rounded-full text-[12px] font-bold uppercase tracking-wider transition-colors z-10 flex items-center justify-center gap-2 whitespace-nowrap",
                !isLicitacion 
                  ? "text-[var(--bg-surface)] bg-[var(--text-primary)] shadow-md" 
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              )}
            >
              <Building2 size={14} /> Obra Adjudicada
            </button>
          </div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 text-center max-w-2xl mx-auto"
        >
          <h2 className="text-2xl font-bold tracking-tight mb-3">
            {isLicitacion ? "Preparación de Licitación" : "Registro de Línea Base de Obra"}
          </h2>
          <p className="text-[var(--text-muted)] text-[14px] leading-relaxed">
            {isLicitacion
              ? "Configura los parámetros base para iniciar la cubicación y el estudio de precios."
              : "Registra los parámetros duros del contrato para activar el control financiero y logístico."}
          </p>
        </motion.div>

        <form onSubmit={handleSubmit} className="space-y-8">
          
          <div className="grid grid-cols-1 @4xl:grid-cols-12 gap-8 items-start">
            
            {/* ── COLUMNA IZQUIERDA: DATOS GENERALES Y LINEA BASE ── */}
            <motion.div 
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="@4xl:col-span-8 space-y-6 min-w-0"
            >
              {/* BLOQUE 1: IDENTIFICACIÓN */}
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 @3xl:p-8 shadow-sm">
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <FileText className="text-[var(--text-muted)]" size={16} />
                  Identificación del Proyecto
                </h3>
                
                <div className="grid grid-cols-1 @xl:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="@xl:col-span-2">
                    <label htmlFor="nuevo-nombre-de-obra" className={labelClasses}>Nombre de Obra</label>
                    <input id="nuevo-nombre-de-obra" type="text" name="nombre" value={formData.nombre} onChange={handleChange} className={inputClasses} required placeholder="Ej: Reposición Liceo Bicentenario" />
                  </div>
                  
                  <div>
                    <label htmlFor="nuevo-id-mercado-publico-cod-interno" className={labelClasses}>ID Mercado Público / Cód. Interno</label>
                    <input id="nuevo-id-mercado-publico-cod-interno" type="text" name="codigo" value={formData.codigo} onChange={handleChange} className={inputClasses} placeholder="Ej: 1234-56-LR24" />
                  </div>

                  <div>
                    <label htmlFor="nuevo-mandante-cliente" className={labelClasses}>Mandante (Cliente)</label>
                    <input id="nuevo-mandante-cliente" type="text" name="cliente" value={formData.cliente} onChange={handleChange} className={inputClasses} required placeholder="Ej: Dirección de Arquitectura MOP" />
                  </div>

                  <div>
                    <label htmlFor="proyecto-tipo" className={labelClasses}>Tipo de Obra</label>
                    <select id="proyecto-tipo" name="tipoProyecto" value={formData.tipoProyecto} onChange={handleChange} className={inputClasses} required>
                      <option value="EDIFICACION">Edificación</option>
                      <option value="VIAL">Vial / Infraestructura</option>
                      <option value="MINERIA">Minería</option>
                      <option value="INDUSTRIAL">Industrial</option>
                      <option value="HIDRAULICA">Hidráulica</option>
                      <option value="OTRO">Otro</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="proyecto-modalidad" className={labelClasses}>Modalidad de Contrato</label>
                    <select id="proyecto-modalidad" name="modalidadContrato" value={formData.modalidadContrato} onChange={handleChange} className={inputClasses} required>
                      <option value="SUMA_ALZADA">Suma Alzada</option>
                      <option value="SERIE_PRECIOS_UNITARIOS">Serie de Precios Unitarios</option>
                      <option value="ADMINISTRACION_DELEGADA">Administración Delegada</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* BLOQUE 2: LÍNEA BASE (DINERO Y TIEMPO) */}
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 @3xl:p-8 shadow-sm relative overflow-hidden">
                {!isLicitacion && <div className="absolute top-0 right-0 w-64 h-64 bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)] rounded-full blur-[60px] pointer-events-none" />}
                
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <DollarSign className="text-[var(--text-muted)]" size={16} />
                  Línea Base (Presupuesto y Plazo)
                </h3>
                
                <div className="grid grid-cols-1 @xl:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="@xl:col-span-2 flex flex-col @md:flex-row gap-4">
                    <div className="w-full @md:w-1/3 min-w-0">
                      <label htmlFor="proyecto-moneda" className={labelClasses}>Moneda</label>
                      <select id="proyecto-moneda" name="moneda" value={formData.moneda} onChange={handleChange} className={inputClasses}>
                        <option value="CLP">Pesos (CLP)</option>
                        <option value="UF">Unidad de Fomento (UF)</option>
                      </select>
                    </div>
                    <div className="w-full @md:w-2/3 min-w-0">
                      <label htmlFor="nuevo-presupuesto-oficial-venta" className={labelClasses}>Presupuesto Oficial (Venta)</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] font-medium">{formData.moneda === "UF" ? "UF" : "$"}</span>
                        <input id="nuevo-presupuesto-oficial-venta" type="number" min="0" step={formData.moneda === "UF" ? "0.01" : "1"} name="presupuestoTotal" value={formData.presupuestoTotal} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono")} required placeholder="0" />
                      </div>
                    </div>
                  </div>

                  {!isLicitacion && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="@xl:col-span-2 bg-[color-mix(in_srgb,var(--status-error)_50%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl p-4 mb-2">
                      <label htmlFor="nuevo-presupuesto-meta-costo-directo-maximo" className={cn(labelClasses, "text-[var(--status-error)]")}>Presupuesto Meta (Costo Directo Máximo)</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--status-error)] font-medium">{formData.moneda === "UF" ? "UF" : "$"}</span>
                        <input id="nuevo-presupuesto-meta-costo-directo-maximo" type="number" min="0" step={formData.moneda === "UF" ? "0.01" : "1"} name="presupuestoMeta" value={formData.presupuestoMeta} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] focus:border-[var(--status-error)] focus:ring-[var(--status-error)]")} placeholder="Monto máximo a gastar" required={!isLicitacion} />
                      </div>
                      <p className="text-[11px] text-[var(--status-error)] mt-2 font-medium">Este valor configurará las alarmas de sobrecosto en el control financiero.</p>
                    </motion.div>
                  )}

                  <div>
                    <label htmlFor="nuevo-plazo-de-ejecucion-dias" className={labelClasses}>Plazo de Ejecución (Días)</label>
                    <div className="relative">
                      <input id="nuevo-plazo-de-ejecucion-dias" type="number" min="1" step="1" name="plazoDias" value={formData.plazoDias} onChange={handleChange} className={cn(inputClasses, "pl-10 font-mono")} required placeholder="Ej: 360" />
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" size={14} />
                    </div>
                  </div>

                  {!isLicitacion && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <label htmlFor="nuevo-fecha-inicio-entrega-de-terreno" className={labelClasses}>Fecha Inicio (Entrega de Terreno)</label>
                      <input id="nuevo-fecha-inicio-entrega-de-terreno" type="date" name="fechaEntregaTerreno" value={formData.fechaEntregaTerreno} onChange={handleChange} className={inputClasses} required={!isLicitacion} />
                    </motion.div>
                  )}
                </div>
              </div>

              {/* BLOQUE 3: UBICACIÓN */}
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 @3xl:p-8 shadow-sm">
                <h3 className="text-[14px] font-bold mb-6 flex items-center gap-2 pb-4 border-b border-[var(--border-subtle)]">
                  <MapPin className="text-[var(--text-muted)]" size={16} />
                  Ubicación y Logística
                </h3>
                
                <div className="grid grid-cols-1 @xl:grid-cols-2 gap-x-6 gap-y-5">
                  <div className="@xl:col-span-2">
                    <label htmlFor="nuevo-direccion-de-obra-exacta" className={labelClasses}>Dirección de Obra (Exacta)</label>
                    <input id="nuevo-direccion-de-obra-exacta" type="text" name="direccion" value={formData.direccion} onChange={handleChange} className={inputClasses} required placeholder="Calle, Número, Referencia" />
                  </div>
                  <div>
                    <label htmlFor="nuevo-region" className={labelClasses}>Región</label>
                    <input id="nuevo-region" type="text" name="region" value={formData.region} onChange={handleChange} className={inputClasses} required placeholder="Ej: Metropolitana" />
                  </div>
                  <div>
                    <label htmlFor="nuevo-comuna" className={labelClasses}>Comuna</label>
                    <input id="nuevo-comuna" type="text" name="comuna" value={formData.comuna} onChange={handleChange} className={inputClasses} required placeholder="Ej: Santiago" />
                  </div>
                  <div>
                    <label htmlFor="nuevo-rut-de-obra-opcional" className={labelClasses}>RUT de Obra (opcional)</label>
                    <input id="nuevo-rut-de-obra-opcional" type="text" name="rutObra" value={formData.rutObra} onChange={handleChange} onBlur={() => setFormData((p) => ({ ...p, rutObra: p.rutObra.trim() ? formatearRut(p.rutObra) : "" }))} className={inputClasses} placeholder="Solo si la obra tiene RUT propio ante la DT (76.123.456-7)" />
                  </div>
                  <div>
                    <label htmlFor="nuevo-cod-actividad-economica-sii-opcional" className={labelClasses}>Cód. Actividad Económica SII (opcional)</label>
                    <input id="nuevo-cod-actividad-economica-sii-opcional" type="text" name="codigoActividadSII" value={formData.codigoActividadSII} onChange={handleChange} className={inputClasses} placeholder="Para Previred — si no se informa, usa el de la empresa" />
                  </div>
                </div>
              </div>

            </motion.div>

            {/* ── COLUMNA DERECHA: AJUSTES Y HERRAMIENTAS ── */}
            <motion.div 
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              className="@4xl:col-span-4 space-y-4 @4xl:sticky top-24 min-w-0"
            >
              <div className="bg-[color-mix(in_srgb,var(--bg-surface)_60%,transparent)] backdrop-blur-xl border border-[var(--border-subtle)] rounded-3xl p-6 shadow-sm">
                <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-5">
                  {isLicitacion ? "Qué sigue" : "Responsable"}
                </h3>

                <div className="space-y-3">
                  {isLicitacion ? (
                    <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
                      Al crear el estudio podrás cubicar, costear con APU y armar la
                      propuesta desde el resumen del proyecto. Si se adjudica, el mismo
                      proyecto pasa a obra sin volver a cargar datos.
                    </p>
                  ) : (
                    <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                      <div className="flex items-center gap-2 mb-2">
                        <Briefcase size={14} className="text-[var(--text-muted)]" />
                        <h4 className="text-[12px] font-bold text-[var(--text-muted)] uppercase tracking-widest">Creado por</h4>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] flex items-center justify-center text-[var(--status-info)] font-bold text-xs border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
                          {user?.email?.charAt(0).toUpperCase() || "A"}
                        </div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                          {user?.email || "Administrador"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-8 pt-6 border-t border-[var(--border-subtle)]">
                  <button
                    type="submit"
                    disabled={saving || !formData.nombre}
                    className={cn(
                      "flex min-h-12 w-full items-center justify-center gap-2 border font-mono text-[11px] font-bold uppercase tracking-widest transition-opacity",
                      (saving || !formData.nombre)
                        ? "cursor-not-allowed border-[var(--border-default)] bg-[var(--bg-elevated)] text-[var(--text-muted)]"
                        : "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-surface)] hover:opacity-90"
                    )}
                  >
                    {saving ? (
                      <>
                        <div className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-[var(--bg-surface)] rounded-full animate-spin" />
                        GUARDANDO...
                      </>
                    ) : (
                      <>
                        {isLicitacion ? "INICIAR ESTUDIO" : "CREAR LÍNEA BASE"}
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </form>
      </div>
    </div>
  );
}
