export interface MemoriaExplicativa {
  proyecto: {
    nombre: string;
    ubicacion: string;
    propietario: string;
    proyectista: string;
    fecha: string;
    revision: string;
  };
  especialidad: "electrico" | "sanitario" | "gas" | "termico";
  normativaAplicable: string[];  // ej: ["RIC N°4", "DS N°50"]
  descripcionProyecto: string;
  parametrosDiseno: Record<string, string | number>;
  resultadosCalculo: {
    descripcion: string;
    valor: number | string;
    unidad: string;
    limiteNormativo: string;
    normativa: string;
    cumple: boolean;
  }[];
  conclusiones: string;
  tablasMateriales?: {
    item: string;
    descripcion: string;
    cantidad: number;
    unidad: string;
  }[];
}
