import { describe, expect, it } from "vitest";
import { estadoConsumeCupo, mensajeLimiteProyectos } from "../cupoProyectos";

describe("estadoConsumeCupo", () => {
  it.each(["EN_ESTUDIO", "ADJUDICADO", "ACTIVO", "PAUSADO", "RECEPCION", "activo", "licitacion", "en_ejecucion"])(
    "%s consume cupo",
    (estado) => expect(estadoConsumeCupo(estado)).toBe(true),
  );

  it.each(["FINALIZADO", "HISTORICO", "archivado", "Archivado", "cerrado", "terminado", "completado", " Finalizado "])(
    "%s no consume cupo",
    (estado) => expect(estadoConsumeCupo(estado)).toBe(false),
  );

  it("un proyecto antiguo sin estado, o con un estado desconocido, cuenta como activo", () => {
    expect(estadoConsumeCupo(undefined)).toBe(true);
    expect(estadoConsumeCupo(null)).toBe(true);
    expect(estadoConsumeCupo("")).toBe(true);
    expect(estadoConsumeCupo("algo-raro")).toBe(true);
    expect(estadoConsumeCupo(42)).toBe(true);
  });

  it("lee la forma antigua con `fase` cuando no hay estado", () => {
    expect(estadoConsumeCupo(undefined, "ejecucion")).toBe(true);
    expect(estadoConsumeCupo(undefined, "historico")).toBe(false);
  });
});

describe("mensajeLimiteProyectos", () => {
  it("Gratuito sugiere archivar, Profesional OGUC o Constructora", () => {
    const m = mensajeLimiteProyectos("free", "Gratuito", 1);
    expect(m).toContain("1 proyecto activo");
    expect(m).toContain("archivar");
    expect(m).toContain("Profesional OGUC");
    expect(m).toContain("Constructora");
  });

  it("Profesional OGUC sugiere archivar o Constructora, y no se manda a sí mismo", () => {
    const m = mensajeLimiteProyectos("estudio", "Profesional OGUC", 5);
    expect(m).toContain("5 proyectos activos");
    expect(m).toContain("archivar");
    expect(m).toContain("plan Constructora");
    expect(m).not.toContain("plan Profesional OGUC (");
  });
});
