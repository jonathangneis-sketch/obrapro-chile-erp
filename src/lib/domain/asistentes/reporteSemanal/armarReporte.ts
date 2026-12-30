/**
 * Reporte del domingo — armado del snapshot de cifras.
 *
 * `armarCifras(entrada)` es una función PURA: mismos datos de entrada, mismas
 * cifras. Nada aquí lee Firestore ni llama a un modelo. El resultado
 * (`CifrasSemanales`) es el snapshot que se guarda y no se vuelve a calcular: lo
 * que el residente ve el lunes es lo que el sistema sabía el domingo.
 *
 * Datos faltantes: cada ausencia se declara en `faltantes` (con una frase), y la
 * cifra correspondiente queda `null`. No se inventa una curva sin Gantt, ni un
 * SPI sin programa, ni un PPC sin tarjetas.
 */
import {
  avanceRealActual,
  construirSerieCurva,
  calcularSpi,
  domingosEntre,
  programadoEn,
  realAcumuladoDesdePartes,
  redondear,
} from "./curvaS";
import { calcularPartidasAtrasadas } from "./partidasAtrasadas";
import { fechaEnSemana, fechaHoraChile, esFechaISO, sumarDias } from "./semana";
import type {
  AccidenteFuente,
  CifrasSemanales,
  EntradaReporte,
  FaltantesReporte,
  FotosSemana,
  IncidenciaFuente,
  IncidenciasSemana,
  Indicadores,
  MetradoSemana,
  PpcSemana,
  ResumenIncidencias,
} from "./tipos";

export const MAX_ENLACES_FOTOS = 12;
export const MAX_METRADOS = 15;

function normalizarEstado(estado: string): string {
  return estado
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ");
}

/** Estados que cuentan como "abierta" (sin cerrar) para RDI y NCR. */
const ESTADOS_ABIERTOS = new Set([
  "abierta",
  "abierto",
  "pendiente",
  "en revision",
  "en proceso",
  "nueva",
  "nuevo",
]);

export function estaAbierta(estado: string | undefined | null): boolean {
  return ESTADOS_ABIERTOS.has(normalizarEstado(estado ?? ""));
}

export function resumirIncidencias(
  items: IncidenciaFuente[] | null,
  semana: { inicio: string; fin: string },
): ResumenIncidencias {
  if (items === null)
    return { disponible: false, abiertas: 0, nuevasSemana: 0 };
  return {
    disponible: true,
    abiertas: items.filter((i) => estaAbierta(i.estado)).length,
    nuevasSemana: items.filter((i) => fechaEnSemana(i.fecha, semana)).length,
  };
}

function resumirSso(
  items: AccidenteFuente[] | null,
  semana: { inicio: string; fin: string },
): IncidenciasSemana["sso"] {
  if (items === null)
    return {
      disponible: false,
      accidentesSemana: 0,
      diasPerdidosSemana: 0,
      sinResolver: 0,
    };
  const enSemana = items.filter((a) => fechaEnSemana(a.fecha, semana));
  return {
    disponible: true,
    accidentesSemana: enSemana.length,
    diasPerdidosSemana: enSemana.reduce(
      (s, a) => s + (Number.isFinite(a.diasPerdidos) ? a.diasPerdidos : 0),
      0,
    ),
    sinResolver: items.filter((a) => !a.resuelto).length,
  };
}

/**
 * PPC (Porcentaje de Plan Cumplido, Lean): tarjetas TERMINADAS ÷ tarjetas
 * comprometidas a terminar en la semana (fin propuesto dentro de lunes–domingo).
 * Sin tarjetas comprometidas no hay PPC (`null`), no 0 %.
 */
export function calcularPpcSemana(
  tarjetas: EntradaReporte["tarjetas"],
  semana: { inicio: string; fin: string },
): PpcSemana {
  const planificadas = (tarjetas ?? []).filter((t) =>
    fechaEnSemana(t.fin, semana),
  );
  const cumplidas = planificadas.filter((t) => t.estado === "TERMINADA").length;
  return {
    planificadas: planificadas.length,
    cumplidas,
    ppc:
      planificadas.length === 0
        ? null
        : Math.round((cumplidas / planificadas.length) * 100),
  };
}

