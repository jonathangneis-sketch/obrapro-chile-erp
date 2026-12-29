/**
 * Lookahead — adaptadores: documentos reales de Firestore → entradas del motor.
 *
 * Funciones PURAS que reciben objetos "crudos" (lo que devuelve Firestore, con
 * Timestamps, campos opcionales y estados en el vocabulario de cada módulo) y
 * devuelven las entradas normalizadas de `lookaheadEngine`. Viven aparte del
 * servicio para poder probarlas sin Firebase.
 *
 * Mapeo de fuentes (qué colección real alimenta cada una):
 *   cronograma     → `proyectos/{id}/herramientas/programacion` (lo que dibuja
 *                    la pantalla Programación) o, si está vacía,
 *                    `proyectos/{id}/cronograma` (TareaGantt).
 *   requerimientos → `solicitudes_materiales` y `ordenes_compra` (raíz, por
 *                    organizationId + proyectoId), cruzadas por partidaId.
 *   planos/RDI     → `rdis` (raíz, por organizationId + proyectoId).
 *   cuadrillas     → `proyectos/{id}/plan_semanal` (tarjetas Lean).
 *   permisos       → `proyectos/{id}/herramientas/expediente-dom` y
 *                    `tramites_dom` (por proyectoId).
 */

import {
  ESTADO_TRAMITE_DOM_LABELS,
  TIPOS_PERMISO_DOM_LABELS,
  type EstadoTramiteDOM,
  type TipoPermisoDOM,
} from "@/lib/kernel/normativa/ley-21718";
import { sumarDiasHabiles } from "@/lib/domain/programacion/calendarioChile";
import { esFechaISO, fechaEnSantiago } from "./fechas";
import type {
  ActividadEntrada,
  ConsultaEntrada,
  PermisoEntrada,
  RequerimientoEntrada,
  TarjetaEntrada,
} from "./tipos";

export type Registro = Record<string, unknown>;

export interface ResultadoAdaptacion<T> {
  datos: T[];
  advertencias: string[];
}

export interface PartidaRef {
  id: string;
  codigo?: string | null;
  descripcion?: string | null;
  /** 0–100 */
  avancePct?: number | null;
}

// ── Utilidades ───────────────────────────────────────────────────────────────

const esRegistro = (v: unknown): v is Registro => typeof v === "object" && v !== null && !Array.isArray(v);

export function texto(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function numero(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Cualquier representación de fecha de Firestore → "YYYY-MM-DD" en Chile.
 *  - "2026-10-12" o "2026-10-12T…": se toma el día escrito (fecha calendario).
 *  - Timestamp (toDate / seconds / _seconds), Date o milisegundos: es un
 *    instante, se convierte al día que se vive en America/Santiago.
 */
export function aFechaISO(valor: unknown): string | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "string") {
    const m = /^(\d{4}-\d{2}-\d{2})/.exec(valor.trim());
    return m && esFechaISO(m[1]) ? m[1] : null;
  }
  let d: Date | null = null;
  if (valor instanceof Date) d = valor;
  else if (typeof valor === "number" && Number.isFinite(valor)) d = new Date(valor);
  else if (esRegistro(valor)) {
    if (typeof valor.toDate === "function") {
      try {
        d = (valor.toDate as () => Date)();
      } catch {
        d = null;
      }
    } else {
      const s = numero(valor.seconds) ?? numero(valor._seconds);
      if (s !== null) d = new Date(s * 1000);
    }
  }
  if (!d || Number.isNaN(d.getTime())) return null;
  return fechaEnSantiago(d);
}

function listaTexto(v: unknown): string[] {
  return Array.isArray(v) ? v.map(texto).filter((x): x is string => x !== null) : [];
}

function nombreDe(v: unknown): string | null {
  if (typeof v === "string") return texto(v);
  if (esRegistro(v)) return texto(v.nombre) ?? texto(v.displayName);
  return null;
}

// ── Cronograma ───────────────────────────────────────────────────────────────

