/**
 * Lookahead — resumen ejecutivo OPCIONAL redactado por IA (parte pura).
 *
 * El valor del asistente está en el motor determinista; la IA solo redacta
 * sobre el resultado YA CALCULADO. Este módulo arma los datos que se le
 * entregan, define el esquema de salida y comprueba (en código) que el texto
 * no traiga cifras que no estén en los datos.
 *
 * Sin dependencias de servidor: lo usan el servicio (servidor) y los tests.
 */

import { z } from "zod";
import { formatoCorto } from "./fechas";
import { ETIQUETA_TIPO } from "./tarjetas";
import type { ActividadEvaluada, FuenteDato, ResultadoLookahead } from "./tipos";

/** Súbela al cambiar el prompt, el esquema o los datos que se entregan. */
export const VERSION_PROMPT_LOOKAHEAD = "lookahead-resumen@v1";

export const SalidaResumenSchema = z.object({
  resumen: z
    .string()
    .max(3500)
    .describe(
      "Resumen ejecutivo en español de Chile, 3 a 5 párrafos cortos: qué actividades no pueden arrancar y por qué, quién debe liberar cada restricción y para cuándo, qué sí se puede ejecutar ya y qué fuentes de datos faltan. Solo usa datos entregados.",
    ),
  accionesSugeridas: z
    .array(z.string().max(300))
    .max(6)
    .describe("Acciones concretas para esta semana, una por línea, cada una basada en una restricción de los datos."),
});
export type SalidaResumen = z.infer<typeof SalidaResumenSchema>;

export const INSTRUCCIONES_RESUMEN = [
  "Eres el asistente de planificación de una constructora. Recibes el resultado de un lookahead de varias semanas ya calculado por el sistema y redactas un resumen ejecutivo para el residente de obra.",
  "Cíñete a los datos entregados: no agregues cifras, fechas, nombres, montos ni causas que no estén en ellos, y no recalcules nada.",
  "Escribe las fechas exactamente como aparecen (dd-mm-aaaa). Si un dato figura como null o 'sin fecha', di que no hay fecha comprometida; no la supongas.",
  "Prioriza: (1) actividades bloqueadas, empezando por las más próximas; (2) quién libera cada restricción y para cuándo; (3) lo que ya se puede ejecutar; (4) fuentes sin datos, que limitan la confianza del análisis.",
  "No menciones herramientas de IA ni al sistema que generó los datos. Tono directo, sin adornos.",
  "Responde únicamente con el JSON del formato pedido.",
].join("\n");

const MAX_ACTIVIDADES = 40;
const MAX_LISTAS = 15;
const MAX_RESPONSABLES = 10;
const MAX_PENDIENTES = 10;

const ETIQUETA_FUENTE: Record<FuenteDato, string> = {
  cronograma: "Cronograma",
  requerimientos: "Solicitudes y órdenes de compra",
  planos_rfi: "Planos y RDI",
  cuadrillas: "Cuadrillas (Plan semanal)",
  permisos: "Permisos",
};

export interface DatosResumen {
  hoy: string;
  ventana: { desde: string; hasta: string; semanas: number };
  totales: Record<string, number>;
  semanas: { numeroSemana: number; etiqueta: string; del: string; al: string; listas: number; conRestriccion: number; bloqueadas: number }[];
  actividadesConRestriccion: {
    nombre: string;
    estado: string;
    inicio: string;
    termino: string;
    restricciones: { tipo: string; descripcion: string; quienLibera: string; fechaLiberacion: string; llegaATiempo: boolean }[];
  }[];
  actividadesOmitidasDeLaLista: number;
  puedenEjecutarseYa: string[];
  quienLibera: { responsable: string; restricciones: number; fechaMasProxima: string; noLleganATiempo: number }[];
  fuentesSinDatos: string[];
  pendientesDeObraSinActividad: string[];
}

const ORDEN_ESTADO: Record<string, number> = { bloqueada: 0, con_restriccion: 1, lista: 2 };

