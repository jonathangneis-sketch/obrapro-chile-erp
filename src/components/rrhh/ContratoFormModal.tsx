"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, FileSignature, Save, Briefcase, FileText, AlertCircle, Calendar, Building2, User, Clock, DollarSign, CheckSquare, Settings2, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Timestamp } from "firebase/firestore";
import { RRHHDocumentosRepository } from "@/lib/repositories/RRHHDocumentosRepository";
import { ProjectRepository } from "@/lib/repositories/ProjectRepository";
import { organizacionService } from "@/lib/services/organizacionService";
import type { Trabajador, ContratoTrabajo } from "@/types/rrhh";
import type { Organizacion } from "@/types/organizacion";

interface Props {
  isOpen: boolean;
  organizationId: string | undefined;
  onClose: () => void;
  onSaved?: () => void;
  initialTrabajadorId?: string;
}

const toDateString = (val: string | Timestamp | undefined | null): string => {
  if (!val) return "—";
  if (typeof val === "string") return val;
  return val.toDate().toLocaleDateString("es-CL");
};

const TIPO_CONTRATO_OPTS = [
  { value: "indefinido", label: "Indefinido" },
  { value: "plazo_fijo", label: "Plazo Fijo" },
  { value: "por_faena", label: "Por Obra o Faena" },
  { value: "subcontrato", label: "Subcontrato" },
];