/**
 * Nodos de `herramientas/programacion` (NodoGantt). Ese modelo NO trae nombre:
 * la pantalla Programación muestra `partidaId`. Aquí el nombre sale de la
 * partida del presupuesto (por id, o por código = tareaId); si no se encuentra,
 * se usa lo que haya (partidaId o tareaId) sin inventar descripciones.
 *
 * Término: el que guardó Programación (`terminoEstimado`, último día de
 * trabajo). Si falta, `inicioEstimado` + duración en días hábiles de Chile. Sin
 * duración válida queda null.
 *
 * Predecesoras: solo las fin a comienzo; las demás (CC, FF, CF) no exigen que la
 * anterior esté terminada para partir.
 *
 * Avance: si la partida del presupuesto tiene `avancePct` (lo actualiza el
 * avance de obra) se usa ese; si no, `avanceReal` del nodo, que se fija al
 * importar y no se refresca.
 */
export function actividadesDesdeNodosGantt(
  nodos: readonly unknown[],
  partidas: readonly PartidaRef[] = [],
): ActividadEntrada[] {
  const porId = new Map(partidas.map((p) => [p.id, p]));
  const porCodigo = new Map(partidas.filter((p) => p.codigo).map((p) => [p.codigo as string, p]));
  const resultado: ActividadEntrada[] = [];
  for (const crudo of nodos) {
    if (!esRegistro(crudo)) continue;
    const id = texto(crudo.tareaId);
    if (!id) continue;
    const partidaId = texto(crudo.partidaId);
    const partida = (partidaId ? porId.get(partidaId) : undefined) ?? porCodigo.get(id);
    const inicio = aFechaISO(crudo.inicioEstimado);
    const dur = numero(crudo.duracionDias);
    const guardado = aFechaISO(crudo.terminoEstimado);
    const fin =
      inicio && guardado && guardado >= inicio
        ? guardado
        : inicio && dur !== null && dur >= 1
          ? sumarDiasHabiles(sumarDiasHabiles(inicio, 0), Math.ceil(dur) - 1)
          : null;
    const sinEspera = new Set(
      (Array.isArray(crudo.vinculos) ? crudo.vinculos : []).filter(esRegistro).filter((v) => v.tipo !== "FC").map((v) => v.predecesora),
    );
    const avancePartida = partida ? numero(partida.avancePct) : null;
    const nombre = texto(crudo.nombre) ?? (partida
      ? [texto(partida.codigo), texto(partida.descripcion)].filter(Boolean).join(" ") || partida.id
      : (partidaId ?? id));
    resultado.push({
      id,
      codigo: partida ? texto(partida.codigo) : null,
      nombre,
      inicio,
      fin,
      avance: avancePartida ?? numero(crudo.avanceReal),
      predecesoras: listaTexto(crudo.predecesoras).filter((p) => !sinEspera.has(p)),
      partidaId: partida ? partida.id : null,
      responsable: null,
    });
  }
  return resultado;
}

/** Documentos de `proyectos/{id}/cronograma` (TareaGantt). El id es el del documento. */
export function actividadesDesdeTareasGantt(tareas: readonly Registro[]): ActividadEntrada[] {
  const resultado: ActividadEntrada[] = [];
  for (const t of tareas) {
    const id = texto(t.id);
    if (!id) continue;
    const terminada = texto(t.fechaFinReal) !== null;
    resultado.push({
      id,
      codigo: null,
      nombre: texto(t.nombre) ?? id,
      inicio: aFechaISO(t.fechaInicioPlanificada),
      fin: aFechaISO(t.fechaFinPlanificada),
      avance: terminada ? 100 : numero(t.avanceCalculado),
      predecesoras: listaTexto(t.predecesoras),
      partidaId: texto(t.partidaId),
      responsable: null,
    });
  }
  return resultado;
}

// ── Requerimientos (solicitudes y órdenes de compra) ─────────────────────────

function describirItems(items: Registro[]): string {
  const nombres = items.map((i) => texto(i.descripcion)).filter((x): x is string => x !== null);
  if (nombres.length === 0) return `${items.length} ítem${items.length === 1 ? "" : "s"}`;
  const mostrados = nombres.slice(0, 3).join(", ");
  return nombres.length > 3 ? `${mostrados} y ${nombres.length - 3} más` : mostrados;
}

