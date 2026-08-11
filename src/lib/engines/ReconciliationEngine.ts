export interface ReconciliationCandidate {
  id: string;
  amount: number;
  date: Date;
  reference?: string;
}

export enum MatchResult {
  MATCH = 'MATCH',
  PARTIAL_MATCH = 'PARTIAL_MATCH',
  POSSIBLE_MATCH = 'POSSIBLE_MATCH',
  NO_MATCH = 'NO_MATCH'
}

export interface ReconciliationResult {
  bankTxId: string;
  matchedEntityId?: string;
  status: MatchResult;
  confidenceScore: number; // 0 a 100
}

export class ReconciliationEngine {
  public static reconcile(bankTransaction: ReconciliationCandidate, candidates: ReconciliationCandidate[]): ReconciliationResult {
    let bestMatch: ReconciliationCandidate | undefined;
    let highestScore = 0;
    let bestStatus = MatchResult.NO_MATCH;

    for (const candidate of candidates) {
      let score = 0;
      
      // 1. Coincidencia exacta de monto (Pesa mucho)
      if (Math.abs(bankTransaction.amount - candidate.amount) < 1) {
        score += 60;
      } else if (Math.abs(bankTransaction.amount - candidate.amount) / bankTransaction.amount < 0.05) {
        // Diferencia menor al 5% (potencial partial match por retenciones o comisiones)
        score += 30;
      }

      // 2. Coincidencia de fecha (Tolerancia de 3 días)
      const diffDays = Math.abs(bankTransaction.date.getTime() - candidate.date.getTime()) / (1000 * 3600 * 24);
      if (diffDays === 0) {
        score += 20;
      } else if (diffDays <= 3) {
        score += 10;
      }

      // 3. Coincidencia de referencia (DTE / OC / Factura)
      if (bankTransaction.reference && candidate.reference && 
          (bankTransaction.reference.includes(candidate.reference) || candidate.reference.includes(bankTransaction.reference))) {
        score += 20;
      }

      if (score > highestScore) {
        highestScore = score;
        bestMatch = candidate;
        
        if (score >= 90) {
          bestStatus = MatchResult.MATCH;
        } else if (score >= 60) {
          bestStatus = Math.abs(bankTransaction.amount - candidate.amount) > 1 ? MatchResult.PARTIAL_MATCH : MatchResult.POSSIBLE_MATCH;
        } else {
          bestStatus = MatchResult.NO_MATCH;
        }
      }
    }

    return {
      bankTxId: bankTransaction.id,
      matchedEntityId: bestStatus !== MatchResult.NO_MATCH ? bestMatch?.id : undefined,
      status: bestStatus,
      confidenceScore: highestScore
    };
  }
}
