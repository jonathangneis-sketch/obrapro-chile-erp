import { describe, it, expect } from 'vitest';
import { IvaRule } from '../lib/compliance/chile/tributario/IvaRule';
import { RetencionHonorariosRule } from '../lib/compliance/chile/tributario/RetencionHonorariosRule';
import { DteValidator, DteType } from '../lib/compliance/chile/dte/DteRule';

describe('Compliance Chile', () => {
  describe('IvaRule', () => {
    it('debería tener la tasa fija de 19%', () => {
      const rule = new IvaRule();
      expect(rule.rate).toBe(0.19);
      expect(rule.code).toBe('IVA');
    });

    it('debería ser válido desde 1975', () => {
      const rule = new IvaRule();
      expect(rule.isValidAt(new Date('2024-01-01'))).toBe(true);
      expect(rule.isValidAt(new Date('2026-05-15'))).toBe(true);
      expect(rule.isValidAt(new Date('1970-01-01'))).toBe(false);
    });
  });

  describe('RetencionHonorariosRule', () => {
    it('debería retornar 13.75% para 2024', () => {
      const rule = RetencionHonorariosRule.getRateForDate(new Date('2024-06-15'));
      expect(rule.rate).toBe(0.1375);
    });

    it('debería retornar 14.5% para 2025', () => {
      const rule = RetencionHonorariosRule.getRateForDate(new Date('2025-06-15'));
      expect(rule.rate).toBe(0.145);
    });

    it('debería retornar 15.25% para 2026', () => {
      const rule = RetencionHonorariosRule.getRateForDate(new Date('2026-06-15'));
      expect(rule.rate).toBe(0.1525);
    });

    it('debería retornar 16.0% para 2027', () => {
      const rule = RetencionHonorariosRule.getRateForDate(new Date('2027-06-15'));
      expect(rule.rate).toBe(0.16);
    });

    it('debería retornar 17.0% para 2028 y posterior', () => {
      expect(RetencionHonorariosRule.getRateForDate(new Date('2028-06-15')).rate).toBe(0.17);
      expect(RetencionHonorariosRule.getRateForDate(new Date('2030-01-01')).rate).toBe(0.17);
    });
  });

  describe('DteValidator', () => {
    it('debería validar tipos correctos', () => {
      expect(DteValidator.isValidDteType(33)).toBe(true);
      expect(DteValidator.isValidDteType(34)).toBe(true);
      expect(DteValidator.isValidDteType(39)).toBe(true);
      expect(DteValidator.isValidDteType(61)).toBe(true);
      expect(DteValidator.isValidDteType(99)).toBe(false);
    });
  });
});
