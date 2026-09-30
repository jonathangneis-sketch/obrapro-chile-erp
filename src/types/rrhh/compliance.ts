import { Timestamp } from "firebase/firestore";

// ==========================================
// LEY KARIN (21.643)
// ==========================================

export interface DenunciaKarin {
  id: string;
  organizacionId: string;
  /** Campo de tenencia que exigen las reglas de Firestore. */
  organizationId?: string;
  fechaDenuncia: Timestamp;
  fechaIncidente: Timestamp;
  tipo: 'acoso_laboral' | 'acoso_sexual' | 'violencia_trabajo';
  
  // Seguimiento Anónimo
  anonima: boolean;
  tokenSeguimiento: string; // Hash único para consulta
  estadoPublico: 'recibida' | 'en_investigacion' | 'resuelta';
  
  // Involucrados
  denuncianteId?: string; // Opcional si es anónima
  denunciadoNombre: string;
  denunciadoCargo: string;
  
  // Relato y Evidencia
  descripcion: string;
  testigos: string[];
  evidenciaUrls: string[];
  
  // Flujo Confidencial (Solo RRHH/Gerencia)
  estado: 'ingresada' | 'medidas_resguardo' | 'en_investigacion' | 'derivada_dt' | 'resuelta';
  medidasResguardo: string;
  fechaResolucion?: Timestamp;
  resolucion?: string;
  
  // Auditoría y DT
  registradoPor: string;
  notificacionDT?: {
    enviada: boolean;
    fechaEnvio?: Timestamp;
    numeroOficio?: string;
  };
}


// ==========================================
// CPHS (Comité Paritario Higiene y Seguridad)
// ==========================================

export interface CPHSMiembro {
  id: string; // Puede ser el mismo trabajadorId
  trabajadorId: string;
  nombre: string;
  rut: string;
  rol: 'presidente' | 'secretario' | 'representante_empresa' | 'representante_trabajadores';
  tipo: 'titular' | 'suplente';
  
  // Curso Obligatorio 16 horas
  cursoPrevencion: {
    realizado: boolean;
    fechaCurso?: Timestamp;
    entidadCapacitadora?: string;
    horasAprobadas?: number;
    certificadoUrl?: string;
  };
}

export interface CPHSRegistro {
  id: string;
  organizacionId: string;
  /** Campo de tenencia que exigen las reglas de Firestore. */
  organizationId?: string;
  proyectoId: string;
  fechaConstitucion: Timestamp;
  miembros: CPHSMiembro[];
  estado: 'vigente' | 'vencido';
}

export interface CPHSAcuerdo {
  id: string;
  descripcion: string;
  responsableId: string;
  fechaPlazo: Timestamp;
  estado: 'pendiente' | 'cumplido';
}

export interface CPHSActa {
  id: string;
  cphsId: string;
  /** Denormalizado desde el CPHS padre al crear el acta — permite validar
   *  pertenencia a la organización sin un segundo `get()` al registro CPHS
   *  (ver createActaCPHSAction / saveActaPDFAction en cphsActions.ts). */
  organizacionId?: string;
  fechaReunion: Timestamp;
  tipo: 'ordinaria' | 'extraordinaria';
  asistentesIds: string[];
  temasTratados: string[];
  acuerdos: CPHSAcuerdo[];
  actaPdfUrl?: string;
  hashActa?: string; // Para firma y validación
}
