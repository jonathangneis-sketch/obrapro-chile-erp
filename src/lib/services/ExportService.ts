import { LiquidacionSueldo } from '@/lib/domain/hr/remuneracionesTypes';
import { validarRUT } from "@/lib/security/rut";
import { 
  TOPE_IMPONIBLE_UF, 
  TOPE_IMPONIBLE_CESANTIA_UF,
  getTasaAFP,
  TASA_SALUD_LEGAL 
} from '@/lib/domain/hr/previredIndicadores';

// Validación de RUT
function validateRutFormat(rut: string): void {
  if (!validarRUT(rut)) {
    throw new Error(`ExportError: RUT inválido ${rut}`);
  }
}

// Split RUT para Previred
function splitRut(rut: string): { rutLimpio: string; dv: string } {
  const parts = rut.replace(/\./g, '').split('-');
  return {
    rutLimpio: parts[0],
    dv: parts[1]?.toUpperCase() || '',
  };
}

export class ExportService {
  /**
   * Genera archivo Previred 105 campos
   */
  static generatePreviredFile(
    liquidaciones: LiquidacionSueldo[],
    valorUF: number,
    empresaRut: string
  ): string {
    if (!valorUF || valorUF <= 0) {
      throw new Error('ExportError: Valor UF inválido para generar Previred');
    }

    const errores: string[] = [];
    const lineas: string[] = [];

    liquidaciones.forEach((liq) => {
      try {
        // Validar RUT antes de exportar
        validateRutFormat(liq.trabajadorRut);

        const { rutLimpio, dv } = splitRut(liq.trabajadorRut);
        
        // Validar códigos de AFP y Salud
        const afpInfo = getTasaAFP(liq.descuentoAFP.institucion || '');
        if (!afpInfo || afpInfo.codigo === '00') {
          errores.push(`AFP no reconocida para ${liq.trabajadorRut}`);
          return;
        }

        // Calcular base imponible con topes
        const baseImponible = Math.round(
          Math.min(liq.totalImponible, TOPE_IMPONIBLE_UF * valorUF)
        );
        const baseCesantia = Math.round(
          Math.min(liq.totalImponible, TOPE_IMPONIBLE_CESANTIA_UF * valorUF)
        );

        // Construir 105 columnas
        const cols = new Array(105).fill('');
        cols[0] = rutLimpio;
        cols[1] = dv;
        cols[2] = liq.trabajadorNombre.split(' ')[0] || '';
        cols[3] = liq.trabajadorNombre.split(' ')[1] || '';
        cols[4] = liq.trabajadorNombre.split(' ')[2] || '';
        cols[5] = liq.tipoContrato === 'indefinido' ? '1' : 
                   liq.tipoContrato === 'plazo_fijo' ? '2' : '3';
        cols[14] = afpInfo.codigo;
        cols[15] = baseImponible.toString();
        cols[16] = liq.descuentoAFP.monto.toString();
        cols[31] = liq.descuentoSalud.institucion === 'Fonasa' ? '001' : '002';
        cols[32] = baseImponible.toString();
        cols[33] = liq.descuentoSalud.monto.toString();
        cols[54] = baseImponible.toString();
        cols[55] = Math.round(baseImponible * 0.0095).toString(); // Mutual base
        cols[70] = baseCesantia.toString();
        cols[71] = Math.round(baseCesantia * 0.006).toString(); // Cesantía trabajador
        cols[72] = Math.round(baseCesantia * 0.0315).toString(); // Cesantía empleador

        lineas.push(cols.join(';'));
      } catch (error: any) {
        errores.push(`Error en ${liq.trabajadorRut}: ${error.message}`);
      }
    });

    if (errores.length > 0) {
      throw new Error(`ExportError Previred: ${errores.join(' | ')}`);
    }

    return lineas.join('\r\n');
  }

  /**
   * Genera archivo LRE para Dirección del Trabajo
   */
  static generateLREFile(
    liquidaciones: LiquidacionSueldo[],
    empresaRut: string
  ): string {
    const errores: string[] = [];
    const lineas: string[] = [];

    // Encabezado oficial DT
    const encabezado = [
      'RUT', 'DV', 'NOMBRE', 'PERIODO', 'SUELDO_BASE', 'OTROS_IMPONIBLES',
      'TOTAL_IMPONIBLE', 'ASIGNACION_COLACION', 'ASIGNACION_MOVILIZACION',
      'TOTAL_NO_IMPONIBLE', 'DESCUENTO_AFP', 'DESCUENTO_SALUD',
      'DESCUENTO_CESANTIA', 'DESCUENTO_JUDICIAL', 'TOTAL_DESCUENTOS',
      'LIQUIDO', 'TIPO_CONTRATO', 'FECHA_INICIO', 'FECHA_TERMINO',
      'PROYECTO', 'CONTRATO_ID', 'ESTADO_CONTRATO'
    ].join(';');

    liquidaciones.forEach((liq) => {
      try {
        // Validar RUT antes de exportar
        validateRutFormat(liq.trabajadorRut);

        const { rutLimpio, dv } = splitRut(liq.trabajadorRut);
        
        const linea = [
          rutLimpio,
          dv,
          `"${liq.trabajadorNombre}"`,
          liq.periodo,
          Math.round(liq.sueldoBase).toString(),
          Math.round(liq.totalImponible - liq.sueldoBase).toString(),
          Math.round(liq.totalImponible).toString(),
          Math.round(liq.asignacionColacion || 0).toString(),
          Math.round(liq.asignacionMovilizacion || 0).toString(),
          Math.round(liq.totalNoImponible).toString(),
          Math.round(liq.descuentoAFP.monto).toString(),
          Math.round(liq.descuentoSalud.monto).toString(),
          Math.round(liq.descuentoSeguroCesantia || 0).toString(),
          Math.round((liq as any).descuentoJudiciales || 0).toString(),
          Math.round(liq.totalDescuentos).toString(),
          Math.round(liq.alcanceLiquido).toString(),
          liq.tipoContrato,
          (liq as any)['fechaInicio'] || '',
          (liq as any)['fechaTermino'] || '',
          (liq as any).proyectoId || '',
          (liq as any).contratoId || '',
          liq.estado || 'vigente'
        ].join(';');

        lineas.push(linea);
      } catch (error: any) {
        errores.push(`Error en LRE ${liq.trabajadorRut}: ${error.message}`);
      }
    });

    if (errores.length > 0) {
      throw new Error(`ExportError LRE: ${errores.join(' | ')}`);
    }

    return [encabezado, ...lineas].join('\r\n');
  }
}
