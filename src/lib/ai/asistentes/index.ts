/**
 * Infraestructura compartida de los Asistentes de obra. Importa desde aquí:
 *   import { generarJSON, verificarCitas, … } from "@/lib/ai/asistentes";
 * Guía de uso: ./LEEME.md
 *
 * ⚠ Solo servidor (usa pdf-parse, firebase-admin y el SDK de Gemini). Los
 * componentes de cliente que necesiten solo tipos o constantes importan
 * directamente `@/lib/ai/asistentes/tipos` o `.../citas` (puros).
 */
export * from "./tipos";
export * from "./citas";
export * from "./documentos";
export * from "./recuperacion";
export * from "./seguridad";
export * from "./gemini";
export * from "./cuota";
export * from "./ruta";
