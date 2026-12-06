export interface TaxRule {
  readonly code: string;
  readonly name: string;
  readonly rate: number;
  readonly effectiveFrom: Date;
  readonly effectiveTo?: Date;
  readonly authority: string;
  readonly source: string;
  readonly version: string;
  readonly parameters?: Record<string, unknown>;
  
  isValidAt(date: Date): boolean;
}
