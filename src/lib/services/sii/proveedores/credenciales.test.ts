/**
 * Tests de credenciales: cifrado en reposo, estado público sin key y fallo cerrado.
 */
import { describe, expect, it } from "vitest";
import {
  cifrarSecreto,
  descifrarSecreto,
  enmascararApiKey,
  guardarIntegracionDTE,
  leerEstadoPublicoIntegracion,
  leerIntegracionDTE,
  obtenerClaveCifrado,
  type DbIntegraciones,
} from "./credenciales";
import { API_KEY_FALSA } from "./fixtures.test-util";

const CLAVE = Buffer.alloc(32, 7);

function dbEnMemoria() {
  const docs = new Map<string, Record<string, unknown>>();
  const db: DbIntegraciones = {
    collection: (path) => ({
      doc: (id) => ({
        get: async () => ({ exists: docs.has(`${path}/${id}`), data: () => docs.get(`${path}/${id}`) }),
        set: async (data, opts) => {
          const k = `${path}/${id}`;
          docs.set(k, opts?.merge ? { ...(docs.get(k) ?? {}), ...data } : data);
        },
      }),
    }),
  };
  return { db, docs };
}

describe("cifrado de la API key", () => {
  it("round-trip y el texto cifrado no contiene la key", () => {
    const c = cifrarSecreto(API_KEY_FALSA, CLAVE, "org1|openfactura");
    expect(c).not.toContain(API_KEY_FALSA);
    expect(descifrarSecreto(c, CLAVE, "org1|openfactura")).toBe(API_KEY_FALSA);
  });

  it("está atado a la organización: copiar el cifrado a otra org no sirve", () => {
    const c = cifrarSecreto(API_KEY_FALSA, CLAVE, "org1|openfactura");
    expect(() => descifrarSecreto(c, CLAVE, "org2|openfactura")).toThrow();
  });

  it("dos cifrados de la misma key son distintos (IV aleatorio)", () => {
    expect(cifrarSecreto("x", CLAVE, "a")).not.toBe(cifrarSecreto("x", CLAVE, "a"));
  });

  it("sin clave de servidor falla CERRADO (no cae a texto plano)", () => {
    expect(() => obtenerClaveCifrado("")).toThrow(/INTEGRACIONES_SECRET_KEY/);
    expect(() => obtenerClaveCifrado("corta")).toThrow(/32 bytes/);
    expect(obtenerClaveCifrado("ab".repeat(32))).toHaveLength(32);
  });
});

describe("guardar / leer integración", () => {
  it("guarda cifrada en organizaciones/{orgId}/integraciones/{proveedor}; Firestore nunca ve la key", async () => {
    const { db, docs } = dbEnMemoria();
    const est = await guardarIntegracionDTE(
      "orgA",
      "uid1",
      { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY_FALSA },
      db,
      CLAVE,
    );
    const doc = docs.get("organizaciones/orgA/integraciones/openfactura")!;
    expect(doc).toBeDefined();
    expect(JSON.stringify(doc)).not.toContain(API_KEY_FALSA);
    expect(doc.apiKeyCifrada).toMatch(/^v1\./);
    expect(doc.apiKeyHint).toBe(enmascararApiKey(API_KEY_FALSA));
    // El estado que devuelve al cliente tampoco la trae completa.
    expect(JSON.stringify(est)).not.toContain(API_KEY_FALSA);
    expect(est).toMatchObject({ configurado: true, proveedor: "openfactura", ambiente: "sandbox" });
    expect(est.apiKeyEnmascarada).toBe("••••" + API_KEY_FALSA.slice(-4));
  });

  it("el servidor la lee descifrada", async () => {
    const { db } = dbEnMemoria();
    await guardarIntegracionDTE("orgA", "u", { proveedor: "openfactura", ambiente: "produccion", apiKey: API_KEY_FALSA }, db, CLAVE);
    const i = await leerIntegracionDTE("orgA", db, CLAVE);
    expect(i).toMatchObject({ proveedor: "openfactura", ambiente: "produccion", apiKey: API_KEY_FALSA });
  });

  it("aislamiento por organización: otra org no ve nada", async () => {
    const { db } = dbEnMemoria();
    await guardarIntegracionDTE("orgA", "u", { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY_FALSA }, db, CLAVE);
    expect(await leerIntegracionDTE("orgB", db, CLAVE)).toBeNull();
    expect(await leerEstadoPublicoIntegracion("orgB", db)).toEqual({ configurado: false });
  });

  it("sin integración → null (el orquestador lo traduce a 409)", async () => {
    const { db } = dbEnMemoria();
    expect(await leerIntegracionDTE("orgA", db, CLAVE)).toBeNull();
  });

  it("actualizar solo el ambiente conserva la key anterior; sin key previa exige ingresarla", async () => {
    const { db } = dbEnMemoria();
    await expect(
      guardarIntegracionDTE("orgA", "u", { proveedor: "openfactura", ambiente: "sandbox" }, db, CLAVE),
    ).rejects.toThrow(/Ingresa la API key/);
    await guardarIntegracionDTE("orgA", "u", { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY_FALSA }, db, CLAVE);
    await guardarIntegracionDTE("orgA", "u", { proveedor: "openfactura", ambiente: "produccion" }, db, CLAVE);
    const i = await leerIntegracionDTE("orgA", db, CLAVE);
    expect(i?.apiKey).toBe(API_KEY_FALSA);
    expect(i?.ambiente).toBe("produccion");
  });

  it("key ilegible (clave de servidor cambiada) → error de configuración sin filtrar nada", async () => {
    const { db } = dbEnMemoria();
    await guardarIntegracionDTE("orgA", "u", { proveedor: "openfactura", ambiente: "sandbox", apiKey: API_KEY_FALSA }, db, CLAVE);
    const e = await leerIntegracionDTE("orgA", db, Buffer.alloc(32, 9)).catch((x) => x);
    expect(e.codigo).toBe("CONFIGURACION");
    expect(e.message).not.toContain(API_KEY_FALSA);
  });
});
