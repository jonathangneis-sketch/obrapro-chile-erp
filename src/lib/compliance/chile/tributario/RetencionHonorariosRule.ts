import { TaxRule } from "../TaxRule";

// Historial y proyecciones de retención de honorarios según Ley 21.133
// 2024: 13.75%
// 2025: 14.5%
// 2026: 15.25%
// 2027: 16.0%
// 2028 en adelante: 17.0%

export class RetencionHonorariosRule {
  public static getRateForDate(date: Date): TaxRule {
    const year = date.getFullYear();

    if (year >= 2028) {
      return this.createRule(0.17, new Date('2028-01-01'));
    }
    if (year === 2027) {
      return this.createRule(0.16, new Date('2027-01-01'), new Date('2027-12-31T23:59:59'));
    }
    if (year === 2026) {
      return this.createRule(0.1525, new Date('2026-01-01'), new Date('2026-12-31T23:59:59'));
    }
    if (year === 2025) {
      return this.createRule(0.145, new Date('2025-01-01'), new Date('2025-12-31T23:59:59'));
    }
    // 2024
    return this.createRule(0.1375, new Date('2024-01-01'), new Date('2024-12-31T23:59:59'));
  }

  private static createRule(rate: number, effectiveFrom: Date, effectiveTo?: Date): TaxRule {
    return {
      code: "RET_HONORARIOS",
      name: "Retención de Boletas de Honorarios",
      rate,
      effectiveFrom,
      effectiveTo,
      authority: "SII",
      source: "Ley 21.133",
      version: "1.0",
      isValidAt(date: Date): boolean {
        if (date < this.effectiveFrom) return false;
        if (this.effectiveTo && date > this.effectiveTo) return false;
        return true;
      }
    };
  }
}
