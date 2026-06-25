import ExcelJS from 'exceljs';
import { ImportMapping, ResourceType } from '@/types/import';

const REQUIRED_FIELDS: Record<ResourceType, string[]> = {
  material: ['codigo', 'descripcion', 'unidad'],
  mano_obra: ['codigo', 'descripcion', 'unidad', 'costo_hora'],
  equipo: ['codigo', 'descripcion', 'unidad', 'costo_hora'],
  servicio: ['codigo', 'descripcion', 'unidad'],
};

const OPTIONAL_FIELDS: Record<ResourceType, string[]> = {
  material: ['categoria', 'precio_unitario', 'proveedor'],
  mano_obra: ['especialidad', 'costo_carga_social'],
  equipo: ['tipo', 'costo_mantencion'],
  servicio: ['categoria', 'precio_unitario'],
};

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — protección contra zip-bomb

export async function parseExcelFile(
  file: File,
  resourceType: ResourceType
): Promise<ImportMapping> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`El archivo supera el límite de 10 MB (${(file.size / 1024 / 1024).toFixed(1)} MB).`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('El archivo no contiene hojas de cálculo.');
  }

  const allRows: unknown[][] = [];
  worksheet.eachRow((row) => {
    allRows.push((row.values as unknown[]).slice(1));
  });

  if (allRows.length < 2) {
    throw new Error('El archivo debe tener al menos una fila de headers y una de datos.');
  }

  const headers = allRows[0].map(h => String(h ?? '').trim());
  const sampleRows = allRows.slice(1, 4);

  const columns = headers.map((header, index) => ({
    excelColumn: header,
    systemField: null as string | null,
    sampleValues: sampleRows.map(row => row[index]),
  }));

  return {
    columns,
    totalRows: allRows.length - 1,
    fileName: file.name,
  };
}

export function validateMapping(
  mapping: ImportMapping,
  resourceType: ResourceType
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const requiredFields = REQUIRED_FIELDS[resourceType];

  const mappedFields = mapping.columns
    .filter(col => col.systemField !== null)
    .map(col => col.systemField!);

  for (const field of requiredFields) {
    if (!mappedFields.includes(field)) {
      errors.push(`Campo obligatorio no mapeado: ${field}`);
    }
  }

  const seen = new Set<string>();
  for (const field of mappedFields) {
    if (seen.has(field)) {
      errors.push(`Campo duplicado en mapeo: ${field}`);
    }
    seen.add(field);
  }

  return { valid: errors.length === 0, errors };
}

// Suprimir advertencia de campos opcionales no usados directamente
void OPTIONAL_FIELDS;
