/**
 * Documentos de cumplimiento a nivel EMPRESA (no por trabajador): F30-1,
 * Reglamento Interno (RIOHS), pólizas de mutual, etc. — exigibles ante
 * fiscalización de la Dirección del Trabajo, la Seremi o un mandante.
 *
 * AGREGADO 2026-08-21: reemplaza el mock hardcodeado `DOCS_EMPRESA` de
 * `documentos-empresa/page.tsx` (comentario "Mocks basados en la realidad de
 * la constructora", sin ningún botón funcional). Colección plana raíz
 * `documentos_empresa`, id determinístico `${organizationId}_${tipo}` —
 * mismo criterio que `previred_exports`/`lre_exports` en
 * `RRHHDocumentosRepository`: como máximo una versión vigente por tipo y
 * organización, y volver a subir el mismo tipo reemplaza la anterior en vez
 * de acumular duplicados.
 */
import { Timestamp } from "firebase/firestore";

export type TipoDocumentoEmpresa = "f30" | "f30_general" | "riohs" | "mutual";

export interface CatalogoDocumentoEmpresa {
  tipo: TipoDocumentoEmpresa;
  nombre: string;
  entidad: string;
  descripcion: string;
}

/**
 * Catálogo fijo de documentos de cumplimiento que la constructora debe tener
 * al día. No es una lista abierta de "sube lo que quieras": son categorías
 * específicas con un rol legal conocido, igual que `documentos` en
 * `Trabajador` (contrato/finiquito/ODI/EPP) es un mapa de claves fijas y no
 * una lista libre.
 */
export const CATALOGO_DOCUMENTOS_EMPRESA: CatalogoDocumentoEmpresa[] = [
  {
    tipo: "f30",
    nombre: "Certificado F30-1 (Cumplimiento Laboral y Previsional)",
    entidad: "Dirección del Trabajo",
    descripcion:
      "Certifica el cumplimiento por OBRA/FAENA/SERVICIO específico (Ley 20.123). Es el que exige el mandante para pagos y devolución de garantía en una licitación puntual.",
  },
  {
    tipo: "f30_general",
    nombre: "Certificado F30 (Cumplimiento Laboral y Previsional General)",
    entidad: "Dirección del Trabajo",
    descripcion:
      "Prontuario GENERAL de la empresa (todas sus obras/sucursales), no específico de una obra — distinto del F30-1. Vencido, igual puede impedir participar en licitaciones que lo exijan como requisito de admisibilidad.",
  },
  {
    tipo: "riohs",
    nombre: "Reglamento Interno (RIOHS)",
    entidad: "Ministerio del Trabajo / Seremi",
    descripcion: "Incluye protocolo de prevención de acoso laboral y sexual (Ley Karin N° 21.643).",
  },
  {
    tipo: "mutual",
    nombre: "Póliza Mutual de Seguridad (Accidentes del Trabajo)",
    entidad: "CChC / Mutual / ACHS",
    descripcion: "Cobertura vigente de accidentes del trabajo y enfermedades profesionales (Ley 16.744).",
  },
];

/** Documento de cumplimiento a nivel empresa, tal como se persiste en Firestore. */
export interface DocumentoEmpresa {
  id: string; // `${organizationId}_${tipo}`
  organizationId: string;
  tipo: TipoDocumentoEmpresa;
  vencimiento?: string; // ISO-8601 (YYYY-MM-DD) — quien sube el documento lo declara
  documentoUrl?: string;
  documentoNombre?: string;
  subidoPor?: string;
  subidoEn?: string | Timestamp;
}

/**
 * Estado derivado del documento según su vencimiento — nunca se guarda,
 * siempre se calcula (ver `calcularEstadoDocumentoEmpresa` en
 * `@/lib/domain/hr/documentosEmpresaCalculos`).
 */
export type EstadoDocumentoEmpresa = "sin_subir" | "vencido" | "por_vencer" | "vigente";
