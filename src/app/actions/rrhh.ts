"use server";

/**
 * ⛔ SERVER ACTIONS RETIRADAS (sep-2026) — no reconectar sin reescribir.
 *
 * Las tres funciones de este archivo eran simulaciones que respondían éxito
 * sin hacer nada, y quedaron inalcanzables cuando se eliminó su única pantalla
 * (`/dashboard/rrhh/directorio`). Se dejan como stubs que lanzan excepción, en
 * vez de borrarlas, porque el riesgo real no era que se ejecutaran hoy sino
 * que alguien las reconectara mañana creyendo que funcionaban:
 *
 *   · `crearTrabajador` validaba el RUT y el plan de Isapre —eso sí era real—
 *     y después hacía `console.log("Insertando en Supabase...", data)` y
 *     devolvía "Trabajador registrado exitosamente. Contrato generado". No
 *     escribía en ninguna base. De paso, hablaba de Supabase: este proyecto
 *     usa Firebase.
 *
 *   · `importarNominaPrevired` parseaba el archivo de verdad con
 *     `PreviredParser` y luego recorría los registros con el upsert comentado
 *     (`// await db.rrhh_empleados.upsert(...)`), incrementando un contador.
 *     Respondía "Nómina importada: N trabajadores dados de alta" con N
 *     trabajadores que no existían.
 *
 *   · `simularLiquidacion` recibía un `empleadoId`, lo ignoraba, y calculaba
 *     sobre un trabajador ficticio fijo ("Carlos Soto", sueldo base 900.000,
 *     250.000 en tratos, 12 horas extras). Alimentaba el "Simulador de
 *     Liquidación" dentro de la ficha de CUALQUIER trabajador: el rótulo decía
 *     simulador, pero los números eran de otra persona.
 *
 * ── Dónde vive lo real ──────────────────────────────────────────────────────
 *   · Alta de trabajadores → `RRHHDocumentosRepository.crearTrabajador()`,
 *     que es lo que ya usan el wizard de onboarding y el formulario de ficha.
 *   · Liquidaciones        → `src/lib/domain/hr/liquidacionEngine.ts`
 *     (`calcularLiquidacionCompleta`), el motor real y testeado.
 *   · Importación Previred → falta implementarla de verdad. El parser
 *     (`PreviredParser`) sirve y está probado; lo que nunca se escribió es la
 *     persistencia.
 *
 * Con esto `RemuneracionesEngine.ts` queda también sin ninguna vía de acceso,
 * tal como anticipa su propia nota de auditoría.
 */

const RETIRADO =
  "Esta acción fue retirada: simulaba el resultado sin escribir en la base de datos. " +
  "Usa RRHHDocumentosRepository para el alta de trabajadores y liquidacionEngine para las liquidaciones.";

/**
 * Forma de retorno que declaraban las funciones originales.
 *
 * Se conserva a propósito aunque en la práctica ninguna retorne: si se
 * declararan como `Promise<never>`, cualquier componente que todavía las
 * importe —como `ExpedienteDrawer.tsx`, que quedó huérfano cuando se eliminó
 * `/dashboard/rrhh/directorio`— dejaría de compilar. Preferimos que el árbol
 * siga compilando y que el fallo sea explícito en ejecución, no romper el
 * build de alguien por un módulo que ya nadie invoca.
 */
interface ResultadoRetirado {
  success: boolean;
  error?: string;
  message?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: any;
}

export async function crearTrabajador(_data: unknown): Promise<ResultadoRetirado> {
  void _data;
  throw new Error(RETIRADO);
}

export async function simularLiquidacion(_empleadoId: string): Promise<ResultadoRetirado> {
  void _empleadoId;
  throw new Error(RETIRADO);
}

export async function importarNominaPrevired(_fileContent: string): Promise<ResultadoRetirado> {
  void _fileContent;
  throw new Error(RETIRADO);
}