export default function ContratoFormModal({ isOpen, organizationId, onClose, onSaved, initialTrabajadorId }: Props) {
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const [trabajadores, setTrabajadores] = useState<Trabajador[]>([]);
  const [proyectos, setProyectos] = useState<
    { id: string; nombre: string; fechaEntregaEstimada?: string }[]
  >([]);
  const [organizacion, setOrganizacion] = useState<Organizacion | null>(null);
  const [loadingOpts, setLoadingOpts] = useState(false);

  // Estados Base
  const [trabajadorId, setTrabajadorId] = useState(initialTrabajadorId || "");

  useEffect(() => {
    if (isOpen && initialTrabajadorId) {
      setTrabajadorId(initialTrabajadorId);
    }
  }, [isOpen, initialTrabajadorId]);
  const [tipoContrato, setTipoContrato] = useState<Trabajador["tipoContrato"]>("indefinido");
  const [proyectoId, setProyectoId] = useState("");
  const [direccionObra, setDireccionObra] = useState("");

  const [fechaInicio, setFechaInicio] = useState("");
  /**
   * Valor CRUDO tecleado/elegido a mano por el usuario. El valor efectivo del
   * campo (`fechaTermino`, más abajo) es DERIVADO: mientras el usuario no
   * haya tocado el campo (`fechaTerminoManual` en false), se sustituye por la
   * sugerencia calculada desde `Proyecto.fechaEntregaEstimada`. Mismo criterio
   * que `causalEfectiva` en `FiniquitoFormModal` — se calcula en cada render,
   * no con un `useEffect` que llama `setFechaTermino`, para no generar un
   * render en cascada por sincronizar estado derivado de props/otro estado.
   */
  const [fechaTerminoInput, setFechaTerminoInput] = useState("");
  /**
   * Si el usuario edita la fecha de término a mano, dejamos de pisarla con la
   * sugerencia automática — mismo criterio que `causalElegidaManualmente` en
   * `FiniquitoFormModal`: sugerir una vez, nunca fighting contra una
   * elección explícita.
   */
  const [fechaTerminoManual, setFechaTerminoManual] = useState(false);

  // Cargo y Funciones
  const [cargo, setCargo] = useState("");
  const [funciones, setFunciones] = useState("");

  // Jornada
  const [jornadaHoras, setJornadaHoras] = useState("42"); // Ley 21.561: 42 h/semana
  const [distribucionDias, setDistribucionDias] = useState("lunes_a_sabado"); // construcción: L-S
  const [horario, setHorario] = useState("08:00 a 18:00");
  const [tiempoColacion, setTiempoColacion] = useState("60");

  // Economía
  const [sueldoBase, setSueldoBase] = useState("");
  const [bonoColacion, setBonoColacion] = useState("");
  const [bonoMovilizacion, setBonoMovilizacion] = useState("");
  const [viaticos, setViaticos] = useState("");
  const [formaPago, setFormaPago] = useState("Transferencia Electrónica");
  const [periodoPago, setPeriodoPago] = useState("Mensual");
  const [codigoPrevired, setCodigoPrevired] = useState("");

  // Cláusulas y Estado
  const [estadoContrato, setEstadoContrato] = useState<ContratoTrabajo["estadoContrato"]>("borrador");
  const [clausulas, setClausulas] = useState("");

  // Checkboxes sugeridos
  const [chkMovilidad, setChkMovilidad] = useState(false);
  const [chkEPP, setChkEPP] = useState(true);

  // Trabajador Data Overlay (para review)
  const trabajador = useMemo(() => trabajadores.find((t) => t.id === trabajadorId) ?? null, [trabajadores, trabajadorId]);
  const proyecto = useMemo(() => proyectos.find((p) => p.id === proyectoId) ?? null, [proyectos, proyectoId]);

  // Autocompletar cuando se selecciona trabajador
  useEffect(() => {
    if (trabajador) {
      setCargo(trabajador.cargoId || "");
      setSueldoBase(trabajador.sueldoBase?.toString() || "");
    }
  }, [trabajador]);

  /**
   * Sugerencia automática de fecha de término para contratos "por obra o
   * faena": antes quedaba en blanco y se tipeaba a mano, sin relación con
   * cuándo la obra realmente termina (`Proyecto.fechaEntregaEstimada`).
   *
   * Sigue sugiriendo mientras el usuario no haya tocado el campo a mano — si
   * cambia de proyecto antes de editarlo, la sugerencia se actualiza sola.
   * Las fechas de obra cambian y la fecha de término del contrato sigue
   * siendo editable en todo momento; esto solo evita que arranque vacío
   * cuando el dato ya existe en el proyecto.
   */
  const sugerenciaFechaTermino =
    tipoContrato === "por_faena" ? proyecto?.fechaEntregaEstimada?.slice(0, 10) : undefined;
  const fechaTermino =
    !fechaTerminoManual && sugerenciaFechaTermino ? sugerenciaFechaTermino : fechaTerminoInput;
  const fechaTerminoSigueLaSugerencia =
    Boolean(sugerenciaFechaTermino) && fechaTermino === sugerenciaFechaTermino;
  const diasDesviacionFechaTermino =
    sugerenciaFechaTermino && fechaTermino && !fechaTerminoSigueLaSugerencia
      ? Math.round(
          (new Date(`${fechaTermino}T00:00:00`).getTime() -
            new Date(`${sugerenciaFechaTermino}T00:00:00`).getTime()) /
            (1000 * 60 * 60 * 24),
        )
      : 0;

  useEffect(() => {
    if (!isOpen || !organizationId) return;
    setLoadingOpts(true);
    Promise.all([
      RRHHDocumentosRepository.listTrabajadoresActivos(organizationId),
      new ProjectRepository().listByOrganization(organizationId),
      organizacionService.obtener(organizationId),
    ])
      .then(([trabs, projs, org]) => {
        setTrabajadores(trabs);
        setProyectos(
          projs.map((p) => ({
            id: p.id,
            nombre: p.nombre,
            // `ProjectRepository.listByOrganization` tipa `ProjectRecord` con un
            // índice `[key: string]: unknown` — el dato real sí trae
            // `fechaEntregaEstimada` (`Proyecto` en @/lib/domain/proyectos/models),
            // solo no está declarado en ese tipo mínimo.
            fechaEntregaEstimada: typeof p.fechaEntregaEstimada === "string" ? p.fechaEntregaEstimada : undefined,
          })),
        );
        // Antes esta sección mostraba "Constructora ObraPro SpA" / "76.000.000-0"
        // escritos a mano — la razón social de OTRA empresa en el contrato de
        // cualquier organización. Mismo defecto que tenía el PDF de finiquito.
        if (org) setOrganizacion(org);
      })
      .catch((err) => {
        console.error("Error cargando datos del formulario:", err);
        toast.error("No se pudieron cargar trabajadores y proyectos.");
      })
      .finally(() => setLoadingOpts(false));
  }, [isOpen, organizationId]);


  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId || !trabajador || !fechaInicio) {
      toast.error("Selecciona el trabajador y la fecha de inicio.");
      return;
    }
    const sueldo = Number(sueldoBase);
    if (!sueldo || sueldo <= 0) {
      toast.error("Ingresa un sueldo base válido.");
      return;
    }

    setSaving(true);

    // Build clausulas string (appending checkboxes)
    let clausulasFinales = clausulas;
    if (chkMovilidad) clausulasFinales += "\n- El trabajador acepta prestar servicios en distintos frentes de obra dentro de la región (Movilidad).";
    if (chkEPP) clausulasFinales += "\n- El trabajador se obliga al uso estricto de EPP provistos por la empresa.";

    try {
      // Como el modelo de datos real no tiene todos los campos de jornada y forma de pago, 
      // los inyectamos en las cláusulas o en un campo extra (si lo soporta el esquema).
      // Aquí usamos el esquema actual pero lo preparamos para un backend más robusto.
      const data: Omit<ContratoTrabajo, "id" | "organizationId"> = {
        trabajadorId: trabajador.id,
        trabajadorNombre: `${trabajador.nombres} ${trabajador.apellidos}`,
        trabajadorRut: trabajador.rut,
        cargo: cargo || trabajador.cargoId,
        tipoContrato,
        proyectoId: proyecto?.id,
        proyectoNombre: proyecto?.nombre,
        sueldoBase: sueldo,
        bonoColacion: bonoColacion ? Number(bonoColacion) : undefined,
        bonoMovilizacion: bonoMovilizacion ? Number(bonoMovilizacion) : undefined,
        viaticos: viaticos ? Number(viaticos) : undefined,
        codigoPrevired: codigoPrevired.trim() || "01",
        estadoContrato,
        clausulas: clausulasFinales || undefined,
        fechaInicio: Timestamp.fromDate(new Date(`${fechaInicio}T00:00:00`)),
        fechaTermino: fechaTermino ? Timestamp.fromDate(new Date(`${fechaTermino}T00:00:00`)) : undefined,
        firmado: false,
        // Distribución de jornada — antes se concatenaba en el texto de cláusulas
        // y se perdía como dato consultable (ver ContratoTrabajo.distribucionJornada).
        distribucionJornada: (
          distribucionDias === "lunes_a_viernes" || distribucionDias === "lunes_a_sabado" || distribucionDias === "turnos"
        ) ? distribucionDias : undefined,
      };
      await RRHHDocumentosRepository.crearContrato(organizationId, data);
      toast.success(`Contrato legal de ${data.trabajadorNombre} generado.`);
      
      // Limpieza
      setTrabajadorId(""); setProyectoId(""); setFechaInicio(""); setFechaTerminoInput("");
      setSueldoBase(""); setBonoColacion(""); setBonoMovilizacion(""); setViaticos("");
      setCodigoPrevired(""); setEstadoContrato("borrador"); setClausulas("");
      setFechaTerminoManual(false);
      
      if (onSaved) onSaved();
      onClose();
    } catch (error) {
      console.error("Error guardando contrato:", error);
      toast.error("Error al generar el contrato.");
    } finally {
      setSaving(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onClick={onClose} className="absolute inset-0 bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] backdrop-blur-md" />

          <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-5xl h-[90dvh] bg-[var(--bg-surface)] rounded-none shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-8 py-4 sm:py-5 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] shrink-0">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center shadow-inner border border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]">
                  <FileSignature size={22} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-bold font-sora tracking-tight text-[var(--text-primary)] break-words">Generar Contrato de Trabajo</h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">Formulario normativo según Artículo 10 (Código del Trabajo)</p>
                </div>
              </div>
              <button type="button" onClick={onClose} className="shrink-0 p-2 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded-lg transition-all">
                <X size={20} />
              </button>
            </div>

            {/* Formulario Interno Scrollable */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto overflow-x-hidden bg-[var(--bg-base)]">
              <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-12 pb-16">

                {/* 1. DATOS EMPLEADOR */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <Building2 size={16} className="text-[var(--text-muted)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">1. Datos del Empleador</h3>
                  </div>
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-5 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Razón Social</label>
                      <div className="text-sm font-medium text-[var(--text-primary)]">{organizacion?.razonSocial || "No registrada"}</div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">RUT Empresa</label>
                      <div className="text-sm font-medium text-[var(--text-primary)]">{organizacion?.rut || "No registrado"}</div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">Giro</label>
                      <div className="text-sm font-medium text-[var(--text-primary)]">{organizacion?.giro || "No registrado"}</div>
                    </div>
                  </div>
                </section>

                {/* 2. DATOS TRABAJADOR */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <User size={16} className="text-[var(--status-info)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">2. Datos del Trabajador</h3>
                  </div>
                  <div className="space-y-4">
                    <select required value={trabajadorId} onChange={(e) => setTrabajadorId(e.target.value)} disabled={loadingOpts}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm font-medium focus:border-[var(--status-info)] focus:ring-1 focus:ring-[var(--status-info)] transition-all outline-none"
                    >
                      <option value="">Selecciona al Trabajador (Buscar por RUT o Nombre)</option>
                      {trabajadores.map((t) => (
                        <option key={t.id} value={t.id}>{t.rut} — {t.nombres} {t.apellidos} ({t.cargoId})</option>
                      ))}
                    </select>

                    {trabajador && (
                      <div className="bg-[color-mix(in_srgb,var(--status-info)_50%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-xl p-5 grid grid-cols-2 md:grid-cols-4 gap-y-4 gap-x-6 wrap-anywhere animate-in fade-in zoom-in-95 duration-200">
                        <div><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">RUT</label><div className="text-sm font-medium">{trabajador.rut}</div></div>
                        <div><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">Nacionalidad</label><div className="text-sm font-medium">{trabajador.nacionalidad || "Chilena"}</div></div>
                        <div><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">Fec. Nacimiento</label><div className="text-sm font-medium">{toDateString(trabajador.fechaNacimiento) || "No definida"}</div></div>
                        <div><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">Estado Civil</label><div className="text-sm font-medium">{trabajador.estadoCivil || "Soltero"}</div></div>
                        <div className="md:col-span-2"><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">Domicilio</label><div className="text-sm font-medium">{trabajador.direccion || "Sin dirección registrada"}, {trabajador.comuna}</div></div>
                        <div><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">AFP</label><div className="text-sm font-medium">{trabajador.afp || "Modelo"}</div></div>
                        <div><label className="block text-[11px] font-bold text-[var(--text-muted)] uppercase">Previsión Salud</label><div className="text-sm font-medium">{trabajador.prevision || "Fonasa"}</div></div>
                      </div>
                    )}
                  </div>
                </section>

                {/* 3. CONTRATO Y OBRA */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <FileText size={16} className="text-[var(--text-primary)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">3. Tipo de Contrato y Obra</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Tipo de Contrato <span className="text-[var(--status-error)]">*</span></label>
                      <select value={tipoContrato} onChange={(e) => setTipoContrato(e.target.value as any)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]">
                        {TIPO_CONTRATO_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Centro de Costo / Obra <span className="text-[var(--status-error)]">*</span></label>
                      <select required value={proyectoId} onChange={(e) => setProyectoId(e.target.value)} disabled={loadingOpts} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]">
                        <option value="">Seleccionar obra asignada</option>
                        {proyectos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Dirección exacta de la obra</label>
                      <input type="text" placeholder="Ej. Av. Los Conquistadores 1234, Providencia" value={direccionObra} onChange={e => setDireccionObra(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Fecha de Inicio <span className="text-[var(--status-error)]">*</span></label>
                      <div className="relative">
                        <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                        <input type="date" required value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Fecha de Término (Si aplica)</label>
                      <div className="relative">
                        <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                        <input
                          type="date"
                          value={fechaTermino}
                          onChange={(e) => {
                            setFechaTerminoInput(e.target.value);
                            setFechaTerminoManual(true);
                          }}
                          disabled={tipoContrato === "indefinido"}
                          className={`w-full bg-[var(--bg-surface)] border rounded-xl pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)] disabled:opacity-50 ${
                            fechaTerminoSigueLaSugerencia ? "border-[color-mix(in_srgb,var(--status-info)_60%,transparent)]" : "border-[var(--border-subtle)]"
                          }`}
                        />
                      </div>
                      {tipoContrato === "por_faena" && !proyecto && (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Selecciona la obra para sugerir la fecha desde su entrega estimada.
                        </p>
                      )}
                      {tipoContrato === "por_faena" && proyecto && !sugerenciaFechaTermino && (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Esta obra no tiene fecha de entrega estimada registrada — ingresa la fecha manualmente.
                        </p>
                      )}
                      {fechaTerminoSigueLaSugerencia && (
                        <p className="text-[11px] text-[var(--status-info)] font-medium">
                          Sugerida desde la fecha de entrega estimada de {proyecto?.nombre}.
                        </p>
                      )}
                      {!fechaTerminoSigueLaSugerencia && sugerenciaFechaTermino && diasDesviacionFechaTermino !== 0 && (
                        <p
                          className={`text-[11px] font-medium ${
                            Math.abs(diasDesviacionFechaTermino) > 30 ? "text-[var(--status-warning)]" : "text-[var(--text-muted)]"
                          }`}
                        >
                          {Math.abs(diasDesviacionFechaTermino) > 30 ? "⚠ " : ""}
                          Se aparta {Math.abs(diasDesviacionFechaTermino)} día
                          {Math.abs(diasDesviacionFechaTermino) === 1 ? "" : "s"} de la entrega estimada de la obra (
                          {new Date(`${sugerenciaFechaTermino}T00:00:00`).toLocaleDateString("es-CL")}
                          {diasDesviacionFechaTermino > 0 ? ", más tarde" : ", más temprano"}).
                          {Math.abs(diasDesviacionFechaTermino) > 30 ? " Verifica que sea correcta." : ""}
                        </p>
                      )}
                    </div>
                  </div>
                </section>

                {/* 4. CARGO Y FUNCIONES */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <Briefcase size={16} className="text-[var(--text-primary)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">4. Cargo y Funciones</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-2 md:col-span-1">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Cargo <span className="text-[var(--status-error)]">*</span></label>
                      <input type="text" required value={cargo} onChange={e => setCargo(e.target.value)} placeholder="Ej. Capataz" className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Descripción de funciones (Legal)</label>
                      <textarea value={funciones} onChange={e => setFunciones(e.target.value)} placeholder="Describa de manera precisa las labores a desarrollar según el perfil de cargo..." rows={2} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm outline-none focus:border-[var(--status-info)] resize-none"></textarea>
                    </div>
                  </div>
                </section>

                {/* 5. JORNADA */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <Clock size={16} className="text-[var(--text-primary)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">5. Jornada de Trabajo</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Duración Semanal</label>
                      <select value={jornadaHoras} onChange={e => setJornadaHoras(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]">
                        <option value="42">42 Horas (Ley 21.561 — vigente)</option>
                        <option value="40">40 Horas (futura reducción)</option>
                        <option value="20">Part-Time (20 hrs)</option>
                        <option value="Exento">Art. 22 (Exento)</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Distribución</label>
                      <select value={distribucionDias} onChange={e => setDistribucionDias(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]">
                        <option value="lunes_a_viernes">Lunes a Viernes (5 días)</option>
                        <option value="lunes_a_sabado">Lunes a Sábado (6 días)</option>
                        <option value="turnos">Sistema de Turnos</option>
                      </select>
                      <p className="text-[10px] text-[var(--text-muted)]">Determina las horas ordinarias diarias: 8,4 h (L-V) ó 7,0 h (L-S).</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Horario</label>
                      <input type="text" value={horario} onChange={e => setHorario(e.target.value)} placeholder="Ej. 08:00 a 18:00" className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Colación (Minutos)</label>
                      <input type="number" value={tiempoColacion} onChange={e => setTiempoColacion(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                    </div>
                  </div>
                </section>

                {/* 6. CONDICIONES ECONÓMICAS */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <DollarSign size={16} className="text-[var(--status-success)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">6. Condiciones Económicas</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Sueldo Base Legal <span className="text-[var(--status-error)]">*</span></label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">$</span>
                        <input type="number" required min={1} value={sueldoBase} onChange={(e) => setSueldoBase(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] rounded-xl pl-8 pr-4 py-2.5 text-sm font-bold outline-none focus:border-[var(--status-success)] focus:ring-1 focus:ring-[var(--status-success)]" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Bono Colación</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">$</span>
                        <input type="number" value={bonoColacion} onChange={(e) => setBonoColacion(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-8 pr-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Bono Movilización</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">$</span>
                        <input type="number" value={bonoMovilizacion} onChange={(e) => setBonoMovilizacion(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-8 pr-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Viáticos Terreno</label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">$</span>
                        <input type="number" value={viaticos} onChange={(e) => setViaticos(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl pl-8 pr-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Forma de Pago</label>
                      <select value={formaPago} onChange={e => setFormaPago(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]">
                        <option>Transferencia Electrónica</option>
                        <option>Efectivo / Cheque</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Período de Pago</label>
                      <select value={periodoPago} onChange={e => setPeriodoPago(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]">
                        <option>Mensual</option>
                        <option>Quincenal</option>
                        <option>Semanal</option>
                      </select>
                    </div>
                    <div className="space-y-2 md:col-span-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Código Previred</label>
                      <input type="text" placeholder="Ej. 01" value={codigoPrevired} onChange={(e) => setCodigoPrevired(e.target.value)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm outline-none focus:border-[var(--status-info)]" />
                    </div>
                  </div>
                </section>

                {/* 7. CLÁUSULAS ESPECIALES */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <CheckSquare size={16} className="text-[var(--text-primary)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">7. Cláusulas Especiales</h3>
                  </div>
                  <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-5 space-y-5">
                    <div className="flex gap-6">
                      <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-[var(--text-primary)]">
                        <input type="checkbox" checked={chkMovilidad} onChange={e => setChkMovilidad(e.target.checked)} className="w-4 h-4 rounded text-[var(--status-info)] focus:ring-[var(--status-info)]" />
                        Acepta movilidad de Obra (Región)
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer text-sm font-medium text-[var(--text-primary)]">
                        <input type="checkbox" checked={chkEPP} onChange={e => setChkEPP(e.target.checked)} className="w-4 h-4 rounded text-[var(--status-info)] focus:ring-[var(--status-info)]" />
                        Responsabilidad estricta sobre EPP
                      </label>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[13px] font-bold text-[var(--text-secondary)]">Otras Cláusulas Libres</label>
                      <textarea value={clausulas} onChange={(e) => setClausulas(e.target.value)} placeholder="Ej. Pacto horas extras, herramientas a cargo..." rows={3} className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-xl px-4 py-3 text-sm outline-none focus:border-[var(--status-info)] resize-none"></textarea>
                    </div>
                  </div>
                </section>

                {/* 8. ESTADO */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <Settings2 size={16} className="text-[var(--text-primary)]" />
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">8. Estado del Contrato</h3>
                  </div>
                  <div className="w-64">
                    <select value={estadoContrato} onChange={(e) => setEstadoContrato(e.target.value as any)} className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-4 py-2.5 text-sm font-bold outline-none focus:border-[var(--status-info)]">
                      <option value="borrador">Borrador / Por Firmar</option>
                      <option value="vigente">Vigente (Aprobado)</option>
                    </select>
                  </div>
                  <div className="mt-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 flex items-start gap-4">
                    <div className="w-8 h-8 rounded-full bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center shrink-0 mt-0.5">
                      <AlertCircle size={16} />
                    </div>
                    <div>
                      <h4 className="text-[13px] font-bold text-[var(--text-primary)]">Cumplimiento Normativo (Dirección del Trabajo)</h4>
                      <p className="text-[12px] text-[var(--text-secondary)] mt-1">Este formulario consolida todos los campos mínimos exigidos por el Art. 10 del CT. Al generar, el contrato quedará disponible para firma electrónica en el expediente del trabajador.</p>
                    </div>
                  </div>
                </section>

              </div>
            </form>

            {/* Footer Fijo */}
            <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] px-4 sm:px-8 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <p className="text-xs font-semibold text-[var(--text-muted)]">Revisa todos los datos antes de emitir.</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={onClose} className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all border border-transparent hover:border-[var(--border-default)]">
                  Cancelar
                </button>
                <button type="submit" onClick={handleSave} disabled={saving || !trabajadorId} className="flex items-center gap-2 px-8 py-2.5 text-[13px] font-bold text-[var(--bg-surface)] bg-[var(--primary)] hover:brightness-110 rounded-xl shadow-lg shadow-[color:color-mix(in_srgb,var(--status-info)_20%,transparent)] transition-all disabled:opacity-50 min-w-[180px] justify-center">
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                  {saving ? "Generando..." : "Generar Contrato Legal"}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
