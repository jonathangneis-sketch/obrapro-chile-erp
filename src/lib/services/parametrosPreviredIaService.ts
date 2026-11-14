/**
 * ObraPro Chile — Respaldo por IA para leer los indicadores de Previred.
 *
 * Por qué existe: la lectura principal (`leerParametrosPrevired`, en
 * `@/lib/domain/hr/parametrosPrevired`) es un conjunto de regex contra el
 * texto plano de la página. Cada vez que Previred retoca una palabra del
 * banner o una etiqueta, el regex deja de matchear y alguien tiene que leer
 * la alerta, comparar contra la página real y ajustar el patrón a mano —
 * pasó el 31-oct-2026 (el banner perdió un "de" entre "remuneraciones" y el
 * mes) y es la clase de mantenimiento que nunca termina: cualquier redacción
 * nueva vuelve a romperlo aunque el dato siga ahí, sin cambiar de sentido.
 *
 * Este módulo es el RESPALDO, no el reemplazo: el cron intenta primero
 * `leerParametrosPrevired` (gratis, instantáneo, determinista) y solo si esa
 * lectura falla le pasa el mismo texto a un modelo (Gemini, vía la
 * infraestructura compartida de `@/lib/ai/asistentes`) pidiéndole que
 * extraiga EXACTAMENTE los mismos campos, con la misma regla de "no
 * inventes" que ya rige a todos los asistentes (ver `seguridad.ts`): si un
 * campo no aparece tal cual en el texto, se deja `null` — nunca se calcula,
 * nunca se estima, nunca se repite el valor del mes anterior — y esta
 * función lo reporta como faltante, igual que el camino por regex.
 *
 * Por qué es seguro agregar esto: la salida de ESTE módulo (venga de regex o
 * de IA) sigue pasando por `validarParametrosPrevired` antes de escribirse
 * en Firestore — rangos razonables, variación máxima contra el mes anterior,
 * cruce UF × pesos. Si el modelo alucinara un número, esa validación ya
 * existente lo rechaza igual que rechazaría un error de regex: el cron sigue
 * fallando cerrado. La IA nunca escribe directo a Firestore ni se salta esa
 * validación.
 */

import { z } from "zod";
import {
  armarMensajeUsuario,
  construirSistema,
  esquemaGeminiDesdeZod,
  generarJSON,
} from "@/lib/ai/asistentes";
import { ErrorAsistente } from "@/lib/ai/asistentes/tipos";
import {
  CLAVES_AFP_ESPERADAS,
  FUENTE_PREVIRED,
  NOMBRES_AFP,
  type LecturaPrevired,
  type TasaAfpLeida,
} from "@/lib/domain/hr/parametrosPrevired";

const TasaAfpIaSchema = z.object({
  clave: z.enum([...CLAVES_AFP_ESPERADAS]),
  tasaTrabajador: z
    .number()
    .nullable()
    .describe(
      "Cargo del trabajador para esta AFP, como fracción (11,44% → 0.1144, NO 11.44). null si esta AFP no aparece en el documento con sus tres porcentajes.",
    ),
  tasaEmpleador: z
    .number()
    .nullable()
    .describe("Cargo del empleador para esta AFP, como fracción (0,1% → 0.001)."),
  tasaTotal: z
    .number()
    .nullable()
    .describe("Total a pagar para esta AFP, como fracción."),
});

const ParametrosPreviredIaSchema = z.object({
  periodo: z
    .string()
    .nullable()
    .describe(
      'Período de las REMUNERACIONES que indica el documento (no el de las cotizaciones, que suele ser un mes después), en formato "YYYY-MM". Ejemplo: "remuneraciones de octubre de 2026" o "remuneraciones octubre 2026" → "2026-10". null si el documento no indica un período de remuneraciones.',
    ),
  rentaMinima: z
    .number()
    .nullable()
    .describe(
      "Renta mínima imponible para trabajadores dependientes e independientes, en pesos chilenos enteros (sin puntos de miles ni símbolo $). null si no aparece.",
    ),
  topeAfpUF: z.number().nullable().describe("Tope imponible para afiliados a una AFP, en UF (ej: 90)."),
  topeAfpPesos: z
    .number()
    .nullable()
    .describe("El mismo tope imponible AFP, en pesos chilenos enteros (sin puntos ni símbolo $)."),
  topeIpsUF: z.number().nullable().describe("Tope imponible para afiliados al IPS (ex INP), en UF."),
  topeCesantiaUF: z.number().nullable().describe("Tope imponible del seguro de cesantía, en UF."),
  tasasAfp: z
    .array(TasaAfpIaSchema)
    .describe(
      "Una entrada por cada AFP vigente (Capital, Cuprum, Habitat, Modelo, PlanVital, ProVida, Uno) que el documento muestre con sus tres porcentajes (trabajador/empleador/total). No inventes una AFP que no esté en el documento ni omitas una que sí esté.",
    ),
});

