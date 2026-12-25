/**
 * Cuentas por pagar que nacen de una liquidación (sueldo líquido y Previred).
 * Reglas puras: la escritura la hace el servidor (ver
 * `costoLaboralLiquidacionService`), no el navegador de quien liquida.
 */

export type ConceptoObligacionNomina = "sueldo_liquido" | "previred_liquidacion";

export interface ObligacionNominaPlan {
  concepto: ConceptoObligacionNomina;
  numeroFactura: string;
  entidad: string;
  tipo: "Recibida (Compra)";
  monto: number;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: "Pendiente";
  origen: "nomina";
  periodo: string;
}

/** "YYYY-MM-DD" del día `dia` del mes siguiente a `periodo` ("YYYY-MM"), sin zonas horarias. */
export function diaDelMesSiguiente(periodo: string, dia: number): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo);
  if (!m) throw new Error(`Período inválido: ${periodo}`);
  let anio = Number(m[1]);
  let mes = Number(m[2]) + 1;
  if (mes > 12) {
    mes = 1;
    anio += 1;
  }
  return `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

export function planificarObligacionesNomina(params: {
  liquidacionId: string;
  trabajadorNombre?: string;
  trabajadorRut?: string;
  periodo: string;
  liquido: number;
  previredTrabajador?: number;
  previredEmpleador?: number;
  /** Ya existe la deuda agregada de Previred del período (la genera el archivo Previred). */
  previredYaAgregado: boolean;
  /** "YYYY-MM-DD" de hoy en Chile. */
  hoyISO: string;
}): ObligacionNominaPlan[] {
  const plan: ObligacionNominaPlan[] = [];
  const corto = params.liquidacionId.slice(0, 5);

  if (Number.isFinite(params.liquido) && params.liquido > 0) {
    plan.push({
      concepto: "sueldo_liquido",
      numeroFactura: `LIQ-${params.periodo}-${corto}`,
      entidad: `${params.trabajadorNombre ?? "Trabajador"} (${params.trabajadorRut ?? "sin RUT"})`,
      tipo: "Recibida (Compra)",
      monto: params.liquido,
      fechaEmision: params.hoyISO,
      fechaVencimiento: diaDelMesSiguiente(params.periodo, 5),
      estado: "Pendiente",
      origen: "nomina",
      periodo: params.periodo,
    });
  }

  const montoPrevired = (params.previredTrabajador || 0) + (params.previredEmpleador || 0);
  if (montoPrevired > 0 && !params.previredYaAgregado) {
    plan.push({
      concepto: "previred_liquidacion",
      numeroFactura: `PREV-${params.periodo}-${corto}`,
      entidad: "PREVIRED",
      tipo: "Recibida (Compra)",
      monto: montoPrevired,
      fechaEmision: params.hoyISO,
      fechaVencimiento: diaDelMesSiguiente(params.periodo, 13),
      estado: "Pendiente",
      origen: "nomina",
      periodo: params.periodo,
    });
  }
  return plan;
}

/** Id determinístico de la cuenta por pagar: liquidación + concepto. */
export function idObligacionNomina(liquidacionId: string, concepto: ConceptoObligacionNomina): string {
  return `nomina_${liquidacionId}_${concepto}`;
}
