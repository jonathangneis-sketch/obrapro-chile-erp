/**
 * OBRAPRO CHILE — DOMINIO CAPITAL HUMANO · Remuneraciones y Asistencia
 *
 * Normativa de referencia:
 *  - Código del Trabajo, Libro I (contrato individual) y Libro III (remuneraciones).
 *  - Ley 21.561 ("Ley de 40 horas"): reduce gradualmente la jornada ordinaria
 *    semanal máxima. Calendario oficial:
 *      45h → hasta 25-abr-2024
 *      44h → 26-abr-2024
 *      42h → 26-abr-2026 – 25-abr-2028
 *      40h → 26-abr-2028  (meta final)
 *    El límite semanal NO se hardcodea como constante de dominio: cambia por
 *    calendario legal, no es una regla de negocio de la organización. La capa
 *    de servicio debe resolverlo según la fecha de cálculo (mismo criterio
 *    que ConfiguracionEconomica en @/lib/domain/economia: nunca constantes
 *    fijas para valores que la ley puede modificar).
 *  - Art. 50 Código del Trabajo — Gratificación legal: 25% de lo devengado
 *    por remuneraciones mensuales, con tope de 4,75 Ingresos Mínimos
 *    Mensuales repartidos en 12 (o el método de utilidades del Art. 47, si
 *    la empresa opta por esa vía — no cubierto por este tipo).
 *  - DL 3.500/1980 — Cotización AFP: 10% obligatorio sobre la renta
 *    imponible + comisión variable por AFP (cada AFP fija la suya) + Seguro
 *    de Invalidez y Sobrevivencia (SIS), de cargo del EMPLEADOR (no se
 *    descuenta al trabajador, por eso no aparece en LiquidacionSueldo).
 *  - Ley 18.469 (Fonasa) / Ley 18.933 (Isapre) — Cotización de salud: 7%
 *    mínimo legal sobre la renta imponible; en Isapre puede ser mayor según
 *    el plan pactado (el excedente sobre 7% es parte del mismo descuento).
 *  - Ley 19.728 — Seguro de Cesantía: en contrato INDEFINIDO el trabajador
 *    aporta 0.6% y el empleador 2.4%; en contrato A PLAZO FIJO el trabajador
 *    no cotiza (0%) y el empleador aporta 3%. `descuentoSeguroCesantia` en
 *    este dominio representa SOLO la parte de cargo del trabajador.
 *
 * Los porcentajes (AFP, salud, cesantía) son parámetros que dependen de la
 * elección del trabajador (qué AFP, Fonasa o qué Isapre/plan) y de la ley
 * vigente — se registran como dato trazable en cada liquidación, nunca como
 * constante fija de este archivo.
 */

// ---------------------------------------------------------------------------
// ASISTENCIA DIARIA
// ---------------------------------------------------------------------------

/**
 * ⚠ UNIFICADO 08-ago-2026 (gap G-02).
 *
 * Aquí vivía una SEGUNDA declaración de `AsistenciaDiaria` y `EstadoAsistencia`,
 * distinta de la de `@/types/rrhh` pese a describir la misma colección de
 * Firestore (`asistencia_diaria`). Consecuencia concreta: `HRRepository` y
 * `rrhhApplicationService` importaban desde aquí, mientras
 * `RrhhComplianceService` importaba desde `@/types/rrhh` — el mismo nombre
 * significaba dos formas distintas según el archivo, sin que el compilador
 * pudiera advertirlo, porque ninguna era "la" definición.
 *
 * La definición canónica ahora vive en `@/types/rrhh`, siguiendo la regla del
 * proyecto ("Tipos globales en `src/types/`", CLAUDE.md) y porque contiene la
 * unión de ambas. Se re-exporta desde aquí para no romper los imports
 * existentes, que son varios.
 */
export type { EstadoAsistencia, AsistenciaDiaria } from "@/types/rrhh";

import type { ItemLiquidacion as ItemLiquidacionLocal } from "./itemsLiquidacion";
import type { CostoEmpleadorLiquidacion as CostoEmpleadorLiquidacionLocal } from "./costoEmpleador";

// ---------------------------------------------------------------------------
// LIQUIDACIÓN DE SUELDO
// ---------------------------------------------------------------------------

/**
 * Descuento previsional con su base porcentual explícita — el porcentaje
 * varía según la AFP/Isapre elegida por el trabajador y se guarda como
 * snapshot trazable en cada liquidación (no es una constante del sistema).
 */
