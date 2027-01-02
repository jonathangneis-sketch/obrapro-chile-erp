"use client";

import { Save, Calculator, User, DollarSign, CalendarDays, TrendingDown, Loader2, Plus, Trash2, Building2, Satellite, ShieldAlert, Umbrella } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import {
  getTasaAFP,
  TASA_SALUD_LEGAL,
  TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL,
  TOPE_IMPONIBLE_UF,
  TOPE_IMPONIBLE_CESANTIA_UF,
  type TipoContratoCesantia,
  type TasaAFP,
} from "@/lib/domain/hr/previredIndicadores";
import { calcularLiquidacionCompleta, type ResultadoLiquidacionCompleta } from "@/lib/domain/hr/liquidacionEngine";
import {
  parametrosLiquidacionTrabajador,
  avisosParametrosLegales,
  avisoAsignacionFamiliar,
  resolverIMMPeriodo,
  type DatosContratoParaLiquidacion,
  type ParametrosEmpleador,
} from "@/lib/domain/hr/parametrosLiquidacion";
import type { ItemLiquidacion, TipoItemLiquidacion } from "@/lib/domain/hr/itemsLiquidacion";
import { ID_ITEM_ASIGNACION_FAMILIAR, resolverTablaAF } from "@/lib/domain/hr/asignacionFamiliar";
import type { EstadoLiquidacion } from "@/lib/domain/hr/remuneracionesTypes";
import type { ResumenPeriodoAsistencia } from "@/lib/domain/hr/conciliacionJornada";
import { rrhhApplicationService } from "@/lib/services/rrhhApplicationService";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import {
  indicadoresEconomicosService,
  esIndicadorDeRespaldo,
} from "@/lib/services/indicadoresEconomicosService";
import { parametrosLegalesService } from "@/lib/services/parametrosLegalesService";
import { conTasaVigente, type ParametrosLiquidacionVivos } from "@/lib/domain/hr/parametrosPrevired";
import { AvisoIndicadoresRespaldo } from "@/components/rrhh/AvisoIndicadoresRespaldo";
import { AvisosLegales } from "@/components/rrhh/AvisosLegales";
import { resumenAusenciasPeriodo, describirAusenciasPeriodo, type AusenciaRRHH } from "@/lib/domain/hr/ausencias";
import { ausenciasApplicationService } from "@/lib/services/ausenciasApplicationService";
import { diasFeriadoEnPeriodo, type SolicitudFeriado } from "@/lib/domain/hr/vacacionesPeriodo";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { toast } from "sonner";
import TratosPeriodoPanel from "./TratosPeriodoPanel";

const fmt = formatCLP;

/** Tope en UF con coma decimal chilena ("135,2"), tomado de las constantes y no escrito a mano. */
const fmtTopeUF = (n: number) => n.toLocaleString("es-CL", { maximumFractionDigits: 2 });

let contadorItemId = 0;
/** Id local para una fila de ítem — solo necesita ser único dentro del formulario, no persistente. */
function nuevoItemId(prefijo: string): string {
  contadorItemId += 1;
  return `${prefijo}-${Date.now()}-${contadorItemId}`;
}

export interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  sueldoBase: number;
  afp: string;
  isapre: string;
  tipoContrato: TipoContratoCesantia;
  /** Obra/proyecto actual del trabajador (Trabajador.proyectoId) — se snapshotea en la liquidación al emitir. */
  proyectoId?: string;
  /** La ficha tiene un correo REAL (personal/empresa) al que enviar la liquidación. */
  tieneCorreoReal?: boolean;
  /** `Trabajador.estado === "activo"`. El cierre masivo solo liquida activos. */
  activo?: boolean;
  /** Fecha de ingreso `YYYY-MM-DD`: el cierre masivo no liquida a quien ingresa después del período. */
  fechaIngresoISO?: string;
  /** Fecha de término `YYYY-MM-DD`, si la ficha la tiene: el período se paga solo hasta ese día. */
  fechaTerminoISO?: string;
  /** `Trabajador.valorPlanSalud`: plan Isapre pactado en UF. */
  valorPlanSaludUF?: number;
  /** Datos del contrato vigente que afectan la liquidación (jornada pactada, colación, movilización). */
  contrato?: DatosContratoParaLiquidacion;
  /** `Trabajador.asignacionFamiliar`: tramo y cargas de la ficha (los mismos que se declaran en Previred). */
  asignacionFamiliar?: { tramo?: string | null; numeroCargas?: number | null } | null;
}

export interface LiquidacionFormState {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  afp: string;
  isapre: string;
  tipoContrato: TipoContratoCesantia;
  periodo: string;
  /** Obra/proyecto del trabajador al momento de emitir — snapshot, ver `LiquidacionSueldo.proyectoId`. */
  proyectoId?: string;
  diasTrabajados: number;
  diasSinCotizar: number;
  montoRebajado: boolean;
  sueldoBase: number;
  /** Horas extraordinarias TRABAJADAS (no un monto) — el motor aplica la fórmula legal (Art. 32 CT). */
  horasExtra: number;
  /** Ítems configurables — ver `itemsLiquidacion.ts`. Reemplazan los campos fijos `asignacionMovilidad`/`viaticos`/`descOtros`. */
  itemsHaberesImponibles: ItemLiquidacion[];
  /** Registros de producción (tratos) que entraron a esta liquidación; al guardar se marcan como liquidados. */
  registrosProduccionIds?: string[];
  itemsHaberesNoImponibles: ItemLiquidacion[];
  itemsDescuentosAdicionales: ItemLiquidacion[];
  /** Tasa adicional diferenciada de mutualidad (DS 67) — solo afecta el costo empleador, nunca el descuento del trabajador. */
  tasaMutualAdicional: number;
  afiliadaCCAF: boolean;
  tasaCCAF: number;
  estado: EstadoLiquidacion;
  /**
   * Días de feriado legal (Art. 71 CT) del trabajador en el período.
   * Se carga automáticamente desde la colección `vacaciones` al seleccionar
   * un trabajador, pero puede ajustarse manualmente. 0 si no hubo vacaciones.
   */
  diasVacacionesPeriodo: number;
  /** Licencia médica del período (días ya descontados de `diasTrabajados`). Se carga de `rrhh_ausencias`. */
  diasLicencia?: number;
  /** Permiso sin goce del período (días ya descontados de `diasTrabajados`). */
  diasPermisoSinGoce?: number;
  /** Permisos legales pagados del período (informativo). */
  diasPermisoPagado?: number;
  /** Plan Isapre pactado (UF). Vacío o 0 → 7% legal. Se carga desde la ficha del trabajador. */
  planIsapreUF?: number;
  /** Jornada semanal con que se valoriza la hora extra (pactada, con tope legal del período). */
  jornadaSemanalHoras?: number;
}

/** Filas de haberes no imponibles con las que parte un formulario nuevo — nombres reconocidos por `camposLegacyDesdeItems` para compatibilidad con lectores antiguos. */
export function itemsNoImponiblesPorDefecto(): ItemLiquidacion[] {
  return [
    { id: nuevoItemId("mov"), concepto: "Asignación de Movilización", tipo: "haber_no_imponible", monto: 0 },
    { id: nuevoItemId("via"), concepto: "Viáticos", tipo: "haber_no_imponible", monto: 0 },
  ];
}

