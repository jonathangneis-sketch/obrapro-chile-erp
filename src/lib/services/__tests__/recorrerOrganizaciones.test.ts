import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  orgs: [] as string[],
  estado: undefined as Record<string, unknown> | undefined,
  guardados: [] as Record<string, unknown>[],
  paginas: [] as { despuesDe: string | null; limite: number }[],
}));

vi.mock("firebase-admin/firestore", () => ({ FieldPath: { documentId: () => "__name__" } }));
vi.mock("@/lib/firebaseAdmin", () => {
  const consulta = (limite: number, despuesDe: string | null) => ({
    startAfter: (id: string) => consulta(limite, id),
    get: async () => {
      h.paginas.push({ despuesDe, limite });
      const ordenadas = [...h.orgs].sort();
      const desde = despuesDe ? ordenadas.findIndex((id) => id > despuesDe) : 0;
      const resto = desde < 0 ? [] : ordenadas.slice(desde, desde + limite);
      return { docs: resto.map((id) => ({ id, data: () => ({}) })) };
    },
  });
  return {
    adminDb: () => ({
      collection: (nombre: string) =>
        nombre === "cron_estado"
          ? {
              doc: () => ({
                get: async () => ({ exists: h.estado !== undefined, data: () => h.estado }),
                set: async (d: Record<string, unknown>) => {
                  h.estado = d;
                  h.guardados.push(d);
                },
              }),
            }
          : { orderBy: () => ({ limit: (n: number) => consulta(n, null) }) },
    }),
  };
});

import { recorrerOrganizaciones } from "../recorrerOrganizaciones";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `org-${String(i).padStart(3, "0")}`);

beforeEach(() => {
  h.orgs = ids(25);
  h.estado = undefined;
  h.guardados = [];
  h.paginas = [];
});

describe("recorrerOrganizaciones", () => {
  it("revisa todas por páginas y marca el día como terminado", async () => {
    const vistas: string[] = [];
    const r = await recorrerOrganizaciones({
      origen: "prueba",
      dia: "2026-12-31",
      presupuestoMs: 60_000,
      tamanoPagina: 10,
      concurrencia: 4,
      procesar: async (o) => {
        vistas.push(o.id);
      },
    });
    expect(r).toEqual({ procesadas: 25, conError: 0, terminado: true, yaTerminado: false });
    expect(vistas.sort()).toEqual(ids(25));
    expect(h.paginas.map((p) => p.despuesDe)).toEqual([null, "org-009", "org-019"]);
    expect(h.estado).toMatchObject({ dia: "2026-12-31", terminado: true, procesadasDia: 25 });
  });

  it("si se acaba el tiempo guarda dónde quedó y la siguiente corrida del día sigue desde ahí", async () => {
    let reloj = 0;
    const vistas: string[] = [];
    const r1 = await recorrerOrganizaciones({
      origen: "prueba",
      dia: "2026-12-31",
      presupuestoMs: 2,
      tamanoPagina: 10,
      concurrencia: 5,
      ahora: () => reloj,
      procesar: async (o) => {
        vistas.push(o.id);
        if (o.id.endsWith("4") || o.id.endsWith("9")) reloj += 1; // cada tanda de 5 gasta 1 unidad
      },
    });
    expect(r1.terminado).toBe(false);
    expect(r1.procesadas).toBe(10);
    expect(h.estado).toMatchObject({ dia: "2026-12-31", ultimoId: "org-009", terminado: false });

    const r2 = await recorrerOrganizaciones({
      origen: "prueba",
      dia: "2026-12-31",
      presupuestoMs: 60_000,
      tamanoPagina: 10,
      procesar: async (o) => {
        vistas.push(o.id);
      },
    });
    expect(r2).toMatchObject({ procesadas: 15, terminado: true });
    expect(vistas).toEqual(ids(25));
    expect(h.estado).toMatchObject({ terminado: true, procesadasDia: 25 });
  });

  it("si el día ya terminó no hace nada", async () => {
    h.estado = { dia: "2026-12-31", ultimoId: "org-024", terminado: true };
    const procesar = vi.fn(async () => {});
    const r = await recorrerOrganizaciones({ origen: "prueba", dia: "2026-12-31", presupuestoMs: 60_000, procesar });
    expect(r).toEqual({ procesadas: 0, conError: 0, terminado: true, yaTerminado: true });
    expect(procesar).not.toHaveBeenCalled();
  });

  it("un día nuevo parte desde la primera aunque ayer haya quedado a medias", async () => {
    h.estado = { dia: "2026-12-30", ultimoId: "org-020", terminado: false };
    const vistas: string[] = [];
    await recorrerOrganizaciones({
      origen: "prueba",
      dia: "2026-12-31",
      presupuestoMs: 60_000,
      procesar: async (o) => {
        vistas.push(o.id);
      },
    });
    expect(vistas[0]).toBe("org-000");
    expect(vistas).toHaveLength(25);
  });

  it("una organización que falla no frena a las demás ni al avance", async () => {
    const r = await recorrerOrganizaciones({
      origen: "prueba",
      dia: "2026-12-31",
      presupuestoMs: 60_000,
      procesar: async (o) => {
        if (o.id === "org-003") throw new Error("falla");
      },
    });
    expect(r).toMatchObject({ procesadas: 25, conError: 1, terminado: true });
  });

  it("sin organizaciones termina de inmediato", async () => {
    h.orgs = [];
    const r = await recorrerOrganizaciones({ origen: "prueba", dia: "2026-12-31", presupuestoMs: 60_000, procesar: async () => {} });
    expect(r).toMatchObject({ procesadas: 0, terminado: true });
  });
});