export interface DescuentoPrevisional {
  /** Porcentaje aplicado (0–100) — específico de la AFP/Isapre del trabajador. */
  porcentaje: number;
  /** Monto resultante en CLP, redondeado al peso entero. */
  monto: number;
  /** Institución al momento de la emisión (ej: "Habitat", "Fonasa") — snapshot trazable. */
  institucion?: string;
}

/** Workflow de emisión — minúscula, consistente con EstadoTrabajador de @/types/rrhh. */
export type EstadoLiquidacion = "borrador" | "emitida" | "pagada";

/**
 * Ítems configurables de haberes/descuentos y costo empleador — re-exportados
 * aquí para que quien importe `LiquidacionSueldo` tenga a mano los tipos
 * asociados sin un segundo import. Las definiciones canónicas viven en
 * `itemsLiquidacion.ts` / `costoEmpleador.ts` (no se duplican).
 */
export type { ItemLiquidacion, TipoItemLiquidacion } from "./itemsLiquidacion";
export type { CostoEmpleadorLiquidacion } from "./costoEmpleador";

export interface EnvioCorreoLiquidacion {
  estado: "enviada" | "sin_correo" | "error";
  /** ISO del intento. */
  en: string;
  destinatario?: string;
  /** Motivo legible cuando no fue `enviada`. */
  motivo?: string;
}

export interface LiquidacionSueldo {
  id: string;
  trabajadorId: string;
  /**
   * Snapshot del trabajador AL MOMENTO DE EMITIR — una liquidación es un
   * documento legal: si el trabajador cambia de nombre/estado después, el
   * documento emitido no debe mutar. Nunca re-derivar desde `trabajadores`.
   */
  trabajadorNombre: string;
  trabajadorRut: string;
  /** Tipo de contrato al momento de la liquidación */
  tipoContrato: import("./previredIndicadores").TipoContratoCesantia;
  /** Periodo de devengo, formato "YYYY-MM" (ej: "2026-06"). */
  periodo: string;
  /**
   * Días trabajados en el periodo que determinaron el prorrateo del sueldo
   * base (ver `calcularLiquidacionCompleta`, parámetro `diasTrabajados`).
   * Se persiste desde ago-2026 — el generador Previred/LRE (`PreviredService`
   * / `ExportService`) lo usa para la columna real de días trabajados en vez
   * de asumir 30 siempre. Ausente en liquidaciones emitidas antes de este
   * campo (esos generadores caen a 30 solo en ese caso, documentado como
   * fallback y no como dato real).
   */
  diasTrabajados?: number;
  /**
   * Proyecto/obra del trabajador al momento de EMITIR esta liquidación —
   * snapshot trazable, igual criterio que `trabajadorNombre` (no se
   * recalcula si el trabajador cambia de obra después). Permite declarar la
   * faena real por fila en Previred/LRE (código de actividad económica SII
   * por obra, RUT de obra — ver `Proyecto.rutObra`) en vez de solo el RUT de
   * la empresa. Ausente en liquidaciones emitidas antes de esta columna.
   */
  proyectoId?: string;

  // ── Haberes imponibles ───────────────────────────────────────────────
  sueldoBase: number;
  /** Monto pagado por horas extras del periodo (ver AsistenciaDiaria.horasExtras). */
  horasExtrasMonto: number;
  /**
   * Horas extraordinarias TRABAJADAS que originaron `horasExtrasMonto` —
   * trazabilidad del cálculo legal (ver `horasExtraCalculos.ts`). Ausente en
   * liquidaciones emitidas antes de 08-2026, cuando `horasExtrasMonto` era
   * un monto tecleado a mano sin relación con horas ni fórmula legal.
   */
  horasExtrasHoras?: number;
  /** Valor de la hora extra (hora ordinaria × 1,5, Art. 32 CT) usado para calcular `horasExtrasMonto`. */
  valorHoraExtra?: number;
  /** Gratificación legal (Art. 50 CT) — 25% de haberes imponibles, tope 4.75 IMM/12. */
  gratificacionLegal: number;
  /**
   * Haberes imponibles adicionales del periodo (bonos, tratos, etc.) más
   * allá de sueldo base y horas extra — ver `itemsLiquidacion.ts`. Ausente
   * en liquidaciones sin ítems adicionales.
   */
  itemsHaberesImponibles?: ItemLiquidacionLocal[];
  /** sueldoBase + horasExtrasMonto + gratificacionLegal (+ otros haberes imponibles si aplica). */
  totalImponible: number;