/** Un enlace que se puede abrir desde el reporte: web, con largo razonable (nunca `data:` ni `blob:`). */
export function esEnlaceFoto(url: string): boolean {
  return /^https?:\/\/\S+$/i.test(url) && url.length <= 2048;
}

function resumirFotos(partes: EntradaReporte["partes"]): FotosSemana {
  const enlaces: string[] = [];
  let total = 0;
  let diasConFotos = 0;
  for (const p of partes) {
    const validas = p.fotosUrls.filter(
      (u) => typeof u === "string" && u.trim() !== "",
    );
    if (validas.length > 0) diasConFotos++;
    total += validas.length;
    for (const u of validas) if (esEnlaceFoto(u.trim())) enlaces.push(u.trim());
  }
  const unicos = [...new Set(enlaces)];
  return {
    total,
    diasConFotos,
    enlaces: unicos.slice(0, MAX_ENLACES_FOTOS),
    sinEnlace: total - enlaces.length,
  };
}

function resumirMetrados(
  partes: EntradaReporte["partes"],
  partidas: EntradaReporte["partidas"],
): MetradoSemana[] {
  const porId = new Map(partidas.map((p) => [p.id, p]));
  const acum = new Map<
    string,
    { nombre: string; unidad: string; cantidad: number }
  >();
  for (const parte of partes) {
    for (const a of parte.avance) {
      if (!(a.cantidadHoy > 0) || !a.partidaId) continue;
      const previo = acum.get(a.partidaId);
      acum.set(a.partidaId, {
        nombre: previo?.nombre ?? a.nombre,
        unidad: previo?.unidad ?? a.unidad,
        cantidad: (previo?.cantidad ?? 0) + a.cantidadHoy,
      });
    }
  }
  return [...acum.entries()]
    .map(([partidaId, v]) => {
      const p = porId.get(partidaId);
      const valor = v.cantidad * (p?.precioUnitario ?? 0);
      return {
        valor,
        fila: {
          partidaId,
          codigo: p?.codigo ?? null,
          nombre: p?.descripcion?.trim() || v.nombre || partidaId,
          unidad: p?.unidad || v.unidad || "",
          cantidadSemana: redondear(v.cantidad, 2),
          cantidadAcumulada:
            typeof p?.cantidadEjecutada === "number"
              ? redondear(p.cantidadEjecutada, 2)
              : null,
          cantidadContrato:
            p && p.cantidad > 0 ? redondear(p.cantidad, 2) : null,
        } satisfies MetradoSemana,
      };
    })
    .sort(
      (a, b) =>
        b.valor - a.valor ||
        b.fila.cantidadSemana - a.fila.cantidadSemana ||
        a.fila.nombre.localeCompare(b.fila.nombre, "es"),
    )
    .slice(0, MAX_METRADOS)
    .map((x) => x.fila);
}