function agruparPorPartida(items: unknown): Map<string, Registro[]> {
  const grupos = new Map<string, Registro[]>();
  if (!Array.isArray(items)) return grupos;
  for (const it of items) {
    if (!esRegistro(it)) continue;
    const p = texto(it.partidaId);
    if (!p) continue;
    const g = grupos.get(p) ?? [];
    g.push(it);
    grupos.set(p, g);
  }
  return grupos;
}

/**
 * Una entrada por (documento, partida). Vocabularios de origen:
 *  · OC:  BORRADOR|PENDIENTE_APROBACION → por_aprobar · APROBADA|ENVIADA|
 *    RECEPCIONADA_PARCIAL → en_camino (o recibido si todas las líneas de esa
 *    partida están recibidas) · RECEPCIONADA → recibido · ANULADA → se omite.
 *  · Solicitud: BORRADOR|PENDIENTE_APROBACION → por_aprobar · APROBADA|
 *    EN_COTIZACION → sin_orden · ADJUDICADA → se omite si su OC existe (la OC
 *    la representa) · RECHAZADA → se omite.
 * Los ítems sin `partidaId` no se pueden cruzar con el cronograma y se omiten.
 */
export function requerimientosDesdeCompras(
  solicitudes: readonly Registro[],
  ordenes: readonly Registro[],
): ResultadoAdaptacion<RequerimientoEntrada> {
  const datos: RequerimientoEntrada[] = [];
  const advertencias: string[] = [];
  const ocPorId = new Map<string, Registro>();
  for (const oc of ordenes) {
    const id = texto(oc.id);
    if (id) ocPorId.set(id, oc);
  }

  for (const oc of ordenes) {
    const id = texto(oc.id);
    const numeroOC = texto(oc.numero) ?? id;
    if (!id || !numeroOC) continue;
    const estado = (texto(oc.estado) ?? "").toUpperCase();
    if (estado === "ANULADA") continue;
    const entrega = aFechaISO(oc.fechaEntregaEsperada);
    const proveedor = texto(oc.proveedorNombre);
    for (const [partidaId, items] of agruparPorPartida(oc.items)) {
      const base = { id: `oc:${id}:${partidaId}`, origen: "orden_compra" as const, numero: numeroOC, partidaId, descripcion: describirItems(items), fechaComprometida: entrega };
      const todoRecibido = items.every((i) => {
        const cant = numero(i.cantidad) ?? 0;
        return cant > 0 && (numero(i.cantidadRecibidaAcumulada) ?? 0) >= cant;
      });
      if (estado === "RECEPCIONADA" || (todoRecibido && ["APROBADA", "ENVIADA", "RECEPCIONADA_PARCIAL"].includes(estado))) {
        datos.push({ ...base, estado: "recibido", responsable: proveedor });
      } else if (["APROBADA", "ENVIADA", "RECEPCIONADA_PARCIAL"].includes(estado)) {
        datos.push({ ...base, estado: "en_camino", responsable: proveedor ? `Proveedor ${proveedor}` : null });
      } else if (["BORRADOR", "PENDIENTE_APROBACION"].includes(estado)) {
        datos.push({ ...base, estado: "por_aprobar", fechaComprometida: null, responsable: "Aprobación de compras" });
      } else {
        advertencias.push(`La orden de compra ${numeroOC} tiene un estado desconocido («${estado || "vacío"}») y no se consideró.`);
      }
    }
  }

  for (const sm of solicitudes) {
    const id = texto(sm.id);
    const numeroSM = texto(sm.numero) ?? id;
    if (!id || !numeroSM) continue;
    const estado = (texto(sm.estado) ?? "").toUpperCase();
    if (estado === "RECHAZADA") continue;
    const ocId = texto(sm.ocGeneradaId);
    const oc = ocId ? ocPorId.get(ocId) : undefined;
    const ocVigente = oc !== undefined && (texto(oc.estado) ?? "").toUpperCase() !== "ANULADA";
    if (estado === "ADJUDICADA" && ocVigente) continue;
    const fechaNecesidad = aFechaISO(sm.fechaNecesidad);
    const solicitante = texto(sm.solicitadoPorNombre);
    for (const [partidaId, items] of agruparPorPartida(sm.items)) {
      const base = { id: `sm:${id}:${partidaId}`, origen: "solicitud" as const, numero: numeroSM, partidaId, descripcion: describirItems(items), fechaComprometida: null, fechaNecesidad };
      if (["BORRADOR", "PENDIENTE_APROBACION"].includes(estado)) {
        datos.push({ ...base, estado: "por_aprobar", responsable: solicitante ? `Aprobación de compras (solicitó ${solicitante})` : "Aprobación de compras" });
      } else if (["APROBADA", "EN_COTIZACION", "ADJUDICADA"].includes(estado)) {
        datos.push({ ...base, estado: "sin_orden", responsable: "Compras" });
      } else {
        advertencias.push(`La solicitud ${numeroSM} tiene un estado desconocido («${estado || "vacío"}») y no se consideró.`);
      }
    }
  }
  return { datos, advertencias };
}

