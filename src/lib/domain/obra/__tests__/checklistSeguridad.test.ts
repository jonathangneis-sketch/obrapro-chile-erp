import { describe, expect, it } from "vitest";
import {
  evaluarChecklistSeguridad,
  ITEMS_CHECKLIST_SEGURIDAD,
  sanearRespuestas,
  type RespuestasChecklist,
} from "../checklistSeguridad";

const todoCumple = (): RespuestasChecklist =>
  Object.fromEntries(ITEMS_CHECKLIST_SEGURIDAD.map((i) => [i.id, { respuesta: "cumple" as const }]));

describe("checklist de seguridad", () => {
  it("sin respuestas: incompleto y sin alerta", () => {
    const r = evaluarChecklistSeguridad({});
    expect(r.completo).toBe(false);
    expect(r.hayAlerta).toBe(false);
    expect(r.sinResponder).toHaveLength(ITEMS_CHECKLIST_SEGURIDAD.length);
  });

  it("todo cumple: completo, sin alerta", () => {
    const r = evaluarChecklistSeguridad(todoCumple());
    expect(r.completo).toBe(true);
    expect(r.hayAlerta).toBe(false);
    expect(r.cumplen).toBe(ITEMS_CHECKLIST_SEGURIDAD.length);
    expect(r.resumen).toBe("Sin observaciones");
  });

  it("un ítem que no cumple genera alerta y exige acción (no bloquea)", () => {
    const resp = { ...todoCumple(), andamios: { respuesta: "no_cumple" as const } };
    const r = evaluarChecklistSeguridad(resp);
    expect(r.hayAlerta).toBe(true);
    expect(r.completo).toBe(true);
    expect(r.sinAccion).toHaveLength(1);
    const con = evaluarChecklistSeguridad({ ...resp, andamios: { respuesta: "no_cumple", accion: "Retirar tablón dañado" } });
    expect(con.sinAccion).toHaveLength(0);
    expect(con.noCumplen[0].accion).toBe("Retirar tablón dañado");
  });

  it("no aplica no cuenta como incumplimiento", () => {
    const r = evaluarChecklistSeguridad({ ...todoCumple(), altura: { respuesta: "no_aplica" } });
    expect(r.noAplican).toBe(1);
    expect(r.hayAlerta).toBe(false);
  });

  it("sanea ids desconocidos, respuestas inválidas y recorta la acción", () => {
    const sucio = {
      x: { respuesta: "cumple" },
      epp: { respuesta: "cumple", accion: "no debería guardarse" },
      orden: { respuesta: "no_cumple", accion: "  " + "a".repeat(400) },
      altura: { respuesta: "raro" },
    } as unknown as RespuestasChecklist;
    const s = sanearRespuestas(sucio);
    expect(Object.keys(s).sort()).toEqual(["epp", "orden"]);
    expect(s.epp.accion).toBeUndefined();
    expect(s.orden.accion).toHaveLength(300);
  });
});
