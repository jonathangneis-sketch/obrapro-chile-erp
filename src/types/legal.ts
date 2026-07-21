import { Timestamp } from "firebase/firestore";

export interface PermisoEdificacion {
  id: string;
  organizationId: string;
  proyectoId: string;
  numeroPermiso: string;
  municipalidad: string;
  fechaIngreso: Timestamp;
  fechaAprobacion?: Timestamp;
  estado: "en_tramite" | "aprobado" | "observado" | "rechazado";
  documentos: DocumentoAdjunto[];
  vencimiento?: Timestamp;
}

export interface DocumentoAdjunto {
  nombre: string;
  url: string;
  version: number;
  subidoEn: Timestamp;
}
