"use client";
import { create } from "zustand";
import { diasHastaFecha } from "@/lib/utils/fechaChile";
import type { CriterioPauta, RivalConocido, Requisito, RequisitoExperiencia, SupuestosFinanciamiento } from "@/lib/domain/licitaciones/estudio";

export type EtapaLicitacion =
  | "Prospectos"
  | "En Estudio Técnico"
  | "Aprobadas / Costeadas"
  | "Cargadas / Enviadas"
  | "Adjudicadas"
  | "Perdidas";

export interface CriterioEvaluacion {
  id: string;
  nombre: string;
  ponderacion: number; // 0-100
  formula: "precio_minimo" | "mayor_es_mejor" | "menor_es_mejor" | "manual";
  subcriterios?: { nombre: string; ponderacion: number }[];
}

export interface GarantiaLicitacion {
  tipo: "participacion" | "fiel_cumplimiento";
  porcentaje: number;
  monto: number;
  glosa: string;
  instrumento?: "boleta" | "poliza" | "deposito";
  banco?: string;
  numero?: string;
  vencimiento?: string;
  estado: "pendiente" | "emitida" | "presentada" | "liberada" | "ejecutada";
}

export interface TareaLicitacion {
  id: string;
  titulo: string;
  responsable?: string;
  area: "tecnica" | "economica" | "legal" | "administrativa";
  vencimiento?: string;
  completada: boolean;
  prioridad: "alta" | "media" | "baja";
  notas?: string;
}

export interface ForoPregunta {
  id: string;
  pregunta: string;
  respuesta?: string;
  fecha: string;
  fechaRespuesta?: string;
  vinculante: boolean;
  autor?: string;
  esPropia?: boolean;
}

export interface SimulacionPuntaje {
  precioSugerido: number;
  puntajeEconomico: number;
  puntajeTecnico: number;
  puntajeTotal: number;
  margenNeto: number;
  rangoGanadorMin?: number;
  rangoGanadorMax?: number;
  riesgoTemeraria: boolean;
  sensibilidad: { bajaPct: number; subeNota: number; perdeMonto: number }[];
}

export interface PagoTracking {
  facturaNumero?: string;
  fechaEmision?: string;
  fechaRecepcionConforme?: string;
  fechaLimitePago?: string; // +30 días corridos
  fechaPago?: string;
  monto: number;
  estado: "pendiente_factura" | "facturada" | "en_plazo" | "vencida" | "pagada";
  diasTranscurridos?: number;
  interesesCalculados?: number;
}

export interface OportunidadPAC {
  id: string;
  organismo: string;
  objeto: string;
  montoEstimado: number;
  modalidad: string;
  fechaEstimada: string;
  probabilidad: number; // 0-100 según historial de ejecución
  region: string;
}

export interface HistoricoAdjudicacion {
  anio: number;
  montoAdjudicado: number;
  proveedor: string;
  puntajePrecio?: number;
  puntajeTecnico?: number;
  puntajeTotal?: number;
}

/**
 * Ítem del checklist de admisibilidad generado por el análisis IA real de
 * las bases (ver licitacionBasesAiService). `cumple: null` significa que la
 * IA no pudo determinarlo con certeza desde el texto de las bases — se debe
 * verificar manualmente, NUNCA se asume que "no aplica".
 */
export interface HabilitanteIA {
  item: string;
  cumple: boolean | null;
  nota?: string;
}

/** Metadata de la última corrida de análisis IA sobre las bases de esta oportunidad. */
export interface AnalisisIAMeta {
  generadoEn: string; // ISO
  modelo: string;
  /** Hash del texto de bases analizado — permite detectar si hay que reanalizar. */
  hashTexto: string;
  generadoPorUid: string;
}

/**
 * Estudio de oferta de una licitación: todo lo que el equipo transcribe o
 * decide para postular. Es privado de la organización (se guarda en su
 * seguimiento, no en el documento público de la licitación).
 */
