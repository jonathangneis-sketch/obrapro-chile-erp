/**
 * Lookahead de 4 semanas — MOTOR DETERMINISTA (puro, sin IA ni Firebase).
 *
 * Cruza las actividades del cronograma con cuatro fuentes (requerimientos de
 * compra, planos/RDI, cuadrillas del plan semanal y permisos) y entrega, por
 * actividad de la ventana, un estado `lista | con_restriccion | bloqueada`, la
 * lista de restricciones tipificadas (quién las libera y para cuándo) y "lo que
 * ya puedes ejecutar".
 *
 * Principios:
 *  - El código calcula; la IA, si se usa, solo redacta sobre este resultado.
 *  - Nunca inventa: lo que falta se declara (`dato_faltante`, `null`, cobertura).
 *    "Lista" significa "sin restricciones registradas en los datos cargados";
 *    `fuentesSinCruce` y `cobertura` dicen qué fuentes no pudieron mirarse.
 *  - Semanas ISO (lunes a domingo) en America/Santiago: `hoy` ya viene como el
 *    día calendario de Chile (ver `fechaEnSantiago`).
 *
 * Reglas de clasificación (ver `Restriccion`):
 *   · Una restricción "no llega a tiempo" (`enRiesgo`) si no tiene fecha de
 *     liberación vigente o ésta es posterior a la fecha de necesidad
 *     (el inicio planificado, o hoy si el inicio ya pasó).
 *   · `bloqueada`  = hay alguna restricción bloqueante que no llega a tiempo.
 *   · `con_restriccion` = hay restricciones abiertas pero ninguna bloqueante en
 *     riesgo (llegan a tiempo, o no son bloqueantes).
 *   · `lista` = ninguna restricción abierta.
 *   · Una fecha comprometida que ya pasó sin cumplirse no cuenta como
 *     compromiso: queda en `fechaVencida` y la restricción en riesgo.
 *   · Si una predecesora está bloqueada, su fecha de término deja de ser
 *     confiable: la sucesora queda sin fecha de liberación (cascada).
 */

import {
  compararFechas,
  diasEntre,
  domingoDeSemana,
  esFechaISO,
  formatoCorto,
  lunesDeSemana,
  semanaIso,
  sumarDias,
} from "./fechas";
import {
  FUENTES,
  SEMANAS_DEFECTO,
  SEMANAS_MAX,
  SEMANAS_MIN,
  TIPOS_RESTRICCION,
  VERSION_MOTOR_LOOKAHEAD,
  type ActividadEntrada,
  type ActividadEvaluada,
  type CoberturaFuente,
  type ConsultaEntrada,
  type CumplidaInfo,
  type EntradaLookahead,
  type EstadoActividad,
  type EstadoFuenteEntrada,
  type FuenteDato,
  type LiberaPorResponsable,
  type PendienteDeObra,
  type RequerimientoEntrada,
  type Restriccion,
  type ResultadoLookahead,
  type SemanaLookahead,
  type TarjetaEntrada,
  type TipoRestriccion,
} from "./tipos";

/** Semanas dentro de [3, 6]; cualquier valor inválido cae al defecto (4). */
export function normalizarSemanas(valor: unknown): number {
  const n = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor) : NaN;
  if (!Number.isFinite(n)) return SEMANAS_DEFECTO;
  return Math.min(SEMANAS_MAX, Math.max(SEMANAS_MIN, Math.trunc(n)));
}

const ORDEN_TIPO: Record<TipoRestriccion, number> = {
  predecesora: 0,
  permiso: 1,
  diseno_rfi: 2,
  material: 3,
  equipo: 4,
  mano_obra: 5,
  otro: 6,
  dato_faltante: 7,
};

const SIN_CUADRILLA = /^\s*(sin\s+cuadrilla|sin\s+asignar|—|-)?\s*$/i;

interface Norm {
  a: ActividadEntrada;
  inicio: string | null;
  fin: string | null;
  avance: number | null;
  completa: boolean;
  /** Problemas de fecha detectados al normalizar. */
  problemasFecha: { codigo: string; texto: string }[];
  preds: string[];
}

interface Evaluacion {
  restricciones: Restriccion[];
  cumplidas: CumplidaInfo[];
  estado: EstadoActividad;
  avisos: string[];
  fuentesSinCruce: FuenteDato[];
}

// ── Utilidades internas ──────────────────────────────────────────────────────

