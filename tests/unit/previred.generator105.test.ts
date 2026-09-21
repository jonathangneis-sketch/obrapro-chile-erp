import { test, expect } from 'vitest';
import { generatePrevired105, Payslip } from '../../src/lib/exports/previred/generator105';
import fs from 'fs';
import path from 'path';

test('generator105 matches expected fixture', () => {
  const payslip: Payslip = {
    rut: "12345678-9",
    fecha: "20260921",
    imponible: 850000
  };
  
  const out = generatePrevired105(payslip);
  
  // The expected output:
  // RUT: "123456789 " (10 chars, right padded)
  // Date: "20260921" (8 chars)
  // Imponible: "000000850000" (12 chars, zero padded)
  const expected = "123456789 20260921000000850000";
  
  expect(out).toBe(expected);
});

test('pad functions work correctly', () => {
  const payslip: Payslip = {
    rut: "1-9",
    fecha: "20260921",
    imponible: 5000
  };
  
  const out = generatePrevired105(payslip);
  const expected = "19        20260921000000005000";
  expect(out).toBe(expected);
});
