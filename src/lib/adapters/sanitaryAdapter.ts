import { BaseEngineeringEngine } from "../engines/base.engine";
import {
  SanitaryEngine,
  SanitaryNetworkType,
  SanitarySegment,
  NetworkAuditResult,
} from "../engines/sanitary";
import { SewerEngine, CamaraSewer, CamaraSewerResult } from "../engines/sewer";
import { BOMItemV1, ValidationResult } from "@/types/engineering";
import { FittingCount, fittingsToBOMItems } from "../data/equivalentLengthData";

export interface SanitaryNetworkInput {
  type: SanitaryNetworkType;
  segments: SanitarySegment[];
}

/** Extended input for full sanitary module (AP + ALC + BOM) */
export interface SanitaryModuleInput {
  networks: Record<SanitaryNetworkType, SanitarySegment[]>;
  fittingsMap: Record<string, FittingCount>;
  sewerCamaras: CamaraSewer[];
  sewerCotaInicial: number;
  personas: number;
  dotacion: number;
}

export interface SanitaryModuleBOMOutput {
  pipes: BOMItemV1[];
  fittings: BOMItemV1[];
  chambers: BOMItemV1[];
  meter: BOMItemV1 | null;
}

export class SanitaryEngineAdapter extends BaseEngineeringEngine<
  SanitaryNetworkInput,
  NetworkAuditResult
> {
  validate(input: SanitaryNetworkInput): ValidationResult {
    const errors: string[] = [];
    if (!input.segments || input.segments.length === 0) {
      errors.push("La red sanitaria no tiene tramos ingresados.");
    }
    input.segments.forEach((s) => {
      if (s.cantidad <= 0)
        errors.push(`Tramo ${s.tramo}: La cantidad debe ser mayor a cero.`);
      if (s.longitudCm <= 0)
        errors.push(`Tramo ${s.tramo}: Longitud inválida.`);
    });
    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  calculate(input: SanitaryNetworkInput): NetworkAuditResult {
    return SanitaryEngine.auditNetwork(input.type, input.segments);
  }

  /**
   * Generates complete BOM for the entire sanitary module:
   * - Pipes (linear meters by material/diameter, with 5% waste)
   * - Fittings (by type and diameter)
   * - Inspection chambers (classified by depth)
   * - Water meter (MAP)
   */
  toBOM(output: NetworkAuditResult): BOMItemV1[] {
    return this.toBOMFromAudit(output, {});
  }

  /**
   * Enhanced BOM extraction with fittings and chamber support.
   */
  toBOMFromAudit(
    output: NetworkAuditResult,
    fittingsMap: Record<string, FittingCount>,
    sewerResults?: CamaraSewerResult[],
  ): BOMItemV1[] {
    const bom: BOMItemV1[] = [];

    // ── PIPES ──
    // Consolidate pipe lengths by material+diameter
    const pipeMap = new Map<string, { description: string; totalM: number }>();
    output.segmentsAudit.forEach((seg) => {
      const key = `pipe_${seg.diametroComercialMm}mm`;
      // Metraje real del tramo (longitudCm → m), con 5% de merma por corte/
      // empalme — antes se sumaba "+1" por tramo (contaba tramos, no metros),
      // lo que subestimaba masivamente la cañería real de cualquier proyecto
      // con tramos de más de 1m.
      const largoM = (seg.longitudCm / 100) * 1.05;
      const existing = pipeMap.get(key);
      if (existing) {
        existing.totalM += largoM;
      } else {
        pipeMap.set(key, {
          description: `Tubería Sanitaria Ø${seg.diametroComercialMm}mm`,
          totalM: largoM,
        });
      }
    });
    pipeMap.forEach((val, key) => {
      bom.push({
        code: key,
        description: val.description,
        category: "Materiales Sanitarios — Cañería",
        quantity: val.totalM,
        unit: "m",
      });
    });

    // ── FITTINGS (Piezas Especiales) ──
    const fittingConsolidated = new Map<
      string,
      { description: string; qty: number }
    >();
    for (const [segId, fittings] of Object.entries(fittingsMap)) {
      // Find the segment to get the diameter
      const segAudit = output.segmentsAudit.find((s) => s.segmentId === segId);
      const diam = segAudit?.diametroComercialMm || 0;
      const items = fittingsToBOMItems(fittings, diam);
      items.forEach((item) => {
        const key = `fitting_${item.nombre.replace(/\s+/g, "_")}_${item.diametroMm}mm`;
        const existing = fittingConsolidated.get(key);
        if (existing) {
          existing.qty += item.cantidad;
        } else {
          fittingConsolidated.set(key, {
            description: `${item.nombre} Ø${item.diametroMm}mm`,
            qty: item.cantidad,
          });
        }
      });
    }
    fittingConsolidated.forEach((val, key) => {
      bom.push({
        code: key,
        description: val.description,
        category: "Materiales Sanitarios — Piezas Especiales",
        quantity: val.qty,
        unit: "un",
      });
    });

    // ── CHAMBERS (Cámaras de Inspección) ──
    if (sewerResults && sewerResults.length > 0) {
      // Classify chambers by depth range
      const depthClasses: Record<string, number> = {};
      sewerResults.forEach((cr) => {
        const depthM = cr.alturaMm / 1000;
        let depthClass: string;
        if (depthM <= 1.0) depthClass = "CI hasta 1.0m";
        else if (depthM <= 1.5) depthClass = "CI hasta 1.5m";
        else if (depthM <= 2.0) depthClass = "CI hasta 2.0m";
        else depthClass = `CI sobre 2.0m`;

        depthClasses[depthClass] = (depthClasses[depthClass] || 0) + 1;
      });

      Object.entries(depthClasses).forEach(([cls, qty]) => {
        bom.push({
          code: `chamber_${cls.replace(/\s+/g, "_")}`,
          description: `Cámara de Inspección ${cls}`,
          category: "Materiales Sanitarios — Alcantarillado",
          quantity: qty,
          unit: "un",
        });
      });
    }

    return bom;
  }
}

export const sanitaryAdapter = new SanitaryEngineAdapter();
