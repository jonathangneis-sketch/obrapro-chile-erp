/**
 * OBRAPRO CHILE — Depreciación de activos fijos (dominio puro)
 *
 * Calcula la cuota mensual, el calendario y el valor libro de un activo fijo
 * con método LINEAL, en dos variantes tributarias chilenas:
 *   - "lineal": vida útil normal (la que el contribuyente fija o la de la
 *     tabla del SII).
 *   - "acelerada": vida útil reducida a un tercio, para bienes físicos del
 *     activo inmovilizado nuevos o importados (art. 31 N°5 LIR). El método de
 *     cuota es el mismo; solo cambia la vida útil con que se reparte.
 *
 * Es lógica pura (sin Firebase ni React) para probarla sin infraestructura.
 * Montos en pesos chilenos ENTEROS: la última cuota absorbe el residuo del
 * redondeo para que la suma de cuotas sea exactamente el valor depreciable.
 *
 * ── Reglas de periodo (decisiones de este módulo, documentadas) ─────────────
 *   1. PRIMER MES: el bien se deprecia desde el MES DE PUESTA EN USO, con mes
 *      completo (sin prorrateo por días), cualquiera sea el día del mes.
 *   2. BAJA ANTICIPADA: con `fechaBaja`, el mes de la baja se deprecia
 *      completo (regla simétrica a la del primer mes) y el calendario termina
 *      ahí. Los periodos posteriores a la baja tienen valor libro 0 (el bien
 *      ya no figura en libros). La baja no completa la depreciación: no se
 *      ajusta ninguna cuota.
 *   3. TOTALMENTE DEPRECIADO: pasado el último mes de vida útil la cuota es 0
 *      y el valor libro queda en el valor residual. Si costo == residual, el
 *      valor depreciable es 0 y todas las cuotas son 0.
 *   4. REDONDEO: cuota regular = floor(depreciable / meses). La ÚLTIMA cuota
 *      es depreciable - cuotaRegular × (meses - 1), por lo que puede ser
 *      mayor que las demás en hasta (meses - 1) pesos.
 *
 * ── Fuentes normativas y estado de verificación ─────────────────────────────
 *   - Art. 31 N°5 LIR (D.L. 824) y Res. Ex. SII N°43 de 26-12-2002.
 *   - Consulta del 2026-11-25 en sii.cl. El texto de la Res. Ex. N°43 y la
 *     "Tabla de vida útil de los bienes físicos del activo inmovilizado" se
 *     leyeron en sii.cl (dos extracciones coincidentes). La lectura la hizo una
 *     herramienta automática de extracción, no una persona: las categorías
 *     cargadas llevan `verificada: true` solo para las secciones A (activos
 *     genéricos) y B (industria de la construcción). Una persona debe cotejar
 *     contra el PDF/HTML oficial antes de que se usen para una declaración.
 *   - NO se cargaron las secciones C a H (minería, transporte, energía,
 *     telecomunicaciones, agricultura, otras): la extracción las entregó
 *     abreviadas o con columnas desplazadas y no se pudieron respaldar con
 *     certeza. Tampoco se incluyen las modificaciones posteriores (p. ej.
 *     Res. Ex. N°56 de 2021, vehículos eléctricos): SIN VERIFICAR.
 *   - Umbral de la depreciación acelerada: la Circular SII N°6 de 2003
 *     (art. 31 N°5, inciso segundo, texto de la Ley 19.840) indica vida útil
 *     total fijada por el SII NO inferior a TRES años (antes cinco). Se usa 3
 *     años. SIN VERIFICAR contra el texto consolidado de la BCN (no se
 *     revisaron reformas posteriores a 2003); por eso `verificada: false`.
 *   - La tabla del SII publica la vida acelerada en años TRUNCADOS (p. ej.
 *     80 años normales -> 26 acelerados, no 26,67). Este módulo divide en
 *     MESES (80 años = 960 meses -> 320 meses = 26,67 años). Para usar la cifra
 *     truncada de la tabla, pasar `vidaUtilAceleradaMeses` explícita.
 *   - La depreciación instantánea del art. 31 N°5 bis (Pro Pyme y otros) NO
 *     está modelada.
 */

// ── Tipos ───────────────────────────────────────────────────────────────────

export type MetodoDepreciacion = "lineal" | "acelerada";

