/**
 * Financiamiento de una obra licitada: capital de trabajo, garantías y costo
 * del dinero.
 *
 * Responde «¿puedo financiar esta obra y cuánto me cuesta?» antes de postular.
 * Modelo mensual determinista. Todo parámetro lo entrega quien estudia (plazos
 * de pago, retenciones, anticipo y tasas salen de las bases, del contrato tipo
 * o del banco); no hay valores por defecto.
 *
 * Supuestos declarados (se devuelven en `supuestos`):
 *  - Los costos se pagan el mismo mes en que se incurren (sin crédito de proveedores).
 *  - Se emite un estado de pago al cierre de cada mes de obra; se cobra
 *    `ceil(diasPago / 30)` meses después, neto de la amortización del anticipo
 *    y de la retención.
 *  - La retención se devuelve `mesesLiberacionRetencion` meses después del cobro del último estado de pago.
 *  - El anticipo se recibe al inicio (mes 0) y se amortiza en proporción al avance.
 *  - La boleta de fiel cumplimiento rige durante la obra y `mesesGarantiaPostObra` después.
 */

export type CurvaAvance = "LINEAL" | "EN_S";

export interface SupuestosFinanciamiento {
  /** Precio ofertado neto, CLP. */
  precioNeto: number;
  /** Costo propio neto (CD + GG + imprevistos, sin utilidad), CLP. */
  costoPropio: number;
  plazoMeses: number;
  curva: CurvaAvance;
  /** Anticipo recibido al inicio, % del precio. */
  anticipoPct: number;
  /** Retención sobre cada estado de pago, %. */
  retencionPct: number;
  /** Meses entre el último cobro y la devolución de la retención. */
  mesesLiberacionRetencion: number;
  /** Días entre emitir el estado de pago y cobrarlo. */
  diasPago: number;
  /** Boleta de fiel cumplimiento, % del precio. */
  garantiaFielCumplimientoPct: number;
  /** Meses que la boleta sigue vigente después de terminar la obra. */
  mesesGarantiaPostObra: number;
  /** Costo anual de emitir las boletas, % del monto garantizado. */
  costoGarantiaAnualPct: number;
  /** Costo anual del dinero que hay que financiar, %. */
  tasaFinanciamientoAnualPct: number;
  /** Liquidez que la empresa puede destinar a esta obra, CLP. */
  liquidezDisponible?: number;
}

export interface MesFlujo {
  mes: number;
  gasto: number;
  cobro: number;
  neto: number;
  acumulado: number;
}

export interface ResultadoFinanciamiento {
  errores: string[];
  flujo: MesFlujo[];
  /** Mayor déficit acumulado: lo que hay que financiar, CLP (0 si nunca hay déficit). */
  capitalDeTrabajo: number;
  mesDelPico: number | null;
  costoFinanciamiento: number;
  montoGarantia: number;
  costoGarantias: number;
  /** Precio − costo propio − costo financiero − costo de garantías. */
  utilidadNeta: number;
  margenNetoPct: number;
  /** null si no se informó liquidez. */
  cubiertoPorLiquidez: boolean | null;
  faltaLiquidez: number;
  supuestos: string[];
}

const SUPUESTOS = [
  "Los costos se pagan el mismo mes en que se incurren (sin crédito de proveedores).",
  "Un estado de pago al cierre de cada mes de obra, cobrado con el desfase indicado, neto de amortización del anticipo y retención.",
  "El anticipo se recibe al inicio y se amortiza en proporción al avance.",
  "El costo financiero se calcula sobre el déficit acumulado de cada mes.",
  "Montos netos de IVA.",
];

/** Avance mensual (fracción del total) para una curva. */
export function avanceMensual(plazoMeses: number, curva: CurvaAvance): number[] {
  const f = (t: number) => (curva === "LINEAL" ? t : 0.5 * (1 - Math.cos(Math.PI * t)));
  return Array.from({ length: plazoMeses }, (_, i) => f((i + 1) / plazoMeses) - f(i / plazoMeses));
}

const pctOk = (x: number) => Number.isFinite(x) && x >= 0 && x <= 100;
const nonNeg = (x: number) => Number.isFinite(x) && x >= 0;

