import {
  calcularCierreFinanciero,
  CONFIGURACION_ECONOMICA_DEFAULT,
} from "@/lib/domain/economia";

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
  /** Imprevistos (%) — default 5% (semilla ObraPro) */
  imprevistoPercent: number;
  imprevistoValue: number;
  utilidadPercent: number;
  utilidadValue: number;
  subtotalNeto: number;
  ivaPercent: number;
  ivaValue: number;
  totalProyecto: number;
}
