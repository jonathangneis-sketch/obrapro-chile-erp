import { collection, writeBatch, doc, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ImportMapping, ImportResult, ImportValidationError, ResourceType } from '@/types/import';
import { getAuth } from 'firebase/auth';
import ExcelJS from 'exceljs';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — protección contra zip-bomb

export async function importResources(
  mapping: ImportMapping,
  resourceType: ResourceType,
  file: File
): Promise<ImportResult> {
  const auth = getAuth();
  const user = auth.currentUser;

  if (!user) {
    throw new Error('Usuario no autenticado');
  }

  const tokenResult = await user.getIdTokenResult();
  const organizationId = tokenResult.claims.organizationId as string;

  if (!organizationId) {
    throw new Error('Usuario no tiene organización asignada');
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`El archivo supera el límite de 10 MB (${(file.size / 1024 / 1024).toFixed(1)} MB).`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const worksheet = workbook.worksheets[0];
  const allRows: unknown[][] = [];
  worksheet.eachRow((row) => {
    allRows.push((row.values as unknown[]).slice(1));
  });

  const headers = (allRows[0] ?? []).map(h => String(h ?? '').trim());
  const rows = allRows.slice(1);

  const columnMap = new Map<string, string>();
  mapping.columns.forEach(col => {
    if (col.systemField) {
      columnMap.set(col.excelColumn, col.systemField);
    }
  });

  const existingCodes = await getExistingCodes(organizationId, resourceType);

  const errors: ImportValidationError[] = [];
  let imported = 0;
  let skipped = 0;

  const BATCH_SIZE = 400;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const batchRows = rows.slice(i, i + BATCH_SIZE);

    for (let j = 0; j < batchRows.length; j++) {
      const rowIndex = i + j + 2;
      const row = batchRows[j];

      if (row.length === 0 || row.every(val => val === undefined || val === null || val === '')) {
        continue;
      }

      try {
        const resource = transformRow(row, headers, columnMap, resourceType);

        const validationError = validateResource(resource, rowIndex, resourceType);
        if (validationError) {
          errors.push(validationError);
          skipped++;
          continue;
        }

        const codigoStr = String(resource.codigo ?? '');
        if (existingCodes.has(codigoStr)) {
          errors.push({
            row: rowIndex,
            field: 'codigo',
            message: `Código duplicado: ${codigoStr}`,
            value: codigoStr,
          });
          skipped++;
          continue;
        }

        const docRef = doc(collection(db, 'resources'));
        const payload = {
          ...resource,
          organizationId,
          tipo: resourceType,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy: user.uid,
          importedFrom: mapping.fileName,
        };

        batch.set(docRef, payload);
        existingCodes.add(codigoStr);
        imported++;
      } catch (error) {
        errors.push({
          row: rowIndex,
          field: 'unknown',
          message: `Error inesperado: ${error instanceof Error ? error.message : 'Unknown'}`,
          value: null,
        });
        skipped++;
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      console.error('Error al commitar batch:', error);
    }
  }

  return { success: errors.length === 0, imported, skipped, errors, duration: 0 };
}

function transformRow(
  row: unknown[],
  headers: string[],
  columnMap: Map<string, string>,
  resourceType: ResourceType
): Record<string, unknown> {
  const resource: Record<string, unknown> = {};

  headers.forEach((header, index) => {
    const systemField = columnMap.get(header);
    if (systemField) {
      let value = row[index];

      if (typeof value === 'string') {
        value = value.trim();
      }

      if (
        systemField === 'precio_unitario' ||
        systemField === 'costo_hora' ||
        systemField === 'costo_carga_social' ||
        systemField === 'costo_mantencion'
      ) {
        value = parseFloat(String(value).replace(/[^\d.-]/g, '')) || 0;
      }

      resource[systemField] = value;
    }
  });

  // Suprimir advertencia de resourceType no usado en transform
  void resourceType;
  return resource;
}

function validateResource(
  resource: Record<string, unknown>,
  rowIndex: number,
  resourceType: ResourceType
): ImportValidationError | null {
  const requiredFields = {
    material: ['codigo', 'descripcion', 'unidad'],
    mano_obra: ['codigo', 'descripcion', 'unidad', 'costo_hora'],
    equipo: ['codigo', 'descripcion', 'unidad', 'costo_hora'],
    servicio: ['codigo', 'descripcion', 'unidad'],
  }[resourceType];

  for (const field of requiredFields) {
    if (!resource[field] || (typeof resource[field] === 'string' && !(resource[field] as string).trim())) {
      return {
        row: rowIndex,
        field,
        message: `Campo obligatorio vacío: ${field}`,
        value: resource[field],
      };
    }
  }

  return null;
}

async function getExistingCodes(
  organizationId: string,
  resourceType: ResourceType
): Promise<Set<string>> {
  const q = query(
    collection(db, 'resources'),
    where('organizationId', '==', organizationId),
    where('tipo', '==', resourceType)
  );

  const snapshot = await getDocs(q);
  const codes = new Set<string>();

  snapshot.docs.forEach(docSnap => {
    const data = docSnap.data();
    if (data.codigo) codes.add(data.codigo);
  });

  return codes;
}
