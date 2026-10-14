/**
 * Dominio puro del Asistente 02 «Secretario de reuniones».
 * Sin Firebase ni red: lo usan servidor y cliente. `docx.ts` (jszip) y las
 * entradas zod se importan por su ruta directa; aquí va lo común.
 */
export * from "./tipos";
export * from "./fechas";
export * from "./ppc";
export * from "./compromisos";
export * from "./plazos";
export * from "./agenda";
export * from "./transcripcion";
export * from "./acta";
export * from "./correo";
