export class Money {
  constructor(public readonly amount: number, public readonly currency: 'CLP' | 'UF' | 'USD' = 'CLP') {
    if (!Number.isFinite(amount)) throw new Error("Invalid money amount");
    if (currency === 'CLP' && !Number.isInteger(amount)) {
      // En Chile, CLP se maneja sin decimales en el dominio final, 
      // aunque temporalmente pueda tener fracciones en cálculos.
      this.amount = Math.round(amount);
    }
  }

  add(other: Money): Money {
    if (this.currency !== other.currency) throw new Error("Currency mismatch");
    return new Money(this.amount + other.amount, this.currency);
  }

  subtract(other: Money): Money {
    if (this.currency !== other.currency) throw new Error("Currency mismatch");
    return new Money(this.amount - other.amount, this.currency);
  }

  multiply(factor: number): Money {
    return new Money(this.amount * factor, this.currency);
  }

  isGreaterThan(other: Money): boolean {
    if (this.currency !== other.currency) throw new Error("Currency mismatch");
    return this.amount > other.amount;
  }
}
