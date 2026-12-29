import { describe, expect, it } from "vitest";
import {
  agregarPaso,
  copiarAst,
  faltaronDeDotacion,
  limpiarCharla,
  pasoDesdeIper,
  personasSinRut,
  resumenPrevencion,
  textoCharlasParaParte,
  validarAst,
  validarCharla,
  type DatosAst,
  type DatosCharla,
} from "@/lib/domain/obra";

const HOY = "2026-12-29";
const charla: DatosCharla = {
  fecha: HOY,
  hora: "08:00",
  tema: "Trabajo en altura",
  relator: "Persona Uno",
  duracionMin: 10,
  contenido: "",
  partidaId: null,
  partidaNombre: null,
  asistentes: [{ id: "t1", nombre: "Trabajador Uno" }],
  externos: [],
  dotacionTotal: 3,
};
const ast: DatosAst = {
  fecha: HOY,
  partidaId: "p1",
  partidaNombre: "1.1 Moldaje",
  tarea: "Montar moldaje",
  responsable: "Persona Dos",
  participantes: [{ id: "t1", nombre: "Trabajador Uno" }],
  externos: [{ nombre: "Externo Uno", empresa: "Subcontrato SpA" }],
  pasos: [{ paso: "Izar", peligro: "Caída de carga", control: "Aislar zona" }],
};

describe("charlas", () => {
  it("acepta una charla completa y rechaza lo que falta", () => {
    expect(validarCharla(charla, HOY)).toBeNull();
    expect(validarCharla({ ...charla, tema: " " }, HOY)).toMatch(/tema/);
    expect(validarCharla({ ...charla, duracionMin: 0 }, HOY)).toMatch(/duración/);
    expect(validarCharla({ ...charla, asistentes: [] }, HOY)).toMatch(/asistente/);
    expect(validarCharla({ ...charla, fecha: "2026-12-30" }, HOY)).toMatch(/futura/);
    expect(validarCharla({ ...charla, fecha: "2026-02-31" }, HOY)).toMatch(/fecha/);
    expect(validarCharla({ ...charla, externos: [{ nombre: "", empresa: "X" }] }, HOY)).toMatch(/externo/);
  });

  it("una charla solo con externos es válida", () => {
    expect(validarCharla({ ...charla, asistentes: [], externos: [{ nombre: "E", empresa: "" }] }, HOY)).toBeNull();
  });

  it("guarda solo id y nombre aunque la ficha traiga sueldo o RUT, sin repetir", () => {
    const ficha = { id: "t1", nombre: " Uno ", rut: "1-9", sueldoBase: 1 };
    expect(limpiarCharla({ ...charla, asistentes: [ficha, ficha] }).asistentes).toEqual([{ id: "t1", nombre: "Uno" }]);
  });

  it("cuenta los que faltaron y no inventa si no se conoce la dotación", () => {
    expect(faltaronDeDotacion(charla)).toBe(2);
    expect(faltaronDeDotacion({ ...charla, dotacionTotal: null })).toBeNull();
  });

  it("arma el texto del parte en orden de hora", () => {
    const t = textoCharlasParaParte([{ ...charla, hora: "14:00", tema: "Orden" }, charla]);
    expect(t.charla).toBe(
      "08:00 Trabajo en altura (relator: Persona Uno, 10 min); 14:00 Orden (relator: Persona Uno, 10 min)",
    );
    expect(t.asistentes).toContain("1 de la dotación y 0 externos");
  });
});

describe("AST", () => {
  it("el borrador puede quedar a medias, el cierre no", () => {
    const medio = { ...ast, responsable: "", participantes: [], externos: [], pasos: [] };
    expect(validarAst(medio, false)).toBeNull();
    expect(validarAst(medio, true)).toMatch(/responsable/);
    expect(validarAst({ ...medio, responsable: "X" }, true)).toMatch(/participante/);
    expect(validarAst({ ...ast, pasos: [] }, true)).toMatch(/paso/);
    expect(validarAst({ ...ast, pasos: [{ ...ast.pasos[0], control: "" }] }, true)).toMatch(/control/);
    expect(validarAst(ast, true)).toBeNull();
  });

  it("trae el riesgo de la matriz IPER sin duplicarlo ni dejar la fila vacía", () => {
    const paso = pasoDesdeIper({ tarea: "Excavar", peligro: "Derrumbe", riesgo: "Atrapamiento", medidasControl: "Entibar" });
    expect(paso).toEqual({ paso: "Excavar", peligro: "Derrumbe · Atrapamiento", control: "Entibar" });
    const una = agregarPaso([{ paso: "", peligro: "", control: "" }], paso);
    expect(una).toEqual([paso]);
    expect(agregarPaso(una, paso)).toEqual([paso]);
  });

  it("copiar a otro día conserva los pasos pero no da por presentes a las personas", () => {
    const copia = copiarAst({ ...ast, estado: "cerrado" } as DatosAst, "2026-12-30");
    expect(copia).toEqual({ ...ast, fecha: "2026-12-30", participantes: [], externos: [] });
    expect(copia.pasos[0]).not.toBe(ast.pasos[0]);
  });
});

describe("personasSinRut", () => {
  it("nunca guarda un RUT como id: lo leería toda la obra", () => {
    const lista = [{ id: "12345678-5", nombre: "Ana Soto" }, { id: "9876543-3", nombre: "Ana Soto" }, { id: "abC9", nombre: "Luis" }];
    const limpia = personasSinRut(lista);
    expect(JSON.stringify(limpia)).not.toMatch(/12345678|9876543/);
    expect(limpia.map((x) => x.nombre)).toEqual(["Ana Soto", "Ana Soto (2)", "Luis"]);
    expect(new Set(limpia.map((x) => x.id)).size).toBe(3);
    // Guardar vuelve a limpiar y no pierde a nadie.
    expect(personasSinRut(limpia)).toEqual(limpia);
  });
});

describe("resumenPrevencion", () => {
  it("dice si hubo charla hoy y cuántos AST siguen abiertos", () => {
    expect(resumenPrevencion([{ fecha: HOY }], [{ estado: "borrador" }, { estado: "cerrado" }], HOY)).toEqual({
      charlaHoy: true,
      astAbiertos: 1,
    });
    expect(resumenPrevencion([{ fecha: "2026-12-28" }], [], HOY)).toEqual({ charlaHoy: false, astAbiertos: 0 });
  });
});
