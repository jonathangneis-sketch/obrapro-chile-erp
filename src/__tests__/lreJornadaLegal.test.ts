import { describe, it, expect } from "vitest";
import { generarLRE } from "@/lib/services/lreService";

const liq = (id: string) =>
  ({ id, trabajadorId: "t1", trabajadorRut: "12345678-5", trabajadorNombre: "Juan Soto", estado: "emitida", sueldoBase: 800000 }) as never;

function jornada(periodo: string): string {
  const r = generarLRE(periodo, [liq("l1")], new Map(), {} as never);
  return r.csv.split("\r\n")[1].split(";")[8];
}

describe("LRE — jornada semanal según Ley 21.561", () => {
  it("44 h hasta abril de 2026 (el período abril cierra el 30, ya con 42)", () => {
    expect(jornada("2026-03")).toBe("44");
    expect(jornada("2026-04")).toBe("42");
  });
  it("42 h desde mayo de 2026 y 40 h desde abril de 2028", () => {
    expect(jornada("2026-10")).toBe("42");
    expect(jornada("2028-04")).toBe("40");
  });
});
