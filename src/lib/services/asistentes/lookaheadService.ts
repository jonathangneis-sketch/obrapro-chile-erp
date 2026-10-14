/**
 * Lookahead de 4 semanas — servicio de SERVIDOR.
 *
 * Reúne los datos reales de la obra (Admin SDK), los normaliza con los
 * adaptadores puros y llama al motor determinista. Además persiste snapshots
 * (`proyectos/{id}/asistente_lookahead`, escritura solo servidor), crea las
 * tarjetas de seguimiento en el Plan semanal y redacta el resumen opcional con
 * IA (que NUNCA calcula: recibe el resultado ya calculado).
 *
 * Todo acceso a Firestore pasa por `FuenteDatosObra`, de modo que la
 * orquestación se prueba con una fuente en memoria (sin Firebase).
 *
 * Qué NO existe como dato estructurado (y por lo tanto el asistente no puede
 * cruzar): equipos/maquinaria por actividad, dotación por actividad, vínculo
 * RDI↔actividad (solo si el registro lo trae), vínculo permiso↔actividad
 * (se aplica a toda la obra solo para permisos habilitantes). Ver
 * `adaptadores.ts` y la entrada en DATA_MODEL.md.
 */

import {
  actividadesDesdeNodosGantt,
  actividadesDesdeTareasGantt,
  consultasDesdeRdis,
  permisosDesdeExpediente,
  requerimientosDesdeCompras,
  tarjetasDesdePlanSemanal,
  type PartidaRef,
  type Registro,
} from "@/lib/domain/asistentes/lookahead/adaptadores";
import { fechaEnSantiago } from "@/lib/domain/asistentes/lookahead/fechas";
import { calcularLookahead, normalizarSemanas } from "@/lib/domain/asistentes/lookahead/lookaheadEngine";
import {
  INSTRUCCIONES_RESUMEN,
  SalidaResumenSchema,
  VERSION_PROMPT_LOOKAHEAD,
  cifrasNoRespaldadas,
  construirDatosResumen,
} from "@/lib/domain/asistentes/lookahead/resumenIA";
import {
  construirTarjetasSeguimiento,
  type SeleccionRestriccion,
  type TarjetaSeguimiento,
} from "@/lib/domain/asistentes/lookahead/tarjetas";
import type {
  EntradaLookahead,
  EstadoFuenteEntrada,
  FuenteDato,
  ResultadoLookahead,
} from "@/lib/domain/asistentes/lookahead/tipos";
import { generarJSON, esquemaGeminiDesdeZod } from "@/lib/ai/asistentes/gemini";
import { hashContenido } from "@/lib/ai/asistentes/documentos";
import { armarMensajeUsuario, construirSistema } from "@/lib/ai/asistentes/seguridad";
import { transicionValida, type EstadoAsistente, type MetadatosTrazabilidad } from "@/lib/ai/asistentes/tipos";

export const ASISTENTE_LOOKAHEAD = "lookahead";
export const COLECCION_SNAPSHOTS = "asistente_lookahead";
/** Tope de tamaño del resultado dentro del documento (Firestore: 1 MiB por documento). */
const MAX_BYTES_RESULTADO = 700_000;

// ── Acceso a datos (inyectable) ──────────────────────────────────────────────

export interface FuenteDatosObra {
  nodosProgramacion(proyectoId: string): Promise<unknown[]>;
  tareasCronograma(proyectoId: string): Promise<Registro[]>;
  partidas(proyectoId: string): Promise<PartidaRef[]>;
  solicitudes(organizationId: string, proyectoId: string): Promise<Registro[]>;
  ordenesCompra(organizationId: string, proyectoId: string): Promise<Registro[]>;
  rdis(organizationId: string, proyectoId: string): Promise<Registro[]>;
  planSemanal(proyectoId: string): Promise<Registro[]>;
  expedienteDom(proyectoId: string): Promise<Registro | null>;
  tramites(proyectoId: string): Promise<Registro[]>;
}

const LIMITE_DOCS = 5000;

