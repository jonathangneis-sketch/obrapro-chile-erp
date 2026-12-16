import { describe, expect, it } from "vitest";
import {
  MODELOS_CLAUDE,
  NIVEL_POR_TAREA,
  modeloClaudeParaTarea,
  modeloParaNivel,
} from "../modelosClaude";

describe("modeloClaudeParaTarea", () => {
  it("usa el nivel por defecto de la tarea cuando no hay variable", () => {
    expect(modeloClaudeParaTarea("copiloto-herramientas", {})).toBe(
      MODELOS_CLAUDE[NIVEL_POR_TAREA["copiloto-herramientas"]],
    );
  });

  it("ANTHROPIC_MODEL fuerza un modelo exacto (para volver atrás sin cambiar código)", () => {
    expect(
      modeloClaudeParaTarea("copiloto-herramientas", {
        ANTHROPIC_MODEL: "  claude-sonnet-5-5  ",
      }),
    ).toBe("claude-sonnet-5-5");
  });

  it("una variable vacía o en blanco se ignora", () => {
    expect(
      modeloClaudeParaTarea("copiloto-herramientas", { ANTHROPIC_MODEL: "   " }),
    ).toBe(MODELOS_CLAUDE.haiku);
  });

  it("todos los identificadores son de la familia vigente 5.x y ninguno es un alias con fecha vieja", () => {
    for (const id of Object.values(MODELOS_CLAUDE)) {
      expect(id).toMatch(/^claude-(haiku|sonnet|opus|fable)-\d+-\d+$/);
      expect(id).not.toMatch(/4-5-2025/);
    }
  });

  it("Fable nunca se usa sin habilitación explícita del dueño", () => {
    // Hoy ninguna tarea del producto usa Fable (nivel más caro).
    expect(Object.values(NIVEL_POR_TAREA)).not.toContain("fable");
  });

  it("pedir Fable sin habilitación cae a Opus; con ANTHROPIC_PERMITIR_FABLE=1 sí usa Fable", () => {
    expect(modeloParaNivel("fable", {})).toBe(MODELOS_CLAUDE.opus);
    expect(modeloParaNivel("fable", { ANTHROPIC_PERMITIR_FABLE: "0" })).toBe(MODELOS_CLAUDE.opus);
    expect(modeloParaNivel("fable", { ANTHROPIC_PERMITIR_FABLE: "1" })).toBe(MODELOS_CLAUDE.fable);
  });

  it("los demás niveles no dependen de la habilitación de Fable", () => {
    expect(modeloParaNivel("haiku", {})).toBe(MODELOS_CLAUDE.haiku);
    expect(modeloParaNivel("sonnet", {})).toBe(MODELOS_CLAUDE.sonnet);
    expect(modeloParaNivel("opus", {})).toBe(MODELOS_CLAUDE.opus);
  });
});
