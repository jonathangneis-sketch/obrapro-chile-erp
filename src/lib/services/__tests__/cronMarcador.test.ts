import { describe, expect, it } from "vitest";
import {
  confirmarMarcadorCron,
  liberarMarcadorCron,
  reservarMarcadorCron,
  type DocumentoMarcador,
} from "../cronMarcador";

/** Documento falso con la semántica de Firestore: create() falla si ya existe. */
function docFalso() {
  let datos: Record<string, unknown> | null = null;
  const ref: DocumentoMarcador & { leer: () => Record<string, unknown> | null } = {
    async create(d) {
      if (datos) throw Object.assign(new Error("6 ALREADY_EXISTS: Document already exists"), { code: 6 });
      datos = d;
    },
    async set(d) {
      datos = d;
    },
    async delete() {
      datos = null;
    },
    leer: () => datos,
  };
  return ref;
}

describe("cronMarcador", () => {
  it("solo una de dos corridas simultáneas logra reservar", async () => {
    const ref = docFalso();
    const [a, b] = await Promise.all([
      reservarMarcadorCron(ref, { organizationId: "o1" }),
      reservarMarcadorCron(ref, { organizationId: "o1" }),
    ]);
    expect([a, b].sort()).toEqual([false, true]);
  });

  it("una corrida posterior no vuelve a reservar", async () => {
    const ref = docFalso();
    expect(await reservarMarcadorCron(ref, {})).toBe(true);
    expect(await reservarMarcadorCron(ref, {})).toBe(false);
  });

  it("si el envío falla, liberar permite reintentar", async () => {
    const ref = docFalso();
    await reservarMarcadorCron(ref, {});
    await liberarMarcadorCron(ref);
    expect(ref.leer()).toBeNull();
    expect(await reservarMarcadorCron(ref, {})).toBe(true);
  });

  it("confirmar deja el marcador como enviado", async () => {
    const ref = docFalso();
    await reservarMarcadorCron(ref, {});
    await confirmarMarcadorCron(ref, { casos: 2 });
    expect(ref.leer()).toMatchObject({ casos: 2, estado: "enviado" });
  });

  it("un error distinto de 'ya existe' se propaga", async () => {
    const ref: DocumentoMarcador = {
      create: async () => {
        throw new Error("permiso denegado");
      },
      set: async () => undefined,
      delete: async () => undefined,
    };
    await expect(reservarMarcadorCron(ref, {})).rejects.toThrow("permiso denegado");
  });

  it("liberar nunca lanza aunque falle el borrado", async () => {
    const ref: DocumentoMarcador = {
      create: async () => undefined,
      set: async () => undefined,
      delete: async () => {
        throw new Error("sin red");
      },
    };
    await expect(liberarMarcadorCron(ref)).resolves.toBeUndefined();
  });
});