export interface EstudioOferta {
  /** Pauta de evaluación transcrita de las bases. */
  pauta: CriterioPauta[];
  /** Nuestros valores en los criterios que no son de precio (notas, plazo, etc.). */
  nuestrosValores: Record<string, number>;
  /** Costo propio neto, sin utilidad (CD + costos indirectos + GG + imprevistos), CLP. */
  costoPropio?: number;
  /** Margen mínimo aceptable sobre el precio, %. */
  margenMinimoPct?: number;
  /** Presupuesto oficial neto, si las bases lo declaran. */
  presupuestoOficial?: number;
  /** Precio máximo admisible según las bases. */
  precioTope?: number;
  /** Umbral de oferta anormalmente baja según las bases. */
  precioPisoAdmisible?: number;
  rivales: RivalConocido[];
  /** Supuestos de financiamiento (todo lo que no sea el costo propio, que sale de arriba). */
  financiamiento?: Partial<Omit<SupuestosFinanciamiento, "costoPropio">>;
  /** De dónde salió el costo propio cuando se trajo desde un presupuesto. */
  costoOrigen?: {
    proyectoId: string;
    costoDirecto: number;
    /** Porcentajes ingresados a mano (solo cuando `modo` es "manual" o falta, en lo guardado antes). */
    ggPct?: number;
    imprevistosPct?: number;
    partidas: number;
    calculadoEn: string;
    /** "configuracion": desde la configuración económica de la obra o de la empresa. */
    modo?: "configuracion" | "manual";
    /** Montos por componente (modo "configuracion"). */
    costosIndirectos?: number;
    gastosGenerales?: number;
    imprevistos?: number;
    /** Versión y ámbito de la configuración usada, y si era la semilla sin revisar. */
    configuracion?: { version: number; ambito: "global" | "proyecto"; esSemilla: boolean };
  };
  actualizadoEn?: string;
}

export interface Oportunidad {
  id: string;
  organismo: string;
  objeto: string;
  tipo: "L1" | "LE" | "LP" | "LR" | "LS" | "Compra Ágil" | "Convenio Marco";
  monto: number;
  region: string;
  fechaPublicacion?: string;
  fechaCierre: string;
  fechaApertura?: string;
  fechaAdjudicacion?: string;
  estadoMP: "Publicada" | "Cerrada" | "Adjudicada" | "Desierta";
  matchScore: number;
  etapaLocal: EtapaLicitacion;
  /** Proyecto creado al adjudicar (lo anota el servidor en el seguimiento privado de la organización). */
  proyectoRefId?: string;
  // Análisis IA — generado por licitacionBasesAiService a partir del PDF de
  // bases subido por cualquier organización que estudie esta licitación. Es
  // contenido objetivo derivado de un documento público (las bases son
  // iguales para todos los oferentes), por eso vive en el documento
  // compartido junto al resto de datos del catálogo público — a diferencia
  // de etapaLocal/tareas/notasInternas (ver PENDIENTE CONOCIDO en
  // src/app/actions/licitaciones.ts), esto no es dato privado de una org.
  basesExtraidas?: boolean;
  textoBases?: string;
  resumenIA?: string;
  redFlags?: string[];
  habilitantes?: HabilitanteIA[];
  analisisIA?: AnalisisIAMeta;
  baseTipoObligatoria?: boolean;
  // Criterios y simulación
  estudioOferta?: EstudioOferta;
  /** Requisitos de la postulación con estado, responsable y fecha (privado de la organización). */
  preparacion?: Requisito[];
  /** Lo que exigen las bases en experiencia, para cruzar con las obras de la empresa. */
  experiencia?: RequisitoExperiencia;
  criteriosEvaluacion?: CriterioEvaluacion[];
  simulacionPuntaje?: SimulacionPuntaje;
  historicoOrganismo?: HistoricoAdjudicacion[];
  // Garantías
  garantias?: GarantiaLicitacion[];
  // Tareas
  tareas?: TareaLicitacion[];
  // Foro
  foro?: ForoPregunta[];
  // Pago (post-adjudicación)
  pagos?: PagoTracking[];
  // Equipo
  responsableTecnico?: string;
  responsableEconomico?: string;
  responsableLegal?: string;
  // Notas
  notasInternas?: string;
}

interface LicitacionesState {
  oportunidades: Oportunidad[];
  oportunidadesPAC: OportunidadPAC[];
  filtros: {
    buscar: string;
    region: string;
    tipo: string;
    scoreMin: number;
    montoMin: number;
    montoMax: number;
    urgentesOnly: boolean;
  };
  setFiltros: (filtros: Partial<LicitacionesState["filtros"]>) => void;
  updateEtapa: (id: string, nuevaEtapa: EtapaLicitacion) => void;
  updateOportunidad: (id: string, patch: Partial<Oportunidad>) => void;
  addTarea: (id: string, tarea: TareaLicitacion) => void;
  toggleTarea: (opId: string, tareaId: string) => void;
  addForoPregunta: (id: string, pregunta: ForoPregunta) => void;
  updateGarantia: (id: string, garantia: GarantiaLicitacion) => void;
  updatePago: (id: string, pago: PagoTracking) => void;
  addOportunidad: (op: Oportunidad) => void;
  setOportunidades: (ops: Oportunidad[]) => void;
  setPAC: (pac: OportunidadPAC[]) => void;
}

