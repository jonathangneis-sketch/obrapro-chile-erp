import ExcelJS from "exceljs";
import { ImportMapping, ResourceType } from "@/types/import";

// Debe coincidir con SYSTEM_FIELDS en components/import/MappingStep.tsx y con
// lo que realmente persiste importResources() en lib/import/importer.ts
// (que a su vez debe calzar con el modelo Resource de types/apu.ts).
const REQUIRED_FIELDS: Record<ResourceType, string[]> = {
  material: ["codigo", "descripcion", "unidad", "precio_base"],
  mano_obra: ["codigo", "descripcion", "unidad", "precio_base"],
  equipo: ["codigo", "descripcion", "unidad", "precio_base"],
  servicio: ["codigo", "descripcion", "unidad", "precio_base"],
};

const OPTIONAL_FIELDS: Record<ResourceType, string[]> = {
  material: ["categoria", "proveedor"],
  mano_obra: ["proveedor"],
  equipo: ["proveedor"],
  servicio: ["proveedor"],
};

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — protección contra zip-bomb

export async function parseExcelFile(
  file: File,
  resourceType: ResourceType,
): Promise<ImportMapping> {
  void resourceType;
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `El archivo supera el límite de 10 MB (${(file.size / 1024 / 1024).toFixed(1)} MB).`,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("El archivo no contiene hojas de cálculo.");
  }

  const allRows: unknown[][] = [];
  worksheet.eachRow((row) => {
    allRows.push((row.values as unknown[]).slice(1));
  });

  if (allRows.length < 2) {
    throw new Error(
      "El archivo debe tener al menos una fila de headers y una de datos.",
    );
  }

  const headers = allRows[0].map((h) => String(h ?? "").trim());
  const sampleRows = allRows.slice(1, 4);

  const columns = headers.map((header, index) => ({
    excelColumn: header,
    systemField: null as string | null,
    sampleValues: sampleRows.map((row) => row[index]),
  }));

  return {
    columns,
    totalRows: allRows.length - 1,
    fileName: file.name,
  };
}

export function validateMapping(
  mapping: ImportMapping,
  resourceType: ResourceType,
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const requiredFields = REQUIRED_FIELDS[resourceType];

  const mappedFields = mapping.columns
    .filter((col) => col.systemField !== null)
    .map((col) => col.systemField!);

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
