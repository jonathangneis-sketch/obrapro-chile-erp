import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  update: vi.fn(),
  commit: vi.fn(async () => undefined),
  where: vi.fn(),
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldPath: { documentId: () => "__name__" },
  FieldValue: { arrayUnion: (...v: string[]) => ({ union: v }) },
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      where: (campo: string, _op: string, valor: string) => {
        h.where(campo, valor);
        return {
          orderBy: () => ({
            limit: () => ({
              get: async () => ({
                docs: [...h.docs.entries()]
                  .filter(([, d]) => d[campo] === valor)
                  .map(([id, d]) => ({ id, data: () => d })),
              }),
            }),
          }),
        };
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
}));

import { leCorresponde, listarNotificaciones, marcarLeidas } from "../bandeja";

const yo = { uid: "u1", organizationId: "org-a", rolAplicacion: "RRHH" };
const nueva = (over: Doc = {}): Doc => ({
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
});

beforeEach(() => {
  vi.clearAllMocks();
  h.docs = new Map();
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

  it("leCorresponde exige rol o uid", () => {
    expect(leCorresponde({ audienciaRoles: ["RRHH"] }, yo)).toBe(true);
    expect(leCorresponde({ audienciaUids: ["u1"] }, yo)).toBe(true);
    expect(leCorresponde({}, yo)).toBe(false);
  });
});
