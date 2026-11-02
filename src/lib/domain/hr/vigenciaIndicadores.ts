/**
 * OBRAPRO CHILE — Registro de vigencia de los valores legales
 *
 * PROBLEMA QUE RESUELVE: todos los errores encontrados en la auditoría del
 * 2026-09-20 fueron de la misma familia — un valor legal quemado en el
 * código que quedó viejo sin que nadie se enterara. La UTM de respaldo
 * llevaba meses 8% abajo, la cotización de la Ley 21.735 llevaba dos meses
 * siendo obligatoria sin existir en el sistema, y la cita legal del ingreso
 * mínimo apuntaba a una ley derogada.
 *
 * CÓMO LO RESUELVE: cada valor legal declara acá cuándo se verificó, contra
 * qué fuente oficial, cada cuánto hay que revisarlo y —cuando se sabe— la
 * fecha en que cambia por calendario legal. `indicadoresPorRevisar()`
 * devuelve los que están vencidos, y hay un test que falla cuando la lista
 * no está vacía: el envejecimiento deja de ser silencioso y se convierte en
 * un build rojo.
 *
 * REGLA: este módulo NUNCA inventa ni estima un valor. Solo avisa que hay
 * que ir a buscarlo a la fuente oficial. Un número adivinado en una
 * liquidación es peor que un aviso molesto.
 */

import type { NormaLegal } from "@/lib/normativa/registroVigencias";

/** Cadencia real con que cada fuente publica cambios. */
export const REVISION = {
  /** Previred publica indicadores todos los meses. */
  MENSUAL: 31,
  /** Valores que se reajustan un par de veces al año o por licitación. */
  SEMESTRAL: 183,
  /** Topes y tablas que se fijan una vez al año. */
  ANUAL: 366,
} as const;

export interface IndicadorVigencia {
  /** Identificador estable del valor (no cambia aunque cambie el monto). */
  clave: string;
  /** Qué es, en una línea. */
  descripcion: string;
  /** Fecha "YYYY-MM-DD" en que se verificó contra la fuente. */
  verificadoEl: string;
  /** URL oficial donde se comprueba. Nunca una fuente secundaria. */
  fuente: string;
  /** Cada cuántos días corresponde volver a mirar la fuente. */
  revisarCadaDias: number;
  /**
   * Fecha "YYYY-MM-DD" en que el valor cambia por calendario legal ya
   * publicado, cuando se conoce. Llegada esa fecha el indicador queda por
   * revisar aunque no se haya cumplido `revisarCadaDias`.
   */
  cambiaPorCalendarioEl?: string;
  /** Identificador de la norma legal de respaldo en el registro maestro. */
  normaLegalId?: NormaLegal["id"];
}

/**
 * Los valores legales de `previredIndicadores.ts` y sus fuentes. Al
 * actualizar un valor hay que mover también su `verificadoEl` — si no, el
 * test de vigencia sigue rojo, que es justamente la idea.
 */