// Función auxiliar para despachar el guardado a Firebase
async function syncSeguimiento(id: string, opActualizada: Oportunidad) {
  try {
    const { auth } = await import("@/lib/firebase");
    const currentUser = auth.currentUser;
    if (!currentUser) return; // No hay usuario autenticado

    const idToken = await currentUser.getIdToken();
    const { upsertSeguimiento } = await import("@/app/actions/licitacionesSeguimiento");
    const res = await upsertSeguimiento({
      idToken,
      licitacionId: id,
      datos: {
        etapaLocal: opActualizada.etapaLocal,
        tareas: opActualizada.tareas,
        foro: opActualizada.foro,
        garantias: opActualizada.garantias,
        pagos: opActualizada.pagos,
        notasInternas: opActualizada.notasInternas,
        estudioOferta: opActualizada.estudioOferta,
        preparacion: opActualizada.preparacion,
        experiencia: opActualizada.experiencia,
        responsableTecnico: opActualizada.responsableTecnico,
        responsableEconomico: opActualizada.responsableEconomico,
        responsableLegal: opActualizada.responsableLegal,
      }
    });
    if (!res.success) {
      console.error("Error sincronizando seguimiento privado:", res.error);
      const { toast } = await import("sonner");
      toast.error("No se pudo guardar el cambio en el servidor. Recarga para ver el estado real.");
    }
  } catch (error) {
    console.error("Error sincronizando seguimiento privado:", error);
    try {
      const { toast } = await import("sonner");
      toast.error("No se pudo guardar el cambio. Revisa tu conexión.");
    } catch {
      /* sin toast disponible */
    }
  }
}

export const useLicitacionesStore = create<LicitacionesState>((set, get) => ({
  oportunidades: [],
  oportunidadesPAC: [],
  filtros: {
    buscar: "",
    region: "todas",
    tipo: "todos",
    scoreMin: 0,
    montoMin: 0,
    montoMax: 0,
    urgentesOnly: false,
  },
  setFiltros: (nuevos) =>
    set((state) => ({ filtros: { ...state.filtros, ...nuevos } })),
  updateEtapa: (id, nuevaEtapa) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) =>
        op.id === id ? { ...op, etapaLocal: nuevaEtapa } : op
      ),
    }));
    const op = get().oportunidades.find((o) => o.id === id);
    if (op) syncSeguimiento(id, op);
  },
  updateOportunidad: (id, patch) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) =>
        op.id === id ? { ...op, ...patch } : op
      ),
    }));
    const op = get().oportunidades.find((o) => o.id === id);
    if (op) syncSeguimiento(id, op);
  },
  addTarea: (id, tarea) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) =>
        op.id === id
          ? { ...op, tareas: [...(op.tareas || []), tarea] }
          : op
      ),
    }));
    const op = get().oportunidades.find((o) => o.id === id);
    if (op) syncSeguimiento(id, op);
  },
  toggleTarea: (opId, tareaId) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) =>
        op.id === opId
          ? {
              ...op,
              tareas: (op.tareas || []).map((t) =>
                t.id === tareaId ? { ...t, completada: !t.completada } : t
              ),
            }
          : op
      ),
    }));
    const op = get().oportunidades.find((o) => o.id === opId);
    if (op) syncSeguimiento(opId, op);
  },
  addForoPregunta: (id, pregunta) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) =>
        op.id === id
          ? { ...op, foro: [...(op.foro || []), pregunta] }
          : op
      ),
    }));
    const op = get().oportunidades.find((o) => o.id === id);
    if (op) syncSeguimiento(id, op);
  },
  updateGarantia: (id, garantia) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) => {
        if (op.id !== id) return op;
        const existentes = op.garantias || [];
        const idx = existentes.findIndex((g) => g.tipo === garantia.tipo);
        const nuevas =
          idx >= 0
            ? existentes.map((g, i) => (i === idx ? garantia : g))
            : [...existentes, garantia];
        return { ...op, garantias: nuevas };
      }),
    }));
    const op = get().oportunidades.find((o) => o.id === id);
    if (op) syncSeguimiento(id, op);
  },
  updatePago: (id, pago) => {
    set((state) => ({
      oportunidades: state.oportunidades.map((op) => {
        if (op.id !== id) return op;
        const existentes = op.pagos || [];
        const idx = existentes.findIndex(
          (p) => p.facturaNumero === pago.facturaNumero
        );
        const nuevos =
          idx >= 0
            ? existentes.map((p, i) => (i === idx ? pago : p))
            : [...existentes, pago];
        return { ...op, pagos: nuevos };
      }),
    }));
    const op = get().oportunidades.find((o) => o.id === id);
    if (op) syncSeguimiento(id, op);
  },
  addOportunidad: (op) =>
    set((state) => ({ oportunidades: [...state.oportunidades, op] })),
  setOportunidades: (ops) => set({ oportunidades: ops }),
  setPAC: (pac) => set({ oportunidadesPAC: pac }),
}));

