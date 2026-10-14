/**
 * Esquema de salida del modelo para el Revisor de contratos (zod 4).
 *
 * Es a la vez (a) la validación autoritativa de lo que devuelve el modelo y
 * (b) el `responseSchema` de Gemini (vía `esquemaGeminiDesdeZod`): los
 * `.describe()` son las instrucciones por campo. Todo lo que el modelo
 * afirma sobre un documento lleva una cita; lo que no encuentra va en
 * `noEncontrado` (no se rellena).
 *
 * Regla de fondo: el modelo EXTRAE cifras tal como están escritas; el código
 * las contrasta con la cita y calcula (ver penalidades.ts).
 */
import { z } from "zod";
import { CitaSchema } from "@/lib/ai/asistentes/citas";
import { CATEGORIAS_RIESGO, SEVERIDADES, TIPOS_IMPACTO } from "./constantes";

export const UnidadSchema = z
  .enum(["CLP", "UF", "UTM", "USD", "no_determinada"])
  .describe(
    "Unidad del monto SOLO si el texto la dice explícitamente ('$', 'pesos' = CLP; 'UF'; 'UTM'; 'USD'/'dólares'). Si no la dice o es ambigua: 'no_determinada'. NUNCA la supongas.",
  );

export const MontoSchema = z.object({
  valor: z
    .number()
    .nullable()
    .describe("Valor numérico del monto sin separadores (1.500.000 → 1500000; 1,5 → 1.5). null si no aparece."),
  unidad: UnidadSchema,
  texto: z.string().describe("La cifra tal como está escrita en el documento, p. ej. '1.500 UF'."),
});

export const TasaSchema = z.object({
  valor: z.number().nullable().describe("Valor de la tasa tal como está escrito (0,5 → 0.5; 5 por mil → 5). null si no aparece."),
  expresadaEn: z
    .enum(["porcentaje", "por_mil", "no_determinada"])
    .describe("'porcentaje' si dice % o 'por ciento'; 'por_mil' si dice 'por mil' o ‰; 'no_determinada' si no queda claro."),
  texto: z.string().describe("La tasa tal como está escrita en el documento, p. ej. '5 por mil'."),
});

export const PenalidadModeloSchema = z.object({
  id: z.string().describe("Identificador corto y único dentro de esta respuesta: 'p1', 'p2'…"),
  descripcion: z.string().describe("Qué multa es, en una frase (p. ej. 'Multa diaria por atraso en la entrega final')."),
  cita: CitaSchema,
  modalidad: z
    .enum(["tasa_sobre_base", "monto_fijo_por_periodo", "monto_unico"])
    .describe("'tasa_sobre_base': un % o por mil de un monto; 'monto_fijo_por_periodo': una suma fija por cada día/semana/mes; 'monto_unico': una multa de una sola vez."),
  base: z
    .enum(["monto_contrato", "monto_indicado", "no_determinada"])
    .describe("Sobre qué se aplica la tasa: el monto del contrato, un monto explícito en la cláusula (ponlo en montoBase) o no queda claro."),
  montoBase: MontoSchema.nullable().describe("Solo si base = 'monto_indicado'."),
  tasa: TasaSchema.nullable().describe("Solo si modalidad = 'tasa_sobre_base' (o monto único como tasa)."),
  montoPeriodo: MontoSchema.nullable().describe("Solo si modalidad = 'monto_fijo_por_periodo' o 'monto_unico' con monto."),
  periodicidad: z
    .enum(["diaria", "semanal", "mensual", "por_evento", "no_determinada"])
    .describe("Cada cuánto se aplica la multa: por cada día / semana / mes de atraso; 'por_evento' si es por cada incumplimiento."),
  tipoDias: z.enum(["corridos", "habiles", "no_determinado"]).describe("Si los días son corridos o hábiles según el texto."),
  fraccion: z
    .enum(["periodo_o_fraccion", "solo_completos", "no_determinada"])
    .describe("'periodo_o_fraccion' si dice 'por cada semana o fracción'; 'solo_completos' si solo cuentan períodos completos."),
  tope: z
    .object({
      porcentaje: z.number().nullable().describe("Tope como % de la base ('hasta el 10 % del monto del contrato' → 10)."),
      monto: MontoSchema.nullable().describe("Tope como monto absoluto."),
      texto: z.string().describe("El tope tal como está escrito."),
    })
    .nullable()
    .describe("Tope de la multa si el texto lo establece; null si no hay tope."),
});

