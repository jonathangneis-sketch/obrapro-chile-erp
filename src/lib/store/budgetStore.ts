export interface BudgetItem {
  id: string;
  itemizado: string;
  descripcion: string;
  unidad: string;
  cantidadNeta: number;
  mermaPercent: number;
  precioUnitario: number;
}

export interface BudgetFooter {
  costoDirecto: number;
  gastosGeneralesPercent: number;
  gastosGeneralesValue: number;
  /** Imprevistos (%) — default 5% — NCh 1156 */
  imprevistoPercent: number;
  imprevistoValue: number;
  utilidadPercent: number;
  utilidadValue: number;
  subtotalNeto: number;
  ivaPercent: number;
  ivaValue: number;
  totalProyecto: number;
}

export class BudgetEngine {
  public static calculateTotalQuantity(cantidadNeta: number, mermaPercent: number): number {
    return cantidadNeta * (1 + (mermaPercent / 100));
  }

  public static calculateSubtotal(cantidadTotal: number, precioUnitario: number): number {
    return cantidadTotal * precioUnitario;
  }

  /**
   * Calcula el cierre financiero del presupuesto.
   * Orden cascada (NCh 1156):
   *   CD → + GG → + Imprevistos → + Utilidad → Subtotal Neto → + IVA 19% → Total
   */
  public static calculateFooter(
    items: BudgetItem[],
    ggPercent: number,
    utilPercent: number,
    imprevistoPercent = 5
  ): BudgetFooter {
    let costoDirecto = 0;

    for (const item of items) {
      const qTotal = this.calculateTotalQuantity(item.cantidadNeta, item.mermaPercent);
      const sub = this.calculateSubtotal(qTotal, item.precioUnitario);
      costoDirecto += sub;
    }

    const ggValue          = costoDirecto * (ggPercent / 100);
    const imprevistoValue  = costoDirecto * (imprevistoPercent / 100);
    const utilValue        = costoDirecto * (utilPercent / 100);
    const subtotalNeto     = costoDirecto + ggValue + imprevistoValue + utilValue;
    const ivaPercent       = 19;
    const ivaValue         = subtotalNeto * (ivaPercent / 100);
    const totalProyecto    = subtotalNeto + ivaValue;

    return {
      costoDirecto,
      gastosGeneralesPercent: ggPercent,
      gastosGeneralesValue: ggValue,
      imprevistoPercent,
      imprevistoValue,
      utilidadPercent: utilPercent,
      utilidadValue: utilValue,
      subtotalNeto,
      ivaPercent,
      ivaValue,
      totalProyecto
    };
  }

  /**
   * Translates the BOM structure saved by BOMService into BudgetItem format
   */
  public static mapBOMToBudget(bomArray: Record<string, unknown>[]): BudgetItem[] {
    return bomArray.map((bom: Record<string, unknown>, index: number) => {
      return {
        id: String(bom.id || `bom_${index}`),
        itemizado: String(bom.codigo || `3.1.${index + 1}`),
        descripcion: String(bom.descripcion || bom.material || "Material Desconocido"),
        unidad: String(bom.unidad || "un"),
        cantidadNeta: Number(bom.cantidad) || 0,
        mermaPercent: 0, // Default for manual adjustment
        precioUnitario: Number(bom.precioBase) || 0
      };
    });
  }
}
