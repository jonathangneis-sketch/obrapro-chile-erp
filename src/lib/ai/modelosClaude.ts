/**
 * Registro central de modelos de Claude que usa el producto (servidor).
 *
 * Una sola fuente de verdad: ninguna ruta debe escribir un identificador de
 * modelo a mano. Reglas completas en `docs/equipo/POLITICA-MODELOS-IA.md`.
 *
 * - Cada tarea de IA del producto declara su nivel (haiku/sonnet/opus/fable).
 * - `ANTHROPIC_MODEL` (variable de entorno) puede forzar un modelo exacto sin
 *   tocar el código, por ejemplo para volver atrás si hay un problema.
 * - Fable es el nivel más caro: solo se usa si el dueño lo habilita con
 *   `ANTHROPIC_PERMITIR_FABLE=1`; si no, se cae a Opus.
 *
 * Los identificadores y fechas de retiro se verifican cada trimestre contra
 * https://docs.claude.com/en/docs/about-claude/models/overview
 */

export type NivelClaude = "haiku" | "sonnet" | "opus" | "fable";

/** Identificadores vigentes (verificados el 2026-12-16). */
export const MODELOS_CLAUDE: Readonly<Record<NivelClaude, string>> = {
  haiku: "claude-haiku-5-5",
  sonnet: "claude-sonnet-5-5",
  opus: "claude-opus-5-5",
  fable: "claude-fable-5-2",
};

/**
 * Tareas de IA del producto que usan Claude y su nivel por defecto.
 * Agregar una tarea nueva = agregar una línea aquí y una fila en la política.
 */
export const NIVEL_POR_TAREA = {
  /** Copiloto de herramientas: respuesta en vivo (streaming), mucho volumen. */
  "copiloto-herramientas": "haiku",
} as const satisfies Record<string, NivelClaude>;

export type TareaIA = keyof typeof NIVEL_POR_TAREA;

type EnvLike = Readonly<Record<string, string | undefined>>;

/**
 * Identificador para un nivel. Fable cae a Opus salvo habilitación del dueño.
 */
export function modeloParaNivel(
  nivel: NivelClaude,
  env: EnvLike = process.env,
): string {
  if (nivel === "fable" && env.ANTHROPIC_PERMITIR_FABLE !== "1") {
    return MODELOS_CLAUDE.opus;
  }
  return MODELOS_CLAUDE[nivel];
}

/**
 * Devuelve el identificador de modelo para una tarea.
 * Prioridad: `ANTHROPIC_MODEL` → nivel por defecto de la tarea.
 */
export function modeloClaudeParaTarea(
  tarea: TareaIA,
  env: EnvLike = process.env,
): string {
  const forzado = env.ANTHROPIC_MODEL?.trim();
  if (forzado) return forzado;
  return modeloParaNivel(NIVEL_POR_TAREA[tarea], env);
}
