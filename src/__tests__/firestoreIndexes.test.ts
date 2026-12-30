import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface IndexField {
  fieldPath: string;
  order?: "ASCENDING" | "DESCENDING";
  arrayConfig?: "CONTAINS";
}

interface FirestoreIndex {
  collectionGroup: string;
  queryScope: "COLLECTION" | "COLLECTION_GROUP";
  fields: IndexField[];
}

interface FirestoreIndexesConfig {
  indexes: FirestoreIndex[];
  fieldOverrides?: unknown[];
}

describe("firestore.indexes.json — Validación de índices compuestos", () => {
  const filePath = resolve(process.cwd(), "firestore.indexes.json");
  const rawContent = readFileSync(filePath, "utf-8");

  it("tiene sintaxis JSON válida", () => {
    expect(() => JSON.parse(rawContent)).not.toThrow();
  });

  const config: FirestoreIndexesConfig = JSON.parse(rawContent);

  it("contiene una lista no vacía de índices", () => {
    expect(Array.isArray(config.indexes)).toBe(true);
    expect(config.indexes.length).toBeGreaterThan(0);
  });

  it("todos los índices tienen estructura conforme al esquema de Firestore", () => {
    for (const index of config.indexes) {
      expect(typeof index.collectionGroup).toBe("string");
      expect(index.collectionGroup.length).toBeGreaterThan(0);
      expect(["COLLECTION", "COLLECTION_GROUP"]).toContain(index.queryScope);
      expect(Array.isArray(index.fields)).toBe(true);
      expect(index.fields.length).toBeGreaterThanOrEqual(2);

      for (const field of index.fields) {
        expect(typeof field.fieldPath).toBe("string");
        // Cada campo lleva orden o, si es un arreglo, arrayConfig CONTAINS (nunca ambos).
        if (field.arrayConfig !== undefined) {
          expect(field.arrayConfig).toBe("CONTAINS");
          expect(field.order).toBeUndefined();
        } else {
          expect(["ASCENDING", "DESCENDING"]).toContain(field.order);
        }
      }
    }
  });

  it("incluye el índice compuesto de marcajes_asistencia (organizationId, trabajadorId, timestamp DESC)", () => {
    const match = config.indexes.find(
      (idx) =>
        idx.collectionGroup === "marcajes_asistencia" &&
        idx.fields.length === 3 &&
        idx.fields[0].fieldPath === "organizationId" &&
        idx.fields[1].fieldPath === "trabajadorId" &&
        idx.fields[2].fieldPath === "timestamp" &&
        idx.fields[2].order === "DESCENDING",
    );
    expect(match).toBeDefined();
  });

  it("incluye el índice compuesto de liquidaciones_sueldo (organizationId, mes, rut ASC)", () => {
    const match = config.indexes.find(
      (idx) =>
        idx.collectionGroup === "liquidaciones_sueldo" &&
        idx.fields.length === 3 &&
        idx.fields[0].fieldPath === "organizationId" &&
        idx.fields[1].fieldPath === "mes" &&
        idx.fields[2].fieldPath === "rut",
    );
    expect(match).toBeDefined();
  });

  it("incluye el índice compuesto de historialPrecios (organizationId, recursoId, fecha DESC)", () => {
    const match = config.indexes.find(
      (idx) =>
        idx.collectionGroup === "historialPrecios" &&
        idx.fields.length === 3 &&
        idx.fields[0].fieldPath === "organizationId" &&
        idx.fields[1].fieldPath === "recursoId" &&
        idx.fields[2].fieldPath === "fecha" &&
        idx.fields[2].order === "DESCENDING",
    );
    expect(match).toBeDefined();
  });

  it("incluye el índice compuesto de adicionales (organizationId, obraId, estado, fecha DESC)", () => {
    const match = config.indexes.find(
      (idx) =>
        idx.collectionGroup === "adicionales" &&
        idx.fields.length === 4 &&
        idx.fields[0].fieldPath === "organizationId" &&
        idx.fields[1].fieldPath === "obraId" &&
        idx.fields[2].fieldPath === "estado" &&
        idx.fields[3].fieldPath === "fecha" &&
        idx.fields[3].order === "DESCENDING",
    );
    expect(match).toBeDefined();
  });

  it("incluye el índice de la campana (organizationId, audiencia CONTAINS, __name__)", () => {
    const match = config.indexes.find(
      (idx) =>
        idx.collectionGroup === "notificaciones" &&
        idx.fields.length === 3 &&
        idx.fields[0].fieldPath === "organizationId" &&
        idx.fields[1].fieldPath === "audiencia" &&
        idx.fields[1].arrayConfig === "CONTAINS" &&
        idx.fields[2].fieldPath === "__name__",
    );
    expect(match).toBeDefined();
  });
});
