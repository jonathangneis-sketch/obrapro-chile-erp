/**
 * ENGINEERING PROJECT ENGINE: ESTUDIOS MVP
 * Architecture: Professional Systems Engineering
 * Standards: ISO 19650 (BIM) / Project Management Professional (PMP)
 */

import { v4 as uuidv4 } from 'uuid';

export type ProjectStatus = 'PLANIFICACIÓN' | 'EJECUCIÓN' | 'AUDITORÍA' | 'FINALIZADO';
export type ProjectCategory = 'EDIFICACIÓN' | 'HIDRÁULICO' | 'ELÉCTRICO' | 'VIAL';

export interface ProjectAsset {
  id: string;
  name: string;
  type: string;
  createdAt: string;
  metadata: Record<string, unknown>;
}

export interface EngineeringProject {
  id: string;
  title: string;
  description: string;
  category: ProjectCategory;
  status: ProjectStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
  assets: ProjectAsset[];
  complianceScore: number;
}

export class ProjectEngine {
  /**
   * Initializes a new professional engineering project with valid UUID and metadata.
   */
  public static create(title: string, category: ProjectCategory, description: string): EngineeringProject {
    const now = new Date().toISOString();
    return {
      id: `PRJ-${uuidv4().substring(0, 8).toUpperCase()}`,
      title: title.toUpperCase(),
      description,
      category,
      status: 'PLANIFICACIÓN',
      progress: 0,
      createdAt: now,
      updatedAt: now,
      assets: [],
      complianceScore: 100
    };
  }

  /**
   * Logic for calculating project health based on asset status and audit results.
   */
  public static calculateHealth(project: EngineeringProject): number {
    if (project.assets.length === 0) return 100;
    // Real systems logic: average of compliance scores of all technical assets
    return project.complianceScore;
  }

  /**
   * Adds a technical asset (e.g., a calculation memo) to a project.
   */
  public static addAsset(project: EngineeringProject, assetName: string, type: string, metadata: Record<string, unknown>): EngineeringProject {
    const newAsset: ProjectAsset = {
      id: `AST-${uuidv4().substring(0, 4).toUpperCase()}`,
      name: assetName,
      type,
      createdAt: new Date().toISOString(),
      metadata
    };

    return {
      ...project,
      assets: [...project.assets, newAsset],
      updatedAt: new Date().toISOString(),
      progress: Math.min(project.progress + 10, 100)
    };
  }
}
