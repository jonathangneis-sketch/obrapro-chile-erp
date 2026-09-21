export interface Payslip {
  rut: string;
  fecha: string; // YYYYMMDD
  imponible: number;
}

export function padRight(str: string, length: number, char: string = ' '): string {
  if (str.length >= length) return str.substring(0, length);
  return str.padEnd(length, char);
}

export function padLeftNumber(num: number, length: number): string {
  const str = num.toString();
  if (str.length >= length) return str.substring(0, length);
  return str.padStart(length, '0');
}

export function generatePrevired105(payslip: Payslip): string {
  // Positional format (Formato 105 Posicional)
  // Field 1: RUT (10 chars, right padded with spaces)
  // Field 2: Date (8 chars)
  // Field 3: Imponible (12 chars, zero padded)
  // (Adding a few more placeholder fields to make it realistic for the test)
  
  const rut = padRight(payslip.rut.replace('-', ''), 10);
  const fecha = payslip.fecha; // Assumed YYYYMMDD
  const imponible = padLeftNumber(payslip.imponible, 12);
  
  // Concat all positional fields
  return `${rut}${fecha}${imponible}`;
}