export interface ActivoDepreciable {
  /** Costo de adquisición en pesos chilenos enteros (> 0). */
  costo: number;
  /** Valor residual en pesos enteros. Por defecto 0 (criterio tributario). */
  valorResidual?: number;
  /** Vida útil normal en años. Informar esta O `vidaUtilMeses`, no ambas. */
  vidaUtilAnios?: number;
  /** Vida útil normal en meses. Informar esta O `vidaUtilAnios`, no ambas. */
  vidaUtilMeses?: number;
  /** Fecha de puesta en uso, "YYYY-MM-DD" o "YYYY-MM". Se deprecia desde ese mes. */
  fechaPuestaEnUso: string;
  /** Fecha de baja anticipada, "YYYY-MM-DD" o "YYYY-MM" (opcional). */
  fechaBaja?: string;
  /** Método. Por defecto "lineal". */
  metodo?: MetodoDepreciacion;
  /**
   * Requisito de la depreciación acelerada: el bien es nuevo o importado.
   * Debe ser `true` explícito cuando `metodo` es "acelerada".
   */
  nuevoOImportado?: boolean;
  /**
   * Vida útil acelerada en meses. Si no se informa, se usa
   * floor(vida normal en meses / 3).
   */
  vidaUtilAceleradaMeses?: number;
}

export interface FilaDepreciacion {
  /** Periodo "YYYY-MM". */
  periodo: string;
  /** Cuota de depreciación del mes (pesos enteros, >= 0). */
  cuota: number;
  /** Depreciación acumulada al cierre del mes. */
  depreciacionAcumulada: number;
  /** Valor libro al cierre del mes (costo - depreciación acumulada). */
  valorLibro: number;
}

export interface VidaUtilReferencial {
  categoria: string;
  vidaUtilNormalAnios: number;
  /** Vida acelerada publicada por el SII en años truncados (solo referencia). */
  vidaUtilAceleradaTablaAnios?: number;
  fuente: string;
  verificada: boolean;
}

// ── Constantes normativas ───────────────────────────────────────────────────

/**
 * Vida útil normal mínima (años) para acogerse a la depreciación acelerada.
 * Fuente: Circular SII N°6 de 2003 (art. 31 N°5 LIR, inciso segundo, según la
 * Ley 19.840), que bajó el umbral de 5 a 3 años.
 * SIN VERIFICAR contra el texto consolidado de la BCN.
 */
export const ACELERADA_VIDA_MINIMA_ANIOS = {
  valor: 3,
  fuente:
    "SII, Circular N°6 de 2003 (art. 31 N°5 inciso 2° LIR, Ley 19.840): https://www.sii.cl/documentos/circulares/2003/circu06.pdf",
  verificada: false,
} as const;

/** La vida útil acelerada es un tercio de la normal (art. 31 N°5 LIR). */
export const ACELERADA_DIVISOR = 3;

// ── Tabla de vidas útiles SII (referencial) ─────────────────────────────────

const FUENTE_RES_43 =
  "SII, Res. Ex. N°43 de 26-12-2002, sección %S%: https://www.sii.cl/documentos/resoluciones/2002/reso43.htm (consulta 2026-11-25; cotejada con https://www.sii.cl/valores_y_fechas/tabla_vida_util_activo_inmovilizado.html)";

function fuenteSeccion(seccion: string): string {
  return FUENTE_RES_43.replace("%S%", seccion);
}

function entrada(
  categoria: string,
  normal: number,
  acelerada: number,
  seccion: string,
): VidaUtilReferencial {
  return {
    categoria,
    vidaUtilNormalAnios: normal,
    vidaUtilAceleradaTablaAnios: acelerada,
    fuente: fuenteSeccion(seccion),
    verificada: true,
  };
}

/**
 * Vidas útiles normales de la Res. Ex. SII N°43 de 2002, secciones A y B.
 * REFERENCIAL: el contribuyente debe confirmar la categoría exacta y las
 * modificaciones vigentes. Secciones C a H y modificaciones: no cargadas.
 */
