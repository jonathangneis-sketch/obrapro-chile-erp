import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';

export interface PrecioImportado {
  codigo: string;
  descripcion: string;
  unidad: string;
  precioUnitario: number;
  fuente: string;
  fechaOrigen: string;
}

export interface ResultadoImportacion {
  exitosos: PrecioImportado[];
  errores: { fila: number; motivo: string }[];
  total: number;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — protección contra zip-bomb

function leerCampo(row: Record<string, unknown>, ...aliases: string[]): unknown {
  for (const alias of aliases) {
    if (row[alias] !== undefined && row[alias] !== '') return row[alias];
  }
  return undefined;
}

export async function importarPreciosDesdeXLSX(file: File): Promise<ResultadoImportacion> {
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

  const exitosos: PrecioImportado[] = [];
  const errores: { fila: number; motivo: string }[] = [];

  rows.forEach((row, index) => {
    const fila = index + 2;

    const codigo = leerCampo(row, 'Código', 'codigo', 'Codigo', 'CODIGO', 'code');
    const precio = Number(leerCampo(row, 'Precio Unitario', 'precio_unitario', 'PrecioUnitario', 'precio', 'Precio', 'PRECIO'));

    if (!codigo) {
      errores.push({ fila, motivo: 'Falta código' });
      return;
    }
    if (isNaN(precio) || precio <= 0) {
      errores.push({ fila, motivo: 'Precio inválido o cero' });
      return;
    }

    exitosos.push({
      codigo: String(codigo),
      descripcion: String(leerCampo(row, 'Descripción', 'descripcion', 'Descripcion', 'DESCRIPCION', 'description') ?? ''),
      unidad: String(leerCampo(row, 'Unidad', 'unidad', 'UNIDAD', 'unit') ?? 'GL'),
      precioUnitario: precio,
      fuente: String(leerCampo(row, 'Fuente', 'fuente', 'FUENTE', 'source') ?? 'Importación manual'),
      fechaOrigen: new Date().toISOString().split('T')[0],
    });
  });

  return { exitosos, errores, total: rows.length };
}

export async function generarPlantillaXLSX(): Promise<void> {
  const plantilla = [
    { 'Código': 'MAT-001', 'Descripción': 'Cemento Portland 25kg',  'Unidad': 'SAC', 'Precio Unitario': 4500,  'Fuente': 'Proveedor local' },
    { 'Código': 'MAT-002', 'Descripción': 'Arena lavada',            'Unidad': 'M3',  'Precio Unitario': 18000, 'Fuente': 'Proveedor local' },
    { 'Código': 'MAT-003', 'Descripción': 'Fierro 10mm x 12m',       'Unidad': 'UN',  'Precio Unitario': 9800,  'Fuente': 'Ferreterías' },
    { 'Código': 'MO-001',  'Descripción': 'Maestro primera (día)',    'Unidad': 'DIA', 'Precio Unitario': 65000, 'Fuente': 'Mercado local' },
  ];

  const workbook = new ExcelJS.Workbook();
  const ws = workbook.addWorksheet('Precios');

  ws.columns = [
    { header: 'Código',         key: 'Código',         width: 12 },
    { header: 'Descripción',    key: 'Descripción',    width: 35 },
    { header: 'Unidad',         key: 'Unidad',         width: 8  },
    { header: 'Precio Unitario', key: 'Precio Unitario', width: 16 },
    { header: 'Fuente',         key: 'Fuente',         width: 20 },
  ];

  ws.addRows(plantilla);

  const buffer = await workbook.xlsx.writeBuffer();
  saveAs(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    'plantilla-precios-obrapro.xlsx'
  );
}