/** Construye el snapshot de cifras de la semana. */
export function armarCifras(e: EntradaReporte): CifrasSemanales {
  const { semana } = e;
  const generadoLocal = fechaHoraChile(e.generadoEn).fecha;
  // Los datos son "al domingo" salvo que el reporte se genere a mitad de semana.
  const generadoEnSemana =
    generadoLocal >= semana.inicio && generadoLocal < semana.fin;
  const fechaCorte = generadoEnSemana ? generadoLocal : semana.fin;
  // El avance actual del presupuesto solo describe la semana si se generó en ella o hasta el lunes siguiente.
  const usarActual =
    generadoLocal >= semana.inicio && generadoLocal <= sumarDias(semana.fin, 1);

  const partesHasta = e.partes.filter(
    (p) => esFechaISO(p.fecha) && p.fecha <= semana.fin,
  );
  const partesSemana = partesHasta.filter((p) =>
    fechaEnSemana(p.fecha, semana),
  );
  const conAvance = partesHasta
    .filter((p) => p.avance.some((a) => a.cantidadHoy > 0))
    .map((p) => p.fecha)
    .sort();
  const primeraConAvance = conAvance[0] ?? null;

  // ── Curva S y avance ───────────────────────────────────────────────────────
  const sinGantt =
    e.curvaProgramada.filter((p) => esFechaISO(p.fecha)).length === 0;
  const domingoAnterior = sumarDias(semana.inicio, -1);
  const fechasHistoricas = [
    ...domingosEntre(
      e.curvaProgramada
        .map((p) => p.fecha)
        .filter(esFechaISO)
        .sort()[0] ?? semana.fin,
      semana.fin,
    ),
    fechaCorte,
    domingoAnterior,
  ];
  const realPorFecha = realAcumuladoDesdePartes(
    partesHasta,
    e.partidas,
    fechasHistoricas,
  );
  const actual = avanceRealActual(e.partidas);

  // Lo programado solo cubre las partidas que están en el Gantt: la curva, la
  // brecha y el SPI comparan el real de esas mismas partidas (igual que la ficha).
  const programadas = new Set(e.idsProgramadas ?? e.partidas.map((p) => p.id));
  const partidasBase = e.partidas.filter((p) => programadas.has(p.id));
  const baseParcial =
    partidasBase.length > 0 && e.partidas.some((p) => p.subtotal > 0 && !programadas.has(p.id));
  const realBasePorFecha = baseParcial
    ? realAcumuladoDesdePartes(partesHasta, partidasBase, fechasHistoricas)
    : realPorFecha;
  const actualBase = baseParcial ? avanceRealActual(partidasBase) : actual;
  const sinPresupuesto = actual.pct === null;

  const realAcumulado =
    usarActual && actual.pct !== null
      ? actual.pct
      : (realPorFecha.get(semana.fin) ?? null);
  const fuenteReal: Indicadores["fuenteReal"] =
    usarActual && actual.pct !== null
      ? actual.fuente
      : realAcumulado !== null
        ? "partes_diarios"
        : "sin_datos";

  // Real al cierre de la semana anterior: el snapshot del reporte previo manda; si no, los partes.
  let realAnterior: number | null =
    e.realCierreSemanaAnterior ?? realPorFecha.get(domingoAnterior) ?? null;
  if (
    realAnterior === null &&
    primeraConAvance !== null &&
    primeraConAvance >= semana.inicio
  )
    realAnterior = 0;

  const realBase = !baseParcial
    ? realAcumulado
    : usarActual && actualBase.pct !== null
      ? actualBase.pct
      : (realBasePorFecha.get(semana.fin) ?? null);
  // El reporte anterior guardó el real de toda la obra: con base parcial se usan los partes.
  const realBaseAnterior = !baseParcial
    ? realAnterior
    : (realBasePorFecha.get(domingoAnterior) ??
      (primeraConAvance !== null && primeraConAvance >= semana.inicio ? 0 : null));

  const programadoAcumulado = programadoEn(e.curvaProgramada, fechaCorte);
  const programadoAnterior = programadoEn(e.curvaProgramada, domingoAnterior);
  const programadoSemana =
    programadoAcumulado !== null && programadoAnterior !== null
      ? redondear(Math.max(0, programadoAcumulado - programadoAnterior), 1)
      : null;
  const realSemana =
    realAcumulado !== null && realAnterior !== null
      ? redondear(realAcumulado - realAnterior, 1)
      : null;

  const indicadores: Indicadores = {
    programadoAcumulado:
      programadoAcumulado === null ? null : redondear(programadoAcumulado, 1),
    realAcumulado,
    ...(baseParcial ? { realProgramado: realBase } : {}),
    programadoSemana,
    realSemana,
    brechaAcumulado:
      realBase !== null && programadoAcumulado !== null
        ? redondear(realBase - redondear(programadoAcumulado, 1), 1)
        : null,
    spiSemanal: calcularSpi(
      realBase !== null && realBaseAnterior !== null
        ? redondear(realBase - realBaseAnterior, 1)
        : null,
      programadoSemana,
    ),
    spiAcumulado: calcularSpi(
      usarActual && actualBase.exacto !== null ? actualBase.exacto : realBase,
      programadoAcumulado,
    ),
    fuenteReal,
  };

  const curva = sinGantt
    ? realAcumulado !== null
      ? [{ fecha: fechaCorte, programado: null, real: realAcumulado }]
      : []
    : construirSerieCurva({
        curvaProgramada: e.curvaProgramada,
        finSemana: semana.fin,
        realPorFecha: realBasePorFecha,
        realActual: actualBase.pct,
        usarActualEnSemana: usarActual,
        fechaCorte,
      });

  // ── Resto de cifras ────────────────────────────────────────────────────────
  const ppc = calcularPpcSemana(e.tarjetas, semana);
  const partidasAtrasadas = calcularPartidasAtrasadas(
    e.tareas,
    e.partidas,
    fechaCorte,
    undefined,
    e.semanaLaboral,
  );
  const fotos = resumirFotos(partesSemana);
  const metrados = resumirMetrados(partesSemana, e.partidas);
  const incidencias: IncidenciasSemana = {
    rdi: resumirIncidencias(e.incidencias.rdi, semana),
    ncr: resumirIncidencias(e.incidencias.ncr, semana),
    sso: resumirSso(e.incidencias.sso, semana),
  };

  // ── Faltantes (frases sin cifras) ──────────────────────────────────────────
  const avisos: string[] = [];
  if (sinGantt) {
    avisos.push(
      e.tareas && e.tareas.length > 0
        ? "Las tareas de la Carta Gantt no están enlazadas a partidas con monto: no hay avance programado con el cual comparar."
        : "La obra no tiene Carta Gantt cargada: no hay curva S programada ni SPI.",
    );
  }
  if (baseParcial)
    avisos.push(
      "Hay partidas del presupuesto sin tarea en la Carta Gantt: la curva S, la brecha y el SPI comparan solo las que están programadas.",
    );
  if (sinPresupuesto)
    avisos.push(
      "La obra no tiene presupuesto con partidas cargado: no se puede calcular el avance real.",
    );
  if (partesSemana.length === 0)
    avisos.push(
      "No hay partes diarios registrados en la semana: no hay fotos ni metrados.",
    );
  if (ppc.planificadas === 0) {
    avisos.push(
      e.tarjetas && e.tarjetas.length > 0
        ? "Ninguna tarjeta del plan semanal estaba comprometida para terminar esta semana: no hay PPC."
        : "La obra no tiene tarjetas en el plan semanal: no hay PPC.",
    );
  }
  if (!sinGantt && e.tareas === null)
    avisos.push(
      "No se pudo leer el detalle de tareas del Gantt: no se listan partidas atrasadas.",
    );
  if (
    !incidencias.rdi.disponible ||
    !incidencias.ncr.disponible ||
    !incidencias.sso.disponible
  ) {
    avisos.push(
      "Alguna fuente de incidencias (RDI, NCR o accidentes) no se pudo leer; se muestra como sin datos, no como cero.",
    );
  }
  if (generadoEnSemana)
    avisos.push(
      "Reporte generado antes del domingo: las cifras llegan hasta la fecha de corte indicada, no hasta el cierre de la semana.",
    );
  if (indicadores.fuenteReal === "cantidadEjecutada") {
    avisos.push(
      "El avance real se derivó de la cantidad ejecutada en los partes diarios porque el presupuesto no tiene el porcentaje de avance cargado.",
    );
  }
  const faltantes: FaltantesReporte = {
    sinGantt,
    sinPresupuesto,
    sinPartesDiarios: partesSemana.length === 0,
    sinPlanSemanal: ppc.planificadas === 0,
    avisos,
  };

  return {
    version: 1,
    proyecto: { id: e.proyecto.id, nombre: e.proyecto.nombre },
    semana,
    corte: e.generadoEn.toISOString(),
    faltantes,
    indicadores,
    curva,
    ppc,
    partidasAtrasadas,
    fotos,
    metrados,
    incidencias,
    partes: {
      diasConParte: partesSemana.length,
      diasCerrados: partesSemana.filter((p) => p.estado === "cerrado").length,
      borradores: partesSemana.filter((p) => p.estado !== "cerrado").length,
      horasPerdidas: partesSemana.reduce(
        (total, p) =>
          total + (Number.isFinite(p.horasPerdidas) ? p.horasPerdidas! : 0),
        0,
      ),
    },
  };
}

/** Fecha hasta la que llegan los datos del snapshot (domingo o el día de generación a mitad de semana). */
export function fechaCorteDe(c: CifrasSemanales): string {
  const local = fechaHoraChile(new Date(c.corte)).fecha;
  return local >= c.semana.inicio && local < c.semana.fin
    ? local
    : c.semana.fin;
}