export const VIDAS_UTILES_SII: readonly VidaUtilReferencial[] = [
  // A. Activos genéricos
  entrada("Construcciones con estructuras de acero, cubierta y entrepisos de perfiles acero o losas hormigón armado", 80, 26, "A (ítem 1)"),
  entrada("Edificios, casas y otras construcciones, con muros de ladrillos o de hormigón", 50, 16, "A (ítem 2)"),
  entrada("Edificios fábricas de material sólido (albañilería de ladrillo, concreto armado, estructura metálica)", 40, 13, "A (ítem 3)"),
  entrada("Construcciones de adobe o madera en general", 30, 10, "A (ítem 4)"),
  entrada("Galpones de madera o estructura metálica", 20, 6, "A (ítem 5)"),
  entrada("Otras construcciones definitivas (caminos, puentes, túneles, vías férreas, etc.)", 20, 6, "A (ítem 6)"),
  entrada("Construcciones provisorias", 10, 3, "A (ítem 7)"),
  entrada("Instalaciones en general (eléctricas, de oficina, etc.)", 10, 3, "A (ítem 8)"),
  entrada("Camiones de uso general", 7, 2, "A (ítem 9)"),
  entrada("Camionetas y jeeps", 7, 2, "A (ítem 10)"),
  entrada("Automóviles", 7, 2, "A (ítem 11)"),
  entrada("Microbuses, taxibuses, furgones y similares", 7, 2, "A (ítem 12)"),
  entrada("Motos en general", 7, 2, "A (ítem 13)"),
  entrada("Remolques, semirremolques y carros de arrastre", 7, 2, "A (ítem 14)"),
  entrada("Maquinarias y equipos en general", 15, 5, "A (ítem 15)"),
  entrada("Balanzas, hornos microondas, refrigeradores, conservadoras, vitrinas refrigeradas y cocinas", 9, 3, "A (ítem 16)"),
  entrada("Equipos de aire y cámaras de refrigeración", 10, 3, "A (ítem 17)"),
  entrada("Herramientas pesadas", 8, 2, "A (ítem 18)"),
  entrada("Herramientas livianas", 3, 1, "A (ítem 19)"),
  entrada("Letreros camineros y luminosos", 10, 3, "A (ítem 20)"),
  entrada("Útiles de oficina (máquina de escribir, fotocopiadora, etc.)", 3, 1, "A (ítem 21)"),
  entrada("Muebles y enseres", 7, 2, "A (ítem 22)"),
  entrada("Sistemas computacionales, computadores, periféricos y similares", 6, 2, "A (ítem 23)"),
  entrada("Estanques", 10, 3, "A (ítem 24)"),
  entrada("Equipos médicos en general", 8, 2, "A (ítem 25)"),
  entrada("Equipos de vigilancia, detección y control de incendios, alarmas", 7, 2, "A (ítem 26)"),
  entrada("Envases en general", 6, 2, "A (ítem 27)"),
  entrada("Equipo de audio y video", 6, 2, "A (ítem 28)"),
  entrada("Material de audio y video", 5, 1, "A (ítem 29)"),
  // B. Industria de la construcción
  entrada("Maquinaria destinada a la construcción pesada (motoniveladoras, bulldozers, excavadoras, etc.)", 8, 2, "B (ítem 1)"),
  entrada("Bombas, perforadoras, carros remolques, motores a gasolina, grupos electrógenos, soldadoras", 6, 2, "B (ítem 2)"),
];

/** Busca una categoría por texto (sin distinguir mayúsculas ni tildes). */
export function buscarVidaUtilSii(texto: string): VidaUtilReferencial[] {
  const normalizar = (s: string) =>
    s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const buscado = normalizar(texto.trim());
  if (buscado === "") return [];
  return VIDAS_UTILES_SII.filter((v) => normalizar(v.categoria).includes(buscado));
}

// ── Periodos ────────────────────────────────────────────────────────────────

const RE_FECHA = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/;

/** Índice absoluto de mes (año × 12 + mes - 1) a partir de "YYYY-MM[-DD]". */
function indiceMes(valor: unknown, campo: string): number {
  if (typeof valor !== "string") {
    throw new Error(`${campo}: debe ser un texto con formato YYYY-MM o YYYY-MM-DD.`);
  }
  const m = RE_FECHA.exec(valor);
  if (!m) {
    throw new Error(`${campo}: formato inválido «${valor}»; use YYYY-MM o YYYY-MM-DD.`);
  }
  const anio = Number(m[1]);
  const mes = Number(m[2]);
  if (mes < 1 || mes > 12) {
    throw new Error(`${campo}: el mes de «${valor}» debe estar entre 01 y 12.`);
  }
  if (m[3] !== undefined) {
    const dia = Number(m[3]);
    const fecha = new Date(Date.UTC(anio, mes - 1, dia));
    if (fecha.getUTCFullYear() !== anio || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) {
      throw new Error(`${campo}: la fecha «${valor}» no existe.`);
    }
  }
  return anio * 12 + (mes - 1);
}

