/**
 * OBRAPRO CHILE — Motor unificado de liquidación de sueldo
 *
 * ── Por qué existe (auditoría 2026-08-21) ───────────────────────────────
 * El flujo real de liquidaciones tenía DOS cálculos distintos e
 * inconsistentes entre sí, cada uno reimplementado dentro de su componente
 * de UI en vez de vivir en el dominio:
 *
 *   - `LiquidacionFormModal.tsx` (liquidación individual): calculaba la
 *     gratificación sobre sueldo base + horas extra, y "horas extra" era un
 *     MONTO tecleado a mano sin fórmula.
 *   - `liquidaciones/page.tsx` → `handleCerrarNomina` (cierre masivo):
 *     calculaba la gratificación SOLO sobre el sueldo base (nunca incluía
 *     horas extra, que además siempre se guardaba en $0), sin ítems de
 *     haberes/descuentos adicionales, y con su propia copia del cálculo de
 *     AFP/Salud/Cesantía/Impuesto Único ligeramente distinta de la del
 *     modal.
 *
 * Dos trabajadores con exactamente los mismos datos podían terminar con
 * liquidaciones distintas según si se emitieron una por una o en el cierre
 * masivo del mes — inconsistencia inaceptable en un documento legal.
 *
 * Además, ya existían DOS motores de cálculo completos y sin usar en la
 * producción real: `src/lib/engines/RemuneracionesEngine.ts` (solo
 * alcanzable desde el server action mock `src/app/actions/rrhh.ts`, feature
 * de "simulación" en la ficha del trabajador) y
 * `RrhhComplianceService.calculatePayroll` (solo alcanzable desde sus
 * propios tests). Ver el encabezado de ambos archivos: quedan marcados
 * explícitamente como NO usados en el flujo real, para no sumar un tercer
 * cálculo paralelo aquí.
 *
 * `calcularLiquidacionCompleta` es la ÚNICA función que debe usarse para
 * calcular una liquidación real, desde CUALQUIER punto de entrada
 * (individual o masivo). No reimplementa ninguna tasa ni fórmula legal:
 * compone las piezas de dominio ya existentes y testeadas —
 * `previredIndicadores.ts` (tasas, topes, gratificación, impuesto único),
 * `horasExtraCalculos.ts` (Art. 32 CT), `itemsLiquidacion.ts` (haberes y
 * descuentos configurables) y `costoEmpleador.ts` (leyes sociales del
 * empleador, reusando `costoManoObra.ts`).
 */
import {
  TASA_SALUD_LEGAL,
  resolverTopesPrevisionales,
  aplicarTopeImponible,
  calcularGratificacionLegal,
  calcularImpuestoUnico,
  getTasaCesantiaTrabajador,
  periodoActualYYYYMM,
  periodoPosteriorAUltimaTasaVerificada,
  periodoSisSinVerificar,
  resolverUTMRespaldo,
  type TasaAFP,
  type TipoContratoCesantia,
} from "./previredIndicadores";
import {
  evaluarCesantiaOnceAnios,
  type ResultadoCesantiaOnceAnios,
} from "./antiguedadServicio";
import {
  calcularHorasExtra,
  type ResultadoHorasExtra,
} from "./horasExtraCalculos";
import {
  jornadaSemanalParaPeriodo,
  type AvisoLegal,
} from "./parametrosLiquidacion";
import {
  sumarHaberesImponibles,
  sumarHaberesNoImponibles,
  sumarDescuentosAdicionales,
  type ItemLiquidacion,
} from "./itemsLiquidacion";
import {
  calcularCostoEmpleador,
  type CostoEmpleadorLiquidacion,
} from "./costoEmpleador";

export interface InputLiquidacionCompleta {
  /** Sueldo base mensual PACTADO (sin prorratear). */
  sueldoBase: number;
  /** Días trabajados en el periodo (1-30). Determina el prorrateo salvo `montosYaRebajados`. */
  diasTrabajados: number;
  /** true si los montos ingresados (sueldoBase, items) ya vienen prorrateados a mano por quien liquida. */
  montosYaRebajados?: boolean;
  /** Horas extraordinarias TRABAJADAS (no el monto) — el motor aplica la fórmula legal (Art. 32 CT). */
  horasExtras: number;
  jornadaSemanalHoras?: number;

