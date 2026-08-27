// src/lib/tenders/domain/models.ts
// Basado en ADR-002: Tender Domain Master Discovery v2

export type TenderStatus = 
  | 'DISCOVERED'
  | 'IMPORTED'
  | 'SCREENING'
  | 'ANALYZING'
  | 'BID_REVIEW'
  | 'BID_APPROVED'
  | 'PREPARING'
  | 'INTERNAL_REVIEW'
  | 'READY_TO_SUBMIT'
  | 'SUBMITTED'
  | 'UNDER_EVALUATION'
  | 'AWARDED'
  | 'LOST'
  | 'CANCELLED'
  | 'DECLARED_DESERTED';

export type BidDecision = 'GO' | 'NO_GO' | 'CONDITIONAL_GO' | 'PENDING';

// 1. Opportunity: El lead inicial detectado por la API Oficial
export interface Opportunity {
  id: string;
  sourceCode: string; // Ej: Codigo Mercado Publico
  title: string;
  organism: string;
  estimatedAmount: number; // Monto referencial
  currency: string;
  closingDate: string; // ISO 8601
  status: 'NEW' | 'DISCARDED' | 'CONVERTED_TO_TENDER';
  detectedAt: string;
}

// 2. Tender: La entidad core si la oportunidad avanza
export interface Tender {
  id: string;
  opportunityId: string;
  organizationId: string; // Multi-tenant root
  
  // Metadatos
  code: string;
  name: string;
  description: string;
  
  // Ciclo de Vida
  status: TenderStatus;
  bidDecision: BidDecision;
  
  // Timeline (Bitacora inmutable de hitos)
  timeline: TenderTimelineEvent[];
  
  // Documentos Base
  requirements: TenderRequirement[];
  versions: TenderVersion[];
  
  createdAt: string;
  updatedAt: string;
}

// 3. Requirement & Evidence
export type RequirementCategory = 'HABILITANTE' | 'TECNICO' | 'ECONOMICO' | 'LEGAL';
export type ValidationType = 'EXPERIENCE_MATCH' | 'PROFESSIONAL_MATCH' | 'FINANCIAL_CAPACITY' | 'DOCUMENT_UPLOAD' | 'MANUAL';

export interface TenderRequirement {
  id: string;
  tenderId: string;
  category: RequirementCategory;
  description: string;
  mandatory: boolean;
  sourceDocumentId?: string; // Donde se encontró en las bases
  validationType: ValidationType;
  status: 'PENDING' | 'MET' | 'NOT_MET';
  evidenceId?: string; // Relación a la evidencia que lo aprueba
}

export interface TenderEvidence {
  id: string;
  requirementId: string;
  evidenceType: 'SYSTEM_RECORD' | 'DOCUMENT' | 'MANUAL_OVERRIDE';
  // Si es un SYSTEM_RECORD, apuntamos a la entidad real de OBRAPro
  referenceEntity?: 'ProjectCompletion' | 'Employee' | 'F30_1_Document';
  referenceId?: string; 
  description: string;
  validatedAt: string;
}

// 4. Versiones y Timeline
export interface TenderVersion {
  id: string;
  tenderId: string;
  versionType: 'ORIGINAL_BASES' | 'ADDENDUM' | 'CLARIFICATION';
  publishedAt: string;
  documentHash: string; // Para asegurar integridad
}

export interface TenderTimelineEvent {
  id: string;
  timestamp: string;
  eventType: string; // Ej: 'OPPORTUNITY_DETECTED', 'BASES_DOWNLOADED', 'BID_APPROVED'
  description: string;
}

// 5. Submission Package: La fotografía final al postular
export interface SubmissionPackage {
  id: string;
  tenderId: string;
  version: number;
  submittedAt: string;
  submittedBy: string; // userId
  totalAmount: number;
  
  // Snapshot del Presupuesto (Evita que cambios futuros rompan la historia)
  budgetSnapshotId: string; 
  
  // Documentos exactos que se subieron
  submittedDocumentsIds: string[];
  
  // Firma o receipt del mandante
  receiptCode?: string;
}
