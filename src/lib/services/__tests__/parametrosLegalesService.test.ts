import { describe, it, expect, vi, beforeEach } from "vitest";

const docs = new Map<string, unknown>();
const lecturas: string[] = [];
let listo = true;
let fallar: ((id: string) => boolean) | null = null;

vi.mock("@/lib/firebase", () => ({
  db: {},
  get isFirebaseReady() {
    return listo;
  },
}));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, _col: string, id: string) => ({ id }),
  getDoc: async (ref: { id: string }) => {
    lecturas.push(ref.id);
    if (fallar?.(ref.id)) throw new Error("sin permiso");
    return { exists: () => docs.has(ref.id), data: () => docs.get(ref.id) };
  },
}));

import { parametrosLegalesService } from "../parametrosLegalesService";
import { periodosCandidatos } from "@/lib/domain/hr/parametrosPrevired";

beforeEach(() => {
  docs.clear();
  lecturas.length = 0;
  listo = true;
  fallar = null;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("parametrosLegalesService.getParaLiquidacion", () => {
  it("sin Firebase devuelve null (el llamador usa los valores del código)", async () => {
    listo = false;
    expect(await parametrosLegalesService.getParaLiquidacion("2026-11")).toBeNull();
    expect(lecturas).toEqual([]);
  });

  it("sin ninguna versión guardada devuelve null", async () => {
    expect(await parametrosLegalesService.getParaLiquidacion("2026-11")).toBeNull();
  });

  it("lee el período y los anteriores candidatos, con el prefijo previred-", async () => {
    await parametrosLegalesService.getParaLiquidacion("2026-11");
    expect(lecturas).toEqual(periodosCandidatos("2026-11").map((p) => `previred-${p}`));
    expect(lecturas[0]).toBe("previred-2026-11");
  });

  it("un período mal formado no lee nada", async () => {
    expect(await parametrosLegalesService.getParaLiquidacion("noviembre")).toBeNull();
    expect(lecturas).toEqual([]);
  });

  it("un error de lectura en una versión no tumba el cálculo", async () => {
    fallar = () => true;
    await expect(parametrosLegalesService.getParaLiquidacion("2026-11")).resolves.toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});
