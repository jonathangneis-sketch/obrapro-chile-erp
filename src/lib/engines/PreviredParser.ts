/**
 * PreviredParser.ts
 * Analizador del archivo plano de 105 campos de Previred.
 * 
 * Este motor toma el contenido del archivo TXT/CSV que las empresas suben a Previred,
 * lo parsea, valida los RUTs y extrae los datos mínimos obligatorios para hacer el 
 * Onboarding de RRHH automatizado (Evitando carga manual).
 */

export interface ParsedTrabajador {
  rut: string;
  nombres: string;
  apellidos: string;
  afpId: string;
  saludId: string;
  rentaImponible: number;
  valido: boolean;
  error?: string;
}

export class PreviredParser {
  
  /**
   * Parsea el contenido de un archivo (CSV separado por punto y coma o coma).
   * En Chile, el archivo Previred típico que descargan los contadores viene delimitado por ';'.
   */
  public static parse(fileContent: string): ParsedTrabajador[] {
    const lines = fileContent.split('\n').filter(line => line.trim().length > 0);
    const resultados: ParsedTrabajador[] = [];

    // Validar si el archivo tiene cabeceras. Asumimos que la primera línea puede ser cabecera
    // Si la primera línea tiene un RUT válido, entonces no hay cabecera.
    let startIndex = 0;
    if (lines.length > 0 && !this.isValidRutSimple(lines[0].split(';')[0])) {
      startIndex = 1; // Saltar cabecera
    }

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].replace(/\r/g, '');
      const columns = line.split(';'); // Formato delimitado
      
      // Si el formato es ancho fijo, el split será diferente.
      // Aquí modelamos la solución más común en Mid-Market: el CSV exportado del software viejo o LRE.
      
      if (columns.length < 10) {
        // Fallback básico para testing si meten un CSV corto
        const [rut, nombres, apellidos, afp, salud, renta] = columns;
        resultados.push(this.mapTrabajador(rut, nombres, apellidos, afp, salud, renta));
        continue;
      }

      // Mapeo estándar de los campos de Previred (Aproximación de posiciones comunes)
      // Col 0: RUT, Col 1: Apellido Paterno, Col 2: Apellido Materno, Col 3: Nombres
      // Col 15: Código AFP, Col 20: Renta Imponible, Col 35: Código Isapre/Fonasa
      const rut = columns[0];
      const apellidos = `${columns[1] || ''} ${columns[2] || ''}`.trim();
      const nombres = columns[3] || '';
      const afp = columns[15] || '01'; // Default AFP
      const salud = columns[35] || '01'; // Default Fonasa
      const renta = columns[20] || '500000';

      resultados.push(this.mapTrabajador(rut, nombres, apellidos, afp, salud, renta));
    }

    return resultados;
  }

  private static mapTrabajador(rut: string, nombres: string, apellidos: string, afp: string, salud: string, renta: string): ParsedTrabajador {
    const cleanRut = (rut || '').trim().toUpperCase();
    const cleanRenta = parseFloat((renta || '0').replace(/[^0-9.-]+/g, ""));
    
    // Normalizar AFP
    let afpName = "modelo";
    const afpUpper = afp.toUpperCase();
    if (afpUpper.includes("CUPRUM") || afp === "03") afpName = "cuprum";
    if (afpUpper.includes("HABITAT") || afp === "05") afpName = "habitat";
    if (afpUpper.includes("PROVIDA") || afp === "08") afpName = "provida";

    // Normalizar Salud
    let saludName = "fonasa";
    if (salud.toUpperCase().includes("ISAPRE") || parseInt(salud) > 1) saludName = "isapre";

    const isValid = this.isValidRutSimple(cleanRut);

    return {
      rut: cleanRut,
      nombres: (nombres || 'Sin Nombre').trim(),
      apellidos: (apellidos || '').trim(),
      afpId: afpName,
      saludId: saludName,
      rentaImponible: isNaN(cleanRenta) ? 500000 : cleanRenta,
      valido: isValid,
      error: isValid ? undefined : 'RUT Inválido'
    };
  }

  // Validador Módulo 11
  private static isValidRutSimple(rutCompleto: string): boolean {
    if (!rutCompleto) return false;
    const clean = rutCompleto.replace(/[^0-9Kk]/g, '');
    if (clean.length < 8) return false;
    const body = clean.slice(0, -1);
    const dv = clean.slice(-1).toUpperCase();

    let M = 0, S = 1, T = parseInt(body, 10);
    for (; T; T = Math.floor(T / 10)) S = (S + T % 10 * (9 - M++ % 6)) % 11;
    const dvCalculado = S ? (S - 1).toString() : 'K';
    
    return dvCalculado === dv;
  }
}
