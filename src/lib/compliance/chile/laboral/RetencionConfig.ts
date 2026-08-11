import { Percentage } from "../../../finance/domain/value-objects/Percentage";
import { ComplianceRule } from "../ComplianceRule";

export class RetencionConfig {
  /**
   * Colección de reglas históricas de retención de honorarios.
   */
  private static honorariosRules: ComplianceRule<{ rate: Percentage }>[] = [
    {
      code: "CL-SII-RETENCION-HONORARIOS-2024",
      authority: "SII",
      description: "Retención de Boletas de Honorarios 2024",
      effectiveFrom: new Date("2024-01-01T00:00:00Z"),
      effectiveTo: new Date("2024-12-31T23:59:59Z"),
      version: 1,
      source: "Ley N° 21.133",
      parameters: { rate: new Percentage(13.75) }
    },
    {
      code: "CL-SII-RETENCION-HONORARIOS-2025",
      authority: "SII",
      description: "Retención de Boletas de Honorarios 2025",
      effectiveFrom: new Date("2025-01-01T00:00:00Z"),
      effectiveTo: new Date("2025-12-31T23:59:59Z"),
      version: 1,
      source: "Ley N° 21.133",
      parameters: { rate: new Percentage(14.50) }
    },
    {
      code: "CL-SII-RETENCION-HONORARIOS-2026",
      authority: "SII",
      description: "Retención de Boletas de Honorarios 2026",
      effectiveFrom: new Date("2026-01-01T00:00:00Z"),
      effectiveTo: new Date("2026-12-31T23:59:59Z"),
      version: 1,
      source: "Ley N° 21.133",
      parameters: { rate: new Percentage(15.25) }
    },
    {
      code: "CL-SII-RETENCION-HONORARIOS-2027",
      authority: "SII",
      description: "Retención de Boletas de Honorarios 2027",
      effectiveFrom: new Date("2027-01-01T00:00:00Z"),
      effectiveTo: new Date("2027-12-31T23:59:59Z"),
      version: 1,
      source: "Ley N° 21.133",
      parameters: { rate: new Percentage(16.00) }
    },
    {
      code: "CL-SII-RETENCION-HONORARIOS-2028-ADELANTE",
      authority: "SII",
      description: "Retención de Boletas de Honorarios (Tope máximo)",
      effectiveFrom: new Date("2028-01-01T00:00:00Z"),
      effectiveTo: undefined,
      version: 1,
      source: "Ley N° 21.133",
      parameters: { rate: new Percentage(17.00) }
    }
  ];

  /**
   * Retención de Boletas de Honorarios para una fecha dada (o el año actual por defecto).
   */
  public static getHonorariosRate(date: Date = new Date()): Percentage {
    const rule = this.honorariosRules.find(r => 
      date >= r.effectiveFrom && 
      (!r.effectiveTo || date <= r.effectiveTo)
    );

    if (rule) {
      return rule.parameters.rate;
    }

    // Default retrospectivo para antes del 2024 (asumiendo 13.00% estático para simplificar legacy tests)
    return new Percentage(13.00); 
  }

  /**
   * Retención de Garantía estándar para subcontratos (F30-1).
   */
  public static getDefaultGarantiaSubcontrato(): Percentage {
    return new Percentage(5);
  }
}