export type CalcLiquidacion = ResultadoLiquidacionCompleta;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (form: LiquidacionFormState, calc: CalcLiquidacion, tasaAFPInfo: TasaAFP | null, tasaCesantiaTrabajador: number) => Promise<void>;
  trabajadores: TrabajadorOption[];
  valorUF: number | null;
  initialForm: LiquidacionFormState;
  saving: boolean;
  /** Requerida para "Calcular desde asistencia real" (consulta `resumen_jornada` por org). Sin ella el botón queda deshabilitado. */
  organizationId?: string | null;
  /** Mutualidad y CCAF de la empresa (perfil de empresa). Sin él se usan los referenciales. */
  empleador?: ParametrosEmpleador;
}

const ES_ITEM_DE_CONTRATO = (id: string) =>
  id.startsWith("col-contrato") || id.startsWith("mov-contrato") || id.startsWith(ID_ITEM_ASIGNACION_FAMILIAR);

/**
 * Lo que el formulario toma de la ficha, el contrato y la empresa al elegir
 * trabajador o cambiar de período. Conserva los ítems que el usuario agregó a
 * mano y solo reemplaza los que vienen del contrato.
 */
function camposDerivados(
  p: LiquidacionFormState,
  t: TrabajadorOption,
  empleador: ParametrosEmpleador | undefined,
  ausencias?: readonly AusenciaRRHH[] | null,
): Partial<LiquidacionFormState> {
  const params = parametrosLiquidacionTrabajador({
    ausencias: ausencias ? resumenAusenciasPeriodo(ausencias, t.id, p.periodo) : undefined,
    periodo: p.periodo,
    trabajador: {
      prevision: t.isapre,
      valorPlanSalud: t.valorPlanSaludUF,
      fechaIngresoISO: t.fechaIngresoISO,
      fechaTerminoISO: t.fechaTerminoISO,
      asignacionFamiliar: t.asignacionFamiliar,
    },
    contrato: t.contrato,
    empleador: empleador ?? {
      tasaMutualAdicional: p.tasaMutualAdicional,
      tasaMutualConocida: false,
      afiliadaCCAF: p.afiliadaCCAF,
    },
  });
  const tieneItemsContrato = params.itemsHaberesNoImponiblesContrato.some((it) => !it.id.startsWith(ID_ITEM_ASIGNACION_FAMILIAR));
  const conservados = p.itemsHaberesNoImponibles.filter(
    (it) =>
      !ES_ITEM_DE_CONTRATO(it.id) &&
      // La fila vacía de movilización por defecto sobra si el contrato ya la trae.
      !(tieneItemsContrato && it.monto === 0 && /movilizaci/i.test(it.concepto)),
  );
  return {
    diasTrabajados: Math.max(1, params.diasTrabajados),
    diasLicencia: params.ausencias.diasLicencia,
    diasPermisoSinGoce: params.ausencias.diasSinGoce,
    diasPermisoPagado: params.ausencias.diasPermisoPagado,
    planIsapreUF: params.planIsapreUF,
    jornadaSemanalHoras: params.jornadaSemanalHoras,
    itemsHaberesNoImponibles: [...params.itemsHaberesNoImponiblesContrato, ...conservados],
    ...(empleador
      ? { tasaMutualAdicional: empleador.tasaMutualAdicional, afiliadaCCAF: empleador.afiliadaCCAF }
      : {}),
  };
}

interface EstadoAsistenciaPeriodo {
  loading: boolean;
  error: string | null;
  resultado: (ResumenPeriodoAsistencia & { periodo: string }) | null;
}

const ASISTENCIA_PERIODO_INICIAL: EstadoAsistenciaPeriodo = {
  loading: false,
  error: null,
  resultado: null,
};

/** Fila editable de un ítem de haber/descuento — concepto + monto + eliminar. Componente compartido por las 3 secciones de ítems. */
function FilaItem({ item, onChange, onRemove, colorAcento }: {
  item: ItemLiquidacion;
  onChange: (next: ItemLiquidacion) => void;
  onRemove: () => void;
  colorAcento: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <input aria-label="Concepto (ej: Bono término de obra)"
        type="text"
        value={item.concepto}
        onChange={(e) => onChange({ ...item, concepto: e.target.value })}
        placeholder="Concepto (ej: Bono término de obra)"
        className="flex-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-medium outline-none focus:border-[var(--status-info)]"
      />
      <input aria-label="Monto del concepto"
        type="number"
        min={0}
        value={item.monto}
        onChange={(e) => onChange({ ...item, monto: Number(e.target.value) })}
        className="w-36 bg-[var(--bg-base)] border rounded-lg px-4 py-2 text-cuerpo font-bold outline-none foco-visible text-right"
        style={{ borderColor: colorAcento }}
      />
      <B2BButton
        type="button"
        variant="ghost"
        tamano="sm"
        onClick={onRemove}
        className="p-2 text-[var(--text-muted)] hover:text-[var(--status-error)] hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded-lg transition-colors shrink-0 h-auto min-h-0"
        title="Quitar ítem"
      >
        <Trash2 size={14} />
      </B2BButton>
    </div>
  );
}

/** Lista editable de ítems de un mismo tipo tributario, con botón para agregar filas. El tipo tributario lo fija `onAdd` (bindeado por el padre). */
function ListaItems({ items, onAdd, onChange, onRemove, colorAcento, etiquetaBoton }: {
  items: ItemLiquidacion[];
  onAdd: () => void;
  onChange: (idx: number, next: ItemLiquidacion) => void;
  onRemove: (idx: number) => void;
  colorAcento: string;
  etiquetaBoton: string;
}) {
  return (
    <div className="space-y-2">
      {items.map((item, idx) => (
        <FilaItem key={item.id} item={item} onChange={(n) => onChange(idx, n)} onRemove={() => onRemove(idx)} colorAcento={colorAcento} />
      ))}
      <B2BButton
        type="button"
        variant="ghost"
        tamano="sm"
        onClick={onAdd}
        className="flex items-center gap-2 text-caption font-bold hover:underline p-0 h-auto min-h-0"
        style={{ color: colorAcento }}
      >
        <Plus size={14} /> {etiquetaBoton}
      </B2BButton>
    </div>
  );
}

