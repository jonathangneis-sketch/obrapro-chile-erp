import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  aviso: vi.fn(async () => ({ alertaNueva: true, correoEnviado: true })),
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: h.aviso }));

import { ejecutarCronVigilado, presupuestoDeCron } from "../cronVigilado";

const OPC = { origen: "licitaciones", presupuestoMs: 200, descripcion: "sincronización de licitaciones" };

beforeEach(() => vi.clearAllMocks());

describe("ejecutarCronVigilado", () => {
  it("si la tarea termina, devuelve su valor y no avisa nada", async () => {
    const r = await ejecutarCronVigilado(OPC, async () => 42);
    expect(r).toMatchObject({ estado: "ok", valor: 42 });
    expect(h.aviso).not.toHaveBeenCalled();
  });

  it("si la tarea lanza, avisa con el error y no relanza", async () => {
    const r = await ejecutarCronVigilado(OPC, async () => {
      throw new Error("Mercado Público respondió 500");
    });
    expect(r.estado).toBe("error");
    expect(h.aviso).toHaveBeenCalledTimes(1);
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { origen: string; titulo: string; detalle: string[] };
    expect(falla.origen).toBe("licitaciones");
    expect(falla.titulo).toContain("falló");
    expect(falla.detalle[0]).toBe("Error: Mercado Público respondió 500");
  });

  it("si la tarea no termina dentro del presupuesto, avisa ANTES del corte de Vercel y responde", async () => {
    const t0 = Date.now();
    const r = await ejecutarCronVigilado(OPC, () => new Promise(() => {}));
    expect(r.estado).toBe("sin_tiempo");
    expect(Date.now() - t0).toBeLessThan(2_000);
    const falla = (h.aviso.mock.calls[0] as unknown[])[0] as { titulo: string };
    expect(falla.titulo).toContain("no terminó a tiempo");
  });

  it("un valor que no es Error también se informa", async () => {
    const r = await ejecutarCronVigilado(OPC, async () => {
      throw "texto suelto";
    });
    expect(r.estado).toBe("error");
    expect(((h.aviso.mock.calls[0] as unknown[])[0] as { detalle: string[] }).detalle).toEqual(["texto suelto"]);
  });
});

describe("presupuestoDeCron", () => {
  it("deja el margen de cierre antes de maxDuration, con un piso", () => {
    expect(presupuestoDeCron(60)).toBe(45_000);
    expect(presupuestoDeCron(300, 30_000)).toBe(270_000);
    expect(presupuestoDeCron(10)).toBe(5_000);
  });
});