  /**
   * Días de feriado legal (vacaciones) que el trabajador tomó en este período.
   * SOLO INFORMATIVO. Art. 71 CT: durante el feriado se paga la remuneración
   * íntegra, imponible y tributable, como sueldo normal — los días de feriado
   * cuentan dentro de `diasTrabajados`. El motor NO genera un monto adicional.
   * Dejar en 0 o undefined si no hubo vacaciones en el período.
   */
  diasVacacionesPeriodo?: number;

  /** Bonos/haberes imponibles adicionales (bono término de obra, trato, etc.) — YA en su monto final del periodo. */
  itemsHaberesImponibles?: ItemLiquidacion[];
  /** Haberes NO imponibles (movilización, colación, viáticos, bonos no imponibles). */
  itemsHaberesNoImponibles?: ItemLiquidacion[];
  /** Descuentos adicionales pactados (Art. 58 CT): anticipos, préstamos, judiciales, etc. */
  itemsDescuentosAdicionales?: ItemLiquidacion[];

  tasaAFP: TasaAFP | null;
  tipoContrato: TipoContratoCesantia;
  /**
   * Fecha de ingreso del trabajador ("YYYY-MM-DD"): inicio de la relación
   * laboral con este empleador. Con ella se aplica la regla de cesantía de los
   * 11 años (el trabajador deja de cotizar; el empleador solo 0,8 %). La
   * antigüedad se mide al primer día del PERÍODO liquidado — ver
   * `antiguedadServicio.ts`. Sin fecha el motor descuenta como hasta ahora y
   * lo avisa en `avisosLegales`.
   */
  fechaIngresoISO?: string;
  /** Valor del plan Isapre pactado, en UF. Si no se informa (o es 0), se descuenta el 7% legal de Fonasa. */
  planIsapreUF?: number;

  valorUF: number;
  utmVigente?: number;
  immMensual?: number;
  /** Tope imponible AFP en UF del período (parámetros vivos). Por defecto, el del código. */
  topeImponibleUF?: number;
  /** Tope imponible del seguro de cesantía en UF del período. Por defecto, el del código. */
  topeCesantiaUF?: number;
  /**
   * Periodo de la remuneración, "YYYY-MM". Define qué tramo de la reforma
   * previsional (Ley 21.735) se aplica al costo empleador. Si no se informa
   * se usa el mes en curso, que es lo correcto para una liquidación que se
   * está emitiendo ahora.
   */
  periodo?: string;

  /** Tasa adicional diferenciada de mutualidad (DS 67) de la empresa — para el costo empleador, nunca para el descuento del trabajador (la mutual es 100% cargo empleador). */
  tasaMutualAdicional?: number;
  /** Si la empresa está afiliada a una Caja de Compensación. */
  afiliadaCCAF?: boolean;
  tasaCCAF?: number;
}

export interface DescuentoCalculado {
  porcentaje: number;
  monto: number;
  institucion?: string;
}

export interface ResultadoLiquidacionCompleta {
  /** Proporción aplicada por días trabajados (1 si `montosYaRebajados` o mes completo). */
  proporcion: number;
  sueldoBaseEfectivo: number;

  horasExtra: ResultadoHorasExtra;

  itemsHaberesImponibles: ItemLiquidacion[];
  totalItemsImponibles: number;
  /** Gratificación legal (Art. 50 CT), calculada sobre sueldo + horas extra + haberes imponibles adicionales — MISMA fórmula en cualquier punto de entrada. */
  gratificacionLegal: number;
  /** sueldoBaseEfectivo + horasExtra.monto + totalItemsImponibles + gratificacionLegal. */
  totalImponible: number;

  /** Días de feriado en el período (0 si no hubo vacaciones). Trazabilidad del ítem de vacaciones. */
  diasVacacionesPeriodo: number;
  /** Siempre 0: el feriado se paga dentro del sueldo imponible, no como haber aparte (Art. 71 CT). Se mantiene por compatibilidad con liquidaciones guardadas. */
  montoVacaciones: number;

  itemsHaberesNoImponibles: ItemLiquidacion[];
  totalNoImponible: number;

  /** totalImponible + totalNoImponible. */
  totalHaberes: number;

  baseCotizableAFP: number;
  baseCotizableAFC: number;
  descuentoAFP: DescuentoCalculado;
  descuentoSalud: DescuentoCalculado;
  descuentoSeguroCesantia: number;
  /** Tasa de cesantía del trabajador efectivamente aplicada (decimal; 0 con 11 años o más, o contrato no indefinido). */
  tasaCesantiaTrabajador: number;
  /** Resultado de la regla de los 11 años; `null` si el contrato no es indefinido (no aplica). */
  cesantiaOnceAnios: ResultadoCesantiaOnceAnios | null;
  /** Avisos legales que el motor detectó (fecha de ingreso faltante, UTM arrastrada, tasas sin verificar). */
  avisosLegales: AvisoLegal[];