export default function LiquidacionFormModal({ isOpen, onClose, onSave, trabajadores, valorUF, initialForm, saving, organizationId, empleador }: Props) {
  const [form, setForm] = useState<LiquidacionFormState>({ ...initialForm, diasTrabajados: 30, diasSinCotizar: 0, montoRebajado: false });
  const [asistenciaPeriodo, setAsistenciaPeriodo] = useState<EstadoAsistenciaPeriodo>(ASISTENCIA_PERIODO_INICIAL);
  // UF/UTM del PERÍODO seleccionado (form.periodo), no de hoy — auditoría
  // 2026-09-16: emitir o recalcular la liquidación de un mes pasado usaba la
  // UF del día en que se apretaba el botón, no la del período, y la UTM del
  // impuesto único nunca se pasaba (siempre caía al fallback fijo del motor).
  const [indicadorPeriodo, setIndicadorPeriodo] = useState<{ uf: number; utm: number } | null>(null);
  // Renta mínima, topes y tasas AFP leídos de Previred por el cron; `null` = se usan los del código.
  const [parametrosVivos, setParametrosVivos] = useState<ParametrosLiquidacionVivos | null>(null);
  /** true si la UF/UTM del período vinieron del respaldo local y no del cron diario. */
  const [indicadoresEnRespaldo, setIndicadoresEnRespaldo] = useState(false);
  const [indicadorDesactualizadoDesde, setIndicadorDesactualizadoDesde] = useState<string | null>(null);
  /** Vacaciones del trabajador en el período, cargadas desde Firestore al seleccionar trabajador+período. */
  const [loadingVacaciones, setLoadingVacaciones] = useState(false);
  const vacacionesClaveRef = useRef("");
  /** Licencias y permisos de la organización (`rrhh_ausencias`), leídos al abrir. null = aún no cargan. */
  const [ausencias, setAusencias] = useState<AusenciaRRHH[] | null>(null);


  useEffect(() => {
    if (!isOpen || !organizationId) return;
    let cancelado = false;
    ausenciasApplicationService
      .listar(organizationId)
      .then((lista) => {
        if (cancelado) return;
        setAusencias(lista);
        // Recalcula los días del trabajador ya elegido con las ausencias recién leídas.
        setForm((p) => {
          const t = trabajadores.find((x) => x.id === p.trabajadorId);
          return t ? { ...p, ...camposDerivados(p, t, empleador, lista) } : p;
        });
      })
      .catch((err) => {
        console.error("[LiquidacionFormModal] Error cargando licencias y permisos:", err);
        if (!cancelado) toast.warning("No se pudieron leer las licencias y permisos: revisa los días a mano.");
      });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, organizationId]);

  useEffect(() => {
    if (!isOpen || !form.periodo) return;
    let cancelado = false;
    indicadoresEconomicosService.getDelPeriodoOFallback(form.periodo).then((ind) => {
      if (cancelado) return;
      setIndicadorPeriodo({ uf: ind.uf, utm: ind.utm });
      setIndicadoresEnRespaldo(esIndicadorDeRespaldo(ind.fuente));
      setIndicadorDesactualizadoDesde(ind.desactualizado ? ind.fechaDato : null);
    });
    parametrosLegalesService.getParaLiquidacion(form.periodo).then((p) => {
      if (!cancelado) setParametrosVivos(p);
    });
    return () => {
      cancelado = true;
    };
  }, [isOpen, form.periodo]);
  useEffect(() => {
    if (isOpen) {
      const base: LiquidacionFormState = { ...initialForm, diasTrabajados: 30, diasSinCotizar: 0, montoRebajado: false, diasVacacionesPeriodo: initialForm.diasVacacionesPeriodo ?? 0 };
      const preseleccionado = trabajadores.find((x) => x.id === initialForm.trabajadorId);
      setForm(preseleccionado ? { ...base, ...camposDerivados(base, preseleccionado, empleador, ausencias) } : base);
      // Cada apertura del modal parte sin sugerencia cargada: evita mostrar
      // el resultado de un trabajador/periodo distinto al recién seleccionado.
      setAsistenciaPeriodo(ASISTENCIA_PERIODO_INICIAL);
    }
    // `trabajadores` y `empleador` se leen solo al abrir: recargarlos no debe
    // pisar lo que el usuario ya editó con el modal abierto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialForm]);

  /**
   * Busca en la colección `vacaciones` las solicitudes aprobadas del trabajador
   * y calcula cuántos días caen DENTRO del período (ver `diasFeriadoEnPeriodo`).
   * Si el trabajador/período cambia mientras la consulta vuela, descarta la
   * respuesta vieja para no pisar el valor del par vigente.
   */
  const cargarVacacionesPeriodo = async (trabajadorId: string, periodo: string, orgId: string) => {
    if (!trabajadorId || !periodo || !orgId) return;
    const clave = `${trabajadorId}|${periodo}`;
    vacacionesClaveRef.current = clave;
    setLoadingVacaciones(true);
    try {
      const todas = await rrhhDocumentosApplicationService.listVacaciones<SolicitudFeriado>(orgId);
      if (vacacionesClaveRef.current !== clave) return;
      setForm((p) => ({ ...p, diasVacacionesPeriodo: diasFeriadoEnPeriodo(todas, trabajadorId, periodo) }));
    } catch (err) {
      console.error('[LiquidacionFormModal] Error cargando vacaciones:', err);
      if (vacacionesClaveRef.current === clave) {
        toast.warning("No se pudieron cargar las vacaciones del período: ingresa los días a mano si corresponde.");
      }
    } finally {
      if (vacacionesClaveRef.current === clave) setLoadingVacaciones(false);
    }
  };

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const t = trabajadores.find((x) => x.id === e.target.value);
    if (t) {
      setForm((p) => {
        const next = { ...p, trabajadorId: t.id, trabajadorNombre: t.nombre, rut: t.rut, sueldoBase: t.sueldoBase, afp: t.afp, isapre: t.isapre, tipoContrato: t.tipoContrato, proyectoId: t.proyectoId };
        return { ...next, ...camposDerivados(next, t, empleador, ausencias) };
      });
      // Cargar vacaciones aprobadas del nuevo trabajador para el período actual
      if (organizationId) {
        void cargarVacacionesPeriodo(t.id, form.periodo, organizationId);
      }
    }
    // Cambiar de trabajador invalida cualquier sugerencia de asistencia ya cargada.
    setAsistenciaPeriodo(ASISTENCIA_PERIODO_INICIAL);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    if (type === "checkbox") {
      setForm((p) => ({ ...p, [name]: (e.target as HTMLInputElement).checked }));
      return;
    }
    const nums = ["sueldoBase", "horasExtra", "diasTrabajados", "diasSinCotizar", "tasaMutualAdicional", "tasaCCAF", "diasVacacionesPeriodo", "planIsapreUF"];
    setForm((p) => {
      const next = { ...p, [name]: nums.includes(name) ? Number(value) : value };
      // Otro período cambia los días remunerables (ingreso/término), la
      // jornada legal máxima (Ley 21.561) y la proporción de colación.
      if (name === "periodo") {
        const t = trabajadores.find((x) => x.id === p.trabajadorId);
        if (t) return { ...next, ...camposDerivados(next, t, empleador, ausencias) };
      }
      return next;
    });
    // Cambiar de periodo invalida la sugerencia: sería del mes equivocado.
    if (name === "periodo") {
      setAsistenciaPeriodo(ASISTENCIA_PERIODO_INICIAL);
      // Recargar vacaciones del mismo trabajador en el nuevo período
      if (form.trabajadorId && organizationId) {
        void cargarVacacionesPeriodo(form.trabajadorId, value, organizationId);
      }
    }
  };

  /**
   * Trae el resumen de asistencia REAL (marcaje GPS con hash-chain,
   * `resumen_jornada`) del trabajador/periodo seleccionados — gap
   * "asistencia → liquidación". SOLO consulta y muestra: no toca `form`
   * hasta que el usuario apriete "Usar estos valores" más abajo. Nunca
   * asume 0 horas extra en silencio: si no hay marcajes, se dice explícito.
   */
  const consultarAsistenciaReal = async () => {
    if (!organizationId || !form.trabajadorId || !form.periodo) return;
    setAsistenciaPeriodo({ loading: true, error: null, resultado: null });
    try {
      const resumen = await rrhhApplicationService.resumenAsistenciaParaLiquidacion(
        organizationId,
        form.trabajadorId,
        form.periodo,
      );
      setAsistenciaPeriodo({ loading: false, error: null, resultado: resumen });
    } catch (err) {
      console.error("[LiquidacionFormModal] Error consultando asistencia real:", err);
      setAsistenciaPeriodo({
        loading: false,
        error: "No se pudo consultar la asistencia real. Intenta de nuevo.",
        resultado: null,
      });
    }
  };

  /**
   * Aplica al formulario SOLO las horas extra aprobadas por RR.HH. Los días trabajados NO se tocan:
   * en un sueldo mensual se pagan también sábados, domingos, festivos y vacaciones, y los días
   * vigentes menos ausencias ya vienen calculados desde el contrato y las licencias. Si el marcaje
   * muestra ausencias, se avisa para que se descuenten a mano (antes la sugerencia pagaba 22/30).
   */
  const aplicarAsistenciaReal = () => {
    const r = asistenciaPeriodo.resultado;
    if (!r) return;
    setForm((p) => ({ ...p, horasExtra: r.horasExtrasTotales }));
  };

  const agregarItem = (grupo: "itemsHaberesImponibles" | "itemsHaberesNoImponibles" | "itemsDescuentosAdicionales", tipo: TipoItemLiquidacion) => {
    setForm((p) => ({ ...p, [grupo]: [...p[grupo], { id: nuevoItemId(tipo), concepto: "", tipo, monto: 0 }] }));
  };
  const cambiarItem = (grupo: "itemsHaberesImponibles" | "itemsHaberesNoImponibles" | "itemsDescuentosAdicionales", idx: number, next: ItemLiquidacion) => {
    setForm((p) => ({ ...p, [grupo]: p[grupo].map((it, i) => (i === idx ? next : it)) }));
  };
  const quitarItem = (grupo: "itemsHaberesImponibles" | "itemsHaberesNoImponibles" | "itemsDescuentosAdicionales", idx: number) => {
    setForm((p) => ({ ...p, [grupo]: p[grupo].filter((_, i) => i !== idx) }));
  };
  const registrarAnticipo = () => {
    const hoy = fechaISOChile().split("-").reverse().join("-");
    setForm((p) => ({
      ...p,
      itemsDescuentosAdicionales: [
        ...p.itemsDescuentosAdicionales,
        { id: nuevoItemId("anticipo"), concepto: `Anticipo del ${hoy}`, tipo: "descuento", monto: 0 },
      ],
    }));
  };

  const tasaAFPInfo = conTasaVigente(getTasaAFP(form.afp), parametrosVivos);
  const trabajadorSel = trabajadores.find((x) => x.id === form.trabajadorId);
  // Único valor de UF que se usa de acá para abajo (cálculo, aviso de "no
  // disponible" y el texto de la boleta) — así nunca queda una pantalla
  // mostrando un valor y el cálculo usando otro.
  const valorUFEfectivo = indicadorPeriodo?.uf || valorUF || 0;
  const calc = calcularLiquidacionCompleta({
    sueldoBase: form.sueldoBase,
    diasTrabajados: form.diasTrabajados,
    montosYaRebajados: form.montoRebajado,
    horasExtras: form.horasExtra,
    diasVacacionesPeriodo: form.diasVacacionesPeriodo,
    itemsHaberesImponibles: form.itemsHaberesImponibles,
    itemsHaberesNoImponibles: form.itemsHaberesNoImponibles,
    itemsDescuentosAdicionales: form.itemsDescuentosAdicionales,
    tasaAFP: tasaAFPInfo,
    tipoContrato: form.tipoContrato,
    // UF del período seleccionado si ya se cargó; si no, cae al valor "de
    // hoy" que trae el padre mientras carga — el modal bloquea el envío
    // antes si termina en 0 (ver el `disabled` del botón más abajo).
    valorUF: valorUFEfectivo,
    utmVigente: indicadorPeriodo?.utm,
    planIsapreUF: form.planIsapreUF,
    jornadaSemanalHoras: form.jornadaSemanalHoras,
    immMensual: parametrosVivos?.immMensual ?? resolverIMMPeriodo(form.periodo),
    topeImponibleUF: parametrosVivos?.topeImponibleUF,
    topeCesantiaUF: parametrosVivos?.topeCesantiaUF,
    periodo: form.periodo,
    // Regla de cesantía de 11 años: antigüedad desde la fecha de ingreso.
    fechaIngresoISO: trabajadorSel?.fechaIngresoISO,
    tasaMutualAdicional: form.tasaMutualAdicional,
    afiliadaCCAF: form.afiliadaCCAF,
    tasaCCAF: form.tasaCCAF,
  });
  // Misma tasa que usó el motor (0 % con 11 años o más de servicio).
  const tasaCesantiaTrabajador = calc.tasaCesantiaTrabajador;
  const avisosLegales = [
    ...avisosParametrosLegales({ periodo: form.periodo, vivos: parametrosVivos }),
    ...avisoAsignacionFamiliar({
      monto: form.itemsHaberesNoImponibles
        .filter((it) => it.id.startsWith(ID_ITEM_ASIGNACION_FAMILIAR))
        .reduce((acc, it) => acc + Math.max(0, it.monto || 0), 0),
      estado: resolverTablaAF(form.periodo).estado,
    }),
    ...calc.avisosLegales,
  ];

  const puedeGuardar = !saving && Boolean(valorUFEfectivo) && Boolean(form.trabajadorId) && Boolean(tasaAFPInfo) && Boolean(form.periodo);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Enter dentro de un campo envía el <form> sin pasar por el `disabled` del
    // botón: sin esta guarda se podía guardar dos veces o sin UF/AFP.
    if (!puedeGuardar) return;
    void onSave(form, calc, tasaAFPInfo, tasaCesantiaTrabajador);
  };

  return (
    <B2BModal
      abierto={isOpen}
      onCerrar={onClose}
      titulo="Nueva Liquidación (Art. 41-68 CT)"
      descripcion={`Topes imponibles: AFP ${fmtTopeUF(parametrosVivos?.topeImponibleUF ?? TOPE_IMPONIBLE_UF)} UF / Seguro de Cesantía ${fmtTopeUF(parametrosVivos?.topeCesantiaUF ?? TOPE_IMPONIBLE_CESANTIA_UF)} UF`}
      icono={Calculator}
      tamano="xl"
      claseCuerpo="bg-[var(--bg-base)]"
      pie={
        <>
          <B2BButton type="button" variant="outline" onClick={onClose} className="mr-auto">
            Cancelar
          </B2BButton>
          {!valorUFEfectivo && (
            <span className="text-caption font-semibold text-[var(--status-error)] mr-2 flex items-center gap-2">
              <ShieldAlert size={14} /> UF no disponible — recarga la página
            </span>
          )}
          <B2BButton type="submit" form="form-liquidacion" icon={Save} cargando={saving} disabled={!puedeGuardar}>
            {saving ? "Guardando…" : "Guardar Liquidación"}
          </B2BButton>
        </>
      }
    >
      <form id="form-liquidacion" onSubmit={handleSubmit}>
        <div className="max-w-4xl mx-auto space-y-12 w-full">

        {(indicadoresEnRespaldo || indicadorDesactualizadoDesde) && (
          <AvisoIndicadoresRespaldo
            periodo={form.periodo}
            desactualizadoDesde={indicadoresEnRespaldo ? null : indicadorDesactualizadoDesde}
          />
        )}
        <AvisosLegales avisos={avisosLegales} />

        {/* 1. TRABAJADOR Y PERIODO */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
            <User size={16} className="text-[var(--status-info)]" />
            <h3 className="text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">1. Trabajador y Periodo</h3>
          </div>
          <B2BPanel relleno="normal" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label htmlFor="liquidacion-form-modal-seleccionar-trabajador" className="block text-caption font-semibold text-[var(--text-muted)] uppercase">Seleccionar Trabajador</label>
                <select id="liquidacion-form-modal-seleccionar-trabajador" name="trabajadorId" value={form.trabajadorId} onChange={handleTrabajadorSelect} required className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-medium focus:border-[var(--status-info)] outline-none">
                  <option value="">— Buscar Trabajador —</option>
                  {trabajadores.map((t) => <option key={t.id} value={t.id}>{t.nombre} ({t.rut})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="liquidacion-form-modal-mes-ano" className="block text-caption font-semibold text-[var(--text-muted)] uppercase">Mes / Año</label>
                  <input id="liquidacion-form-modal-mes-ano" type="month" name="periodo" value={form.periodo} onChange={handleChange} required className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo outline-none focus:border-[var(--status-info)]" />
                </div>
                <div className="space-y-2">
                  <label className="block text-caption font-semibold text-[var(--text-muted)] uppercase">Estado</label>
                  <div
                    className="w-full bg-[var(--bg-elevated)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-medium text-[var(--text-secondary)]"
                    title="Se guarda como borrador. Emitir y marcar como pagada se hace desde la tabla de liquidaciones, para que el PDF oficial y su hash queden archivados."
                  >
                    Borrador
                  </div>
                </div>
              </div>
            </div>

            {form.trabajadorId && (
              <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-lg p-4 grid grid-cols-2 md:grid-cols-4 gap-4 wrap-anywhere animate-in fade-in">
                <div><label className="text-caption uppercase font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)]">Contrato</label><div className="text-cuerpo font-bold">{form.tipoContrato.replace("_", " ")}</div></div>
                <div><label className="text-caption uppercase font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)]">AFP</label><div className="text-cuerpo font-bold">{form.afp || "No def"}</div></div>
                <div><label className="text-caption uppercase font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)]">Salud</label><div className="text-cuerpo font-bold">{form.isapre || "No def"}{form.planIsapreUF ? ` · plan ${form.planIsapreUF.toLocaleString("es-CL")} UF` : ""}</div></div>
                <div><label className="text-caption uppercase font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)]">Cesantía (Trabajador)</label><div className="text-cuerpo font-bold">{(tasaCesantiaTrabajador * 100).toFixed(1)}%</div></div>
                <div><label className="text-caption uppercase font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)]">Jornada</label><div className="text-cuerpo font-bold">{form.jornadaSemanalHoras ? `${form.jornadaSemanalHoras} h/semana` : "Exenta (Art. 22)"}</div></div>
                {form.isapre?.toLowerCase() === "isapre" && (
                  <div className="col-span-2 md:col-span-3">
                    <label htmlFor="planIsapreUF" className="text-caption uppercase font-bold text-[color-mix(in_srgb,var(--status-info)_70%,transparent)]">Plan Isapre pactado (UF)</label>
                    <input
                      id="planIsapreUF" type="number" name="planIsapreUF" min={0} step={0.01}
                      value={form.planIsapreUF ?? ""}
                      onChange={handleChange}
                      placeholder="Sin plan informado: se descuenta el 7%"
                      className="mt-2 w-full max-w-xs bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-bold outline-none focus:border-[var(--status-info)]"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-2 border-t border-[var(--border-subtle)]">
              <div className="space-y-2">
                <label htmlFor="liquidacion-form-modal-dias-trabajados" className="block text-caption font-semibold text-[var(--text-muted)] uppercase flex items-center gap-2"><CalendarDays size={14}/> Días Trabajados</label>
                <input id="liquidacion-form-modal-dias-trabajados" type="number" name="diasTrabajados" min={1} max={30} value={form.diasTrabajados} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-bold outline-none focus:border-[var(--status-info)]" />
              </div>
              <div className="space-y-2">
                <label htmlFor="liquidacion-form-modal-dias-sin-cotizar" className="block text-caption font-semibold text-[var(--text-muted)] uppercase text-[var(--status-error)]">Días sin cotizar</label>
                <input id="liquidacion-form-modal-dias-sin-cotizar" type="number" name="diasSinCotizar" min={0} max={30} value={form.diasSinCotizar} onChange={handleChange} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-bold outline-none focus:border-[var(--status-error)] text-[var(--status-error)]" />
              </div>
              <div className="space-y-2">
                <label className="block text-caption font-semibold text-[var(--text-muted)] uppercase flex items-center gap-2">
                  {loadingVacaciones ? <Loader2 size={13} className="animate-spin text-[var(--status-success)]" /> : <Umbrella size={13} className="text-[var(--status-success)]" />}
                  Días Vacaciones <span className="text-caption normal-case font-normal text-[var(--text-muted)]">(Art. 71 CT)</span>
                </label>
                <input
                  type="number"
                  name="diasVacacionesPeriodo"
                  min={0}
                  max={30}
                  value={form.diasVacacionesPeriodo}
                  onChange={handleChange}
                  title="Días de feriado legal aprobados en este período. Se carga automáticamente desde las vacaciones aprobadas. Art. 71 CT: goce de remuneración íntegra."
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-bold outline-none focus:border-[var(--status-success)] text-[var(--status-success)]"
                />
                {form.diasVacacionesPeriodo > 0 && (
                  <p className="text-caption text-[var(--status-success)] font-semibold">Informativo: el feriado se paga como sueldo normal (Art. 71 CT), ya incluido en los días trabajados. No suma un haber aparte.</p>
                )}
              </div>
              <div className="flex items-center">
                <label className="flex items-center gap-2 cursor-pointer text-cuerpo font-semibold text-[var(--text-primary)] mt-6">
                  <input type="checkbox" name="montoRebajado" checked={form.montoRebajado} onChange={handleChange} className="w-4 h-4 rounded text-[var(--status-info)] focus:ring-[var(--status-info)]" />
                  Montos brutos ya rebajados
                </label>
              </div>
            </div>
            {form.trabajadorId &&
              ((form.diasLicencia ?? 0) > 0 || (form.diasPermisoSinGoce ?? 0) > 0 || (form.diasPermisoPagado ?? 0) > 0) && (
                <div className="border border-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] p-4 text-caption text-[var(--text-primary)]">
                  <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--status-info)]">Licencias y permisos del mes</p>
                  <ul className="mt-2 space-y-2">
                    {describirAusenciasPeriodo({
                      diasLicencia: form.diasLicencia ?? 0,
                      diasSinGoce: form.diasPermisoSinGoce ?? 0,
                      diasPermisoPagado: form.diasPermisoPagado ?? 0,
                      diasNoRemunerados: 0,
                      tramos: [],
                    }).map((linea) => (
                      <li key={linea}>{linea}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-caption text-[var(--text-secondary)]">
                    Los días trabajados ya los descuentan. Se registran en Recursos humanos → Licencias y permisos.
                  </p>
                </div>
              )}
            {form.diasSinCotizar > 0 && (
              <div className="text-caption font-bold text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_25%,transparent)] rounded-md p-2">
                Alerta legal: Los {form.diasSinCotizar} días sin cotizar obligan al ajuste de los topes imponibles.
              </div>
            )}


            {form.trabajadorId && form.periodo && organizationId && (
              <TratosPeriodoPanel
                organizationId={organizationId}
                trabajadorId={form.trabajadorId}
                trabajadorNombre={form.trabajadorNombre}
                periodo={form.periodo}
                sueldoBase={form.sueldoBase}
                itemsActuales={form.itemsHaberesImponibles}
                diasNoTrabajados={(form.diasLicencia ?? 0) + (form.diasPermisoSinGoce ?? 0)}
                onAplicar={(items, ids) =>
                  setForm((p) => ({ ...p, itemsHaberesImponibles: items, registrosProduccionIds: ids }))
                }
              />
            )}

            {form.trabajadorId && form.periodo && (
              <div className="pt-4 border-t border-[var(--border-subtle)] space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-caption font-bold text-[var(--text-secondary)]">
                    <Satellite size={14} className="text-[var(--primary)]" />
                    Asistencia real (marcaje GPS con respaldo legal)
                  </div>
                  <B2BButton
                    type="button"
                    variant="ghost"
                    tamano="sm"
                    onClick={consultarAsistenciaReal}
                    disabled={asistenciaPeriodo.loading || !organizationId}
                    title={organizationId ? "Trae el resumen del periodo desde los marcajes GPS (resumen_jornada)" : "Sesión sin organización resuelta"}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-caption font-bold bg-[var(--primary)]/10 text-[var(--primary)] hover:bg-[var(--primary)]/20 transition-colors disabled:opacity-50 h-auto min-h-0"
                  >
                    {asistenciaPeriodo.loading ? <Loader2 size={13} className="animate-spin" /> : <Satellite size={13} />}
                    Calcular desde asistencia real
                  </B2BButton>
                </div>

                {asistenciaPeriodo.error && (
                  <p className="text-caption font-semibold text-[var(--status-error)]">{asistenciaPeriodo.error}</p>
                )}

                {asistenciaPeriodo.resultado && (
                  asistenciaPeriodo.resultado.diasConMarcaje === 0 ? (
                    <div className="flex items-start gap-2 text-caption font-semibold text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_25%,transparent)] rounded-md p-2">
                      <ShieldAlert size={14} className="shrink-0 mt-2" />
                      <span>
                        Sin marcajes registrados para {form.trabajadorNombre || "este trabajador"} en {form.periodo}.
                        No se modificó ningún valor — los días trabajados y horas extra siguen siendo los que ingreses a mano.
                      </span>
                    </div>
                  ) : (
                    <div className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg p-4 space-y-2">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-caption">
                        <div>
                          <span className="block text-[var(--text-muted)] font-bold uppercase text-caption">Días con marcaje</span>
                          <span className="font-mono font-bold">{asistenciaPeriodo.resultado.diasConMarcaje}</span>
                        </div>
                        <div>
                          <span className="block text-[var(--text-muted)] font-bold uppercase text-caption">Días con jornada marcada (referencia)</span>
                          <span className="font-mono font-bold">{asistenciaPeriodo.resultado.diasTrabajadosSugeridos}</span>
                        </div>
                        <div>
                          <span className="block text-[var(--text-muted)] font-bold uppercase text-caption">Horas extra aprobadas</span>
                          <span className="font-mono font-bold text-[var(--primary)]">{asistenciaPeriodo.resultado.horasExtrasTotales} h</span>
                        </div>
                        <div>
                          <span className="block text-[var(--text-muted)] font-bold uppercase text-caption">Días con anomalías</span>
                          <span className={`font-mono font-bold ${asistenciaPeriodo.resultado.diasConAnomalias > 0 ? "text-[var(--status-error)]" : ""}`}>
                            {asistenciaPeriodo.resultado.diasConAnomalias}
                          </span>
                        </div>
                      </div>
                      {asistenciaPeriodo.resultado.horasExtrasPendientes > 0 && (
                        <p className="text-caption font-bold text-[var(--status-warning)] flex items-start gap-2">
                          <ShieldAlert size={12} className="shrink-0 mt-2" />
                          Hay {asistenciaPeriodo.resultado.horasExtrasPendientes} h extra marcadas que RR.HH. aún no aprueba: no se incluyen. Apruébalas en Conciliación y vuelve a consultar.
                        </p>
                      )}
                      {asistenciaPeriodo.resultado.diasAusentes > 0 && (
                        <p className="text-caption font-bold text-[var(--status-warning)] flex items-start gap-2">
                          <ShieldAlert size={12} className="shrink-0 mt-2" />
                          El marcaje registra {asistenciaPeriodo.resultado.diasAusentes} día(s) ausente(s). Los días trabajados no se modifican solos: descuéntalos a mano si corresponde.
                        </p>
                      )}
                      {asistenciaPeriodo.resultado.fechasConAnomaliaBloqueante.length > 0 && (
                        <p className="text-caption font-bold text-[var(--status-error)] flex items-start gap-2">
                          <ShieldAlert size={12} className="shrink-0 mt-2" />
                          Marcajes fuera de geocerca en: {asistenciaPeriodo.resultado.fechasConAnomaliaBloqueante.join(", ")} — revisa antes de aplicar.
                        </p>
                      )}
                      <B2BButton
                        type="button"
                        variant="ghost"
                        tamano="sm"
                        onClick={aplicarAsistenciaReal}
                        className="text-caption font-bold text-[var(--status-success)] hover:underline p-0 h-auto min-h-0"
                      >
                        Usar las horas extra aprobadas ({asistenciaPeriodo.resultado.horasExtrasTotales} h) en el formulario
                      </B2BButton>
                    </div>
                  )
                )}
              </div>
            )}
          </B2BPanel>
        </section>

        {/* 2. HABERES */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
            <DollarSign size={16} className="text-[var(--status-success)]" />
            <h3 className="text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">2. Haberes y Asignaciones</h3>
          </div>

          <B2BPanel relleno="normal" className="space-y-6">
            <div>
              <h4 className="text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wide mb-4">Haberes Imponibles</h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <label htmlFor="liquidacion-form-modal-sueldo-base-mensual" className="text-caption font-bold text-[var(--text-muted)]">Sueldo Base Mensual</label>
                  <input id="liquidacion-form-modal-sueldo-base-mensual" type="number" name="sueldoBase" value={form.sueldoBase} onChange={handleChange} min={0} required className="w-full bg-[var(--bg-base)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] rounded-lg px-4 py-2 text-cuerpo font-bold outline-none focus:border-[var(--status-success)]" />
                  {calc.proporcion < 1 && <span className="text-caption text-[var(--status-success)] font-bold block mt-2">Se pagará: {fmt(calc.sueldoBaseEfectivo)}</span>}
                </div>
                <div className="space-y-2">
                  <label htmlFor="liquidacion-form-modal-horas-extras-trabajadas" className="text-caption font-bold text-[var(--text-muted)]">Horas Extras Trabajadas</label>
                  <input id="liquidacion-form-modal-horas-extras-trabajadas" type="number" name="horasExtra" value={form.horasExtra} onChange={handleChange} min={0} step={0.5} className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-medium outline-none focus:border-[var(--status-info)]" />
                  {calc.horasExtra.horasExtras > 0 && (
                    <span className={`text-caption font-bold block mt-2 ${calc.horasExtra.excedeTopeLegal ? "text-[var(--status-error)]" : "text-[var(--text-secondary)]"}`}>
                      {fmt(calc.horasExtra.valorHoraExtra)}/hr → {fmt(calc.horasExtra.monto)}
                      {calc.horasExtra.excedeTopeLegal && ` · excede tope legal (${calc.horasExtra.topeHorasPeriodo}h, Art. 31 CT)`}
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-caption font-bold text-[var(--text-muted)]">Gratificación Legal (Art 50) [Auto]</label>
                  <div className="w-full bg-[var(--bg-base)]/50 border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo font-bold text-[var(--text-primary)] cursor-not-allowed">
                    {fmt(calc.gratificacionLegal)}
                  </div>
                  <span className="text-caption text-[var(--text-muted)] block mt-2">25% tope: 4.75 IMM / 12</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <h4 className="text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wide mb-4">Otros Haberes Imponibles (bonos, tratos, etc.)</h4>
              <ListaItems
                items={form.itemsHaberesImponibles}
                onAdd={() => agregarItem("itemsHaberesImponibles", "haber_imponible")}
                onChange={(idx, n) => cambiarItem("itemsHaberesImponibles", idx, n)}
                onRemove={(idx) => quitarItem("itemsHaberesImponibles", idx)}
                colorAcento="var(--status-success)"
                etiquetaBoton="Agregar haber imponible"
              />
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <h4 className="text-caption font-bold text-[var(--text-secondary)] uppercase tracking-wide mb-4">Haberes No Imponibles (N.I)</h4>
              <ListaItems
                items={form.itemsHaberesNoImponibles}
                onAdd={() => agregarItem("itemsHaberesNoImponibles", "haber_no_imponible")}
                onChange={(idx, n) => cambiarItem("itemsHaberesNoImponibles", idx, n)}
                onRemove={(idx) => quitarItem("itemsHaberesNoImponibles", idx)}
                colorAcento="var(--status-info)"
                etiquetaBoton="Agregar haber no imponible"
              />
            </div>
          </B2BPanel>
        </section>

        {/* 3. DESCUENTOS Y TOPES */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
            <TrendingDown size={16} className="text-[var(--status-error)]" />
            <h3 className="text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">3. Descuentos</h3>
          </div>
          <B2BPanel relleno="normal" className="space-y-4">
            <div className="grid grid-cols-1 gap-2">
              <div className="flex items-center justify-between gap-4 p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                <div>
                  <div className="text-cuerpo font-bold text-[var(--text-primary)]">AFP {tasaAFPInfo ? `${tasaAFPInfo.nombre} ${(tasaAFPInfo.tasaTotal * 100).toFixed(2)}%` : '(No definida)'}</div>
                  <div className="text-caption text-[var(--text-muted)]">Base: {fmt(calc.baseCotizableAFP)} (Tope {fmtTopeUF(TOPE_IMPONIBLE_UF)} UF)</div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-cuerpo font-mono font-bold text-[var(--status-error)]">-{fmt(calc.descuentoAFP.monto)}</div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                <div>
                  <div className="text-cuerpo font-bold text-[var(--text-primary)]">Salud {(TASA_SALUD_LEGAL * 100).toFixed(0)}%</div>
                  <div className="text-caption text-[var(--text-muted)]">Base: {fmt(calc.baseCotizableAFP)} (Tope {fmtTopeUF(TOPE_IMPONIBLE_UF)} UF)</div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-cuerpo font-mono font-bold text-[var(--status-error)]">-{fmt(calc.descuentoSalud.monto)}</div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)]/50">
                <div>
                  <div className="text-cuerpo font-bold text-[var(--text-primary)]">Seg. Cesantía AFC Trabajador {(tasaCesantiaTrabajador * 100).toFixed(1)}%</div>
                  <div className="text-caption text-[var(--text-muted)]">Base: {fmt(calc.baseCotizableAFC)} (Tope {fmtTopeUF(TOPE_IMPONIBLE_CESANTIA_UF)} UF)</div>
                </div>
                <div className="shrink-0 whitespace-nowrap text-cuerpo font-mono font-bold text-[var(--status-error)]">-{fmt(calc.descuentoSeguroCesantia)}</div>
              </div>

              <div className="flex items-center justify-between gap-4 p-4 rounded-lg border border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_5%,transparent)]">
                <div>
                  <div className="text-cuerpo font-bold text-[var(--status-error)]">Impuesto Único (2da Cat.)</div>
                  <div className="text-caption text-[var(--text-muted)]">Base Trib: {fmt(calc.baseTributable)} (Tabla SII del período)</div>
                </div>
                <div className="text-cuerpo font-mono font-black text-[var(--status-error)]">-{fmt(calc.impuestoUnico)}</div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <label className="text-caption font-bold text-[var(--text-muted)] block mb-2">Descuentos adicionales (préstamos, anticipos, judiciales…)</label>
              <ListaItems
                items={form.itemsDescuentosAdicionales}
                onAdd={() => agregarItem("itemsDescuentosAdicionales", "descuento")}
                onChange={(idx, n) => cambiarItem("itemsDescuentosAdicionales", idx, n)}
                onRemove={(idx) => quitarItem("itemsDescuentosAdicionales", idx)}
                colorAcento="var(--status-error)"
                etiquetaBoton="Agregar descuento"
              />
              <B2BButton
                type="button"
                variant="ghost"
                tamano="sm"
                onClick={registrarAnticipo}
                className="mt-2 flex items-center gap-2 text-caption font-bold text-[var(--status-warning)] hover:underline p-0 h-auto min-h-0"
              >
                <Plus size={14} /> Registrar anticipo de hoy
              </B2BButton>
            </div>
          </B2BPanel>
        </section>

        {/* 4. COSTO EMPLEADOR */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
            <Building2 size={16} className="text-[var(--text-muted)]" />
            <h3 className="text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">4. Costo Empleador (no afecta el líquido del trabajador)</h3>
          </div>
          <B2BPanel relleno="normal" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="liquidacion-form-modal-tasa-adicional-mutual-ds-67" className="text-caption font-bold text-[var(--text-muted)]">Tasa adicional Mutual (DS 67, %)</label>
                <input id="liquidacion-form-modal-tasa-adicional-mutual-ds-67"
                  type="number" name="tasaMutualAdicional" min={0} max={3.4} step={0.01}
                  value={Number((form.tasaMutualAdicional * 100).toFixed(2))}
                  onChange={(e) => setForm((p) => ({ ...p, tasaMutualAdicional: Number(e.target.value) / 100 }))}
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-medium outline-none focus:border-[var(--status-info)]"
                />
                <span className="text-caption text-[var(--text-muted)] block">
                  {empleador?.tasaMutualConocida
                    ? "Tasa informada en el perfil de la empresa."
                    : `Referencial construcción: ${(TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL * 100).toFixed(1)}% — registra la tasa real de tu mutualidad en Empresa › Perfil.`}
                </span>
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-cuerpo font-semibold text-[var(--text-primary)]">
                  <input type="checkbox" name="afiliadaCCAF" checked={form.afiliadaCCAF} onChange={handleChange} className="w-4 h-4 rounded text-[var(--status-info)] focus:ring-[var(--status-info)]" />
                  Empresa afiliada a Caja de Compensación
                </label>
                {form.afiliadaCCAF && (
                  <>
                    <span className="text-caption text-[var(--text-muted)] block">
                      Sin costo legal para la empresa: el 4,2% que recibe la Caja sale del 7% de salud de los trabajadores Fonasa.
                    </span>
                    <label htmlFor="liquidacion-form-modal-convenio-pagado-por-la-empresa-opcional" className="text-caption font-bold text-[var(--text-muted)] block">Convenio pagado por la empresa (opcional, %)</label>
                    <input id="liquidacion-form-modal-convenio-pagado-por-la-empresa-opcional"
                      type="number" name="tasaCCAF" min={0} step={0.01}
                      value={Number((form.tasaCCAF * 100).toFixed(2))}
                      onChange={(e) => setForm((p) => ({ ...p, tasaCCAF: Number(e.target.value) / 100 }))}
                      placeholder="0"
                      className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-4 py-2 text-cuerpo font-medium outline-none focus:border-[var(--status-info)]"
                    />
                  </>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-4 pt-4 border-t border-[var(--border-subtle)] text-center">
              <div><div className="text-caption uppercase font-bold text-[var(--text-muted)]">SIS</div><div className="text-cuerpo font-mono font-bold">{fmt(calc.costoEmpleador.sis)}</div></div>
              <div><div className="text-caption uppercase font-bold text-[var(--text-muted)]">Mutual ({(calc.costoEmpleador.tasaMutualTotal * 100).toFixed(2)}%)</div><div className="text-cuerpo font-mono font-bold">{fmt(calc.costoEmpleador.mutual)}</div></div>
              <div><div className="text-caption uppercase font-bold text-[var(--text-muted)]">AFC Empleador</div><div className="text-cuerpo font-mono font-bold">{fmt(calc.costoEmpleador.afcEmpleador)}</div></div>
              <div><div className="text-caption uppercase font-bold text-[var(--text-muted)]">CCAF</div><div className="text-cuerpo font-mono font-bold">{fmt(calc.costoEmpleador.ccaf)}</div></div>
              <div title="Cotización de cargo del empleador de la reforma previsional: capitalización individual, rentabilidad protegida y seguro social."><div className="text-caption uppercase font-bold text-[var(--text-muted)]">Reforma Ley 21.735 ({(calc.costoEmpleador.reformaPrevisional.tasaTotal * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 })}%)</div><div className="text-cuerpo font-mono font-bold">{fmt(calc.costoEmpleador.reformaPrevisional.total)}</div></div>
              <div><div className="text-caption uppercase font-bold text-[var(--primary)]">Costo Total</div><div className="text-cuerpo font-mono font-black text-[var(--primary)]">{fmt(calc.costoEmpleador.costoTotalEmpleador)}</div></div>
            </div>
          </B2BPanel>
        </section>

        {/* 5. RESUMEN FINAL */}
        <section className="bg-[var(--primary)]/5 border border-[var(--primary)]/20 rounded-2xl p-6 shadow-inner">
          <h3 className="text-caption font-extrabold uppercase tracking-[0.1em] text-[var(--primary)] mb-6 flex items-center gap-2">
            <Calculator size={14} /> 5. Resumen Automático de Cálculo
          </h3>

          <div className="space-y-2 max-w-2xl">
            <div className="flex justify-between items-center text-cuerpo"><span className="text-[var(--text-secondary)]">Total Imponible</span><span className="font-mono">{fmt(calc.totalImponible)}</span></div>
            <div className="flex justify-between items-center text-cuerpo border-b border-[var(--primary)]/10 pb-2"><span className="text-[var(--text-secondary)]">Total Haberes N.I</span><span className="font-mono">{fmt(calc.totalNoImponible)}</span></div>
            <div className="flex justify-between items-center text-cuerpo font-bold pt-1"><span className="text-[var(--text-primary)]">Total haberes</span><span className="font-mono">{fmt(calc.totalHaberes)}</span></div>

            <div className="flex justify-between items-center text-cuerpo mt-4 text-[color-mix(in_srgb,var(--status-error)_80%,transparent)]"><span className="">AFP, Salud y AFC</span><span className="font-mono">-{fmt(calc.descuentoAFP.monto + calc.descuentoSalud.monto + calc.descuentoSeguroCesantia)}</span></div>
            <div className="flex justify-between items-center text-cuerpo text-[color-mix(in_srgb,var(--status-error)_80%,transparent)]"><span className="">Impuesto Único</span><span className="font-mono">-{fmt(calc.impuestoUnico)}</span></div>
            {calc.totalDescuentosAdicionales > 0 && <div className="flex justify-between items-center text-cuerpo text-[color-mix(in_srgb,var(--status-error)_80%,transparent)]"><span className="">Descuentos Adicionales</span><span className="font-mono">-{fmt(calc.totalDescuentosAdicionales)}</span></div>}
            <div className="flex justify-between items-center text-cuerpo font-bold pt-2 border-t border-[var(--primary)]/10 text-[var(--status-error)]"><span className="">Total descuentos</span><span className="font-mono">-{fmt(calc.totalDescuentos)}</span></div>
          </div>

          <div className="mt-8 pt-6 border-t-2 border-[var(--primary)]/20 flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-4">
            <div>
              <span className="text-titulo md:text-titulo font-black tracking-tight text-[var(--text-primary)]">Líquido a pagar</span>
              {valorUFEfectivo > 0 && <p className="text-caption font-bold text-[var(--text-muted)] mt-2">UF del período {form.periodo || "actual"}: {fmt(valorUFEfectivo)}</p>}
            </div>
            <span className="text-titulo sm:text-titulo font-black font-sora text-[var(--status-success)] tracking-tight tabular-nums break-all">{fmt(calc.alcanceLiquido)}</span>
          </div>
        </section>

        </div>
      </form>
    </B2BModal>
  );
}
