export enum DteType {
  FACTURA_ELECTRONICA = 33,
  FACTURA_EXENTA = 34,
  BOLETA_ELECTRONICA = 39,
  NOTA_DEBITO = 56,
  NOTA_CREDITO = 61,
}

export class DteValidator {
  public static isValidDteType(type: number): boolean {
    return Object.values(DteType).includes(type);
  }

  public static isCreditNote(type: number): boolean {
    return type === DteType.NOTA_CREDITO;
  }
}