export const REGISTRO_VIGENCIA_INDICADORES: readonly IndicadorVigencia[] = [
  {
    clave: "tasas_afp",
    descripcion:
      "Tasa total del trabajador por AFP (10% obligatorio + comisión)",
    verificadoEl: "2026-10-22",
    fuente: "https://www.previred.com/indicadores-previsionales/",
    revisarCadaDias: REVISION.MENSUAL,
  },
  {
    clave: "topes_imponibles",
    descripcion:
      "Tope imponible AFP/salud (90 UF) y seguro de cesantía (135,2 UF)",
    verificadoEl: "2026-10-22",
    fuente:
      "https://www.spensiones.cl/portal/institucional/594/w3-article-16921.html",
    revisarCadaDias: REVISION.ANUAL,
    // La Superintendencia fija los topes definitivos a comienzos de cada año.
    cambiaPorCalendarioEl: "2027-02-01",
  },
  {
    clave: "imm",
    normaLegalId: "ley-21830",
    descripcion: "Ingreso mínimo mensual (base de la gratificación legal)",
    verificadoEl: "2026-10-22",
    fuente: "https://www.dt.gob.cl/portal/1628/w3-article-60141.html",
    revisarCadaDias: REVISION.SEMESTRAL,
  },
  {
    clave: "utm_fallback",
    descripcion:
      "UTM de respaldo para el impuesto único si falla el cron de indicadores",
    verificadoEl: "2026-10-22",
    fuente: "https://www.sii.cl/valores_y_fechas/utm/utm2026.htm",
    revisarCadaDias: REVISION.MENSUAL,
  },
  {
    clave: "sis",
    descripcion: "Seguro de Invalidez y Sobrevivencia, de cargo del empleador",
    verificadoEl: "2026-10-22",
    fuente:
      "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-9917.html",
    revisarCadaDias: REVISION.SEMESTRAL,
  },
  {
    clave: "reforma_ley_21735",
    normaLegalId: "ley-21735",
    descripcion:
      "Cotización del empleador de la reforma previsional (3,5% desde agosto 2026)",
    verificadoEl: "2026-10-22",
    fuente:
      "https://www.spensiones.cl/portal/institucional/594/w3-propertyvalue-10906.html",
    revisarCadaDias: REVISION.SEMESTRAL,
    // La tasa sube por tramos anuales; el siguiente escalón se espera en la
    // misma fecha aniversario de la entrada en vigencia.
    cambiaPorCalendarioEl: "2027-08-01",
  },
  {
    clave: "impuesto_unico_tramos",
    descripcion: "Tramos del impuesto único de segunda categoría (Art. 43 LIR)",
    verificadoEl: "2026-10-22",
    // URL corregida 2026-10-22: la anterior (…/impuesto_2da_categoria/
    // impuesto2da_categoria.htm) devolvía 404. Esta es la página anual vigente.
    fuente:
      "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2026.htm",
    revisarCadaDias: REVISION.ANUAL,
  },
  {
    clave: "jornada_ley_21561",
    normaLegalId: "ley-21561",
    descripcion: "Jornada ordinaria semanal máxima (45 → 44 → 42 → 40 horas)",
    // Minisitio oficial de la Dirección del Trabajo sobre la gradualidad de la Ley 21.561.
    verificadoEl: "2026-10-23",
    fuente: "https://www.dt.gob.cl/portal/1626/w3-propertyname-2556.html",
    revisarCadaDias: REVISION.ANUAL,
    // Último tramo del calendario de la Ley 21.561: 40 horas.
    cambiaPorCalendarioEl: "2028-04-26",
  },
  {
    clave: "reparto_salud_ccaf",
    descripcion:
      "Reparto del 7% de salud Fonasa entre CCAF y Fonasa (4,2% / 2,8%) para empleadores afiliados a caja",
    verificadoEl: "2026-10-22",
    fuente:
      "https://www.fonasa.gob.cl/empleadores/noticias/nuevo-cambio-distribucion-7-por-ciento-salud-caja-de-compensacion/",
    revisarCadaDias: REVISION.ANUAL,
    // Lo fija la Ley de Presupuestos; cada año entra en vigencia con las
    // remuneraciones de febrero.
    cambiaPorCalendarioEl: "2027-02-01",
  },
  {
    clave: "mutual_basica",
    descripcion:
      "Cotización básica Ley 16.744 (0,93%), sin la adicional del DS 67",
    verificadoEl: "2026-10-22",
    fuente: "https://www.isl.gob.cl/cotizaciones/",
    revisarCadaDias: REVISION.ANUAL,
  },
];

/** "YYYY-MM-DD" → Date en UTC, sin sorpresas de zona horaria. */
function parsearFecha(iso: string): Date {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(anio, (mes ?? 1) - 1, dia ?? 1));
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;

export interface IndicadorVencido extends IndicadorVigencia {
  /** Días transcurridos desde la última verificación. */
  diasDesdeVerificacion: number;
  /** Por qué quedó en la lista. */
  motivo: "plazo_cumplido" | "cambio_por_calendario";
}

/**
 * Indicadores que corresponde ir a verificar a su fuente oficial. Lista
 * vacía = todo al día.
 */
export function indicadoresPorRevisar(
  hoy: Date = new Date(),
  registro: readonly IndicadorVigencia[] = REGISTRO_VIGENCIA_INDICADORES,
): IndicadorVencido[] {
  const ahora = hoy.getTime();
  const vencidos: IndicadorVencido[] = [];

  for (const ind of registro) {
    const diasDesdeVerificacion = Math.floor(
      (ahora - parsearFecha(ind.verificadoEl).getTime()) / MS_POR_DIA,
    );

    const cambioYaOcurrio =
      ind.cambiaPorCalendarioEl !== undefined &&
      ahora >= parsearFecha(ind.cambiaPorCalendarioEl).getTime();

    if (cambioYaOcurrio) {
      vencidos.push({
        ...ind,
        diasDesdeVerificacion,
        motivo: "cambio_por_calendario",
      });
      continue;
    }
    if (diasDesdeVerificacion > ind.revisarCadaDias) {
      vencidos.push({
        ...ind,
        diasDesdeVerificacion,
        motivo: "plazo_cumplido",
      });
    }
  }

  return vencidos;
}

/**
 * Mensaje listo para un test, un log de arranque o un aviso en pantalla.
 * Cadena vacía si no hay nada que revisar.
 */
export function mensajeIndicadoresPorRevisar(hoy: Date = new Date()): string {
  const vencidos = indicadoresPorRevisar(hoy);
  if (vencidos.length === 0) return "";
  const lineas = vencidos.map((v) => {
    const detalle =
      v.motivo === "cambio_por_calendario"
        ? `cambia por calendario legal el ${v.cambiaPorCalendarioEl}`
        : `verificado hace ${v.diasDesdeVerificacion} días (se revisa cada ${v.revisarCadaDias})`;
    return `  - ${v.clave}: ${v.descripcion}\n    ${detalle}\n    Fuente: ${v.fuente}`;
  });
  return (
    `Hay ${vencidos.length} valor(es) legal(es) que corresponde verificar contra su fuente oficial ` +
    `antes de procesar remuneraciones:\n${lineas.join("\n")}\n` +
    `Al actualizarlos, mover también su "verificadoEl" en vigenciaIndicadores.ts.`
  );
}