function numeroONull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Implementación con Admin SDK. `adminDb` se carga al usarla (los tests no la necesitan). */
export async function crearFuenteAdmin(): Promise<FuenteDatosObra> {
  const { adminDb } = await import("@/lib/firebaseAdmin");
  const db = adminDb();
  const lista = async (q: FirebaseFirestore.Query): Promise<Registro[]> => {
    const snap = await q.limit(LIMITE_DOCS).get();
    return snap.docs.map((d) => ({ ...(d.data() as Registro), id: d.id }));
  };
  const herramienta = async (proyectoId: string, id: string): Promise<unknown> => {
    const snap = await db.doc(`proyectos/${proyectoId}/herramientas/${id}`).get();
    return snap.exists ? (snap.data() as Registro | undefined)?.data : null;
  };
  return {
    async nodosProgramacion(proyectoId) {
      const data = (await herramienta(proyectoId, "programacion")) as { tareas?: unknown } | null;
      return Array.isArray(data?.tareas) ? (data!.tareas as unknown[]) : [];
    },
    tareasCronograma: (p) => lista(db.collection(`proyectos/${p}/cronograma`)),
    async partidas(p) {
      const docs = await lista(db.collection(`proyectos/${p}/presupuesto_partidas`));
      return docs.map((d) => ({
        id: String(d.id),
        codigo: typeof d.codigo === "string" ? d.codigo : null,
        descripcion: typeof d.descripcion === "string" ? d.descripcion : null,
        avancePct: numeroONull(d.avancePct),
      }));
    },
    solicitudes: (o, p) => lista(db.collection("solicitudes_materiales").where("organizationId", "==", o).where("proyectoId", "==", p)),
    ordenesCompra: (o, p) => lista(db.collection("ordenes_compra").where("organizationId", "==", o).where("proyectoId", "==", p)),
    rdis: (o, p) => lista(db.collection("rdis").where("organizationId", "==", o).where("proyectoId", "==", p)),
    planSemanal: (p) => lista(db.collection(`proyectos/${p}/plan_semanal`)),
    async expedienteDom(p) {
      const data = await herramienta(p, "expediente-dom");
      return data && typeof data === "object" ? (data as Registro) : null;
    },
    // `tramites_dom` se consulta por proyectoId (como TramitesService): el proyecto
    // ya fue validado contra la organización del token.
    tramites: (p) => lista(db.collection("tramites_dom").where("proyectoId", "==", p)),
  };
}

// ── Reunir datos y calcular ──────────────────────────────────────────────────

export interface EntradaReunida {
  entrada: EntradaLookahead;
  /** Avisos de lectura / adaptación (se muestran al usuario). */
  advertencias: string[];
  origenCronograma: "programacion" | "cronograma" | "ninguno";
}

async function intentar<T>(etiqueta: string, vacio: T, avisos: string[], fn: () => Promise<T>): Promise<{ valor: T; fallo: boolean }> {
  try {
    return { valor: await fn(), fallo: false };
  } catch (err) {
    console.error(`[lookahead] No se pudo leer ${etiqueta}:`, err);
    avisos.push(`No se pudo leer ${etiqueta}; esa fuente figura sin datos.`);
    return { valor: vacio, fallo: true };
  }
}

