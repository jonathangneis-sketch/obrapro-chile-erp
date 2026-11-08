import { describe, expect, it } from "vitest";
import { diasEntre, evaluarPreparacion, planDeTrabajo, type Requisito } from "../admisibilidad";

const R = (id: string, extra: Partial<Requisito> = {}): Requisito => ({
  id, descripcion: `Req ${id}`, area: "ADMINISTRATIVA", excluyente: true, estado: "PENDIENTE", ...extra,
});
const HOY = "2026-11-10";
const CIERRE = "2026-11-20";

describe("diasEntre", () => {
  it("cuenta días corridos", () => expect(diasEntre("2026-11-10", "2026-11-20")).toBe(10));
});

describe("evaluarPreparacion", () => {
  it("marca lo vencido antes del cierre aunque esté listo", () => {
    const p = evaluarPreparacion([R("a", { estado: "LISTO", venceEl: "2026-11-15" })], HOY, CIERRE);
    expect(p.items[0].situacion).toBe("VENCE_ANTES_DEL_CIERRE");
    expect(p.puedeEnviar).toBe(false);
    expect(p.bloqueantes).toHaveLength(1);
  });
  it("un requisito vigente hasta el cierre sirve", () => {
    const p = evaluarPreparacion([R("a", { estado: "LISTO", venceEl: "2026-11-20" })], HOY, CIERRE);
    expect(p.items[0].situacion).toBe("LISTO");
    expect(p.puedeEnviar).toBe(true);
  });
  it("detecta atrasos y no cuenta lo que no aplica", () => {
    const p = evaluarPreparacion(
      [R("a", { comprometidoPara: "2026-11-09" }), R("b", { estado: "NO_APLICA" }), R("c", { estado: "LISTO" })],
      HOY, CIERRE,
    );
    expect(p.items[0].situacion).toBe("ATRASADO");
    expect(p.total).toBe(2);
    expect(p.avancePct).toBe(50);
  });
  it("un pendiente no excluyente no bloquea el envío", () => {
    const p = evaluarPreparacion([R("a", { excluyente: false })], HOY, CIERRE);
    expect(p.puedeEnviar).toBe(true);
    expect(p.diasParaCierre).toBe(10);
  });
  it("sin requisitos el avance es 100", () => {
    expect(evaluarPreparacion([], HOY, CIERRE).avancePct).toBe(100);
  });
});

describe("planDeTrabajo", () => {
  it("reparte hacia atrás desde un día antes del cierre", () => {
    const p = planDeTrabajo([R("a", { esfuerzoDias: 3, responsable: "Ana" })], HOY, CIERRE);
    expect(p.tareas[0].terminarEl).toBe("2026-11-19");
    expect(p.tareas[0].empezarAntesDe).toBe("2026-11-16");
    expect(p.inalcanzables).toHaveLength(0);
  });
  it("marca inalcanzable lo que ya no cabe y suma la carga por responsable", () => {
    const p = planDeTrabajo(
      [R("a", { esfuerzoDias: 12, responsable: "Ana" }), R("b", { esfuerzoDias: 2, responsable: "Ana" }), R("c")],
      HOY, CIERRE,
    );
    expect(p.inalcanzables.map((t) => t.requisitoId)).toEqual(["a"]);
    expect(p.cargaPorResponsable).toEqual({ Ana: 14, "Sin asignar": 1 });
  });
  it("ignora lo ya listo", () => {
    expect(planDeTrabajo([R("a", { estado: "LISTO" })], HOY, CIERRE).tareas).toHaveLength(0);
  });
});
