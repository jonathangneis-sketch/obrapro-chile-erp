"use client";

/**
 * Tratos y Producción — trabajo a trato (destajo), Art. 42 a) / 44 CT.
 *
 * ── Qué cambió (2026-08-15) ────────────────────────────────────────────────
 * Esta pantalla era un CRUD de 3 campos: se digitaba a mano un porcentaje de
 * "avance físico" y el sistema NUNCA calculaba cuánto se había ganado. Un
 * porcentaje digitado no es un cálculo, y sin vínculo a una partida del
 * presupuesto el trato no se podía cruzar con el avance real de la obra ni
 * imputar como costo. Es decir: el diferenciador declarado del producto no
 * calculaba nada.
 *
 * Ahora:
 *   1. El trato se vincula OBLIGATORIAMENTE a una partida del Presupuesto
 *      Maestro (`proyectos/{id}/presupuesto_partidas`) — el mismo hogar que
 *      leen Gantt, EDP, BIM 5D y la imputación de asistencia.
 *   2. El dato que se digita en terreno es la CANTIDAD EJECUTADA (m2, ml, un…),
 *      no un porcentaje. El avance y el monto ganado se DERIVAN de ella en
 *      `calcularProduccionTrato` (función pura con tests en
 *      `src/lib/domain/hr/tratoProduccion.ts`), no en este componente.
 *
 * ── Lo que todavía NO existe (y por eso se declara en pantalla) ────────────
 * No hay puente automático entre el monto ganado de un trato y la liquidación
 * de sueldo, ni imputación automática al costo de la partida. Automatizar la
 * imputación aquí produciría DOBLE CONTEO con el costo que ya imputa la
 * asistencia diaria (`HRRepository` → `calcularDeltaImputacion`), porque el
 * mismo trabajador se registra por ambos caminos. Mientras no se decida cuál
 * de los dos es la fuente de verdad del costo de mano de obra, la pantalla lo
 * dice explícitamente en vez de aparentar integración.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import ProduccionTrabajadoresPanel from "@/components/rrhh/ProduccionTrabajadoresPanel";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { projectApplicationService } from "@/lib/services/projectApplicationService";
import { SubcontratoRepository } from "@/lib/repositories/SubcontratoRepo";
import { presupuestoMaestroService, type Partida } from "@/lib/services/presupuestoMaestroService";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOLocal } from "@/lib/utils/fechaChile";
import {
  calcularProduccionTrato,
  estadoSegunAvance,
  tratoEsCalculable,
} from "@/lib/domain/hr/tratoProduccion";
import type { Subcontrato } from "@/types/subcontratos";
import {
  Pickaxe,
  Search,
  Plus,
  X,
  Loader2,
  ShieldCheck,
  Clock,
  Info,
  TrendingUp,
} from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";

interface ErrorBoundaryProps { children: React.ReactNode; }
interface ErrorBoundaryState { hasError: boolean; error: Error | null; }

class LocalErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] text-[var(--status-error)] rounded-md border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)]">
          <h2 className="font-bold text-titulo">Error en el módulo</h2>
          <p className="text-cuerpo">{mensajeErrorUsuario(this.state.error, "Esta sección tuvo un problema al mostrarse. Recarga la página para reintentar.")}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

type EstadoTrato = "En Ejecución" | "Finalizado" | "Suspendido";

const ESTADOS_TRATO = {
  enEjecucion: "En Ejecución",
  finalizado: "Finalizado",
  suspendido: "Suspendido",
} as const;

interface Trato {
  id: string;
  organizationId: string;
  proyectoId: string;
  proyectoNombre: string;
  subcontratoId?: string;
  contratista: string;
  especialidad: string;
  /** Partida del Presupuesto Maestro contra la que se ejecuta el trato. */
  partidaId?: string;
  partidaCodigo?: string;
  partidaDescripcion?: string;
  /** Unidad de la partida (m2, ml, un…). El trato se mide en ella, no en %. */
  unidad?: string;
  cantidadPactada?: number;
  precioUnitarioPactado?: number;
  /** Dato primario de terreno. Avance y monto ganado se derivan de este. */
  cantidadEjecutada?: number;
  montoGanado?: number;
  /**
   * Legado: monto digitado a mano por los tratos creados antes de la
   * vinculación a partida (ago-2026). Se conserva solo para no perder el dato
   * histórico; los tratos nuevos derivan el monto de precio × cantidad.
   */
  montoAsignado?: number;
  avanceFisico: number;
  estado: EstadoTrato;
  fechaInicio: string;
  observaciones: string;
}