/**
 * Lee los indicadores de Previred con un modelo, a partir del MISMO texto
 * (ya aplanado con `htmlATexto`) que recibió `leerParametrosPrevired`.
 * Devuelve la misma forma (`LecturaPrevired`) para que el cron trate ambos
 * caminos de lectura de manera idéntica a partir de ahí.
 *
 * Puede lanzar `ErrorAsistente` (p. ej. `ia_no_configurada` si no hay
 * `GEMINI_API_KEY`, `ia_timeout`, `ia_no_disponible`, `salida_invalida`) —
 * el llamador debe capturarlo y tratarlo igual que una lectura por regex
 * fallida (alertar con lo que ya se sabía que faltaba).
 */
export async function leerParametrosPreviredConIA(
  textoPlano: string,
  leidoEl: string,
  opciones: {
    /**
     * Tiempo total máximo para el respaldo por IA. El cron tiene 60 s en total
     * y el tiempo por defecto del asistente es 60 s POR MODELO (con varios
     * modelos de respaldo): sin este tope el cron se cortaba por tiempo antes
     * de poder alertar (error en producción del 13-nov-2026).
     */
    presupuestoMs?: number;
  } = {},
): Promise<LecturaPrevired> {
  const presupuestoMs = Math.max(1_000, opciones.presupuestoMs ?? 30_000);
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const plazo = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(
      () =>
        rechazar(
          new ErrorAsistente("ia_timeout", "La lectura de respaldo por IA no terminó a tiempo.", {
            detalleInterno: `presupuesto ${presupuestoMs} ms`,
          }),
        ),
      presupuestoMs,
    );
  });
  const { datos } = await Promise.race([
    generarJSONPrevired(textoPlano, Math.min(20_000, presupuestoMs)),
    plazo,
  ]).finally(() => clearTimeout(temporizador));
  return interpretarLecturaIA(datos, leidoEl);
}

function generarJSONPrevired(textoPlano: string, timeoutMs: number) {
  return generarJSON({
    timeoutMs,
    reintentosValidacion: 0,
    sistema: construirSistema(
      [
        "Tu tarea es leer la tabla oficial de «Indicadores Previsionales» de Previred (Chile) y extraer los valores EXACTOS que aparecen en el documento adjunto.",
        "No calcules nada, no completes con tu conocimiento general de memoria y no repitas un valor de un mes anterior que recuerdes: usa únicamente lo que está escrito en el documento de esta solicitud.",
        "Los porcentajes de las AFP van como fracción decimal, no como número entero de porcentaje.",
        "Si un campo no aparece de forma clara y literal en el documento, su valor es null. Dejar null es la respuesta correcta cuando algo no está; inventar un número ahí es un error grave porque alimenta el cálculo de liquidaciones de sueldo reales.",
      ].join("\n"),
    ),
    usuario: armarMensajeUsuario({
      consulta:
        "Extrae el período de las remuneraciones, la renta mínima imponible, los 3 topes imponibles (AFP, IPS, seguro de cesantía) y las tasas de las 7 AFP vigentes (Capital, Cuprum, Habitat, Modelo, PlanVital, ProVida, Uno).",
      documentos: [{ etiqueta: "Indicadores Previsionales Previred", texto: textoPlano }],
    }),
    esquemaGemini: esquemaGeminiDesdeZod(ParametrosPreviredIaSchema),
    zodSchema: ParametrosPreviredIaSchema,
    temperatura: 0,
  });
}

function interpretarLecturaIA(
  datos: z.infer<typeof ParametrosPreviredIaSchema>,
  leidoEl: string,
): LecturaPrevired {
  const faltantes: string[] = [];

  if (!datos.periodo || !/^\d{4}-(0[1-9]|1[0-2])$/.test(datos.periodo)) {
    faltantes.push("período de las remuneraciones");
  }
  if (datos.rentaMinima == null) {
    faltantes.push("renta mínima imponible (dependientes e independientes)");
  }
  if (datos.topeAfpUF == null || datos.topeAfpPesos == null) {
    faltantes.push("tope imponible AFP");
  }
  if (datos.topeIpsUF == null) {
    faltantes.push("tope imponible IPS");
  }
  if (datos.topeCesantiaUF == null) {
    faltantes.push("tope imponible seguro de cesantía");
  }

  const tasasAfp: TasaAfpLeida[] = [];
  for (const clave of CLAVES_AFP_ESPERADAS) {
    const t = datos.tasasAfp.find((x) => x.clave === clave);
    if (!t || t.tasaTrabajador == null || t.tasaEmpleador == null || t.tasaTotal == null) {
      faltantes.push(`tasa de ${NOMBRES_AFP[clave]}`);
      continue;
    }
    tasasAfp.push({
      clave,
      tasaTrabajador: t.tasaTrabajador,
      tasaEmpleador: t.tasaEmpleador,
      tasaTotal: t.tasaTotal,
    });
  }

  if (faltantes.length > 0) return { parametros: null, faltantes };

  return {
    parametros: {
      periodo: datos.periodo as string,
      rentaMinima: datos.rentaMinima as number,
      topeAfpUF: datos.topeAfpUF as number,
      topeAfpPesos: datos.topeAfpPesos as number,
      topeIpsUF: datos.topeIpsUF as number,
      topeCesantiaUF: datos.topeCesantiaUF as number,
      tasasAfp,
      fuente: FUENTE_PREVIRED,
      leidoEl,
    },
    faltantes: [],
  };
}
