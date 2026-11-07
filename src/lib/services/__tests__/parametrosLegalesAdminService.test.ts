import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({
  docs: [] as Array<{ data: () => unknown }>,
  where: vi.fn(),
  orderBy: vi.fn(),
  limit: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => {
  const query = {
    where: (...a: unknown[]) => {
      m.where(...a);
      return query;
    },
    orderBy: (...a: unknown[]) => {
      m.orderBy(...a);
      return query;
    },
    limit: (n: number) => {
      m.limit(n);
      return query;
    },
    get: async () => ({ docs: m.docs }),
  };
  return { adminDb: () => ({ collection: () => query }) };
});

import { leerVersionesPrevired } from "../parametrosLegalesAdminService";

const doc = (tipo: string, periodo: string) => ({ data: () => ({ tipo, periodo }) });

describe("leerVersionesPrevired", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.docs = [];
  });

  it("no usa where: where + orderBy exige un índice compuesto que no se despliega (falló en producción)", async () => {
    await leerVersionesPrevired(3);
    expect(m.where).not.toHaveBeenCalled();
    expect(m.orderBy).toHaveBeenCalledWith("periodo", "desc");
  });

  it("filtra por tipo en memoria y respeta el límite", async () => {
    m.docs = [
      doc("previred", "2026-11"),
      doc("otro", "2026-10"),
      doc("previred", "2026-10"),
      doc("previred", "2026-09"),
    ];
    const r = await leerVersionesPrevired(2);
    expect(r.map((x) => x.periodo)).toEqual(["2026-11", "2026-10"]);
  });
});
