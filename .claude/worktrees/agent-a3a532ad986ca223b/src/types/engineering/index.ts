export interface BOMItemV1 {
  category: string;
  code?: string;
  unit: string;
  quantity: number;
  description: string;
}

export interface PDFPayloadV1 {
  title: string;
  subtitle?: string;
  date: string;
  sections: PDFSection[];
}

export interface PDFSection {
  heading: string;
  content: string | unknown[];
  type: "text" | "table";
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface GridColumnDefinition {
  key: string;
  label: string;
  type: "text" | "number" | "select" | "boolean";
  options?: string[];
  readOnly?: boolean;
  width?: number | string;
  renderCell?: (val: unknown, row: Record<string, unknown>) => unknown;
}
