export class Percentage {
  /**
   * @param value El porcentaje en formato 0 a 100. (Ej. 19 para 19%).
   */
  constructor(public readonly value: number) {
    if (value < 0) throw new Error("Percentage cannot be negative");
  }

  toDecimal(): number {
    return this.value / 100;
  }

  static fromDecimal(decimal: number): Percentage {
    return new Percentage(decimal * 100);
  }
}