/** Datos compactos y ya formateados que se entregan al modelo. Determinista. */
export function construirDatosResumen(r: ResultadoLookahead): DatosResumen {
  const nombreDe = new Map(r.actividades.map((a) => [a.id, a.nombre]));
  const conRestriccion: ActividadEvaluada[] = r.actividades
    .filter((a) => a.estado !== "lista")
    .sort(
      (a, b) =>
        ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado] ||
        (a.inicio ?? "9999-99-99").localeCompare(b.inicio ?? "9999-99-99") ||
        a.id.localeCompare(b.id),
    );
  return {
    hoy: formatoCorto(r.hoy),
    ventana: { desde: formatoCorto(r.ventana.desde), hasta: formatoCorto(r.ventana.hasta), semanas: r.semanasSolicitadas },
    totales: {
      actividadesEnLaVentana: r.resumen.actividadesEnVentana,
      listas: r.resumen.lista,
      conRestriccion: r.resumen.con_restriccion,
      bloqueadas: r.resumen.bloqueada,
      sinFecha: r.resumen.sinFecha,
      atrasadas: r.resumen.atrasadas,
      restriccionesAbiertas: r.resumen.restriccionesAbiertas,
      restriccionesQueNoLleganATiempo: r.resumen.restriccionesEnRiesgo,
    },
    semanas: r.semanas.map((s) => ({
      numeroSemana: s.indice,
      etiqueta: s.etiqueta,
      del: formatoCorto(s.lunes),
      al: formatoCorto(s.domingo),
      listas: s.conteo.lista,
      conRestriccion: s.conteo.con_restriccion,
      bloqueadas: s.conteo.bloqueada,
    })),
    actividadesConRestriccion: conRestriccion.slice(0, MAX_ACTIVIDADES).map((a) => ({
      nombre: a.nombre,
      estado: a.estado,
      inicio: formatoCorto(a.inicio),
      termino: formatoCorto(a.fin),
      restricciones: a.restricciones.slice(0, 6).map((x) => ({
        tipo: ETIQUETA_TIPO[x.tipo],
        descripcion: x.descripcion,
        quienLibera: x.responsable ?? "sin responsable asignado",
        fechaLiberacion: x.fechaLiberacion ? formatoCorto(x.fechaLiberacion) : "sin fecha comprometida",
        llegaATiempo: !x.enRiesgo,
      })),
    })),
    actividadesOmitidasDeLaLista: Math.max(0, conRestriccion.length - MAX_ACTIVIDADES),
    puedenEjecutarseYa: r.puedesEjecutarYa.slice(0, MAX_LISTAS).map((id) => nombreDe.get(id) ?? id),
    quienLibera: r.liberaPorResponsable.slice(0, MAX_RESPONSABLES).map((g) => ({
      responsable: g.responsable ?? "sin responsable asignado",
      restricciones: g.restricciones,
      fechaMasProxima: g.proximaFecha ? formatoCorto(g.proximaFecha) : "sin fecha comprometida",
      noLleganATiempo: g.enRiesgo,
    })),
    fuentesSinDatos: r.cobertura.filter((c) => !c.conDatos).map((c) => ETIQUETA_FUENTE[c.fuente]),
    pendientesDeObraSinActividad: r.pendientesDeObra.slice(0, MAX_PENDIENTES).map((p) => p.descripcion),
  };
}

function numerosDe(texto: string): Set<string> {
  const salida = new Set<string>();
  for (const m of texto.matchAll(/\d+(?:[.,]\d+)?/g)) {
    const t = m[0];
    salida.add(t);
    const entero = /^\d+$/.test(t) ? String(Number(t)) : t.replace(",", ".");
    salida.add(entero);
  }
  return salida;
}

/**
 * Cifras del texto generado que NO aparecen en los datos entregados (principio 1:
 * ningún número sale del modelo). Vacío = el texto solo repite cifras de los datos.
 */
export function cifrasNoRespaldadas(textos: readonly string[], datos: unknown): string[] {
  const permitidas = numerosDe(JSON.stringify(datos));
  const ajenas: string[] = [];
  for (const t of textos) {
    for (const m of t.matchAll(/\d+(?:[.,]\d+)?/g)) {
      const tok = m[0];
      const norm = /^\d+$/.test(tok) ? String(Number(tok)) : tok.replace(",", ".");
      if (!permitidas.has(tok) && !permitidas.has(norm) && !ajenas.includes(tok)) ajenas.push(tok);
    }
  }
  return ajenas;
}