export async function reunirEntradaLookahead(
  fuente: FuenteDatosObra,
  p: { organizationId: string; proyectoId: string; hoy: string; semanas?: number },
): Promise<EntradaReunida> {
  const advertencias: string[] = [];
  const { organizationId: org, proyectoId: id } = p;

  const [nodos, tareas, partidas, solicitudes, ordenes, rdis, plan, expediente, tramites] = await Promise.all([
    intentar("la programación", [] as unknown[], advertencias, () => fuente.nodosProgramacion(id)),
    intentar("el cronograma", [] as Registro[], advertencias, () => fuente.tareasCronograma(id)),
    intentar("las partidas del presupuesto", [] as PartidaRef[], advertencias, () => fuente.partidas(id)),
    intentar("las solicitudes de materiales", [] as Registro[], advertencias, () => fuente.solicitudes(org, id)),
    intentar("las órdenes de compra", [] as Registro[], advertencias, () => fuente.ordenesCompra(org, id)),
    intentar("las RDI", [] as Registro[], advertencias, () => fuente.rdis(org, id)),
    intentar("el Plan semanal", [] as Registro[], advertencias, () => fuente.planSemanal(id)),
    intentar("el expediente de permisos", null as Registro | null, advertencias, () => fuente.expedienteDom(id)),
    intentar("los trámites", [] as Registro[], advertencias, () => fuente.tramites(id)),
  ]);

  // Cronograma: la pantalla Programación escribe en herramientas/programacion;
  // `cronograma` (TareaGantt) es el modelo alternativo. Gana el que tenga datos.
  let actividades = actividadesDesdeNodosGantt(nodos.valor, partidas.valor);
  let origenCronograma: EntradaReunida["origenCronograma"] = actividades.length > 0 ? "programacion" : "ninguno";
  if (actividades.length === 0) {
    actividades = actividadesDesdeTareasGantt(tareas.valor);
    if (actividades.length > 0) origenCronograma = "cronograma";
  }
  if (origenCronograma !== "ninguno" && nodos.valor.length > 0 && tareas.valor.length > 0) {
    advertencias.push(
      "La obra tiene dos cronogramas (Programación y la colección «cronograma»). Se usó el de Programación, que es el que muestra la pantalla Programación.",
    );
  }

  const compras = requerimientosDesdeCompras(solicitudes.valor, ordenes.valor);
  const consultas = consultasDesdeRdis(rdis.valor);
  const { tarjetas, seguimiento } = tarjetasDesdePlanSemanal(plan.valor);
  const permisos = permisosDesdeExpediente(expediente.valor, tramites.valor);
  advertencias.push(...compras.advertencias, ...consultas.advertencias);

  const nCompras = solicitudes.valor.length + ordenes.valor.length;
  const fuentes: Partial<Record<FuenteDato, EstadoFuenteEntrada>> = {
    cronograma: {
      conDatos: actividades.length > 0,
      registros: actividades.length,
      detalle:
        origenCronograma === "programacion"
          ? `Programación de la obra: ${actividades.length} actividades.`
          : origenCronograma === "cronograma"
            ? `Cronograma de la obra: ${actividades.length} actividades.`
            : "No hay cronograma cargado para esta obra.",
    },
    requerimientos: {
      conDatos: compras.datos.length > 0,
      registros: compras.datos.length,
      detalle:
        compras.datos.length > 0
          ? `${solicitudes.valor.length} solicitudes y ${ordenes.valor.length} órdenes de compra; ${compras.datos.length} líneas vinculadas a partidas.`
          : nCompras > 0
            ? `Hay ${nCompras} solicitudes u órdenes de compra, pero ninguna vigente tiene ítems vinculados a una partida: no se pueden cruzar con el cronograma.`
            : solicitudes.fallo || ordenes.fallo
              ? "No se pudieron leer las solicitudes u órdenes de compra."
              : "Sin solicitudes ni órdenes de compra para esta obra.",
    },
    planos_rfi: {
      conDatos: consultas.datos.length > 0,
      registros: consultas.datos.length,
      detalle:
        consultas.datos.length > 0
          ? `${consultas.datos.length} RDI registradas (${consultas.datos.filter((c) => c.abierta).length} abiertas).`
          : rdis.fallo
            ? "No se pudieron leer las RDI."
            : "Sin RDI registradas para esta obra.",
    },
    cuadrillas: {
      conDatos: tarjetas.length > 0,
      registros: tarjetas.length,
      detalle:
        tarjetas.length > 0
          ? `${tarjetas.length} tarjetas del Plan semanal vinculadas a actividades.`
          : plan.valor.length > 0
            ? "El Plan semanal tiene tarjetas, pero ninguna está vinculada a una actividad del cronograma."
            : plan.fallo
              ? "No se pudo leer el Plan semanal."
              : "El Plan semanal no tiene tarjetas.",
    },
    permisos: {
      conDatos: permisos.length > 0,
      registros: permisos.length,
      detalle:
        permisos.length > 0
          ? `${expediente.valor ? "Expediente DOM" : "Sin expediente DOM"}${tramites.valor.length > 0 ? ` y ${tramites.valor.length} trámites` : ""}.`
          : "Sin expediente de permisos ni trámites para esta obra.",
    },
  };

  return {
    entrada: {
      hoy: p.hoy,
      semanas: normalizarSemanas(p.semanas),
      actividades,
      requerimientos: compras.datos,
      consultas: consultas.datos,
      tarjetas,
      permisos,
      fuentes,
      seguimiento,
    },
    advertencias,
    origenCronograma,
  };
}

export interface LookaheadCalculado {
  resultado: ResultadoLookahead;
  advertenciasLectura: string[];
  origenCronograma: EntradaReunida["origenCronograma"];
}

export async function calcularLookaheadObra(p: {
  organizationId: string;
  proyectoId: string;
  semanas?: number;
  ahora?: Date;
  fuente?: FuenteDatosObra;
}): Promise<LookaheadCalculado> {
  const fuente = p.fuente ?? (await crearFuenteAdmin());
  const hoy = fechaEnSantiago(p.ahora ?? new Date());
  const reunida = await reunirEntradaLookahead(fuente, { organizationId: p.organizationId, proyectoId: p.proyectoId, hoy, semanas: p.semanas });
  return { resultado: calcularLookahead(reunida.entrada), advertenciasLectura: reunida.advertencias, origenCronograma: reunida.origenCronograma };
}

// ── Snapshots ────────────────────────────────────────────────────────────────