// ── Planos / RDI ─────────────────────────────────────────────────────────────

const RDI_CERRADAS = new Set(["cerrada", "cerrado", "respondida", "respondido", "resuelta", "resuelto", "finalizada", "finalizado", "anulada", "anulado", "completada", "completado"]);
const RDI_ABIERTAS = new Set(["abierta", "abierto", "pendiente", "en revision", "en revisión", "en proceso", "enviada", "enviado", "sin responder"]);

/**
 * `rdis` no declara un vínculo con actividades en el modelo actual (ver
 * DATA_MODEL.md). Se aceptan, si existen, `actividadIds` / `actividadId` /
 * `tareaGanttId` y `partidaIds` / `partidaId`; sin ellos, las RDI abiertas se
 * informan como pendientes de la obra, nunca se asignan por adivinación.
 * Un estado desconocido se trata como ABIERTA (no se puede descartar que
 * bloquee) y se advierte.
 */
export function consultasDesdeRdis(rdis: readonly Registro[]): ResultadoAdaptacion<ConsultaEntrada> {
  const datos: ConsultaEntrada[] = [];
  const advertencias: string[] = [];
  for (const r of rdis) {
    const id = texto(r.id);
    if (!id) continue;
    const estadoCrudo = (texto(r.estado) ?? "").toLowerCase();
    let abierta = true;
    if (RDI_CERRADAS.has(estadoCrudo)) abierta = false;
    else if (!RDI_ABIERTAS.has(estadoCrudo)) {
      advertencias.push(`La RDI ${texto(r.numero) ?? id} tiene un estado desconocido («${estadoCrudo || "vacío"}»): se consideró abierta.`);
    }
    datos.push({
      id,
      numero: texto(r.numero),
      titulo: texto(r.titulo) ?? texto(r.descripcion) ?? "Sin título",
      abierta,
      fechaEmision: aFechaISO(r.fechaEmision) ?? aFechaISO(r.fecha),
      fechaRespuestaEsperada: aFechaISO(r.fechaRespuestaEsperada) ?? aFechaISO(r.fechaLimite),
      responsable: nombreDe(r.responsable) ?? nombreDe(r.asignadoA),
      actividadIds: [...listaTexto(r.actividadIds), ...[texto(r.actividadId), texto(r.tareaGanttId)].filter((x): x is string => x !== null)],
      partidaIds: [...listaTexto(r.partidaIds), ...[texto(r.partidaId)].filter((x): x is string => x !== null)],
    });
  }
  return { datos, advertencias };
}

// ── Cuadrillas (tarjetas del plan semanal) ───────────────────────────────────

const ESTADOS_TARJETA = new Set(["POR_HACER", "EN_CURSO", "BLOQUEADA", "TERMINADA"]);

