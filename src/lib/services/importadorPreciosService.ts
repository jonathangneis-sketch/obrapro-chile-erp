import ExcelJS from 'exceljs';
import { Resource, ResourceCategory } from '@/types/apu';
import { db } from '@/lib/firebase';
import { writeBatch, doc, collection, serverTimestamp } from 'firebase/firestore';

export interface ImportResult {
  total: number;
  inserted: number;
  updated: number;
  errors: string[];
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — protección contra zip-bomb

export const importadorPreciosService = {
  async importarXLSX(file: File, organizationId: string): Promise<ImportResult> {
    if (file.size > MAX_FILE_BYTES) {
      throw new Error(`El archivo supera el límite de 10 MB (${(file.size / 1024 / 1024).toFixed(1)} MB).`);
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);

    if (workbook.worksheets.length === 0) {
      throw new Error('El archivo no contiene hojas de cálculo.');
    }

    const worksheet = workbook.worksheets[0];

    // Parsear a array de objetos usando la primera fila como encabezados
    const headers: string[] = [];
    const rows: Record<string, unknown>[] = [];

    worksheet.eachRow((row, rowNumber) => {
      const vals = (row.values as unknown[]).slice(1);
      if (rowNumber === 1) {
        vals.forEach((h, i) => { headers[i] = String(h ?? '').trim(); });
      } else {
        const obj: Record<string, unknown> = {};
        vals.forEach((v, i) => { if (headers[i]) obj[headers[i]] = v ?? ''; });
        rows.push(obj);
      }
    });

    return this.procesarFilas(rows, organizationId);
  },

  async procesarFilas(rows: Record<string, unknown>[], organizationId: string): Promise<ImportResult> {
    const orgId = organizationId;
    const result: ImportResult = { total: rows.length, inserted: 0, updated: 0, errors: [] };
    const batch = writeBatch(db);

    const recursosRef = collection(db, `organizaciones/${orgId}/recursos`);

    rows.forEach((row, index) => {
      try {
        const codigo = row['Código'] ?? row['Codigo'];
        const descripcion = row['Descripción'] ?? row['Descripcion'];
        const unidad = row['Unidad'];
        const categoriaRaw = (row['Categoría'] ?? row['Categoria'])?.toString().toUpperCase().trim();
        const precio = parseFloat(String(row['Precio'] ?? ''));
        let moneda = String(row['Moneda'] ?? 'CLP').toUpperCase();
        if (moneda !== 'CLP' && moneda !== 'UF') moneda = 'CLP';

        if (!codigo || !descripcion || !unidad || !categoriaRaw || isNaN(precio)) {
          throw new Error(`Fila ${index + 2}: Faltan campos obligatorios o el precio no es válido.`);
        }

        let categoria: ResourceCategory = 'MATERIAL';
        if (categoriaRaw.includes('MANO')) categoria = 'MANO_OBRA';
        else if (categoriaRaw.includes('EQUIP')) categoria = 'EQUIPO';
        else if (categoriaRaw.includes('SUBCONTRATO')) categoria = 'SUBCONTRATO';

        const docId = `${orgId}_${codigo.toString().replace(/[^a-zA-Z0-9-]/g, '')}`;
        const docRef = doc(recursosRef, docId);

        const resourceData: Partial<Resource> = {
          id: docId,
          organizationId: orgId,
          codigo: codigo.toString(),
          descripcion: descripcion.toString(),
          categoria,
          unidad: unidad.toString(),
          precioBase: precio,
          moneda: moneda as 'CLP' | 'UF',
          activo: true,
          actualizadoEn: new Date().toISOString(),
        };

        batch.set(docRef, { ...resourceData, _ts: serverTimestamp() }, { merge: true });
        result.updated++;
      } catch (error: unknown) {
        result.errors.push(error instanceof Error ? error.message : 'Error desconocido');
      }
    });

    if (result.updated > 0) {
      await batch.commit();
    }

    return result;
  },
};
