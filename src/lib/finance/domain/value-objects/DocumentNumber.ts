export class DocumentNumber {
  constructor(public readonly value: string | number, public readonly prefix?: string) {
    if (!value) throw new Error("Document number cannot be empty");
  }

  toString(): string {
    return this.prefix ? `${this.prefix}-${this.value}` : String(this.value);
  }
}