export interface ResumenGuardado {
  texto: string;
  accionesSugeridas: string[];
  estado: EstadoAsistente;
  /** true: lo redactó el asistente (puede haberse editado después). */
  generadoConIA: boolean;
  trazabilidad: MetadatosTrazabilidad | null;
  cifrasNoRespaldadas: string[];
  editadoPor: string | null;
  editadoEn: string | null;
}

export interface SnapshotLookahead {
  id: string;
  fecha: string;
  semanas: number;
  versionMotor: number;
  resultado: ResultadoLookahead | null;
  resultadoOmitido: boolean;
  resumen: ResumenGuardado | null;
  guardadoPor: string;
  guardadoEn: string;
}

export function idSnapshot(hoy: string, semanas: number): string {
  return `${hoy}_${semanas}s`;
}

export interface RepositorioSnapshots {
  leer(proyectoId: string, id: string): Promise<SnapshotLookahead | null>;
  guardar(proyectoId: string, snapshot: SnapshotLookahead): Promise<void>;
}

export async function crearRepositorioSnapshotsAdmin(): Promise<RepositorioSnapshots> {
  const { adminDb } = await import("@/lib/firebaseAdmin");
  const db = adminDb();
  return {
    async leer(proyectoId, id) {
      const snap = await db.doc(`proyectos/${proyectoId}/${COLECCION_SNAPSHOTS}/${id}`).get();
      return snap.exists ? ({ ...(snap.data() as Omit<SnapshotLookahead, "id">), id: snap.id } as SnapshotLookahead) : null;
    },
    async guardar(proyectoId, snapshot) {
      // JSON ida y vuelta: Firestore rechaza `undefined`.
      const limpio = JSON.parse(JSON.stringify(snapshot)) as SnapshotLookahead;
      await db.doc(`proyectos/${proyectoId}/${COLECCION_SNAPSHOTS}/${snapshot.id}`).set(limpio);
    },
  };
}

/** El resultado completo cabe en el documento casi siempre; si no, se guarda solo el resumen. */
function resultadoParaGuardar(r: ResultadoLookahead): { resultado: ResultadoLookahead | null; omitido: boolean } {
  const bytes = Buffer.byteLength(JSON.stringify(r), "utf8");
  return bytes <= MAX_BYTES_RESULTADO ? { resultado: r, omitido: false } : { resultado: null, omitido: true };
}

export async function guardarSnapshot(
  repo: RepositorioSnapshots,
  p: { proyectoId: string; uid: string; resultado: ResultadoLookahead; resumen?: ResumenGuardado | null; ahora?: Date },
): Promise<SnapshotLookahead> {
  const { resultado, omitido } = resultadoParaGuardar(p.resultado);
  const snapshot: SnapshotLookahead = {
    id: idSnapshot(p.resultado.hoy, p.resultado.semanasSolicitadas),
    fecha: p.resultado.hoy,
    semanas: p.resultado.semanasSolicitadas,
    versionMotor: p.resultado.versionMotor,
    resultado,
    resultadoOmitido: omitido,
    resumen: p.resumen ?? null,
    guardadoPor: p.uid,
    guardadoEn: (p.ahora ?? new Date()).toISOString(),
  };
  await repo.guardar(p.proyectoId, snapshot);
  return snapshot;
}

export class ErrorTransicionResumen extends Error {
  constructor(public desde: EstadoAsistente, public hacia: EstadoAsistente) {
    super(`Transición de estado no permitida: ${desde} → ${hacia}`);
    this.name = "ErrorTransicionResumen";
  }
}

/**
 * Guarda la edición del resumen. Conserva la trazabilidad del texto original
 * (modelo, prompt, hash) y registra quién editó. Un resumen `emitido` no se
 * puede editar ni volver atrás.
 */
export function aplicarEdicionResumen(
  previo: ResumenGuardado | null,
  edicion: { texto: string; accionesSugeridas: string[]; estado: EstadoAsistente },
  uid: string,
  ahora: Date,
): ResumenGuardado {
  const estadoPrevio: EstadoAsistente = previo?.estado ?? "borrador";
  if (estadoPrevio === "emitido") throw new ErrorTransicionResumen("emitido", edicion.estado);
  if (edicion.estado !== estadoPrevio && !transicionValida(estadoPrevio, edicion.estado)) {
    throw new ErrorTransicionResumen(estadoPrevio, edicion.estado);
  }
  const cambioTexto = !previo || previo.texto !== edicion.texto || previo.accionesSugeridas.join("\n") !== edicion.accionesSugeridas.join("\n");
  // Editar un resumen ya revisado lo devuelve a borrador (regla de `transicionValida`).
  const estado: EstadoAsistente = estadoPrevio === "revisado" && cambioTexto && edicion.estado === "revisado" ? "borrador" : edicion.estado;
  return {
    texto: edicion.texto,
    accionesSugeridas: edicion.accionesSugeridas,
    estado,
    generadoConIA: previo?.generadoConIA ?? false,
    trazabilidad: previo?.trazabilidad ?? null,
    cifrasNoRespaldadas: previo?.cifrasNoRespaldadas ?? [],
    editadoPor: uid,
    editadoEn: ahora.toISOString(),
  };
}