export function tarjetasDesdePlanSemanal(tarjetas: readonly Registro[]): {
  tarjetas: TarjetaEntrada[];
  seguimiento: Record<string, string>;
} {
  const salida: TarjetaEntrada[] = [];
  const seguimiento: Record<string, string> = {};
  for (const t of tarjetas) {
    const id = texto(t.id);
    if (!id) continue;
    const origen = esRegistro(t.origen) ? t.origen : null;
    if (origen && origen.asistente === "lookahead") {
      const rid = texto(origen.restriccionId);
      if (rid) seguimiento[rid] = id;
      continue; // son seguimiento, no cuadrillas de trabajo
    }
    const actividadId = texto(t.tareaGanttId);
    if (!actividadId || actividadId === "sin-vincular") continue;
    const estadoCrudo = (texto(t.estado) ?? "POR_HACER").toUpperCase();
    salida.push({
      id,
      actividadId,
      cuadrilla: texto(t.cuadrilla),
      estado: (ESTADOS_TARJETA.has(estadoCrudo) ? estadoCrudo : "POR_HACER") as TarjetaEntrada["estado"],
      restricciones: listaTexto(t.restricciones),
      responsable: nombreDe(t.asignadoA),
    });
  }
  return { tarjetas: salida, seguimiento };
}

// ── Permisos ─────────────────────────────────────────────────────────────────

const PERMISOS_HABILITANTES: ReadonlySet<string> = new Set([
  "PERMISO_EDIFICACION",
  "PERMISO_EDIFICACION_RI",
  "PERMISO_DEMOLICION",
]);

/**
 * Expediente DOM (uno por obra) + trámites sueltos.
 *  · El permiso de edificación / demolición es HABILITANTE: sin él la obra no
 *    puede ejecutar actividades, así que, si no está aprobado, aplica a todas.
 *  · Anteproyecto, CIP y recepciones no habilitan la ejecución → se informan
 *    como pendientes de la obra, no como restricción por actividad.
 *  · `tramites_dom` no se vincula a actividades ni dice si habilita: pendientes
 *    de la obra.
 */
export function permisosDesdeExpediente(
  expediente: Registro | null | undefined,
  tramites: readonly Registro[] = [],
): PermisoEntrada[] {
  const salida: PermisoEntrada[] = [];
  if (expediente) {
    const tipo = texto(expediente.tipoPermiso);
    const estadoCrudo = texto(expediente.estado) ?? "EN_PREPARACION";
    const estado: PermisoEntrada["estado"] =
      estadoCrudo === "APROBADO" ? "aprobado" : estadoCrudo === "RECHAZADO" || estadoCrudo === "DESISTIDO" ? "rechazado" : "pendiente";
    const nombreTipo = tipo ? (TIPOS_PERMISO_DOM_LABELS[tipo as TipoPermisoDOM] ?? tipo) : "Expediente DOM";
    const nExp = texto(expediente.numeroExpediente);
    const muni = texto(expediente.municipalidad);
    salida.push({
      id: "expediente-dom",
      nombre: `${nombreTipo}${nExp ? ` N° ${nExp}` : ""}`,
      estado,
      estadoDetalle: ESTADO_TRAMITE_DOM_LABELS[estadoCrudo as EstadoTramiteDOM] ?? estadoCrudo,
      habilitante: tipo !== null && PERMISOS_HABILITANTES.has(tipo),
      aplicaA: "obra",
      fechaReferencia: aFechaISO(expediente.fechaVencimientoLegal),
      responsable: muni ? `DOM ${muni}` : "DOM",
    });
  }
  for (const t of tramites) {
    const id = texto(t.id);
    if (!id) continue;
    const e = (texto(t.estado) ?? "pendiente").toLowerCase();
    const estado: PermisoEntrada["estado"] = e === "aprobado" ? "aprobado" : e === "rechazado" ? "rechazado" : "pendiente";
    salida.push({
      id: `tramite:${id}`,
      nombre: `${texto(t.nombre) ?? "Trámite"}${texto(t.numero) ? ` N° ${texto(t.numero)}` : ""}`,
      estado,
      estadoDetalle: e.replace(/_/g, " "),
      habilitante: false,
      aplicaA: [],
      fechaReferencia: aFechaISO(t.fechaVencimiento),
      responsable: texto(t.entidad),
    });
  }
  return salida;
}