export function validarSupuestos(s: SupuestosFinanciamiento): string[] {
  const e: string[] = [];
  if (!(s.precioNeto > 0)) e.push("El precio debe ser mayor que cero.");
  if (!(s.costoPropio > 0)) e.push("El costo propio debe ser mayor que cero.");
  if (!Number.isInteger(s.plazoMeses) || s.plazoMeses < 1 || s.plazoMeses > 120) e.push("El plazo debe ser un número entero de meses entre 1 y 120.");
  for (const [k, v] of [["anticipo", s.anticipoPct], ["retención", s.retencionPct], ["boleta de fiel cumplimiento", s.garantiaFielCumplimientoPct]] as const)
    if (!pctOk(v)) e.push(`El porcentaje de ${k} debe estar entre 0 y 100.`);
  for (const [k, v] of [["costo anual de la garantía", s.costoGarantiaAnualPct], ["tasa de financiamiento", s.tasaFinanciamientoAnualPct]] as const)
    if (!nonNeg(v)) e.push(`El ${k} no puede ser negativo.`);
  if (!nonNeg(s.diasPago) || !nonNeg(s.mesesLiberacionRetencion) || !nonNeg(s.mesesGarantiaPostObra))
    e.push("Los plazos de pago, liberación de retención y garantía posterior no pueden ser negativos.");
  if (s.liquidezDisponible !== undefined && !nonNeg(s.liquidezDisponible)) e.push("La liquidez disponible no puede ser negativa.");
  return e;
}

export function evaluarFinanciamiento(s: SupuestosFinanciamiento): ResultadoFinanciamiento {
  const errores = validarSupuestos(s);
  const vacio: ResultadoFinanciamiento = {
    errores, flujo: [], capitalDeTrabajo: 0, mesDelPico: null, costoFinanciamiento: 0, montoGarantia: 0, costoGarantias: 0,
    utilidadNeta: 0, margenNetoPct: 0, cubiertoPorLiquidez: null, faltaLiquidez: 0, supuestos: SUPUESTOS,
  };
  if (errores.length > 0) return vacio;

  const N = s.plazoMeses;
  const lag = Math.ceil(s.diasPago / 30);
  const ultimoCobro = N + lag;
  const mesRetencion = ultimoCobro + Math.round(s.mesesLiberacionRetencion);
  const T = mesRetencion;
  const av = avanceMensual(N, s.curva);
  const anticipo = (s.precioNeto * s.anticipoPct) / 100;

  const gasto = new Array<number>(T + 1).fill(0);
  const cobro = new Array<number>(T + 1).fill(0);
  cobro[0] += anticipo;
  let retenido = 0;
  for (let m = 1; m <= N; m++) {
    gasto[m] += s.costoPropio * av[m - 1];
    const facturado = s.precioNeto * av[m - 1];
    const ret = (facturado * s.retencionPct) / 100;
    const amort = anticipo * av[m - 1];
    retenido += ret;
    cobro[m + lag] += facturado - ret - amort;
  }
  cobro[mesRetencion] += retenido;

  const flujo: MesFlujo[] = [];
  let acum = 0;
  let minimo = 0;
  let mesPico: number | null = null;
  let costoFin = 0;
  const tasaMensual = s.tasaFinanciamientoAnualPct / 100 / 12;
  for (let m = 0; m <= T; m++) {
    const neto = cobro[m] - gasto[m];
    acum += neto;
    if (acum < minimo) {
      minimo = acum;
      mesPico = m;
    }
    if (acum < 0) costoFin += -acum * tasaMensual;
    flujo.push({ mes: m, gasto: Math.round(gasto[m]), cobro: Math.round(cobro[m]), neto: Math.round(neto), acumulado: Math.round(acum) });
  }

  const montoGarantia = (s.precioNeto * s.garantiaFielCumplimientoPct) / 100;
  const costoGarantias = (montoGarantia * s.costoGarantiaAnualPct) / 100 * ((N + s.mesesGarantiaPostObra) / 12);
  const utilidad = s.precioNeto - s.costoPropio - costoFin - costoGarantias;
  const capital = Math.round(-minimo);
  const liquidez = s.liquidezDisponible;
  return {
    errores: [],
    flujo,
    capitalDeTrabajo: capital,
    mesDelPico: mesPico,
    costoFinanciamiento: Math.round(costoFin),
    montoGarantia: Math.round(montoGarantia),
    costoGarantias: Math.round(costoGarantias),
    utilidadNeta: Math.round(utilidad),
    margenNetoPct: (utilidad / s.precioNeto) * 100,
    cubiertoPorLiquidez: liquidez === undefined ? null : liquidez >= capital,
    faltaLiquidez: liquidez === undefined ? 0 : Math.max(0, capital - liquidez),
    supuestos: SUPUESTOS,
  };
}