// ─── Utilidades de dominio ────────────────────────────────────────────────────

export function calcularGarantiaParticipacion(
  monto: number,
  porcentaje = 5
): number {
  return Math.round((monto * porcentaje) / 100);
}

export function calcularGarantiaFielCumplimiento(
  montoContrato: number,
  porcentaje = 10
): number {
  return Math.round((montoContrato * porcentaje) / 100);
}

export function simularPuntaje(
  criterios: CriterioEvaluacion[],
  ofertaEconomica: number,
  referenciaMasBarata: number,
  puntajesTecnicos: Record<string, number>
): SimulacionPuntaje {
  const criterioPrecio = criterios.find((c) => c.formula === "precio_minimo");
  const pondPrecio = criterioPrecio ? criterioPrecio.ponderacion / 100 : 0.5;

  const puntajeEconomico =
    referenciaMasBarata > 0
      ? Math.min(100, (referenciaMasBarata / ofertaEconomica) * 100)
      : 100;

  let puntajeTecnico = 0;
  criterios
    .filter((c) => c.formula !== "precio_minimo")
    .forEach((c) => {
      const pt = puntajesTecnicos[c.id] || 0;
      puntajeTecnico += pt * (c.ponderacion / 100);
    });

  const puntajeTotal =
    puntajeEconomico * pondPrecio + puntajeTecnico * (1 - pondPrecio);

  return {
    precioSugerido: ofertaEconomica,
    puntajeEconomico: Math.round(puntajeEconomico * 10) / 10,
    puntajeTecnico: Math.round(puntajeTecnico * 10) / 10,
    puntajeTotal: Math.round(puntajeTotal * 10) / 10,
    margenNeto: 0,
    riesgoTemeraria: referenciaMasBarata > 0 && ofertaEconomica < referenciaMasBarata * 0.85,
    sensibilidad: [],
  };
}

/**
 * Comisión fija por recuperación de pagos: 1 % del saldo insoluto (Ley 19.983,
 * art. 2 ter, agregado por la Ley 21.131, D.O. 16-01-2019;
 * https://registrodeacuerdos.economia.gob.cl/docs/LEY-21131_16-ENE-2019.pdf,
 * consulta 2026-12-30). Antes la carta de reclamo cobraba 1 UF por factura y
 * citaba «Ley 21.634, art. 27»; la ley fija un porcentaje del saldo, no 1 UF.
 */
export function comisionRecuperacionPago(saldoInsoluto: number, dias: number): number {
  return dias > 30 && saldoInsoluto > 0 ? Math.round(saldoInsoluto * 0.01) : 0;
}

/**
 * Días transcurridos desde la recepción conforme e interés moratorio estimado.
 *
 * Antes `intereses` = (días-30) * (tasa/30) * 100 + 38.000: no dependía del monto
 * de la factura y sumaba una UF fija, que luego la UI volvía a sumar como
 * comisión (doble conteo). Ahora el interés es simple sobre el monto:
 * monto * (tasa mensual / 30) * días de mora. La comisión se calcula aparte.
 */
export function calcularDiasPago(
  fechaRecepcionConforme: string,
  monto = 0,
): {
  dias: number;
  estado: "en_plazo" | "vencida" | "pagada";
  intereses: number;
} {
  const faltan = diasHastaFecha(fechaRecepcionConforme);
  const dias = faltan === null ? 0 : -faltan;
  // Referencia fija, SIN verificar: la ley manda aplicar el interés corriente que
  // publica la CMF. Las pantallas deben mostrarla como estimación.
  const TASA_MENSUAL_CMF = 0.018;
  const diasMora = Math.max(0, dias - 30);
  const intereses =
    diasMora > 0 && monto > 0
      ? Math.round(monto * (TASA_MENSUAL_CMF / 30) * diasMora)
      : 0;
  return {
    dias,
    estado: dias > 30 ? "vencida" : "en_plazo",
    intereses,
  };
}
