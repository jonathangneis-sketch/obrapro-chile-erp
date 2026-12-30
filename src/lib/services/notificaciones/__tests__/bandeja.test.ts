import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  update: vi.fn(),
  commit: vi.fn(async () => undefined),
  where: vi.fn(),
  consultas: [] as { despuesDe?: string; limite: number; dirigida: boolean }[],
  /** Simula que el índice de audiencia todavía no está publicado. */
  sinIndice: false,
  /** Error que lanza la consulta dirigida (para probar que no se esconde). */
  fallo: null as unknown,
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldPath: { documentId: () => "__name__" },
  FieldValue: { arrayUnion: (...v: string[]) => ({ union: v }) },
}));
vi.mock("@/lib/firebaseAdmin", () => {
  type Filtro = { campo: string; op: string; valor: unknown };
  const consulta = (filtros: Filtro[], despuesDe?: string, limite?: number): unknown => ({
    where: (campo: string, op: string, valor: unknown) => {
      h.where(campo, valor);
      return consulta([...filtros, { campo, op, valor }], despuesDe, limite);
    },
    orderBy: () => consulta(filtros, despuesDe, limite),
    startAfter: (ult: { id: string }) => consulta(filtros, ult.id, limite),
    limit: (n: number) => consulta(filtros, despuesDe, n),
    get: async () => {
      const dirigida = filtros.some((f) => f.op === "array-contains-any");
      if (dirigida && h.fallo) throw h.fallo;
      if (dirigida && h.sinIndice) {
        throw Object.assign(new Error("9 FAILED_PRECONDITION: The query requires an index."), { code: 9 });
      }
      h.consultas.push({ despuesDe, limite: limite ?? Infinity, dirigida });
      const todos = [...h.docs.entries()]
        .filter(([, d]) =>
          filtros.every((f) =>
            f.op === "array-contains-any"
              ? ((d[f.campo] as unknown[] | undefined) ?? []).some((v) => (f.valor as unknown[]).includes(v))
              : d[f.campo] === f.valor,
          ),
        )
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([id, d]) => ({ id, data: () => d }));
      const desde = despuesDe ? todos.findIndex((x) => x.id === despuesDe) + 1 : 0;
      return { docs: todos.slice(desde, desde + (limite ?? todos.length)) };
    },
  });
  return {
    adminDb: () => ({
      collection: () => ({
        where: (campo: string, op: string, valor: unknown) => {
          h.where(campo, valor);
          return consulta([{ campo, op, valor }]);
        },
        doc: (id: string) => ({ id }),
      }),
      getAll: async (...refs: { id: string }[]) =>
        refs.map((r) => ({
          exists: h.docs.has(r.id),
          ref: r,
          data: () => h.docs.get(r.id) as Doc,
        })),
      batch: () => ({ update: h.update, commit: h.commit }),
    }),
  };
});

import { leCorresponde, listarNotificaciones, marcarLeidas } from "../bandeja";
import { clavesAudiencia } from "../notificar";

const yo = { uid: "u1", organizationId: "org-a", rolAplicacion: "RRHH" };
const nueva = (over: Doc = {}): Doc => {
  const d: Doc = {
  organizationId: "org-a",
  evento: "vencimientos_rrhh",
  titulo: "T",
  cuerpo: "C",
  tipo: "warning",
  enlace: "/dashboard/rrhh/vencimientos",
  audienciaRoles: ["RRHH"],
  audienciaUids: [],
  leidaPor: [],
  creadaEn: "2026-11-20T12:00:00.000Z",
  ...over,
  };
  // Igual que notificar(): la audiencia se guarda también en un solo arreglo.
  if (!("audiencia" in over)) {
    d.audiencia = clavesAudiencia(
      (d.audienciaRoles as string[]) ?? [],
      (d.audienciaUids as string[]) ?? [],
    );
  }
  return d;
};