// ── Resumen con IA (opcional) ────────────────────────────────────────────────

export interface ResumenIAGenerado {
  resumen: ResumenGuardado;
  entradasHash: string;
  modelo: string;
}

export function hashEntradasResumen(resultado: ResultadoLookahead): string {
  return hashContenido(JSON.stringify(construirDatosResumen(resultado)), VERSION_PROMPT_LOOKAHEAD);
}

/**
 * Redacta el resumen sobre el resultado YA calculado. El modelo recibe solo el
 * JSON compacto de `construirDatosResumen` (cifras del motor) y se le prohíbe
 * agregar números; además se verifica en código que no los haya agregado.
 */
export async function generarResumenIA(resultado: ResultadoLookahead, base: Pick<MetadatosTrazabilidad, "creadoPor" | "creadoEn">): Promise<ResumenIAGenerado> {
  const datos = construirDatosResumen(resultado);
  const { datos: salida, modelo } = await generarJSON({
    sistema: construirSistema(INSTRUCCIONES_RESUMEN),
    usuario: armarMensajeUsuario({
      consulta: "Redacta el resumen ejecutivo del lookahead y las acciones sugeridas para esta semana.",
      datosCalculados: datos,
    }),
    esquemaGemini: esquemaGeminiDesdeZod(SalidaResumenSchema),
    zodSchema: SalidaResumenSchema,
    temperatura: 0.1,
  });
  const entradasHash = hashEntradasResumen(resultado);
  return {
    modelo,
    entradasHash,
    resumen: {
      texto: salida.resumen.trim(),
      accionesSugeridas: salida.accionesSugeridas.map((a) => a.trim()).filter(Boolean),
      estado: "borrador",
      generadoConIA: true,
      trazabilidad: { modelo, versionPrompt: VERSION_PROMPT_LOOKAHEAD, ...base, entradasHash },
      cifrasNoRespaldadas: cifrasNoRespaldadas([salida.resumen, ...salida.accionesSugeridas], datos),
      editadoPor: null,
      editadoEn: null,
    },
  };
}

// ── Tarjetas en el Plan semanal ──────────────────────────────────────────────

export const MAX_TARJETAS_POR_SOLICITUD = 50;

export interface EscritorPlanSemanal {
  /** Crea la tarjeta; false si ya existía (idempotente). */
  crear(proyectoId: string, tarjeta: TarjetaSeguimiento): Promise<boolean>;
}

export async function crearEscritorPlanSemanalAdmin(): Promise<EscritorPlanSemanal> {
  const { adminDb } = await import("@/lib/firebaseAdmin");
  const db = adminDb();
  return {
    async crear(proyectoId, tarjeta) {
      const ref = db.doc(`proyectos/${proyectoId}/plan_semanal/${tarjeta.id}`);
      try {
        await ref.create(JSON.parse(JSON.stringify(tarjeta)));
        return true;
      } catch (err) {
        if ((err as { code?: number | string }).code === 6 || (err as { code?: string }).code === "already-exists") return false;
        throw err;
      }
    },
  };
}

export interface ResultadoCreacionTarjetas {
  creadas: number;
  yaExistian: number;
  omitidas: { restriccionId: string; motivo: string }[];
  ids: string[];
}

/** Recalcula en el servidor (no confía en lo que mostraba el cliente) y crea las tarjetas pedidas. */
export async function crearTarjetasDesdeRestricciones(
  escritor: EscritorPlanSemanal,
  p: { proyectoId: string; resultado: ResultadoLookahead; seleccion: readonly SeleccionRestriccion[]; ahora?: Date },
): Promise<ResultadoCreacionTarjetas> {
  const { tarjetas, omitidas } = construirTarjetasSeguimiento(p.resultado, p.seleccion.slice(0, MAX_TARJETAS_POR_SOLICITUD), p.ahora ?? new Date());
  let creadas = 0;
  let yaExistian = 0;
  const ids: string[] = [];
  for (const t of tarjetas) {
    if (await escritor.crear(p.proyectoId, t)) {
      creadas++;
      ids.push(t.id);
    } else yaExistian++;
  }
  return { creadas, yaExistian, omitidas, ids };
}