function periodoDeIndice(indice: number): string {
  const anio = Math.floor(indice / 12);
  const mes = (indice % 12) + 1;
  return `${String(anio).padStart(4, "0")}-${String(mes).padStart(2, "0")}`;
}

// ── Plan de depreciación (validación + parámetros derivados) ────────────────

interface Plan {
  costo: number;
  valorResidual: number;
  depreciable: number;
  inicio: number;
  /** Meses de vida útil con que se reparte (ya convertida si es acelerada). */
  meses: number;
  cuotaRegular: number;
  /** Índice del último mes con depreciación (fin de vida o baja, lo primero). */
  ultimo: number;
  /** Índice del mes de baja, si hay. */
  baja: number | null;
}

function esEnteroNoNegativo(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0;
}

function planificar(activo: ActivoDepreciable): Plan {
  const { costo } = activo;
  if (typeof costo !== "number" || !Number.isFinite(costo) || costo <= 0) {
    throw new Error("El costo del activo debe ser un número mayor que cero.");
  }
  if (!Number.isInteger(costo)) {
    throw new Error("El costo del activo debe ser un monto entero en pesos chilenos.");
  }
  const valorResidual = activo.valorResidual ?? 0;
  if (!esEnteroNoNegativo(valorResidual)) {
    throw new Error("El valor residual debe ser un monto entero en pesos, igual o mayor que cero.");
  }
  if (valorResidual > costo) {
    throw new Error("El valor residual no puede ser mayor que el costo del activo.");
  }

  // Vida útil normal en meses (exactamente una de las dos formas).
  const { vidaUtilAnios, vidaUtilMeses } = activo;
  if (vidaUtilAnios !== undefined && vidaUtilMeses !== undefined) {
    throw new Error("Informe la vida útil en años o en meses, no ambas.");
  }
  if (vidaUtilAnios === undefined && vidaUtilMeses === undefined) {
    throw new Error("Falta la vida útil del activo (en años o en meses).");
  }
  let mesesNormales: number;
  if (vidaUtilAnios !== undefined) {
    if (typeof vidaUtilAnios !== "number" || !Number.isFinite(vidaUtilAnios) || vidaUtilAnios <= 0) {
      throw new Error("La vida útil debe ser mayor que cero años.");
    }
    mesesNormales = vidaUtilAnios * 12;
    if (!Number.isInteger(mesesNormales)) {
      throw new Error("La vida útil en años debe equivaler a un número entero de meses.");
    }
  } else {
    if (typeof vidaUtilMeses !== "number" || !Number.isFinite(vidaUtilMeses) || vidaUtilMeses <= 0) {
      throw new Error("La vida útil debe ser mayor que cero meses.");
    }
    if (!Number.isInteger(vidaUtilMeses)) {
      throw new Error("La vida útil en meses debe ser un número entero.");
    }
    mesesNormales = vidaUtilMeses;
  }

  // Método.
  const metodo = activo.metodo ?? "lineal";
  if (metodo !== "lineal" && metodo !== "acelerada") {
    throw new Error(`Método de depreciación desconocido «${String(metodo)}».`);
  }
  let meses = mesesNormales;
  if (metodo === "acelerada") {
    if (activo.nuevoOImportado !== true) {
      throw new Error(
        "La depreciación acelerada solo aplica a bienes nuevos o importados: confirme `nuevoOImportado`.",
      );
    }
    if (mesesNormales < ACELERADA_VIDA_MINIMA_ANIOS.valor * 12) {
      throw new Error(
        `La depreciación acelerada exige una vida útil normal de al menos ${ACELERADA_VIDA_MINIMA_ANIOS.valor} años.`,
      );
    }
    if (activo.vidaUtilAceleradaMeses !== undefined) {
      const v = activo.vidaUtilAceleradaMeses;
      if (!Number.isInteger(v) || v <= 0 || v > mesesNormales) {
        throw new Error(
          "La vida útil acelerada en meses debe ser un entero mayor que cero y no superior a la vida útil normal.",
        );
      }
      meses = v;
    } else {
      meses = Math.max(1, Math.floor(mesesNormales / ACELERADA_DIVISOR));
    }
  }

  const inicio = indiceMes(activo.fechaPuestaEnUso, "Fecha de puesta en uso");
  let baja: number | null = null;
  if (activo.fechaBaja !== undefined) {
    baja = indiceMes(activo.fechaBaja, "Fecha de baja");
    if (baja < inicio) {
      throw new Error("La fecha de baja no puede ser anterior a la puesta en uso.");
    }
  }

  const depreciable = costo - valorResidual;
  const cuotaRegular = Math.floor(depreciable / meses);
  const finVida = inicio + meses - 1;
  const ultimo = baja !== null ? Math.min(baja, finVida) : finVida;

  return { costo, valorResidual, depreciable, inicio, meses, cuotaRegular, ultimo, baja };
}