  baseTributable: number;
  impuestoUnico: number;

  itemsDescuentosAdicionales: ItemLiquidacion[];
  totalDescuentosAdicionales: number;

  /** descuentoAFP + descuentoSalud + descuentoSeguroCesantia + impuestoUnico + totalDescuentosAdicionales. */
  totalDescuentos: number;
  /** totalHaberes - totalDescuentos. Monto final a pagar al trabajador. */
  alcanceLiquido: number;

  /** Costo real para la empresa (sueldo bruto + leyes sociales del empleador) — nunca antes visible desde la propia liquidación. */
  costoEmpleador: CostoEmpleadorLiquidacion;
}

/**
 * Calcula una liquidación de sueldo completa. Función pura, sin I/O: recibe
 * todos los parámetros normativos como argumentos (tasa AFP, valor UF, etc.)
 * en vez de leerlos de una constante interna, para que el llamador (modal
 * individual o cierre masivo) sea quien resuelve esos valores UNA vez y
 * ambos terminen usando exactamente los mismos números.
 */
export function calcularLiquidacionCompleta(
  input: InputLiquidacionCompleta,
): ResultadoLiquidacionCompleta {
  const proporcion = input.montosYaRebajados
    ? 1
    : Math.min(1, Math.max(0, (input.diasTrabajados || 0) / 30));

  const sueldoBaseEfectivo = Math.round((input.sueldoBase || 0) * proporcion);

  const jornadaSemanalHoras =
    input.jornadaSemanalHoras ??
    (input.periodo
      ? jornadaSemanalParaPeriodo(input.periodo, undefined)
      : undefined);
  if (!jornadaSemanalHoras) {
    throw new TypeError(
      "La liquidación requiere período o jornada semanal explícita para valorizar horas extra.",
    );
  }

  // El valor de la hora extra se deriva del sueldo PACTADO (no del
  // prorrateado): el valor-hora no depende de cuántos días trabajó el
  // trabajador este periodo, solo de su sueldo y jornada pactados.
  const horasExtra = calcularHorasExtra({
    sueldoBase: input.sueldoBase || 0,
    horasExtras: input.horasExtras || 0,
    jornadaSemanalHoras,
    diasTrabajados: input.diasTrabajados,
  });

  const itemsHaberesImponibles = input.itemsHaberesImponibles ?? [];
  const totalItemsImponibles = sumarHaberesImponibles(itemsHaberesImponibles);

  // Base sobre la que se calcula la gratificación legal: sueldo + horas
  // extra + haberes imponibles adicionales — SIEMPRE la misma fórmula, sin
  // importar si la liquidación se emite una por una o en cierre masivo.
  const imponibleBruto =
    sueldoBaseEfectivo + horasExtra.monto + totalItemsImponibles;
  const gratificacionLegal = calcularGratificacionLegal(
    imponibleBruto,
    input.immMensual,
  );
  const totalImponible = imponibleBruto + gratificacionLegal;

  // ── Feriado legal (Art. 71 CT) ─────────────────────────────────────────
  // Durante el feriado el trabajador recibe su remuneración ÍNTEGRA, que ES
  // imponible y tributable: se paga como sueldo normal, no como un haber
  // adicional. Los días de vacaciones cuentan como días trabajados, así que
  // `diasTrabajados` ya los cubre y el sueldo base del período ya los paga.
  //
  // Por eso NO se agrega ningún ítem en dinero: hacerlo pagaba esos días dos
  // veces (sueldo completo + ítem) y, al ser NO imponible, además sacaba ese
  // monto de las cotizaciones y del impuesto único. El único feriado que se
  // paga aparte es la compensación al término del contrato (Art. 73), que
  // vive en finiquitoCalculos.ts, no aquí.
  //
  // Los días se conservan solo como dato informativo para la liquidación.
  const diasVacacionesPeriodo = Math.max(
    0,
    Math.floor(input.diasVacacionesPeriodo ?? 0),
  );
  const montoVacaciones = 0;

  const itemsHaberesNoImponibles = input.itemsHaberesNoImponibles ?? [];
  const totalNoImponible = sumarHaberesNoImponibles(itemsHaberesNoImponibles);
  const totalHaberes = totalImponible + totalNoImponible;

  const { topeImponibleUF, topeCesantiaUF } = resolverTopesPrevisionales(input, input.periodo);
  const baseCotizableAFP = aplicarTopeImponible(
    totalImponible,
    topeImponibleUF,
    input.valorUF,
  );
  const baseCotizableAFC = aplicarTopeImponible(
    totalImponible,
    topeCesantiaUF,
    input.valorUF,
  );

  const montoAFP = input.tasaAFP
    ? Math.round(baseCotizableAFP * input.tasaAFP.tasaTotal)
    : 0;
  const descuentoAFP: DescuentoCalculado = {
    porcentaje: Math.round((input.tasaAFP?.tasaTotal ?? 0) * 1e6) / 1e4,
    monto: montoAFP,
    institucion: input.tasaAFP?.nombre,
  };

  let montoSalud: number;
  if (input.planIsapreUF && input.planIsapreUF > 0) {
    const isaprePesos = input.planIsapreUF * input.valorUF;
    const fonasa7 = baseCotizableAFP * TASA_SALUD_LEGAL;
    // Se descuenta el mayor entre el plan pactado y el 7% legal mínimo.
    montoSalud = Math.round(Math.max(isaprePesos, fonasa7));
  } else {
    montoSalud = Math.round(baseCotizableAFP * TASA_SALUD_LEGAL);
  }
  const descuentoSalud: DescuentoCalculado = {
    porcentaje: Math.round(TASA_SALUD_LEGAL * 1e6) / 1e4,
    monto: montoSalud,
  };

  // Regla de los 11 años (Ley 19.728 arts. 5 y 9): solo el contrato indefinido.
  const periodoLiquidacion = input.periodo ?? periodoActualYYYYMM();
  const cesantiaOnceAnios =
    input.tipoContrato === "indefinido"
      ? evaluarCesantiaOnceAnios(input.fechaIngresoISO, periodoLiquidacion)
      : null;
  const cumpleOnceAnios = cesantiaOnceAnios?.estado === "aplica";
  const tasaCesantiaTrabajador = getTasaCesantiaTrabajador(input.tipoContrato, {
    cumpleOnceAnios,
  });
  const descuentoSeguroCesantia = Math.round(
    baseCotizableAFC * tasaCesantiaTrabajador,
  );

  // Rebaja de salud para el impuesto único (Art. 42 N°1 LIR): la cotización
  // obligatoria más la adicional de Isapre se rebajan solo hasta el 7% del
  // tope imponible en UF (criterio SII). El exceso de un plan caro se
  // descuenta igual del líquido, pero tributa. Antes se rebajaba completo.
  const topeRebajaSalud = Math.round(
    TASA_SALUD_LEGAL * topeImponibleUF * (input.valorUF || 0),
  );
  const saludRebajable =
    input.valorUF > 0 ? Math.min(montoSalud, topeRebajaSalud) : montoSalud;
  const baseTributable =
    totalImponible - montoAFP - saludRebajable - descuentoSeguroCesantia;
  // Sin UTM del período (el servicio de indicadores no la entregó) se usa la
  // de respaldo POR PERÍODO — no una constante congelada — y se avisa si hubo
  // que arrastrar la de otro mes.
  const utmRespaldo = input.utmVigente ? null : resolverUTMRespaldo(periodoLiquidacion);
  const impuestoUnico = calcularImpuestoUnico(
    baseTributable,
    input.utmVigente ?? utmRespaldo?.valor,
  );

  const itemsDescuentosAdicionales = input.itemsDescuentosAdicionales ?? [];
  const totalDescuentosAdicionales = sumarDescuentosAdicionales(
    itemsDescuentosAdicionales,
  );

  const totalDescuentos =
    montoAFP +
    montoSalud +
    descuentoSeguroCesantia +
    impuestoUnico +
    totalDescuentosAdicionales;
  const alcanceLiquido = totalHaberes - totalDescuentos;

  const costoEmpleador = calcularCostoEmpleador({
    totalImponible,
    totalNoImponible,
    tipoContrato: input.tipoContrato,
    tasaMutualAdicional: input.tasaMutualAdicional,
    afiliadaCCAF: input.afiliadaCCAF,
    tasaCCAF: input.tasaCCAF,
    // El motor ya tiene la UF y el periodo: se los pasa para que el costo
    // empleador salga topado y con la cotización de la Ley 21.735 incluida.
    valorUF: input.valorUF,
    periodo: input.periodo,
    // Mismos topes vivos que usa la liquidación (D07-02).
    topeImponibleUF,
    topeCesantiaUF,
    cumpleOnceAniosCesantia: cumpleOnceAnios,
  });

  const avisosLegales: AvisoLegal[] = [];
  if (cesantiaOnceAnios?.estado === "sin_fecha") {
    avisosLegales.push({
      codigo: "cesantia_sin_fecha_ingreso",
      severidad: "advertencia",
      texto:
        "Falta la fecha de ingreso del trabajador: no se pudo comprobar la regla de cesantía de 11 años " +
        "(con 11 años o más el trabajador no cotiza y el empleador paga solo 0,8 %). Se descontó el 0,6 % habitual.",
    });
  }
  if (utmRespaldo && !utmRespaldo.exacto) {
    avisosLegales.push({
      codigo: "utm_arrastrada",
      severidad: "advertencia",
      texto:
        `No hay UTM de ${periodoLiquidacion}: se usó la de ${utmRespaldo.periodoFuente} ` +
        `($${utmRespaldo.valor.toLocaleString("es-CL")}) para el impuesto único. Carga la UTM publicada por el SII.`,
    });
  }
  if (periodoPosteriorAUltimaTasaVerificada(periodoLiquidacion)) {
    avisosLegales.push({
      codigo: "reforma_sin_verificar",
      severidad: "advertencia",
      texto:
        `La cotización del empleador de la reforma previsional de ${periodoLiquidacion} está fuera de lo verificado ` +
        "(el calendario podría cambiar). Revísala en la Superintendencia de Pensiones.",
    });
  }
  if (periodoSisSinVerificar(periodoLiquidacion)) {
    avisosLegales.push({
      codigo: "sis_sin_verificar",
      severidad: "info",
      texto: `La tasa SIS de ${periodoLiquidacion} es anterior al historial verificado; el costo del empleador es aproximado.`,
    });
  }

  return {
    proporcion,
    sueldoBaseEfectivo,
    horasExtra,
    itemsHaberesImponibles,
    totalItemsImponibles,
    gratificacionLegal,
    totalImponible,
    diasVacacionesPeriodo,
    montoVacaciones,
    itemsHaberesNoImponibles,
    totalNoImponible,
    totalHaberes,
    baseCotizableAFP,
    baseCotizableAFC,
    descuentoAFP,
    descuentoSalud,
    descuentoSeguroCesantia,
    tasaCesantiaTrabajador,
    cesantiaOnceAnios,
    avisosLegales,
    baseTributable,
    impuestoUnico,
    itemsDescuentosAdicionales,
    totalDescuentosAdicionales,
    totalDescuentos,
    alcanceLiquido,
    costoEmpleador,
  };
}

