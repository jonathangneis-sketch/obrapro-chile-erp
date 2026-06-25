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