/** Depreciación acumulada tras `k + 1` meses de uso (k = meses desde el inicio). */
function acumuladaEnMes(plan: Plan, k: number): number {
  if (k < 0) return 0;
  if (k >= plan.meses - 1) return plan.depreciable;
  return plan.cuotaRegular * (k + 1);
}

function cuotaEnMes(plan: Plan, k: number): number {
  if (k < 0 || k >= plan.meses) return 0;
  if (k === plan.meses - 1) return plan.depreciable - plan.cuotaRegular * (plan.meses - 1);
  return plan.cuotaRegular;
}

// ── API pública ─────────────────────────────────────────────────────────────

/**
 * Cuota mensual REGULAR (pesos enteros). La última cuota del calendario puede
 * diferir por el ajuste de redondeo (ver `calendarioDepreciacion`).
 */
export function cuotaMensual(activo: ActivoDepreciable): number {
  return planificar(activo).cuotaRegular;
}

/** Valor depreciable (costo - valor residual) en pesos enteros. */
export function valorDepreciable(activo: ActivoDepreciable): number {
  return planificar(activo).depreciable;
}

/** Vida útil efectiva en meses con que se reparte el costo (acelerada si corresponde). */
export function mesesDeDepreciacion(activo: ActivoDepreciable): number {
  return planificar(activo).meses;
}

/**
 * Calendario mensual desde el mes de puesta en uso hasta `hasta` ("YYYY-MM" o
 * "YYYY-MM-DD"), sin pasar del fin de la vida útil ni de la baja anticipada.
 * Si `hasta` es anterior a la puesta en uso, devuelve una lista vacía.
 */
export function calendarioDepreciacion(
  activo: ActivoDepreciable,
  hasta: string,
): FilaDepreciacion[] {
  const plan = planificar(activo);
  const limite = indiceMes(hasta, "Periodo «hasta»");
  const fin = Math.min(limite, plan.ultimo);
  const filas: FilaDepreciacion[] = [];
  for (let i = plan.inicio; i <= fin; i++) {
    const k = i - plan.inicio;
    const acumulada = acumuladaEnMes(plan, k);
    filas.push({
      periodo: periodoDeIndice(i),
      cuota: cuotaEnMes(plan, k),
      depreciacionAcumulada: acumulada,
      valorLibro: plan.costo - acumulada,
    });
  }
  return filas;
}

/** Cuota de un periodo puntual; 0 antes del uso, después de la vida útil o de la baja. */
export function cuotaDelPeriodo(activo: ActivoDepreciable, periodo: string): number {
  const plan = planificar(activo);
  const i = indiceMes(periodo, "Periodo");
  if (i < plan.inicio || i > plan.ultimo) return 0;
  return cuotaEnMes(plan, i - plan.inicio);
}

/**
 * Valor libro al cierre de `periodo`:
 *   - antes de la puesta en uso: el costo completo;
 *   - en uso: costo - depreciación acumulada;
 *   - totalmente depreciado: el valor residual;
 *   - después del mes de baja: 0 (el bien ya no figura en libros).
 */
export function valorLibroAl(activo: ActivoDepreciable, periodo: string): number {
  const plan = planificar(activo);
  const i = indiceMes(periodo, "Periodo");
  if (i < plan.inicio) return plan.costo;
  if (plan.baja !== null && i > plan.baja) return 0;
  const k = Math.min(i, plan.ultimo) - plan.inicio;
  return plan.costo - acumuladaEnMes(plan, k);
}