/**
 * Aplana el resultado a los campos "legacy" que `LiquidacionSueldo` sigue
 * exponiendo por compatibilidad con lectores que aún no migraron a items
 * (`ExportService`, el portal del trabajador). Los campos legacy quedan
 * como una VISTA DERIVADA de los items, nunca como una entrada paralela
 * independiente: `asignacionMovilizacion`/`asignacionColacion`/`viaticos`
 * toman el monto del item con ese concepto exacto si existe (los atajos
 * rápidos del formulario lo crean con ese nombre), y `otrosDescuentos` es
 * el total de todos los descuentos adicionales — así ningún lector legacy
 * ve un monto distinto al que muestran los items nuevos.
 */
export function camposLegacyDesdeItems(
  resultado: ResultadoLiquidacionCompleta,
): {
  asignacionMovilizacion: number;
  asignacionColacion: number;
  viaticos: number;
  otrosDescuentos: number;
} {
  const buscar = (items: ItemLiquidacion[], concepto: string) =>
    items.find((i) => i.concepto === concepto)?.monto ?? 0;

  return {
    asignacionMovilizacion: buscar(
      resultado.itemsHaberesNoImponibles,
      "Asignación de Movilización",
    ),
    asignacionColacion: buscar(
      resultado.itemsHaberesNoImponibles,
      "Asignación de Colación",
    ),
    viaticos: buscar(resultado.itemsHaberesNoImponibles, "Viáticos"),
    otrosDescuentos: resultado.totalDescuentosAdicionales,
  };
}
