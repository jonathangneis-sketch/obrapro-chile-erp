import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebaseAdmin", () => ({ adminStorage: {}, adminDb: {} }));

import { numeroDocumento } from "../liquidacionPdfService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

describe("numeroDocumento de la liquidación", () => {
  it("identifica al trabajador, sin repetir el período", () => {
    const liq = { id: "dPjHPkKiwkEU5Ax89Tn0_2026-11", periodo: "2026-11" } as LiquidacionSueldo;
    expect(numeroDocumento(liq)).toBe("2026-11-X89TN0");
  });

  it("con un id sin período usa sus últimos caracteres", () => {
    expect(numeroDocumento({ id: "abc123xyz", periodo: "2026-10" } as LiquidacionSueldo)).toBe("2026-10-123XYZ");
  });
});