  // ── Haberes no imponibles ────────────────────────────────────────────
  /**
   * ⚠ DEPRECATED (ago-2026): reemplazado por `itemsHaberesNoImponibles`.
   * Se mantiene como VISTA DERIVADA (nunca como entrada independiente) para
   * los lectores que aún no migraron a items (ExportService, portal del
   * trabajador) — ver `camposLegacyDesdeItems` en `liquidacionEngine.ts`.
   * Las liquidaciones emitidas antes de este cambio solo tienen estos
   * campos fijos; `itemsLiquidacion.ts` sabe reconstruir los items
   * equivalentes a partir de ellos (`resolverItemsNoImponibles`).
   */
  asignacionMovilizacion: number;
  asignacionColacion: number;
  /** Viáticos de obra (no imponibles) — habituales en construcción. @deprecated ver `itemsHaberesNoImponibles`. */
  viaticos?: number;
  /**
   * Haberes NO imponibles del periodo, con su concepto propio (movilización,
   * colación, viáticos, bonos no imponibles, etc.) — ver `itemsLiquidacion.ts`.
   * Fuente de verdad para liquidaciones emitidas desde ago-2026; ausente en
   * liquidaciones anteriores, que solo tienen los campos fijos de arriba.
   */
  itemsHaberesNoImponibles?: ItemLiquidacionLocal[];
  totalNoImponible: number;

  /** totalImponible + totalNoImponible. */
  totalHaberes: number;

  // ── Descuentos ───────────────────────────────────────────────────────
  /** AFP elegida por el trabajador — 10% obligatorio + comisión variable de la AFP. */
  descuentoAFP: DescuentoPrevisional;
  /** Salud — 7% mínimo legal (Fonasa o Isapre; en Isapre puede pactarse más). */
  descuentoSalud: DescuentoPrevisional;
  /**
   * Seguro de Cesantía (Ley 19.728) — SOLO el aporte de cargo del
   * trabajador (0.6% en contrato indefinido; 0 en contrato a plazo fijo).
   * El aporte del empleador (2.4% o 3%) no se descuenta del líquido y por
   * eso no se modela aquí.
   */
  descuentoSeguroCesantia: number;
  /**
   * ⚠ DEPRECATED (ago-2026): reemplazado por `itemsDescuentosAdicionales`
   * (que incluye anticipos con su propia ficha, ver `anticipos.ts`). Se
   * mantiene como VISTA DERIVADA (suma de todos los descuentos adicionales)
   * para lectores que aún no migraron a items — nunca como entrada
   * independiente en liquidaciones nuevas.
   */
  otrosDescuentos?: number;
  /**
   * Descuentos adicionales del periodo con su concepto propio (anticipos,
   * préstamos, descuentos judiciales, etc.) — Art. 58 CT. Ver
   * `itemsLiquidacion.ts`. Fuente de verdad para liquidaciones emitidas
   * desde ago-2026.
   */
  itemsDescuentosAdicionales?: ItemLiquidacionLocal[];
  /**
   * Anticipos (ver `anticipos.ts`) cuyo abono se descontó en esta
   * liquidación — trazabilidad hacia la ficha del anticipo, separada del
   * monto ya incluido en `itemsDescuentosAdicionales`.
   */
  anticiposAplicados?: { anticipoId: string; monto: number }[];
  /** Impuesto Único de Segunda Categoría (LIR), descontado a rentas superiores a 13.5 UTM. */
  impuestoUnico?: number;
  /** Suma de descuentoAFP.monto + descuentoSalud.monto + descuentoSeguroCesantia (+ otros). */
  totalDescuentos: number;

  /** totalHaberes - totalDescuentos. Monto final pagado al trabajador. */
  alcanceLiquido: number;

