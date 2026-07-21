import { Gasto, EstadoDePago, F29Resumen } from "@/types/finanzas";

export interface F29Params {
  tasaPPM: number;
  remanenteMesAnterior: number;
}

export class F29Calculator {
  /**
   * Calcula el F29 cruzando los Gastos (Compras) y los Estados de Pago (Ventas).
   *
   * @param mesCorte Formato "YYYY-MM"
   * @param gastos Lista de todos los gastos (se filtrarán internamente por mesCorte)
   * @param edps Lista de todos los EDPs (se filtrarán internamente por mesCorte)
   * @param params Parámetros tributarios como PPM y Remanente
   * @returns Resumen F29 calculado
   */
  static calcular(
    mesCorte: string,
    gastos: Gasto[],
    edps: EstadoDePago[],
    params: F29Params,
  ): F29Resumen {
    // 1. Filtrar por el mes en cuestión
    // Las fechas vienen en formato "YYYY-MM-DD", así que comprobamos que empiecen por "YYYY-MM"
    const gastosMes = gastos.filter((g) => g.fechaEmision.startsWith(mesCorte));

    // Para las ventas (EDP), el SII considera la fecha de Emisión de la Factura
    // Si no está facturado, comercialmente se asume que no entra al F29 (aunque a nivel gerencial puede servir como "proyección").
    // Aquí asumiremos que todos los EDP de ese mes se proyectan.
    const edpsMes = edps.filter((e) => e.fechaEmision.startsWith(mesCorte));

    // 2. Calcular IVA Crédito (Compras)
    const totalIvaCredito = gastosMes.reduce((acc, g) => acc + g.montoIva, 0);

    // 3. Calcular Retenciones de Boletas de Honorarios
    // Tasa legislada por Ley 21.133 (aumento gradual hacia 17% en 2028):
    // 2023: 13.75% · 2024: 14.5% · 2025: 14.5% · 2026: 15.25% · 2027: 16% · 2028: 17%.
    // Constante desactualizada corregida (jul-2026): estaba en 13.75% (tasa de
    // 2023); la tasa vigente desde el 01-ene-2026 es 15.25%. Verificar cada
    // enero contra sii.cl/destacados/boletas_honorarios/ antes de asumir vigencia.
    const TASA_RETENCION_HONORARIOS_2026 = 0.1525;
    const honorarios = gastosMes.filter(
      (g) => g.tipoDocumento === "boleta_honorarios",
    );
    // Asumimos que montoTotal es el bruto, y la retención es sobre el bruto.
    const totalRetencionesHonorarios = honorarios.reduce(
      (acc, g) => acc + g.montoTotal * TASA_RETENCION_HONORARIOS_2026,
      0,
    );

    // 4. Calcular IVA Débito (Ventas)
    const totalIvaDebito = edpsMes.reduce(
      (acc, e) => acc + e.montoIvaCobrado,
      0,
    );
    const ventasNetas = edpsMes.reduce((acc, e) => acc + e.montoNetoCobrado, 0);

    // 5. Calcular PPM
    const totalPPM = ventasNetas * (params.tasaPPM / 100);

    // 6. Calcular Posición de IVA
    const ivaAPagar =
      totalIvaDebito - totalIvaCredito - params.remanenteMesAnterior;

    // Si es negativo, el IVA a Pagar es 0 y el valor absoluto se convierte en Remanente para el próximo mes.
    // Sin embargo, en el resumen mantenemos el valor negativo para que la UI sepa que hay remanente.
    const impuestoTotalDeterminado =
      Math.max(0, ivaAPagar) + totalPPM + totalRetencionesHonorarios;

    return {
      mesCorte,
      totalIvaDebito,
      totalIvaCredito,
      ivaAPagar,
      remanenteMesAnterior: params.remanenteMesAnterior,
      tasaPPM: params.tasaPPM,
      totalPPM,
      totalRetencionesHonorarios,
      impuestoTotalDeterminado,
    };
  }
}
