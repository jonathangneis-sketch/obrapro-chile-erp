/**
 * src/lib/memoria-template.ts
 * Tipo compartido para memorias de calculo de especialidades (electrico, sanitario, gas).
 * Usado por: CuadroCargasSEC, MemoriaGas, MemoriaSanitaria, exportDOCX.
 */

export interface ProyectoMemoria {
  nombre: string;
  propietario?: string;
  arquitecto?: string;
  profesionalResponsable?: string;
  proyectista?: string;
  rolAvaluo?: string;
  permisoEdificacion?: string;
  ubicacion?: string;
  comuna?: string;
  destinoEdificacion?: string;
  superficieM2?: number;
  fecha?: string;
  revision?: string;
}

export interface ResultadoCalculo {
  descripcion: string;
  valor: number | string;
  unidad: string;
  limiteNormativo: string;
  normativa: string;
  cumple: boolean;
  /** Un dato que decide el resultado está pendiente de cotejo: se muestra «verificar», nunca «cumple». */
  verificar?: boolean;
}

export interface MemoriaExplicativa {
  especialidad: string;
  descripcionProyecto: string;
  normativaAplicable: string[];
  proyecto: ProyectoMemoria;
  resultadosCalculo: ResultadoCalculo[];
  /** Parametros de diseno de la especialidad (electrico, gas, sanitario, etc.) */
  parametrosDiseno?: Record<string, unknown>;
  /** Conclusiones al final del documento */
  conclusiones?: string;
  titulo?: string;
  descripcion?: string;
  secciones?: Array<{ nombre: string; contenido: string }>;
}