  /**
   * Snapshot del costo total empleador (sueldo bruto + SIS + Mutual + AFC
   * empleador + CCAF) calculado al emitir — ver `costoEmpleador.ts`. Se
   * guarda como snapshot y no se recalcula al leer porque las tasas pueden
   * cambiar con el tiempo (igual criterio que `descuentoAFP.porcentaje`).
   * Ausente en liquidaciones emitidas antes de 08-2026.
   */
  costoEmpleador?: CostoEmpleadorLiquidacionLocal;
  /**
   * Tasa adicional diferenciada de mutualidad (Ley 16.744, DS 67) usada
   * para calcular `costoEmpleador` — NUNCA afecta los descuentos del
   * trabajador (la mutual es 100% de cargo del empleador). Ver
   * `TASA_MUTUAL_ADICIONAL_CONSTRUCCION_REFERENCIAL` en previredIndicadores.ts.
   */
  tasaMutualAdicional?: number;
  /** Si la empresa estaba afiliada a una Caja de Compensación al momento de emitir. */
  afiliadaCCAF?: boolean;

  /** Workflow de emisión. */
  estado: EstadoLiquidacion;

  /** Datos de firma electrónica simple */
  firmadaEn?: string;
  firmaIp?: string;
  notificadaEn?: string;
  /**
   * Resultado del ÚLTIMO intento de avisar por correo al trabajador. A
   * diferencia de `notificadaEn` (solo se escribe si el proveedor aceptó el
   * envío), esto guarda también los fallos y los «sin correo real», para que
   * RR.HH. vea qué liquidaciones no llegaron y por qué.
   */
  envioCorreo?: EnvioCorreoLiquidacion;

  /**
   * Ruta del PDF oficial dentro de Firebase Storage
   * (`organizaciones/{orgId}/liquidaciones/{id}.pdf`). Se guarda la RUTA y no
   * una URL firmada a propósito: una URL firmada es un permiso portable — quien
   * la reciba (un reenvío de correo, el historial del navegador, el log de un
   * proxy) abre la liquidación sin sesión. El archivo se sirve siempre por
   * `/api/portal/liquidaciones/[id]/pdf`, que re-verifica la identidad en cada
   * descarga. Escrito exclusivamente server-side; ausente mientras la
   * liquidación sigue en "borrador".
   */
  pdfStoragePath?: string;
  /**
   * SHA-256 (hex) de los BYTES del PDF emitido, calculado sobre el archivo real.
   * Nunca se imprime dentro del propio PDF (un archivo no puede contener su
   * propio hash) — ver `liquidacionVerificacion.ts`.
   */
  pdfHash?: string;
  /**
   * SHA-256 (hex) del payload canónico de los datos de la liquidación. Este SÍ
   * se imprime en el documento como "código de verificación" y es el que
   * permite detectar si un monto fue alterado después de emitir.
   */
  contenidoHash?: string;
  /**
   * Huella del aspecto del PDF guardado (diseño, membrete y logo de la
   * empresa, firma). Si deja de coincidir con la actual, el PDF se rehace al
   * descargarlo — ver `huellaPresentacionLiquidacion`. Las cifras no cambian.
   */
  pdfPresentacion?: string;
  /** ISO-8601 — cuándo se emitió el PDF oficial (transición borrador → emitida). */
  emitidaEn?: string;
  /** ISO-8601 — cuándo RRHH marcó la liquidación como pagada (transición emitida → pagada). */
  pagadaEn?: string;

  /**
   * Días de feriado legal (Art. 71 CT) que el trabajador tomó en este período.
   * 0 cuando no hubo vacaciones. Snapshot trazable: si el registro de vacaciones
   * se modifica después de emitir la liquidación, el dato aquí no muta.
   */
  diasVacacionesPeriodo?: number;
  /**
   * Días del período cubiertos por licencia médica (no los paga el empleador:
   * los paga la COMPIN, la Isapre, la CCAF o la mutual). Ya descontados de
   * `diasTrabajados`. Snapshot al emitir.
   */
  diasLicencia?: number;
  /** Días de permiso sin goce de sueldo del período, ya descontados de `diasTrabajados`. */
  diasPermisoSinGoce?: number;
  /** Días de permisos legales pagados del período (Art. 66, 195, 207 bis): informativo. */
  diasPermisoPagado?: number;
  /**
   * Monto pagado por concepto de feriado legal = sueldoPactado / 30 × días.
   * Incluido en `totalNoImponible` y visible en el ítem "Feriado Legal" de
   * `itemsHaberesNoImponibles`. Ausente en liquidaciones anteriores a esta versión.
   */
  montoVacaciones?: number;

  /** Multi-tenancy — inyectado server-side por HRRepository, nunca por el cliente. */
  organizationId: string;
  /** ISO-8601 — fecha de generación/emisión de la liquidación. */
  generadaEn: string;
}
