import { Gasto, EstadoDePago, F29Resumen } from "@/types/finanzas";
import { getRetencionHonorariosTasa } from "@/lib/kernel/constants/tributario";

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
   * @param edps Lista de todos los EDPs (solo cuentan los facturados cuya fecha de emisión cae en mesCorte)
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

    // Ventas (EDP): solo los EDP facturados generan IVA débito y base del PPM.
    // `facturado` lo pone únicamente «Facturar» (generarFacturaDesdeEdpAction),
    // en la misma transacción que crea la factura del EDP; un EDP en borrador,
    // enviado o solo aprobado no entra al F29. Es el mismo criterio del Libro de
    // Ventas (`buildLibroVentas`): sin la marca = sin facturar.
    // Límites conocidos: `facturado` no distingue el borrador de la factura del
    // DTE ya emitido al SII (la emisión no actualiza el EDP), y el mes sale de
    // `fechaEmision` del EDP, que no es la fecha de la factura.
    const edpsMes = edps.filter(
      (e) => e.facturado === true && e.fechaEmision.startsWith(mesCorte),
    );

    // 2. Calcular IVA Crédito (Compras)
    // Solo la factura electrónica afecta da derecho a crédito fiscal (Art. 23
    // DL 825). Boletas, vouchers, boletas de honorarios, facturas exentas y
    // "otro" no, aunque se hayan guardado con IVA: así se protegen también los
    // registros antiguos. Mismo criterio que `ivaCreditoDeGasto` en el Libro de
    // Compras.
    const totalIvaCredito = gastosMes.reduce(
      (acc, g) => acc + (g.tipoDocumento === "factura_electronica" ? g.montoIva || 0 : 0),
      0,
    );

    // 3. Calcular Retenciones de Boletas de Honorarios
    // Tasa vigente para el mes de corte — resuelve por año automáticamente.
    // Fuente: Ley 21.133. La función getRetencionHonorariosTasa() garantiza
    // que si llegamos a 2027 sin actualizar la tabla, el test de constantes
    // fallará antes que este código produzca un número incorrecto.
    const mesDate = new Date(mesCorte + "-01");
    const tasaRetencion = getRetencionHonorariosTasa(mesDate);
    const honorarios = gastosMes.filter(
      (g) => g.tipoDocumento === "boleta_honorarios",
    );
    // Asumimos que montoTotal es el bruto, y la retención es sobre el bruto.
    const totalRetencionesHonorarios = honorarios.reduce(
      (acc, g) => acc + g.montoTotal * tasaRetencion,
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
