import { Timestamp } from "firebase/firestore";

export interface Empresa {
  id: string;
  organizationId: string;  // siempre presente
  razonSocial: string;
  rut: string;
  giroSII: string;
  direccion: string;
  comuna: string;
  region: string;
  telefonos: string[];
  emailContacto: string;
  logoUrl?: string;
  creadoEn: Timestamp;
}
