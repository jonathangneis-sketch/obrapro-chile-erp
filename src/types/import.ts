export interface ImportColumn {
  excelColumn: string; // Nombre de la columna en el Excel
  systemField: string | null; // Campo del sistema mapeado (o null si se ignora)
  sampleValues: unknown[]; // Primeras 3 filas para preview
}

export interface ImportMapping {
  columns: ImportColumn[];
  totalRows: number;
  fileName: string;
}

export interface ImportValidationError {
  row: number;
  field: string;
  message: string;
  value: unknown;
}

export interface ImportResult {
  success: boolean;
  imported: number;
  skipped: number;
  errors: ImportValidationError[];
  duration: number; // ms
}

export type ResourceType = 'material' | 'mano_obra' | 'equipo' | 'servicio';
