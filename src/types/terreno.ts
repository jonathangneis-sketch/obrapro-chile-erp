export interface RecursoConsumido {
  id: string;
  tipo: "Mano de Obra" | "Material" | "Maquinaria" | "Subcontrato";
  descripcion: string;
  cantidad: number;
  unidad: string;
  costoEstimado?: number; // Calculado backend
}

export interface AvanceTareaDiario {
  tareaId: string;
  porcentajeAvanzadoHoy: number; // Ej: 5 (implica 5% de avance de la partida)
  cantidadFisicaHoy?: number;    // Ej: 15 (Metros cuadrados ejecutados hoy)
  comentarios?: string;
}

export interface ParteDiario {
  id: string;
  proyectoId: string;
  fecha: Date;
  jefeObraId: string;
  jefeObraNombre: string;
  
  // Lo que avanzaron ese día en el terreno
  avances: AvanceTareaDiario[];

  // Lo que realmente se consumió/gastó ese día (Insumo a Finanzas y Bodega)
  recursosConsumidos: RecursoConsumido[];
  
  clima?: "Soleado" | "Nublado" | "Lluvia" | "Extremo";
  comentariosGenerales?: string;
  estado: "Borrador" | "Enviado" | "Aprobado"; // Flujo de aprobación PM
}