const fmt = formatCLP;

const fmtCant = (n: number) =>
  new Intl.NumberFormat("es-CL", { maximumFractionDigits: 2 }).format(n);

const hoy = () => fechaISOLocal();

/**
 * Monto de referencia de un trato: el pactado si es calculable, y si no el
 * legado digitado a mano. Nunca inventa un número cuando no hay base.
 */
function montoPactadoDe(t: Trato): number {
  if (tratoEsCalculable(t)) {
    return calcularProduccionTrato({
      precioUnitarioPactado: t.precioUnitarioPactado ?? 0,
      cantidadPactada: t.cantidadPactada ?? 0,
      cantidadEjecutada: t.cantidadEjecutada ?? 0,
    }).montoPactado;
  }
  return t.montoAsignado ?? 0;
}

function TratosModule() {
  const { sesion, loading: authLoading, isAnonymous } = useAuth();
  const organizationId = sesion?.organizationId;

  const [items, setItems] = useState<Trato[]>([]);
  const [proyectos, setProyectos] = useState<{ id: string; nombre: string }[]>([]);
  const [subcontratos, setSubcontratos] = useState<Subcontrato[]>([]);
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [cargandoPartidas, setCargandoPartidas] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [guardandoAvance, setGuardandoAvance] = useState<string | null>(null);

  const formInicial: Partial<Trato> = {
    proyectoId: "",
    subcontratoId: "",
    contratista: "",
    especialidad: "",
    partidaId: "",
    cantidadPactada: undefined,
    precioUnitarioPactado: undefined,
    cantidadEjecutada: 0,
    avanceFisico: 0,
    estado: "En Ejecución",
    fechaInicio: hoy(),
    observaciones: "",
  };
  const [form, setForm] = useState<Partial<Trato>>(formInicial);
  /** Descarta respuestas de partidas de un proyecto que ya no es el elegido. */
  const proyectoPartidasRef = useRef("");

  const cargar = async () => {
    if (authLoading || !organizationId || isAnonymous) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [tratos, proys, subs] = await Promise.all([
        rrhhDocumentosApplicationService.listTratos<Trato>(organizationId),
        projectApplicationService.listByOrganization(organizationId),
        new SubcontratoRepository().listByOrganizationFlat(organizationId),
      ]);
      setItems(tratos);
      setProyectos(proys.map((p) => ({ id: p.id, nombre: p.nombre })));
      setSubcontratos(subs);
    } catch (error) {
      console.error("Error cargando tratos:", error);
      toast.error("No se pudieron cargar los tratos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organizationId]);

  /**
   * Las partidas se cargan por proyecto y bajo demanda: son el catálogo del
   * Presupuesto Maestro de ESE proyecto, no de la organización.
   */
  const seleccionarProyecto = async (proyectoId: string) => {
    const p = proyectos.find((x) => x.id === proyectoId);
    setForm((f) => ({
      ...f,
      proyectoId,
      proyectoNombre: p?.nombre ?? "",
      // Cambiar de proyecto invalida la partida elegida: pertenecía al anterior.
      partidaId: "",
      partidaCodigo: "",
      partidaDescripcion: "",
      unidad: "",
      cantidadPactada: undefined,
      precioUnitarioPactado: undefined,
    }));
    setPartidas([]);
    proyectoPartidasRef.current = proyectoId;
    if (!proyectoId) return;
    setCargandoPartidas(true);
    try {
      const lista = await presupuestoMaestroService.listPartidas(proyectoId);
      if (proyectoPartidasRef.current !== proyectoId) return;
      setPartidas(
        [...lista].sort((a, b) => (a.codigo ?? "").localeCompare(b.codigo ?? "", "es", { numeric: true })),
      );
    } catch (error) {
      console.error("Error cargando partidas:", error);
      if (proyectoPartidasRef.current === proyectoId) {
        toast.error("No se pudieron cargar las partidas del proyecto.");
      }
    } finally {
      if (proyectoPartidasRef.current === proyectoId) setCargandoPartidas(false);
    }
  };

  /**
   * Al elegir la partida se PRE-CARGAN precio y cantidad desde el presupuesto,
   * pero quedan editables: un trato puede pactarse por una fracción de la
   * partida o a un precio negociado distinto del presupuestado.
   */
  const seleccionarPartida = (partidaId: string) => {
    const p = partidas.find((x) => x.id === partidaId);
    setForm((f) => ({
      ...f,
      partidaId,
      partidaCodigo: p?.codigo ?? "",
      partidaDescripcion: p?.descripcion ?? "",
      // `presupuesto_partidas` guarda la unidad como texto ("m2", "ml"…).
      unidad: typeof p?.unidad === "string" ? p.unidad : "",
      cantidadPactada: p?.cantidad ?? f.cantidadPactada,
      precioUnitarioPactado: p?.precioUnitario ?? f.precioUnitarioPactado,
    }));
  };

  const previewForm = calcularProduccionTrato({
    precioUnitarioPactado: form.precioUnitarioPactado ?? 0,
    cantidadPactada: form.cantidadPactada ?? 0,
    cantidadEjecutada: form.cantidadEjecutada ?? 0,
  });

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authLoading || !organizationId || isAnonymous) return;
    if (!form.proyectoId || !form.contratista) {
      toast.error("Completa proyecto y contratista antes de guardar.");
      return;
    }
    if (!form.partidaId) {
      toast.error(
        "Vincula el trato a una partida del presupuesto: sin ella no se puede calcular el monto ganado.",
      );
      return;
    }
    if (!tratoEsCalculable(form)) {
      toast.error("El precio unitario y la cantidad pactada deben ser mayores a cero.");
      return;
    }
    setSaving(true);
    try {
      const produccion = calcularProduccionTrato({
        precioUnitarioPactado: form.precioUnitarioPactado ?? 0,
        cantidadPactada: form.cantidadPactada ?? 0,
        cantidadEjecutada: form.cantidadEjecutada ?? 0,
      });
      await rrhhDocumentosApplicationService.crearTrato(organizationId, {
        ...form,
        avanceFisico: produccion.avanceFisico,
        montoGanado: produccion.montoGanado,
        estado: estadoSegunAvance(
          form.estado ?? "En Ejecución",
          produccion.avanceFisico,
          ESTADOS_TRATO,
        ),
      });
      toast.success("Trato registrado.");
      setShowForm(false);
      setForm(formInicial);
      setPartidas([]);
      proyectoPartidasRef.current = "";
      cargar();
    } catch (error) {
      console.error("Error guardando trato:", error);
      toast.error("No se pudo guardar el trato.");
    } finally {
      setSaving(false);
    }
  };

  /**
   * Registra producción: se digita CANTIDAD ejecutada; avance y monto ganado
   * son derivados por el dominio y se persisten juntos para que Firestore y la
   * pantalla nunca queden contando cosas distintas.
   */
  const registrarProduccion = async (t: Trato, cantidadEjecutada: number) => {
    const produccion = calcularProduccionTrato({
      precioUnitarioPactado: t.precioUnitarioPactado ?? 0,
      cantidadPactada: t.cantidadPactada ?? 0,
      cantidadEjecutada,
    });
    const estado = estadoSegunAvance(t.estado, produccion.avanceFisico, ESTADOS_TRATO);
    setGuardandoAvance(t.id);
    try {
      await rrhhDocumentosApplicationService.actualizarTrato(t.id, {
        cantidadEjecutada: produccion.cantidadPagable + produccion.cantidadExcedente,
        avanceFisico: produccion.avanceFisico,
        montoGanado: produccion.montoGanado,
        estado,
      });
      setItems((prev) =>
        prev.map((x) =>
          x.id === t.id
            ? {
                ...x,
                cantidadEjecutada:
                  produccion.cantidadPagable + produccion.cantidadExcedente,
                avanceFisico: produccion.avanceFisico,
                montoGanado: produccion.montoGanado,
                estado,
              }
            : x,
        ),
      );
      if (produccion.cantidadExcedente > 0) {
        toast.warning(
          `Ejecutado ${fmtCant(produccion.cantidadExcedente)} ${t.unidad ?? ""} por sobre lo pactado: el excedente requiere anexo para pagarse.`,
        );
      }
    } catch (error) {
      console.error("Error registrando producción:", error);
      toast.error("No se pudo registrar la producción.");
    } finally {
      setGuardandoAvance(null);
    }
  };

  const filtered = items.filter((t) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      t.contratista?.toLowerCase().includes(q) ||
      t.especialidad?.toLowerCase().includes(q) ||
      t.proyectoNombre?.toLowerCase().includes(q) ||
      t.partidaCodigo?.toLowerCase().includes(q) ||
      t.partidaDescripcion?.toLowerCase().includes(q)
    );
  });

  const kpis = useMemo(() => {
    const enEjecucion = items.filter((t) => t.estado === "En Ejecución");
    const montoEjecucion = enEjecucion.reduce((sum, t) => sum + montoPactadoDe(t), 0);
    // El ganado se suma sobre TODOS los tratos (incluidos los finalizados):
    // es producción real del periodo, no cartera abierta.
    const montoGanado = items.reduce((sum, t) => sum + (t.montoGanado ?? 0), 0);
    const sinF30 = enEjecucion.filter((t) => {
      const sub = subcontratos.find((s) => s.id === t.subcontratoId);
      return sub && sub.tieneF30_1AlDia === false;
    }).length;
    return { activos: enEjecucion.length, montoEjecucion, montoGanado, sinF30 };
  }, [items, subcontratos]);

  const sinPartidas = !cargandoPartidas && !!form.proyectoId && partidas.length === 0;

  return (
    <div className="space-y-8 text-[var(--text-primary)] animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid grid-cols-1 @xl:grid-cols-2 @7xl:grid-cols-4 gap-6">
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <Pickaxe size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Tratos en Ejecución</p>
              <p className="text-titulo font-black tracking-tight mt-2">{loading ? "—" : kpis.activos}</p>
            </div>
          </div>
        </B2BPanel>
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] flex items-center justify-center">
              <ShieldCheck size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Monto Pactado</p>
              <p className="text-titulo font-black tracking-tight mt-2 tabular-nums truncate">{loading ? "—" : fmt(kpis.montoEjecucion)}</p>
            </div>
          </div>
        </B2BPanel>
        <B2BPanel relleno="amplio">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--status-info)] flex items-center justify-center">
              <TrendingUp size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">Monto Ganado</p>
              <p className="text-titulo font-black tracking-tight mt-2 tabular-nums truncate">{loading ? "—" : fmt(kpis.montoGanado)}</p>
            </div>
          </div>
        </B2BPanel>
        <div className="bg-[var(--bg-surface)] p-6 rounded-2xl border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] shadow-sm">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 shrink-0 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] flex items-center justify-center">
              <Clock size={24} aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-caption font-extrabold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--status-warning)_80%,transparent)]">Con F30-1 Pendiente</p>
              <p className="text-titulo font-black text-[var(--status-warning)] tracking-tight mt-2">{loading ? "—" : kpis.sinF30}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Declaración honesta del alcance: qué calcula y qué NO traspasa solo. */}
      <div className="flex gap-4 items-start bg-[var(--bg-surface)] border border-[var(--border-subtle)] border-l-[3px] border-l-[var(--primary)] rounded-xl px-4 py-4">
        <Info size={15} aria-hidden className="text-[var(--primary)] mt-2 shrink-0" />
        <p className="text-caption leading-relaxed text-[var(--text-secondary)]">
          El <strong className="text-[var(--text-primary)]">monto ganado</strong> se calcula como
          precio unitario pactado × cantidad ejecutada, contra la partida del Presupuesto Maestro.
          El pago a cada trabajador se registra abajo, en «Producción por trabajador»: lo validado
          pasa a su liquidación del mes. Este cuadro por contratista no imputa costo a la partida
          por sí solo, porque duplicaría el costo que ya imputa la asistencia diaria.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative w-full @md:w-96">
          <Search size={16} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input aria-label="Buscar por contratista, partida o proyecto…"
            type="text"
            placeholder="Buscar por contratista, partida o proyecto…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl pl-10 pr-4 py-2 text-caption font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)] transition-colors shadow-inner text-[var(--text-primary)]"
          />
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--status-warning)] text-[var(--bg-surface)] rounded-xl font-bold text-caption flex-shrink-0"
        >
          {showForm ? <X size={16} aria-hidden /> : <Plus size={16} aria-hidden />}
          {showForm ? "Cancelar" : "Nuevo Trato"}
        </button>
      </div>

      {showForm && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleGuardar}
          className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-6"
        >
          <div>
            <label htmlFor="tratos-proyecto" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Proyecto</label>
            <select id="tratos-proyecto"
              value={form.proyectoId}
              onChange={(e) => void seleccionarProyecto(e.target.value)}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
              required
            >
              <option value="">Selecciona un proyecto…</option>
              {proyectos.map((p) => (
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
          </div>

          <div className="@xl:col-span-2">
            <label htmlFor="tratos-partida-del-presupuesto" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Partida del presupuesto
            </label>
            <select id="tratos-partida-del-presupuesto"
              value={form.partidaId}
              onChange={(e) => seleccionarPartida(e.target.value)}
              disabled={!form.proyectoId || cargandoPartidas || sinPartidas}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)] disabled:opacity-50"
              required
            >
              <option value="">
                {cargandoPartidas
                  ? "Cargando partidas…"
                  : !form.proyectoId
                    ? "Selecciona primero un proyecto"
                    : "Selecciona la partida…"}
              </option>
              {partidas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} — {p.descripcion}
                </option>
              ))}
            </select>
            {sinPartidas && (
              <p className="mt-2 text-caption text-[var(--status-warning)]">
                Este proyecto no tiene partidas en el Presupuesto Maestro. Cárgalo primero
                (Proyectos → Presupuesto) para poder pactar tratos contra él.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="tratos-subcontratista-opcional" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Subcontratista (opcional)</label>
            <select id="tratos-subcontratista-opcional"
              value={form.subcontratoId}
              onChange={(e) => {
                const sub = subcontratos.find((x) => x.id === e.target.value);
                setForm((f) => ({
                  ...f,
                  subcontratoId: e.target.value,
                  contratista: sub ? sub.razonSocial : f.contratista,
                }));
              }}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
            >
              <option value="">Sin vincular (contratista manual)</option>
              {subcontratos.map((s) => (
                <option key={s.id} value={s.id}>{s.razonSocial}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tratos-contratista-cuadrilla" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Contratista / Cuadrilla</label>
            <input id="tratos-contratista-cuadrilla"
              type="text"
              value={form.contratista}
              onChange={(e) => setForm((f) => ({ ...f, contratista: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
              required
            />
          </div>
          <div>
            <label htmlFor="tratos-especialidad" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Especialidad</label>
            <input id="tratos-especialidad"
              type="text"
              placeholder="Ej. Obra Gruesa, Instalaciones Sanitarias…"
              value={form.especialidad}
              onChange={(e) => setForm((f) => ({ ...f, especialidad: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
            />
          </div>

          <div>
            <label htmlFor="tratos-cantidad-pactada" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Cantidad pactada {form.unidad ? `(${form.unidad})` : ""}
            </label>
            <input id="tratos-cantidad-pactada"
              type="number"
              min={0}
              step="any"
              value={form.cantidadPactada ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, cantidadPactada: Number(e.target.value) }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
              required
            />
          </div>
          <div>
            <label htmlFor="tratos-precio-unitario-pactado" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Precio unitario pactado
            </label>
            <input id="tratos-precio-unitario-pactado"
              type="number"
              min={0}
              step="any"
              value={form.precioUnitarioPactado ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, precioUnitarioPactado: Number(e.target.value) }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
              required
            />
          </div>
          <div>
            <label className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">
              Monto pactado (calculado)
            </label>
            <div className="w-full px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl text-caption font-mono font-bold text-[var(--text-primary)]">
              {fmt(previewForm.montoPactado)}
            </div>
          </div>

          <div>
            <label htmlFor="tratos-fecha-de-inicio" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fecha de Inicio</label>
            <input id="tratos-fecha-de-inicio"
              type="date"
              value={form.fechaInicio}
              onChange={(e) => setForm((f) => ({ ...f, fechaInicio: e.target.value }))}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
            />
          </div>
          <div className="@xl:col-span-2">
            <label htmlFor="tratos-observaciones" className="block mb-2 text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wider">Observaciones</label>
            <textarea id="tratos-observaciones"
              value={form.observaciones}
              onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))}
              rows={2}
              className="w-full px-4 py-2 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl text-caption text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)]"
            />
          </div>
          <div className="@xl:col-span-2 @4xl:col-span-3">
            <button
              type="submit"
              disabled={saving || sinPartidas}
              className="flex items-center justify-center gap-2 px-6 py-4 bg-[var(--status-warning)] text-[var(--bg-surface)] rounded-xl font-bold text-caption disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
              Guardar Trato
            </button>
          </div>
        </motion.form>
      )}

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden "
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <tr>
                {["Proyecto / Contratista", "Partida", "Pactado", "Ejecutado", "Monto Ganado", "Avance", "Estado"].map((h) => (
                  <th key={h} className="px-6 py-4 text-caption font-extrabold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-[var(--text-muted)]">
                    <Loader2 size={18} className="animate-spin inline-block mr-2" />
                    Cargando tratos...
                  </td>
                </tr>
              )}
              {!loading && filtered.map((t) => {
                const calculable = tratoEsCalculable(t);
                const produccion = calcularProduccionTrato({
                  precioUnitarioPactado: t.precioUnitarioPactado ?? 0,
                  cantidadPactada: t.cantidadPactada ?? 0,
                  cantidadEjecutada: t.cantidadEjecutada ?? 0,
                });
                return (
                  <tr key={t.id} className="border-b border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors">
                    <td className="px-6 py-4">
                      <p className="text-caption font-bold text-[var(--text-primary)]">{t.proyectoNombre}</p>
                      <p className="text-caption text-[var(--text-secondary)] mt-2">
                        {t.contratista}
                        {t.especialidad ? ` · ${t.especialidad}` : ""}
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      {t.partidaId ? (
                        <>
                          <p className="text-caption font-mono font-bold text-[var(--text-primary)]">{t.partidaCodigo}</p>
                          <p className="text-caption text-[var(--text-secondary)] max-w-[200px] truncate" title={t.partidaDescripcion}>
                            {t.partidaDescripcion}
                          </p>
                        </>
                      ) : (
                        <span
                          className="text-caption font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                          title="Trato registrado antes de la vinculación a partida (ago-2026): no tiene base de cálculo. Vuelve a registrarlo contra una partida para calcular el monto ganado."
                        >
                          Sin partida
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-caption font-bold text-[var(--text-primary)] font-mono">
                        {fmt(montoPactadoDe(t))}
                      </p>
                      {calculable && (
                        <p className="text-caption text-[var(--text-muted)] font-mono mt-2">
                          {fmtCant(t.cantidadPactada ?? 0)} {t.unidad} × {fmt(t.precioUnitarioPactado ?? 0)}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {calculable ? (
                        <div className="flex items-center gap-2">
                          <input aria-label="Cantidad ejecutada"
                            type="number"
                            min={0}
                            step="any"
                            defaultValue={t.cantidadEjecutada ?? 0}
                            disabled={guardandoAvance === t.id}
                            onBlur={(e) => {
                              const val = Math.max(0, Number(e.target.value));
                              if (!Number.isFinite(val)) {
                                e.target.value = String(t.cantidadEjecutada ?? 0);
                                return;
                              }
                              if (val !== (t.cantidadEjecutada ?? 0)) void registrarProduccion(t, val);
                            }}
                            className="w-24 px-2 py-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg text-caption font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--status-warning)] disabled:opacity-50"
                          />
                          <span className="text-caption text-[var(--text-muted)]">{t.unidad}</span>
                          {guardandoAvance === t.id && <Loader2 size={12} className="animate-spin text-[var(--text-muted)]" />}
                        </div>
                      ) : (
                        <span className="text-caption text-[var(--text-muted)]">—</span>
                      )}
                      {calculable && produccion.cantidadExcedente > 0 && (
                        <p className="text-caption text-[var(--status-warning)] mt-2 font-mono">
                          +{fmtCant(produccion.cantidadExcedente)} sobre lo pactado
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {calculable ? (
                        <>
                          <p className="text-caption font-bold text-[var(--status-success)] font-mono">{fmt(produccion.montoGanado)}</p>
                          <p className="text-caption text-[var(--text-muted)] font-mono mt-2">
                            saldo {fmt(produccion.saldoPorGanar)}
                          </p>
                        </>
                      ) : (
                        <span
                          className="text-caption text-[var(--text-muted)]"
                          title="Sin precio unitario ni cantidad pactada no hay monto ganado que calcular."
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="flex-1 h-2 bg-[var(--bg-elevated)] rounded-full overflow-hidden border border-[var(--border-subtle)] min-w-[70px]">
                          <div
                            className={`h-full rounded-full transition-[width] duration-1000 ${t.avanceFisico >= 100 ? "bg-[var(--status-success)]" : "bg-[var(--status-warning)]"}`}
                            style={{ width: `${Math.min(100, Math.max(0, t.avanceFisico ?? 0))}%` }}
                          />
                        </div>
                        <span className="text-caption font-mono text-[var(--text-secondary)]">
                          {fmtCant(t.avanceFisico ?? 0)}%
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 text-caption font-bold uppercase tracking-wider rounded-md border ${
                        t.estado === "Finalizado"
                          ? "bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)]"
                          : t.estado === "Suspendido"
                          ? "bg-[color-mix(in_srgb,var(--border-strong)_10%,transparent)] text-[var(--text-muted)] border-[color-mix(in_srgb,var(--border-strong)_20%,transparent)]"
                          : "bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] text-[var(--status-warning)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)]"
                      }`}>
                        {t.estado}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!loading && filtered.length === 0 && (
            <div className="p-8 text-center text-[var(--text-muted)] text-caption">
              {items.length === 0
                ? "No hay tratos registrados todavía."
                : "No se encontraron resultados con esos filtros."}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function Page() {
  return (
    <LocalErrorBoundary>
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Recursos humanos"
          titulo="Tratos y producción"
          descripcion="Trabajo a trato por partida (Art. 42 a) y 44 CT): cantidad ejecutada, monto ganado y saldo."
        />
        <TratosModule />
        <div className="mt-6">
          <ProduccionTrabajadoresPanel />
        </div>
      </div>
    </LocalErrorBoundary>
  );
}