beforeEach(() => {
  vi.clearAllMocks();
  h.docs = new Map();
  h.consultas = [];
  h.sinIndice = false;
  h.fallo = null;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("bandeja de notificaciones", () => {
  it("solo trae las de su organización dirigidas a su rol o a su uid", async () => {
    h.docs.set("a", nueva());
    h.docs.set("b", nueva({ audienciaRoles: ["BODEGA"] }));
    h.docs.set("c", nueva({ audienciaRoles: [], audienciaUids: ["u1"] }));
    h.docs.set("d", nueva({ organizationId: "org-b" }));
    const lista = await listarNotificaciones(yo);
    expect(lista.map((n) => n.id).sort()).toEqual(["a", "c"]);
    expect(h.where).toHaveBeenCalledWith("organizationId", "org-a");
  });

  it("«leída» es por usuario y las más nuevas van primero", async () => {
    h.docs.set("vieja", nueva({ creadaEn: "2026-11-19T12:00:00.000Z", leidaPor: ["u1"] }));
    h.docs.set("nueva", nueva({ leidaPor: ["otro"] }));
    const lista = await listarNotificaciones(yo);
    expect(lista.map((n) => [n.id, n.leida])).toEqual([
      ["nueva", false],
      ["vieja", true],
    ]);
  });

  it("marca solo las propias, sin tocar las de otra organización, otro rol o ya leídas", async () => {
    h.docs.set("a", nueva());
    h.docs.set("b", nueva({ organizationId: "org-b" }));
    h.docs.set("c", nueva({ audienciaRoles: ["BODEGA"] }));
    h.docs.set("d", nueva({ leidaPor: ["u1"] }));
    const n = await marcarLeidas(yo, { ids: ["a", "b", "c", "d", "no-existe"] });
    expect(n).toBe(1);
    expect(h.update).toHaveBeenCalledTimes(1);
    expect((h.update.mock.calls[0] as unknown[])[0]).toMatchObject({ id: "a" });
    expect(h.commit).toHaveBeenCalledTimes(1);
  });

  it("«todas» marca las no leídas de su bandeja y nada si no hay", async () => {
    h.docs.set("a", nueva());
    h.docs.set("d", nueva({ leidaPor: ["u1"] }));
    expect(await marcarLeidas(yo, { todas: true })).toBe(1);
    h.docs.clear();
    expect(await marcarLeidas(yo, { todas: true })).toBe(0);
  });

  it("sin índice publicado: " + "los avisos de otros roles, aunque sean más de 100 y más nuevos, no tapan los propios", async () => {
    h.sinIndice = true;
    // Ids más bajos = más nuevos (ver prefijoDia). 150 de otro rol van primero.
    for (let i = 0; i < 150; i++) {
      h.docs.set(`0000${String(i).padStart(4, "0")}_otro`, nueva({ audienciaRoles: ["BODEGA"] }));
    }
    h.docs.set("00009000_mio", nueva({ titulo: "Mío" }));
    const lista = await listarNotificaciones(yo);
    expect(lista.map((n) => n.id)).toEqual(["00009000_mio"]);
    expect(h.consultas.length).toBeGreaterThan(1);
  });

  it("sin índice publicado: " + "la revisión está acotada: no recorre toda la organización", async () => {
    h.sinIndice = true;
    for (let i = 0; i < 700; i++) {
      h.docs.set(`${String(i).padStart(8, "0")}_otro`, nueva({ audienciaRoles: ["BODEGA"] }));
    }
    h.docs.set("99999999_mio", nueva());
    const lista = await listarNotificaciones(yo);
    expect(lista).toEqual([]);
    expect(h.consultas.length).toBeLessThanOrEqual(5);
  });

  it("sin índice publicado: " + "deja de paginar al juntar las 30 que le corresponden", async () => {
    h.sinIndice = true;
    for (let i = 0; i < 400; i++) {
      h.docs.set(`${String(i).padStart(8, "0")}_a`, nueva());
    }
    const lista = await listarNotificaciones(yo);
    expect(lista).toHaveLength(30);
    expect(h.consultas).toHaveLength(1);
  });

  it("con el índice publicado, una sola consulta de a lo más 30 documentos, aunque haya miles", async () => {
    for (let i = 0; i < 2000; i++) {
      h.docs.set(`${String(i).padStart(8, "0")}_otro`, nueva({ audienciaRoles: ["BODEGA"] }));
    }
    for (let i = 0; i < 40; i++) {
      h.docs.set(`${String(5000 + i).padStart(8, "0")}_mio`, nueva());
    }
    const lista = await listarNotificaciones(yo);
    expect(lista).toHaveLength(30);
    expect(h.consultas).toEqual([{ despuesDe: undefined, limite: 30, dirigida: true }]);
    expect(h.where).toHaveBeenCalledWith("audiencia", ["rol:RRHH", "uid:u1"]);
  });

  it("si falta el índice usa la revisión por páginas y lo avisa", async () => {
    h.sinIndice = true;
    h.docs.set("a", nueva());
    const lista = await listarNotificaciones(yo);
    expect(lista.map((n) => n.id)).toEqual(["a"]);
    expect(h.consultas.every((c) => !c.dirigida)).toBe(true);
    expect(console.warn).toHaveBeenCalled();
  });

  it("otro error de Firestore no se esconde detrás del respaldo", async () => {
    h.fallo = Object.assign(new Error("14 UNAVAILABLE"), { code: 14 });
    h.docs.set("a", nueva());
    await expect(listarNotificaciones(yo)).rejects.toThrow("UNAVAILABLE");
    expect(h.consultas).toEqual([]);
  });

  it("leCorresponde exige rol o uid", () => {
    expect(leCorresponde({ audienciaRoles: ["RRHH"] }, yo)).toBe(true);
    expect(leCorresponde({ audienciaUids: ["u1"] }, yo)).toBe(true);
    expect(leCorresponde({}, yo)).toBe(false);
  });
});
