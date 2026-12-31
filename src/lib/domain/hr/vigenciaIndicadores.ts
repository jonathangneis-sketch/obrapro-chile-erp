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
    // 2026-12-27: Previred, remuneraciones de diciembre 2026 (cotizaciones a pagar
    // en enero 2027), columna "Cargo del Trabajador": Capital 11,44 %, Cuprum
    // 11,44 %, Habitat 11,27 %, PlanVital 11,16 %, ProVida 11,45 %, Modelo
    // 10,58 %, Uno 10,46 %. Las siete coinciden con TASAS_AFP_VIGENTES. Lectura
    // de la copia de la página fechada 2026-12-26 11:59 UTC. Además la Ficha
    // Estadística N° 169 de la Superintendencia de Pensiones (dic-2026) trae las
    // mismas comisiones (oct-2026). Las tasas de ENERO 2027 se reconfirman cuando
    // Previred publique las remuneraciones de enero.
    // 2026-12-30: releída, sin cambios.
    verificadoEl: "2026-12-30",
    fuente: "https://www.previred.com/indicadores-previsionales/",
    revisarCadaDias: REVISION.MENSUAL,
  },
  {
    clave: "topes_imponibles",
    descripcion:
      "Tope imponible AFP/salud (90 UF) y seguro de cesantía (135,2 UF)",
    // 2026-12-30: Previred, rem. diciembre 2026: tope AFP 90 UF = $3.751.065,
    // tope cesantía 135,2 UF = $5.634.933. El valor 2027 aún no existe (se
    // reajusta por el Índice de Remuneraciones Reales de nov-2025 a nov-2026).
    verificadoEl: "2026-12-30",
    fuente:
      "https://www.spensiones.cl/portal/institucional/594/w3-article-16921.html",
    revisarCadaDias: REVISION.ANUAL,
    // En enero sale el tope provisorio (en 2026, el 9 de enero) y en febrero el
    // definitivo. Antes decía 1-feb: el de enero se habría pasado por alto.
    cambiaPorCalendarioEl: "2027-01-15",
  },
  {
    clave: "imm",
    normaLegalId: "ley-21830",
    descripcion:
      "Ingreso mínimo mensual (base de la gratificación legal). Enero 2027: reajuste por IPC pendiente de decreto",
    // 2026-12-30: $553.553 sigue vigente (Previred rem. diciembre 2026). Desde el
    // 1-ene-2027 se reajusta por IPC (Ley 21.830 arts. 1 y 6); el decreto sale
    // "a más tardar el 15-ene-2027" y a la fecha NO existe: no se inventa monto.
    verificadoEl: "2026-12-30",
    fuente: "https://www.dt.gob.cl/portal/1628/w3-article-60141.html",
    revisarCadaDias: REVISION.SEMESTRAL,
    // Llegada esta fecha el indicador queda por revisar hasta que alguien
    // cargue el monto del decreto (HISTORIAL_IMM) y mueva `verificadoEl`.
    cambiaPorCalendarioEl: "2027-01-15",
  },
  {
    clave: "asignacion_familiar",
    normaLegalId: "ley-21830",
    descripcion:
      "Tramos y montos de la asignación familiar (A $22.601, B $13.870, C $4.382; sin derecho sobre $1.478.539)",
    // 2026-12-30: Previred, rem. diciembre 2026. Desde el 1-ene-2027 los
    // tramos suben con el ingreso mínimo (Ley 21.830 art. 6).
    verificadoEl: "2026-12-30",
    fuente: "https://www.previred.com/indicadores-previsionales/",
    revisarCadaDias: REVISION.SEMESTRAL,
    cambiaPorCalendarioEl: "2027-01-15",
  },
  {
    clave: "cesantia_once_anios",
    descripcion:
      "Cesantía indefinido con 11 años o más: trabajador 0 %, empleador 0,8 % (Ley 19.728 arts. 5 y 9). Criterio del mes del aniversario por confirmar con la AFC",
    verificadoEl: "2026-12-11",
    fuente: "https://www.spensiones.cl/portal/institucional/594/articles-3847_recurso_1.pdf",
    revisarCadaDias: REVISION.ANUAL,
  },
  {
    clave: "mutual_adicional_tope",
    descripcion:
      "Topes de la tasa adicional Ley 16.744: 0–3,4 % por actividad (DS 110) y 0–6,8 % diferenciada (DS 67). El tope conjunto de 10,2 % es una suma por confirmar",
    verificadoEl: "2026-12-30",
    fuente: "https://www.isl.gob.cl/cotizaciones/",
    revisarCadaDias: REVISION.ANUAL,
  },
  {
    clave: "previred_layout",
    descripcion:
      "Layout Previred 'Formato Largo Variable por Separador' v101 (nov-2026). Completo desde remuneraciones de agosto 2026; la RIMA (campo 92) no existe en el sistema y se avisa por trabajador",
    verificadoEl: "2026-12-30",
    fuente:
      "https://www.previred.com/documents/FormatosArchivos/FormatoLargoVariablePorSeparador.pdf",
    revisarCadaDias: REVISION.SEMESTRAL,
  },
  {
    clave: "utm_fallback",
    descripcion:
      "UTM de respaldo POR PERÍODO (UTM_POR_PERIODO: 2026 completo, ene-2027 $73.239) para el impuesto único si falla el cron de indicadores",
    // 2026-12-30: el SII ya publica la UTM de enero 2027 ($73.239); febrero y
    // siguientes están en blanco. Agregar cada mes a UTM_POR_PERIODO.
    verificadoEl: "2026-12-30",
    fuente: "https://www.sii.cl/valores_y_fechas/utm/utm2027.htm",
    revisarCadaDias: REVISION.MENSUAL,
    // El valor de febrero 2027 se carga en febrero: sin fila nueva el motor avisa.
    cambiaPorCalendarioEl: "2027-02-01",
  },
  {
    clave: "sis",
    descripcion:
      "Seguro de Invalidez y Sobrevivencia, de cargo del empleador (1,79 % desde rem. noviembre 2026; incluido en el 3,5 % de la reforma desde agosto 2026)",
    // 2026-12-30: Previred rem. diciembre 2026 = 1,79 %. La ficha de la SP
    // (w3-propertyvalue-9917) no cargó en ninguna pasada, por eso la fuente es Previred.
    // Previred confirma 1,79 % solo para rem. nov-2026 a ene-2027
    // (`SIS_VERIFICADO_HASTA`): desde febrero 2027 hay que reconfirmar.
    cambiaPorCalendarioEl: "2027-02-01",
    verificadoEl: "2026-12-30",
    fuente: "https://www.previred.com/indicadores-previsionales/",
    revisarCadaDias: REVISION.SEMESTRAL,
  },
  {
    clave: "reforma_ley_21735",
    normaLegalId: "ley-21735",
    descripcion:
      "Cotización del empleador de la reforma previsional (1% desde ago-2025, 3,5% desde ago-2026 con el SIS incluido, 4,25% desde ago-2027, hasta 8,5% en 2033)",
    // 2026-12-30: calendario completo releído en la Nota Técnica de la
    // Subsecretaría de Previsión Social (ago-2025); coincide con el código.
    verificadoEl: "2026-12-30",
    fuente:
      "https://previsionsocial.gob.cl/wp-content/uploads/2025/08/Nota-Tecnica-Reforma-de-Pensiones-Ley-N%C2%B021.735.pdf",
    revisarCadaDias: REVISION.SEMESTRAL,
    // Siguiente escalón: remuneraciones de agosto de 2027 (4,25 %). Ya está
    // cargado en REFORMA_TASAS_POR_PERIODO: el aviso es para volver a mirar la
    // fuente antes de pagar esas remuneraciones.
    cambiaPorCalendarioEl: "2027-08-01",
  },
  {
    clave: "impuesto_unico_tramos",
    descripcion: "Tramos del impuesto único de segunda categoría (Art. 43 LIR)",
    // 2026-12-30: el SII ya publica la tabla de enero 2027; los tramos en UTM no
    // cambian (exento hasta 13,5 UTM = $988.726,50).
    verificadoEl: "2026-12-30",
    // URL corregida 2026-10-22: la anterior (…/impuesto_2da_categoria/
    // impuesto2da_categoria.htm) devolvía 404. Esta es la página anual vigente.
    fuente:
      "https://www.sii.cl/valores_y_fechas/impuesto_2da_categoria/impuesto2027.htm",
    revisarCadaDias: REVISION.ANUAL,
  },
  {
    clave: "jornada_ley_21561",
    normaLegalId: "ley-21561",
    descripcion: "Jornada ordinaria semanal máxima (45 → 44 → 42 → 40 horas)",
    // Minisitio oficial de la Dirección del Trabajo sobre la gradualidad de la Ley 21.561.
    verificadoEl: "2026-12-30",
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
      "Cotización básica Ley 16.744 (0,93%), sin las adicionales (DS 110 y DS 67)",
    verificadoEl: "2026-12-30",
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
