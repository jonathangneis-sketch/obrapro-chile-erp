import {
  collection,
  doc,
  writeBatch,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  ImportMapping,
  ImportResult,
  ImportValidationError,
  ResourceType,
} from "@/types/import";
import { auth } from "@/lib/firebase";
import type { Resource, ResourceCategory } from "@/types/apu";
import ExcelJS from "exceljs";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB — protección contra zip-bomb

// NOTA (03-07-2026 — corrección de bug crítico):
// Antes esta función guardaba en una colección raíz `resources` con nombres
// de campo en snake_case (precio_unitario, tipo: "material") que NO tenían
// relación con el modelo real del Catálogo Maestro (`Resource` en
// types/apu.ts), que vive en `organizaciones/{orgId}/recursos`. Resultado:
// el usuario importaba un Excel, veía "X recursos importados", pero la
// tabla del catálogo (que lee de /recursos vía /api/resources) nunca los
// mostraba — pérdida de datos silenciosa. Ahora escribe exactamente donde
// lee el catálogo, con los mismos campos que usa la creación manual
// (ResourceModal → /api/resources → ResourceRepository).

/** Mapea el tipo elegido en el wizard de importación a la categoría real del catálogo. */
function categoriaDesdeResourceType(
  resourceType: ResourceType,
): ResourceCategory {
  switch (resourceType) {
    case "material":
      return "MATERIAL";
    case "mano_obra":
      return "MANO_OBRA";
    case "equipo":
      return "EQUIPO";
    case "servicio":
      return "SUBCONTRATO"; // El catálogo no tiene categoría "servicio" propia.
    default:
      return "MATERIAL";
  }
}

export async function importResources(
  mapping: ImportMapping,
  resourceType: ResourceType,
  file: File,
): Promise<ImportResult> {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Usuario no autenticado");
  }

  const tokenResult = await user.getIdTokenResult();
  const organizationId = tokenResult.claims.organizationId as string;

  if (!organizationId) {
    throw new Error("Usuario no tiene organización asignada");
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      `El archivo supera el límite de 10 MB (${(file.size / 1024 / 1024).toFixed(1)} MB).`,
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const worksheet = workbook.worksheets[0];
  const allRows: unknown[][] = [];
  worksheet.eachRow((row) => {
    allRows.push((row.values as unknown[]).slice(1));
  });

  const headers = (allRows[0] ?? []).map((h) => String(h ?? "").trim());
  const rows = allRows.slice(1);

  const columnMap = new Map<string, string>();
  mapping.columns.forEach((col) => {
    if (col.systemField) {
      columnMap.set(col.excelColumn, col.systemField);
    }
  });

  const categoriaDefault = categoriaDesdeResourceType(resourceType);
  const existingCodes = await getExistingCodes(organizationId);

  const errors: ImportValidationError[] = [];
  let imported = 0;
  let skipped = 0;

  const BATCH_SIZE = 400;
  const recursosRef = collection(
    db,
    "organizaciones",
    organizationId,
    "recursos",
  );

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    const batchRows = rows.slice(i, i + BATCH_SIZE);

    for (let j = 0; j < batchRows.length; j++) {
      const rowIndex = i + j + 2;
      const row = batchRows[j];

      if (
        row.length === 0 ||
        row.every((val) => val === undefined || val === null || val === "")
      ) {
        continue;
      }

      try {
        const parsed = transformRow(row, headers, columnMap);

        const validationError = validateResource(parsed, rowIndex);
        if (validationError) {
          errors.push(validationError);
          skipped++;
          continue;
        }

        const codigoStr = String(parsed.codigo ?? "").trim();
        if (existingCodes.has(codigoStr)) {
          errors.push({
            row: rowIndex,
            field: "codigo",
            message: `Código duplicado: ${codigoStr}`,
            value: codigoStr,
          });
          skipped++;
          continue;
        }

        // Categoría: si el Excel trae una columna mapeada a 'categoria' se
        // respeta (normalizada); si no, se deriva del tipo elegido en el wizard.
        let categoria: ResourceCategory = categoriaDefault;
        if (parsed.categoria) {
          const raw = String(parsed.categoria).toUpperCase().trim();
          if (raw.includes("MANO")) categoria = "MANO_OBRA";
          else if (raw.includes("EQUIP")) categoria = "EQUIPO";
          else if (raw.includes("SUB") || raw.includes("SERVIC"))
            categoria = "SUBCONTRATO";
          else if (raw.includes("MAT")) categoria = "MATERIAL";
        }

        const docId = `${organizationId}_${codigoStr.replace(/[^a-zA-Z0-9-]/g, "")}`;
        const docRef = doc(recursosRef, docId);

        const payload: Resource = {
          id: docId,
          organizationId,
          codigo: codigoStr,
          descripcion: String(parsed.descripcion ?? "").trim(),
          categoria,
          unidad: String(parsed.unidad ?? "").trim(),
          precioBase: Number(parsed.precio_base) || 0,
          moneda: "CLP",
          activo: true,
          ...(parsed.proveedor
            ? { proveedor: String(parsed.proveedor).trim() }
            : {}),
          actualizadoEn: new Date().toISOString(),
        };

        batch.set(docRef, payload);
        existingCodes.add(codigoStr);
        imported++;
      } catch (error) {
        errors.push({
          row: rowIndex,
          field: "unknown",
          message: `Error inesperado: ${error instanceof Error ? error.message : "Unknown"}`,
          value: null,
        });
        skipped++;
      }
    }

    try {
      await batch.commit();
    } catch (error) {
      console.error("Error al commitar batch:", error);
      throw error instanceof Error
        ? error
        : new Error("Error al guardar el lote en Firestore.");
    }
  }

  return {
    success: errors.length === 0,
    imported,
    skipped,
    errors,
    duration: 0,
  };
}

function transformRow(
  row: unknown[],
  headers: string[],
  columnMap: Map<string, string>,
): Record<string, unknown> {
  const resource: Record<string, unknown> = {};

  headers.forEach((header, index) => {
    const systemField = columnMap.get(header);
    if (systemField) {
      let value = row[index];

      if (typeof value === "string") {
        value = value.trim();
      }

      if (systemField === "precio_base") {
        value = parseFloat(String(value).replace(/[^\d.-]/g, "")) || 0;
      }

      resource[systemField] = value;
    }
  });

  return resource;
}

function validateResource(
  resource: Record<string, unknown>,
  rowIndex: number,
): ImportValidationError | null {
  const requiredFields = ["codigo", "descripcion", "unidad", "precio_base"];

  for (const field of requiredFields) {
    const value = resource[field];
    if (
      value === undefined ||
      value === null ||
      value === "" ||
      (field === "precio_base" && Number(value) <= 0)
    ) {
      return {
        row: rowIndex,
        field,
        message: `Campo obligatorio vacío o inválido: ${field}`,
        value,
      };
    }
  }

  return null;
}

/** Códigos ya existentes en el catálogo REAL de la organización, para evitar duplicados. */
async function getExistingCodes(organizationId: string): Promise<Set<string>> {
  const q = query(
    collection(db, "organizaciones", organizationId, "recursos"),
    where("organizationId", "==", organizationId),
  );

  const snapshot = await getDocs(q);
  const codes = new Set<string>();

  snapshot.docs.forEach((docSnap) => {
    const data = docSnap.data();
    if (data.codigo) codes.add(String(data.codigo));
  });

  return codes;
}