export const RiesgoModeloSchema = z.object({
  categoria: z.enum(CATEGORIAS_RIESGO).describe("Categoría del riesgo."),
  clausula: z.string().describe("Número o título de la cláusula/artículo donde está ('Art. 14', 'Cláusula Octava'). 's/n' si no lo tiene."),
  titulo: z.string().describe("Título corto del riesgo (máx. 12 palabras)."),
  descripcion: z.string().describe("Por qué es un riesgo para el contratista, en 1-3 frases, SIN cifras que no estén en la cita."),
  severidad: z.enum(SEVERIDADES).describe("alta: puede costar dinero o plazo relevante o inviabilizar la oferta; media: exige gestión; baja: informativo."),
  impacto: z.object({
    tipo: z.enum(TIPOS_IMPACTO).describe("Qué se ve afectado: dinero, plazo, ambos o no cuantificable con el texto."),
    descripcion: z.string().describe("Impacto en palabras. NO calcules montos: si es una multa, enlázala con penalidadId y el sistema calcula."),
    penalidadId: z.string().nullable().describe("Id de una penalidad de 'parametrosPenalidad' que cuantifica este riesgo; null si no aplica."),
  }),
  accionSugerida: z.string().describe("Acción concreta recomendada: consultar, negociar, presupuestar, reservar, descartar la oferta…"),
  cita: CitaSchema,
});

export const ConflictoModeloSchema = z.object({
  tema: z.string().describe("Materia en que se contradicen (plazo, multa, garantía…)."),
  descripcion: z.string().describe("Qué dice cada lado y por qué no se pueden cumplir ambos."),
  severidad: z.enum(SEVERIDADES),
  citaA: CitaSchema.describe("Cita textual del primer lado del conflicto."),
  citaB: CitaSchema.describe("Cita textual del otro lado (otro documento, o otra cláusula del mismo)."),
  accionSugerida: z.string().describe("Cómo resolverlo (p. ej. formular consulta, aplicar el orden de prelación si el documento lo fija)."),
});

export const NoEncontradoModeloSchema = z.object({
  categoria: z.enum(CATEGORIAS_RIESGO),
  tema: z.string().describe("Tema de la lista de revisión que NO está en los documentos entregados."),
  detalle: z.string().describe("Qué se buscó y por qué importa que no esté (sin inventar su contenido)."),
});

export const DatosContratoModeloSchema = z.object({
  montoContrato: MontoSchema.extend({ cita: CitaSchema }).nullable().describe("Monto del contrato / presupuesto oficial si el texto lo declara."),
  plazoContractual: z
    .object({
      dias: z.number().nullable().describe("Plazo de ejecución en días, tal como está escrito."),
      tipoDias: z.enum(["corridos", "habiles", "no_determinado"]),
      texto: z.string().describe("El plazo tal como está escrito."),
      cita: CitaSchema,
    })
    .nullable()
    .describe("Plazo de ejecución de las obras si el texto lo declara."),
});

export const SalidaModeloSchema = z.object({
  datosContrato: DatosContratoModeloSchema,
  riesgos: z.array(RiesgoModeloSchema).max(40).describe("Riesgos hallados, cada uno con su cita. Máximo 40; prioriza los más graves."),
  parametrosPenalidad: z.array(PenalidadModeloSchema).max(12).describe("Parámetros de cada cláusula de multa/penalidad encontrada."),
  conflictos: z.array(ConflictoModeloSchema).max(15).describe("Contradicciones entre documentos (o entre cláusulas), con la cita de AMBOS lados."),
  noEncontrado: z.array(NoEncontradoModeloSchema).max(30).describe("Temas de la lista de revisión que los documentos NO tratan. Obligatorio: nunca omitas un tema ausente."),
});

export type SalidaModelo = z.infer<typeof SalidaModeloSchema>;
export type RiesgoModelo = z.infer<typeof RiesgoModeloSchema>;
export type ConflictoModelo = z.infer<typeof ConflictoModeloSchema>;
export type PenalidadModelo = z.infer<typeof PenalidadModeloSchema>;
export type NoEncontradoModelo = z.infer<typeof NoEncontradoModeloSchema>;
