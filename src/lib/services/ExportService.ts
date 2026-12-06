import { LiquidacionSueldo } from '@/lib/domain/hr/remuneracionesTypes';
import { validarRUT } from "@/lib/security/rut";
import type { Finiquito, ContratoTrabajo } from "@/types/rrhh";
import {
  construirFilaLRE,
  ENCABEZADO_LRE,
  nombreArchivoLRE,
} from "@/lib/domain/hr/lreArchivo";

// Validación de RUT
function validateRutFormat(rut: string): void {
  if (!validarRUT(rut)) {
    throw new Error(`ExportError: RUT inválido ${rut}`);
  }
}

// Split RUT para archivos DT/Previred
function splitRut(rut: string): { rutLimpio: string; dv: string } {
  const parts = rut.replace(/\./g, '').split('-');
  return {
    rutLimpio: parts[0],
    dv: parts[1]?.toUpperCase() || '',
  };
}

/**
 * ⚠ ELIMINADO 2026-08-21 — `ExportService.generatePreviredFile`.
 *
 * Era la SEGUNDA de tres implementaciones del generador Previred de 105
 * columnas que convivían en el repositorio (auditoría 2026-08-21):
 *   - `PreviredService.generarArchivoCSV` — la ÚNICA conectada a un botón
 *     real. Es la que se mantiene y se reescribió para leer la liquidación
 *     real del periodo — ver su propio encabezado.
 *   - Esta (`ExportService.generatePreviredFile`) — SIN NINGÚN llamador
 *     (verificado por grep sobre todo `src/`) y SIN ningún test que
 *     dependiera de su forma exacta. Calculaba mutual/cesantía con tasas
 *     hardcodeadas propias (0.0095, 0.006, 0.0315) en vez de las de
 *     `previredIndicadores.ts`, y no aplicaba tope a la cesantía por
 *     trabajador. No aportaba nada que `PreviredService` no hiciera mejor.
 *   - `RrhhComplianceService.generatePreviredFile` — marcada "MOCK", sigue
 *     intacta porque un test depende de su forma exacta.
 *
 * Se elimina en vez de dejarla "marcada pero viva": sin llamador y sin
 * test, mantenerla solo agregaba una tercera fuente de verdad silenciosa
 * para quien la encontrara por grep y no leyera este comentario.
 */

export class ExportService {
  /**
   * Genera el Libro de Remuneraciones Electrónico (LRE) en el formato de
   * carga de la Dirección del Trabajo.
   *
   * ── Honestidad sobre el nivel de conformidad con el formato oficial ────
   * Ver el encabezado completo de `@/lib/domain/hr/lreArchivo.ts` para la
   * fuente, el método de verificación y — más importante — QUÉ partes del
   * formato NO se pudieron confirmar contra el instructivo oficial (orden
   * exacto de columnas, texto literal de los encabezados, códigos DT para
   * las causales de los Art. 160/161). Es una mejora sustancial hacia el
   * formato oficial (códigos de concepto reales de las Tablas 1-5 del
   * instructivo, delimitador ";", fechas dd/mm/aaaa, nombre de archivo
   * `rutempleador_aaaamm`, columna de causal de término con código
   * verificado para el Art. 159) — NO una implementación certificada
   * byte-a-byte contra la plantilla de carga real de la DT.
   *
   * @param liquidaciones Liquidaciones REALES cerradas del período (ver `HRRepository.listLiquidacionesPorPeriodo`).
   * @param empresaRut RUT de la empresa — usado para `nombreArchivoLRE` (el llamador decide el nombre final del archivo).
   * @param opciones.finiquitosPorTrabajador Finiquitos del período, para declarar la causal de término (columna 1104) — antes el LRE no tenía ninguna columna de causal.
   * @param opciones.contratosPorTrabajador Fecha de inicio/término del contrato vigente de cada trabajador (columnas 1102/1103).
   * @param opciones.rutObraPorProyecto RUT de obra (`Proyecto.rutObra`) por `proyectoId`, para declarar la obra real en vez de solo el RUT de la empresa.
   */
  static generateLREFile(
    liquidaciones: LiquidacionSueldo[],
    empresaRut: string,
    opciones?: {
      finiquitosPorTrabajador?: Record<string, Pick<Finiquito, "causal" | "fechaTermino">>;
      contratosPorTrabajador?: Record<string, Pick<ContratoTrabajo, "fechaInicio" | "fechaTermino">>;
      rutObraPorProyecto?: Record<string, string>;
    },
  ): string {
    void empresaRut; // reservado para el llamador (nombre de archivo vía `nombreArchivoLRE`); no viaja como columna propia — cada fila ya lleva el RUT del trabajador.
    const errores: string[] = [];
    const lineas: string[] = [];

    liquidaciones.forEach((liq) => {
      try {
        validateRutFormat(liq.trabajadorRut);
        const { rutLimpio, dv } = splitRut(liq.trabajadorRut);

        const finiquito = opciones?.finiquitosPorTrabajador?.[liq.trabajadorId];
        const contrato = opciones?.contratosPorTrabajador?.[liq.trabajadorId];
        const rutObra = liq.proyectoId ? opciones?.rutObraPorProyecto?.[liq.proyectoId] : undefined;

        lineas.push(
          construirFilaLRE({
            liquidacion: liq,
            rutLimpio,
            dv,
            fechaInicioContrato: contrato?.fechaInicio,
            fechaTerminoContrato: finiquito?.fechaTermino ?? contrato?.fechaTermino,
            causal: finiquito?.causal,
            rutObra,
          }).join(";"),
        );
      } catch (error: unknown) {
        errores.push(`Error en LRE ${liq.trabajadorRut}: ${error instanceof Error ? error.message : String(error)}`);
      }
    });

    if (errores.length > 0) {
      throw new Error(`ExportError LRE: ${errores.join(' | ')}`);
    }

    return [ENCABEZADO_LRE, ...lineas].join('\r\n');
  }

  /** Nombre de archivo oficial LRE (`rutempleador_aaaamm`, sin extensión) — ver `@/lib/domain/hr/lreArchivo`. */
  static nombreArchivoLRE(empresaRut: string, periodo: string): string {
    const { rutLimpio } = splitRut(empresaRut);
    return nombreArchivoLRE(rutLimpio, periodo);
  }
}