function textoONull(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function fechaOrNull(v: unknown): string | null {
  return esFechaISO(v) ? v : null;
}

function normalizarActividad(a: ActividadEntrada): Norm {
  const problemasFecha: Norm["problemasFecha"] = [];
  const inicio = fechaOrNull(a.inicio);
  let fin = fechaOrNull(a.fin);
  if (a.inicio !== null && a.inicio !== undefined && a.inicio !== "" && inicio === null) {
    problemasFecha.push({ codigo: "inicio_invalido", texto: `La fecha de inicio «${String(a.inicio)}» no es válida.` });
  }
  if (a.fin !== null && a.fin !== undefined && a.fin !== "" && fin === null) {
    problemasFecha.push({ codigo: "fin_invalido", texto: `La fecha de término «${String(a.fin)}» no es válida.` });
  }
  if (inicio && fin && compararFechas(fin, inicio) < 0) {
    problemasFecha.push({
      codigo: "fechas_incoherentes",
      texto: `El término (${formatoCorto(fin)}) es anterior al inicio (${formatoCorto(inicio)}).`,
    });
    fin = null;
  }
  const av = typeof a.avance === "number" && Number.isFinite(a.avance) ? Math.min(100, Math.max(0, a.avance)) : null;
  const preds = [...new Set((a.predecesoras ?? []).map((p) => String(p).trim()).filter(Boolean))];
  return { a, inicio, fin, avance: av, completa: av !== null && av >= 100, problemasFecha, preds };
}

function indiceSemana(fecha: string, lunes1: string): number {
  return Math.floor(diasEntre(lunes1, fecha) / 7) + 1;
}

function riesgo(fechaLib: string | null, referencia: string | null): boolean {
  if (fechaLib === null) return true;
  if (referencia === null) return false;
  return compararFechas(fechaLib, referencia) > 0;
}

/** Separa una fecha comprometida en vigente o vencida respecto de hoy. */
function vigenteOVencida(fecha: string | null, hoy: string): { vigente: string | null; vencida: string | null } {
  if (!fecha) return { vigente: null, vencida: null };
  return compararFechas(fecha, hoy) < 0 ? { vigente: null, vencida: fecha } : { vigente: fecha, vencida: null };
}

// ── Detección de ciclos ──────────────────────────────────────────────────────

/** Tarjan iterativo sobre el subgrafo dado (id → predecesoras dentro del subgrafo). */
function componentesFuertes(nodos: string[], preds: Map<string, string[]>): string[][] {
  const indice = new Map<string, number>();
  const bajo = new Map<string, number>();
  const enPila = new Set<string>();
  const pila: string[] = [];
  const resultado: string[][] = [];
  let contador = 0;

  for (const raiz of nodos) {
    if (indice.has(raiz)) continue;
    const trabajo: { n: string; i: number }[] = [{ n: raiz, i: 0 }];
    indice.set(raiz, contador);
    bajo.set(raiz, contador);
    contador++;
    pila.push(raiz);
    enPila.add(raiz);
    while (trabajo.length > 0) {
      const marco = trabajo[trabajo.length - 1];
      const vecinos = preds.get(marco.n) ?? [];
      if (marco.i < vecinos.length) {
        const v = vecinos[marco.i++];
        if (!indice.has(v)) {
          indice.set(v, contador);
          bajo.set(v, contador);
          contador++;
          pila.push(v);
          enPila.add(v);
          trabajo.push({ n: v, i: 0 });
        } else if (enPila.has(v)) {
          bajo.set(marco.n, Math.min(bajo.get(marco.n)!, indice.get(v)!));
        }
      } else {
        if (bajo.get(marco.n) === indice.get(marco.n)) {
          const comp: string[] = [];
          let w: string;
          do {
            w = pila.pop()!;
            enPila.delete(w);
            comp.push(w);
          } while (w !== marco.n);
          resultado.push(comp);
        }
        trabajo.pop();
        const padre = trabajo[trabajo.length - 1];
        if (padre) bajo.set(padre.n, Math.min(bajo.get(padre.n)!, bajo.get(marco.n)!));
      }
    }
  }
  return resultado;
}

// ── Motor ────────────────────────────────────────────────────────────────────

export function calcularLookahead(entrada: EntradaLookahead): ResultadoLookahead {
  const hoy = entrada.hoy;
  if (!esFechaISO(hoy)) throw new RangeError(`«hoy» debe ser una fecha YYYY-MM-DD válida (recibido: ${String(hoy)})`);
  const N = normalizarSemanas(entrada.semanas);
  const semanasParaCuadrilla = Math.max(1, Math.trunc(entrada.semanasParaCuadrilla ?? 2));
  const advertencias: string[] = [];

  // Ventana de N semanas ISO completas, empezando por la semana de hoy.
  const lunes1 = lunesDeSemana(hoy);
  const semanasBase = Array.from({ length: N }, (_, i) => {
    const lunes = sumarDias(lunes1, 7 * i);
    return { indice: i + 1, etiqueta: semanaIso(lunes).etiqueta, lunes, domingo: domingoDeSemana(lunes) };
  });
  const ventana = { desde: lunes1, hasta: semanasBase[N - 1].domingo };
  const domingoSemana1 = semanasBase[0].domingo;

  // ── Normalización de actividades ───────────────────────────────────────────
  const vistos = new Set<string>();
  const normales: Norm[] = [];
  for (const a of entrada.actividades ?? []) {
    const id = textoONull(a?.id);
    if (!id) {
      advertencias.push("Se ignoró una actividad del cronograma sin identificador.");
      continue;
    }
    if (vistos.has(id)) {
      advertencias.push(`El cronograma repite el identificador «${id}»: se usó solo la primera aparición.`);
      continue;
    }
    vistos.add(id);
    normales.push(normalizarActividad({ ...a, id, nombre: textoONull(a.nombre) ?? id }));
  }
  const porId = new Map(normales.map((n) => [n.a.id, n]));

  // ── Fuentes y cobertura ────────────────────────────────────────────────────
  const requerimientos = entrada.requerimientos ?? [];
  const consultas = entrada.consultas ?? [];
  const tarjetas = entrada.tarjetas ?? [];
  const permisos = entrada.permisos ?? [];
  const registrosPorFuente: Record<FuenteDato, number> = {
    cronograma: normales.length,
    requerimientos: requerimientos.length,
    planos_rfi: consultas.length,
    cuadrillas: tarjetas.length,
    permisos: permisos.length,
  };
  const detalleDefecto: Record<FuenteDato, [string, string]> = {
    cronograma: ["Cronograma de la obra.", "No hay cronograma cargado para esta obra."],
    requerimientos: ["Solicitudes de materiales y órdenes de compra de la obra.", "Sin solicitudes ni órdenes de compra para esta obra."],
    planos_rfi: ["Consultas (RDI) de la obra.", "Sin consultas (RDI) registradas para esta obra."],
    cuadrillas: ["Tarjetas del Plan semanal.", "El Plan semanal no tiene tarjetas."],
    permisos: ["Expediente de permisos y trámites de la obra.", "Sin expediente de permisos ni trámites para esta obra."],
  };
  const cobertura: CoberturaFuente[] = FUENTES.map((f) => {
    const dado: EstadoFuenteEntrada | undefined = entrada.fuentes?.[f];
    const conDatos = dado ? dado.conDatos : registrosPorFuente[f] > 0;
    return {
      fuente: f,
      conDatos,
      registros: dado ? dado.registros : registrosPorFuente[f],
      detalle: dado?.detalle ?? detalleDefecto[f][conDatos ? 0 : 1],
    };
  });
  const cubre = (f: FuenteDato) => cobertura.find((c) => c.fuente === f)!.conDatos;

  // Índices
  const reqPorPartida = new Map<string, RequerimientoEntrada[]>();
  for (const r of requerimientos) {
    const lista = reqPorPartida.get(r.partidaId) ?? [];
    lista.push(r);
    reqPorPartida.set(r.partidaId, lista);
  }
  const tarjPorActividad = new Map<string, TarjetaEntrada[]>();
  for (const t of tarjetas) {
    const lista = tarjPorActividad.get(t.actividadId) ?? [];
    lista.push(t);
    tarjPorActividad.set(t.actividadId, lista);
  }
  const consultaVinculada = (c: ConsultaEntrada, n: Norm) =>
    c.actividadIds.includes(n.a.id) || (n.a.partidaId !== null && c.partidaIds.includes(n.a.partidaId));
  const consultaTieneVinculo = (c: ConsultaEntrada) =>
    c.actividadIds.some((id) => porId.has(id)) ||
    c.partidaIds.some((p) => normales.some((n) => n.a.partidaId === p));
  const consultasAbiertasSinVinculo = consultas.filter((c) => c.abierta && !consultaTieneVinculo(c));

  // ── Grafo: orden topológico y ciclos (solo actividades incompletas) ────────
  const incompletas = normales.filter((n) => !n.completa);
  const idsIncompletas = new Set(incompletas.map((n) => n.a.id));
  const predsEnGrafo = new Map<string, string[]>();
  for (const n of incompletas) predsEnGrafo.set(n.a.id, n.preds.filter((p) => idsIncompletas.has(p)));

  const gradoEntrada = new Map<string, number>();
  const sucesores = new Map<string, string[]>();
  for (const n of incompletas) {
    gradoEntrada.set(n.a.id, predsEnGrafo.get(n.a.id)!.length);
    sucesores.set(n.a.id, []);
  }
  for (const n of incompletas) for (const p of predsEnGrafo.get(n.a.id)!) sucesores.get(p)!.push(n.a.id);
  const cola = incompletas.filter((n) => gradoEntrada.get(n.a.id) === 0).map((n) => n.a.id);
  const orden: string[] = [];
  for (let i = 0; i < cola.length; i++) {
    const id = cola[i];
    orden.push(id);
    for (const s of sucesores.get(id)!) {
      const g = gradoEntrada.get(s)! - 1;
      gradoEntrada.set(s, g);
      if (g === 0) cola.push(s);
    }
  }
  const procesados = new Set(orden);
  const sinProcesar = incompletas.map((n) => n.a.id).filter((id) => !procesados.has(id));
  const enCiclo = new Map<string, string[]>(); // id → miembros del ciclo
  if (sinProcesar.length > 0) {
    const subgrafo = new Map<string, string[]>();
    const setSin = new Set(sinProcesar);
    for (const id of sinProcesar) subgrafo.set(id, predsEnGrafo.get(id)!.filter((p) => setSin.has(p)));
    for (const comp of componentesFuertes(sinProcesar, subgrafo)) {
      const autoRef = comp.length === 1 && subgrafo.get(comp[0])!.includes(comp[0]);
      if (comp.length > 1 || autoRef) for (const id of comp) enCiclo.set(id, comp);
    }
  }
  // Orden de evaluación: los procesados por Kahn, luego el resto en orden de entrada.
  const ordenEvaluacion = [...orden, ...sinProcesar];

  // ── Evaluación por actividad ───────────────────────────────────────────────
  const evaluaciones = new Map<string, Evaluacion>();

  const hayConsultasSinVinculoAbiertas = consultasAbiertasSinVinculo.length > 0;

  for (const id of ordenEvaluacion) {
    const n = porId.get(id)!;
    const referencia = n.inicio ? (compararFechas(n.inicio, hoy) < 0 ? hoy : n.inicio) : null;
    const restricciones: Restriccion[] = [];
    const cumplidas: CumplidaInfo[] = [];
    const avisos: string[] = [];
    const fuentesSinCruce: FuenteDato[] = [];

    const agregar = (r: Omit<Restriccion, "id" | "enRiesgo" | "fechaVencida"> & { ref: string; fechaVencida?: string | null }) => {
      const { ref, fechaVencida, ...resto } = r;
      restricciones.push({
        ...resto,
        id: `${id}|${r.tipo}|${ref}`,
        fechaVencida: fechaVencida ?? null,
        enRiesgo: riesgo(r.fechaLiberacion, referencia),
      });
    };

    // (f) Datos faltantes del propio cronograma
    for (const p of n.problemasFecha) {
      agregar({
        ref: p.codigo,
        tipo: "dato_faltante",
        fuente: "cronograma",
        descripcion: p.texto,
        bloqueante: false,
        responsable: n.a.responsable,
        fechaLiberacion: null,
      });
    }
    if (n.inicio === null && !n.problemasFecha.some((p) => p.codigo === "inicio_invalido")) {
      agregar({
        ref: "sin_inicio",
        tipo: "dato_faltante",
        fuente: "cronograma",
        descripcion: "Sin fecha de inicio en el cronograma: no se puede ubicar en las semanas ni evaluar plazos.",
        bloqueante: false,
        responsable: n.a.responsable,
        fechaLiberacion: null,
      });
    } else if (
      n.fin === null &&
      n.inicio !== null &&
      !n.problemasFecha.some((p) => p.codigo === "fin_invalido" || p.codigo === "fechas_incoherentes")
    ) {
      agregar({
        ref: "sin_fin",
        tipo: "dato_faltante",
        fuente: "cronograma",
        descripcion: "Sin fecha de término en el cronograma: no se sabe cuándo libera a sus sucesoras.",
        bloqueante: false,
        responsable: n.a.responsable,
        fechaLiberacion: null,
      });
    }

    // (a) Predecesoras
    const ciclo = enCiclo.get(id);
    if (ciclo) {
      const nombres = ciclo.map((c) => porId.get(c)!.a.nombre);
      const lista = nombres.length > 5 ? `${nombres.slice(0, 5).join(", ")} y ${nombres.length - 5} más` : nombres.join(", ");
      agregar({
        ref: "ciclo",
        tipo: "predecesora",
        fuente: "cronograma",
        descripcion: `Dependencia circular entre predecesoras: ${lista}.`,
        detalle: "El cronograma no se puede ordenar mientras no se corrija la dependencia.",
        bloqueante: true,
        responsable: n.a.responsable,
        fechaLiberacion: null,
      });
    }
    for (const predId of n.preds) {
      const p = porId.get(predId);
      if (!p) {
        agregar({
          ref: predId,
          tipo: "dato_faltante",
          fuente: "cronograma",
          descripcion: `La predecesora «${predId}» no existe en el cronograma.`,
          bloqueante: false,
          responsable: n.a.responsable,
          fechaLiberacion: null,
        });
        continue;
      }
      if (p.completa) {
        cumplidas.push({ tipo: "predecesora", descripcion: `Predecesora «${p.a.nombre}» terminada.` });
        continue;
      }
      if (predId === id) continue; // autorreferencia: ya cubierta por el ciclo
      const pe = evaluaciones.get(predId);
      const comun = { ref: predId, tipo: "predecesora" as const, fuente: "cronograma" as const, bloqueante: true, referencia: { tipo: "actividad", id: predId } };
      if (!pe || enCiclo.has(predId)) {
        if (ciclo?.includes(predId)) continue; // ya descrito arriba
        agregar({
          ...comun,
          descripcion: `Depende de «${p.a.nombre}», que está en una cadena con dependencia circular.`,
          responsable: p.a.responsable,
          fechaLiberacion: null,
        });
      } else if (pe.estado === "bloqueada") {
        agregar({
          ...comun,
          descripcion: `Predecesora «${p.a.nombre}» está bloqueada: su fecha de término no es confiable.`,
          detalle: "Revisa las restricciones de esa actividad.",
          responsable: p.a.responsable,
          fechaLiberacion: null,
        });
      } else if (p.fin === null) {
        agregar({
          ...comun,
          descripcion: `Predecesora «${p.a.nombre}» sin fecha de término en el cronograma.`,
          responsable: p.a.responsable,
          fechaLiberacion: null,
        });
      } else if (compararFechas(p.fin, hoy) < 0) {
        agregar({
          ...comun,
          descripcion: `Predecesora «${p.a.nombre}» debía terminar el ${formatoCorto(p.fin)} y sigue incompleta${p.avance !== null ? ` (${Math.round(p.avance)} %)` : ""}.`,
          responsable: p.a.responsable,
          fechaLiberacion: null,
          fechaVencida: p.fin,
        });
      } else {
        agregar({
          ...comun,
          descripcion: `Predecesora «${p.a.nombre}» termina el ${formatoCorto(p.fin)}.`,
          responsable: p.a.responsable,
          fechaLiberacion: sumarDias(p.fin, 1),
        });
      }
    }

    // (b) Requerimientos de compra (por partida)
    if (n.a.partidaId) {
      for (const r of reqPorPartida.get(n.a.partidaId) ?? []) {
        const etiqueta = `${r.origen === "orden_compra" ? "OC" : "Solicitud"} ${r.numero}`;
        const comun = {
          ref: r.id,
          tipo: "material" as const,
          fuente: "requerimientos" as const,
          bloqueante: true,
          referencia: { tipo: r.origen, id: r.id, numero: r.numero },
        };
        if (r.estado === "recibido") {
          cumplidas.push({ tipo: "material", descripcion: `${etiqueta} recibida: ${r.descripcion}.` });
        } else if (r.estado === "en_camino") {
          const { vigente, vencida } = vigenteOVencida(r.fechaComprometida, hoy);
          agregar({
            ...comun,
            descripcion: `${etiqueta} en camino: ${r.descripcion}.`,
            detalle: r.fechaComprometida === null
              ? "La orden no tiene fecha de entrega registrada."
              : vencida
                ? `La entrega estaba comprometida para el ${formatoCorto(vencida)} y aún no se recibe.`
                : `Entrega comprometida el ${formatoCorto(vigente)}.`,
            responsable: r.responsable,
            fechaLiberacion: vigente,
            fechaVencida: vencida,
          });
        } else if (r.estado === "por_aprobar") {
          agregar({
            ...comun,
            descripcion: `${etiqueta} sin aprobar: ${r.descripcion}.`,
            detalle: "Sin aprobación no hay compra ni fecha de entrega.",
            responsable: r.responsable,
            fechaLiberacion: null,
          });
        } else {
          agregar({
            ...comun,
            descripcion: `${etiqueta} aprobada, sin orden de compra: ${r.descripcion}.`,
            detalle: r.fechaNecesidad ? `La obra lo necesita el ${formatoCorto(r.fechaNecesidad)}.` : undefined,
            responsable: r.responsable,
            fechaLiberacion: null,
          });
        }
      }
    } else if (cubre("requerimientos")) {
      avisos.push("Sin partida del presupuesto vinculada: no se pudo cruzar con solicitudes ni órdenes de compra.");
      fuentesSinCruce.push("requerimientos");
    }
    if (!cubre("requerimientos") && !fuentesSinCruce.includes("requerimientos")) fuentesSinCruce.push("requerimientos");

    // (c) Planos / RDI con vínculo explícito
    for (const c of consultas) {
      if (!consultaVinculada(c, n)) continue;
      const etiqueta = `RDI${c.numero ? ` N°${c.numero}` : ""}`;
      if (!c.abierta) {
        cumplidas.push({ tipo: "diseno_rfi", descripcion: `${etiqueta} respondida: ${c.titulo}.` });
        continue;
      }
      const { vigente, vencida } = vigenteOVencida(c.fechaRespuestaEsperada, hoy);
      agregar({
        ref: c.id,
        tipo: "diseno_rfi",
        fuente: "planos_rfi",
        descripcion: `${etiqueta} abierta: ${c.titulo}.`,
        detalle: c.fechaRespuestaEsperada === null
          ? "La consulta no tiene fecha de respuesta esperada."
          : vencida
            ? `Se esperaba respuesta el ${formatoCorto(vencida)}.`
            : `Respuesta esperada el ${formatoCorto(vigente)}.`,
        bloqueante: true,
        responsable: c.responsable,
        fechaLiberacion: vigente,
        fechaVencida: vencida,
        referencia: { tipo: "rdi", id: c.id, numero: c.numero },
      });
    }
    if (!cubre("planos_rfi") || hayConsultasSinVinculoAbiertas) fuentesSinCruce.push("planos_rfi");

    // (d) Cuadrillas / plan semanal
    const tarjs = (tarjPorActividad.get(id) ?? []).filter((t) => t.estado !== "TERMINADA");
    let conCuadrilla = false;
    for (const t of tarjs) {
      const cuadrilla = textoONull(t.cuadrilla);
      if (cuadrilla && !SIN_CUADRILLA.test(cuadrilla)) {
        conCuadrilla = true;
        cumplidas.push({ tipo: "mano_obra", descripcion: `Cuadrilla «${cuadrilla}» asignada en el Plan semanal.` });
      }
      const bloqueada = t.estado === "BLOQUEADA";
      const textos = t.restricciones.map((x) => x.trim()).filter(Boolean);
      textos.forEach((txt, i) =>
        agregar({
          ref: `${t.id}:${i}`,
          tipo: "otro",
          fuente: "cuadrillas",
          descripcion: txt,
          detalle: "Restricción registrada en una tarjeta del Plan semanal.",
          bloqueante: bloqueada,
          responsable: t.responsable ?? (cuadrilla && !SIN_CUADRILLA.test(cuadrilla) ? cuadrilla : null),
          fechaLiberacion: null,
          referencia: { tipo: "tarjeta_plan_semanal", id: t.id },
        }),
      );
      if (bloqueada && textos.length === 0) {
        agregar({
          ref: `${t.id}:bloqueada`,
          tipo: "otro",
          fuente: "cuadrillas",
          descripcion: "Tarjeta bloqueada en el Plan semanal sin motivo registrado.",
          detalle: "Registra el motivo de la restricción en la tarjeta.",
          bloqueante: true,
          responsable: t.responsable,
          fechaLiberacion: null,
          referencia: { tipo: "tarjeta_plan_semanal", id: t.id },
        });
      }
    }
    if (!cubre("cuadrillas")) {
      fuentesSinCruce.push("cuadrillas");
    } else if (!conCuadrilla && (n.avance === null || n.avance === 0) && n.inicio !== null) {
      const idx = indiceSemana(n.inicio, lunes1);
      if (idx <= semanasParaCuadrilla) {
        agregar({
          ref: "sin_cuadrilla",
          tipo: "mano_obra",
          fuente: "cuadrillas",
          descripcion: "Sin cuadrilla asignada en el Plan semanal.",
          detalle: `Se exige para actividades que arrancan en las próximas ${semanasParaCuadrilla} semanas.`,
          bloqueante: false,
          responsable: null,
          fechaLiberacion: null,
        });
      }
    }

    // (e) Permisos
    for (const p of permisos) {
      if (!p.habilitante) continue;
      if (p.aplicaA !== "obra" && !p.aplicaA.includes(id)) continue;
      if (p.estado === "aprobado") {
        cumplidas.push({ tipo: "permiso", descripcion: `${p.nombre}: aprobado.` });
        continue;
      }
      agregar({
        ref: p.id,
        tipo: "permiso",
        fuente: "permisos",
        descripcion: `${p.nombre}: ${p.estado === "rechazado" ? "rechazado" : "pendiente de aprobación"} (${p.estadoDetalle}).`,
        detalle: p.fechaReferencia
          ? `Plazo de pronunciamiento conocido: ${formatoCorto(p.fechaReferencia)}; no garantiza la aprobación, por eso no se toma como fecha de liberación.`
          : "Sin plazo de pronunciamiento registrado.",
        bloqueante: true,
        responsable: p.responsable,
        fechaLiberacion: null,
        referencia: { tipo: "permiso", id: p.id },
      });
    }
    if (!cubre("permisos")) fuentesSinCruce.push("permisos");

    // Seguimiento (tarjetas creadas desde el lookahead)
    if (entrada.seguimiento) {
      for (const r of restricciones) {
        const t = entrada.seguimiento[r.id];
        if (t) r.tarjetaPlanSemanalId = t;
      }
    }

    restricciones.sort(
      (a, b) =>
        Number(b.bloqueante && b.enRiesgo) - Number(a.bloqueante && a.enRiesgo) ||
        ORDEN_TIPO[a.tipo] - ORDEN_TIPO[b.tipo] ||
        (a.fechaLiberacion ?? "9999-99-99").localeCompare(b.fechaLiberacion ?? "9999-99-99") ||
        a.id.localeCompare(b.id),
    );

    const estado: EstadoActividad = restricciones.some((r) => r.bloqueante && r.enRiesgo)
      ? "bloqueada"
      : restricciones.length > 0
        ? "con_restriccion"
        : "lista";

    evaluaciones.set(id, { restricciones, cumplidas, estado, avisos, fuentesSinCruce: [...new Set(fuentesSinCruce)] });
  }

  // ── Selección de actividades a listar ──────────────────────────────────────
  const evaluadas: ActividadEvaluada[] = [];
  let completadasOmitidas = 0;
  let fueraDeVentana = 0;
  for (const n of normales) {
    if (n.completa) {
      completadasOmitidas++;
      continue;
    }
    const ev = evaluaciones.get(n.a.id)!;
    const inicio = n.inicio;
    const fin = n.fin;
    const superpone =
      inicio !== null &&
      compararFechas(inicio, ventana.hasta) <= 0 &&
      compararFechas(fin ?? inicio, ventana.desde) >= 0;
    const atrasada = fin !== null && compararFechas(fin, ventana.desde) < 0;
    const inicioPasadoSinFin = inicio !== null && fin === null && compararFechas(inicio, ventana.desde) < 0;
    const sinFecha = inicio === null || (inicioPasadoSinFin && !superpone);
    if (!superpone && !atrasada && !sinFecha) {
      fueraDeVentana++;
      continue;
    }

    const semanasTocadas: number[] = [];
    if (superpone && inicio !== null) {
      const fi = compararFechas(inicio, ventana.desde) < 0 ? ventana.desde : inicio;
      const ff = compararFechas(fin ?? inicio, ventana.hasta) > 0 ? ventana.hasta : (fin ?? inicio);
      for (let s = indiceSemana(fi, lunes1); s <= indiceSemana(ff, lunes1); s++) semanasTocadas.push(s);
    }
    evaluadas.push({
      id: n.a.id,
      codigo: textoONull(n.a.codigo),
      nombre: n.a.nombre,
      inicio,
      fin,
      avance: n.avance,
      responsable: n.a.responsable,
      estado: ev.estado,
      restricciones: ev.restricciones,
      cumplidas: ev.cumplidas,
      semanas: semanasTocadas,
      inicioVencido: inicio !== null && compararFechas(inicio, hoy) < 0 && (n.avance === null || n.avance === 0),
      diasAtrasoFin: fin !== null && compararFechas(fin, hoy) < 0 ? diasEntre(fin, hoy) : null,
      atrasada,
      sinFecha,
      avisos: ev.avisos,
      fuentesSinCruce: ev.fuentesSinCruce,
    });
  }
  evaluadas.sort(
    (a, b) =>
      (a.inicio ?? "9999-99-99").localeCompare(b.inicio ?? "9999-99-99") ||
      a.nombre.localeCompare(b.nombre, "es") ||
      a.id.localeCompare(b.id),
  );

  // ── Semanas ────────────────────────────────────────────────────────────────
  const semanas: SemanaLookahead[] = semanasBase.map((s) => {
    const enSemana = evaluadas.filter((a) => a.semanas.includes(s.indice));
    const conteo: Record<EstadoActividad, number> = { lista: 0, con_restriccion: 0, bloqueada: 0 };
    for (const a of enSemana) conteo[a.estado]++;
    return {
      ...s,
      actividades: enSemana.map((a) => ({
        id: a.id,
        inicia: a.inicio !== null && compararFechas(a.inicio, s.lunes) >= 0 && compararFechas(a.inicio, s.domingo) <= 0,
        termina: a.fin !== null && compararFechas(a.fin, s.lunes) >= 0 && compararFechas(a.fin, s.domingo) <= 0,
      })),
      conteo,
    };
  });

  // ── Lo que ya puedes ejecutar ──────────────────────────────────────────────
  const puedesEjecutarYa = evaluadas
    .filter(
      (a) =>
        a.estado === "lista" &&
        !a.sinFecha &&
        (a.atrasada || (a.inicio !== null && compararFechas(a.inicio, domingoSemana1) <= 0)),
    )
    .map((a) => a.id);

  // ── Quién libera qué ───────────────────────────────────────────────────────
  const grupos = new Map<string, LiberaPorResponsable>();
  const porTipo = Object.fromEntries(TIPOS_RESTRICCION.map((t) => [t, 0])) as Record<TipoRestriccion, number>;
  let restriccionesAbiertas = 0;
  let restriccionesEnRiesgo = 0;
  for (const a of evaluadas) {
    for (const r of a.restricciones) {
      restriccionesAbiertas++;
      if (r.enRiesgo) restriccionesEnRiesgo++;
      porTipo[r.tipo]++;
      const clave = r.responsable ?? "";
      const g = grupos.get(clave) ?? { responsable: r.responsable, restricciones: 0, proximaFecha: null, enRiesgo: 0 };
      g.restricciones++;
      if (r.enRiesgo) g.enRiesgo++;
      if (r.fechaLiberacion && (g.proximaFecha === null || compararFechas(r.fechaLiberacion, g.proximaFecha) < 0)) {
        g.proximaFecha = r.fechaLiberacion;
      }
      grupos.set(clave, g);
    }
  }
  const liberaPorResponsable = [...grupos.values()].sort(
    (a, b) =>
      (a.proximaFecha ?? "9999-99-99").localeCompare(b.proximaFecha ?? "9999-99-99") ||
      b.restricciones - a.restricciones ||
      (a.responsable ?? "").localeCompare(b.responsable ?? "", "es"),
  );

  // ── Pendientes de la obra sin vínculo con una actividad ────────────────────
  const pendientesDeObra: PendienteDeObra[] = [];
  for (const c of consultasAbiertasSinVinculo) {
    const dias = c.fechaEmision ? diasEntre(c.fechaEmision, hoy) : null;
    pendientesDeObra.push({
      fuente: "planos_rfi",
      descripcion: `RDI${c.numero ? ` N°${c.numero}` : ""} abierta: ${c.titulo}.`,
      detalle:
        dias !== null && dias >= 0
          ? `Abierta desde el ${formatoCorto(c.fechaEmision)} (${dias} día${dias === 1 ? "" : "s"}). El registro no indica qué actividad afecta.`
          : "El registro no indica qué actividad afecta.",
      responsable: c.responsable,
      fecha: c.fechaRespuestaEsperada,
    });
  }
  for (const p of permisos) {
    if (p.habilitante || p.estado === "aprobado") continue;
    pendientesDeObra.push({
      fuente: "permisos",
      descripcion: `${p.nombre}: ${p.estadoDetalle}.`,
      detalle: "No está vinculado a actividades concretas del cronograma.",
      responsable: p.responsable,
      fecha: p.fechaReferencia,
    });
  }

  // ── Advertencias ───────────────────────────────────────────────────────────
  if (normales.length === 0) {
    advertencias.push("No hay actividades en el cronograma: no hay nada que evaluar.");
  } else if (evaluadas.length === 0) {
    advertencias.push("Ninguna actividad incompleta cae en la ventana, está atrasada o carece de fechas.");
  }
  if (normales.length > 0 && FUENTES.filter((f) => f !== "cronograma").every((f) => !cubre(f))) {
    advertencias.push(
      "Ninguna fuente aparte del cronograma tiene datos: «lista» solo significa que no hay restricciones registradas, no que se hayan verificado.",
    );
  }

  const resumen = {
    actividadesEnVentana: evaluadas.filter((a) => a.semanas.length > 0).length,
    lista: evaluadas.filter((a) => a.estado === "lista").length,
    con_restriccion: evaluadas.filter((a) => a.estado === "con_restriccion").length,
    bloqueada: evaluadas.filter((a) => a.estado === "bloqueada").length,
    sinFecha: evaluadas.filter((a) => a.sinFecha).length,
    atrasadas: evaluadas.filter((a) => a.atrasada).length,
    completadasOmitidas,
    fueraDeVentana,
    restriccionesAbiertas,
    restriccionesEnRiesgo,
    porTipo,
  };

  return {
    versionMotor: VERSION_MOTOR_LOOKAHEAD,
    hoy,
    semanasSolicitadas: N,
    ventana,
    semanas,
    actividades: evaluadas,
    puedesEjecutarYa,
    resumen,
    liberaPorResponsable,
    cobertura,
    pendientesDeObra,
    advertencias,
  };
}

/** Restricciones abiertas de un resultado, con su actividad (para tarjetas y exportes). */
export function restriccionesAbiertas(resultado: ResultadoLookahead): { actividad: ActividadEvaluada; restriccion: Restriccion }[] {
  return resultado.actividades.flatMap((actividad) => actividad.restricciones.map((restriccion) => ({ actividad, restriccion })));
}
