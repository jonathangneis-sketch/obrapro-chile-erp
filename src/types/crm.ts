export type EtapaPipeline =
  | "lead"
  | "contacto"
  | "presupuesto_enviado"
  | "negociacion"
  | "contrato_firmado"
  | "perdido";

export interface OportunidadComercial {
  id: string;
  organizationId: string;
  clienteRazonSocial: string;
  rutCliente: string;
  nombreProyecto: string;
  descripcion?: string;
  montoEstimadoNeto: number;
  probabilidadExito: number; // 0-100
  etapaActual: EtapaPipeline;
  fechaEstimadaCierre: string; // YYYY-MM-DD
  creadoEn: number;
  actualizadoEn: number;
}

export type TipoCliente = "Empresa" | "Persona";

export interface Cliente {
  id: string;
  organizationId: string;
  razonSocial: string;
  rut: string;
  tipo: TipoCliente;
  email: string;
  telefono: string;
  contactoPrincipal: string;
  comuna: string;
  region?: string;
  direccion?: string;
  notas?: string;
  archivado: boolean;
  creadoEn: number;
  actualizadoEn: number;
}

export type ClienteInput = Omit<
  Cliente,
  "id" | "organizationId" | "archivado" | "creadoEn" | "actualizadoEn"
>;
