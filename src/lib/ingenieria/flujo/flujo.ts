/**
 * Flujo guiado de una especialidad de ingeniería: lógica pura (sin React).
 *
 * Todas las especialidades siguen el mismo patrón de pasos
 * (Tipo → Datos → captura → Cálculo → Revisión → Documentos). Aquí viven las
 * reglas para saber qué paso está completo, cuántos pendientes hay y a dónde
 * llevar al usuario cuando hace clic en un pendiente.
 */

export type EstadoPaso =
  | "pendiente"
  | "completo"
  | "con-problemas"
  | "opcional"
  /**
   * El usuario ya visitó el paso, pero un paso requerido anterior sigue
   * pendiente. Evita el mensaje engañoso "Completo" en un paso que aún no se
   * puede considerar cerrado.
   */
  | "bloqueado";

export interface DefinicionPaso {
  id: string;
  titulo: string;
  /** Una línea: qué se resuelve en el paso. */
  descripcion?: string;
  /** Un paso opcional no cuenta como pendiente. */
  opcional?: boolean;
}

export interface Pendiente {
  /** Texto corto y accionable, p. ej. «Falta la comuna». */
  texto: string;
  /** Paso donde se resuelve; el clic en el pendiente lleva allí. */
  pasoId: string;
  /** `problema` = hay un dato que no cumple; `falta` = falta un dato. */
  tipo?: "falta" | "problema";
}

export interface EstadoFlujo {
  /** Versión del formato guardado, para migraciones. */
  version: 1;
  pasoActual: string;
  /** Pasos que el usuario ya recorrió; sirve para marcar «completo» solo lo visitado. */
  visitados: string[];
  /** Plantilla elegida en el paso Tipo (clave libre de cada especialidad). */
  plantilla: string | null;
  /** El usuario cerró la tarjeta de primera vez. */
  introCerrada: boolean;
}

export function estadoFlujoInicial(
  pasos: readonly DefinicionPaso[],
): EstadoFlujo {
  return {
    version: 1,
    pasoActual: pasos[0]?.id ?? "",
    visitados: [],
    plantilla: null,
    introCerrada: false,
  };
}

/** Valida lo leído de almacenamiento: nunca confía en que el formato sea el esperado. */
export function normalizarEstadoFlujo(
  raw: unknown,
  pasos: readonly DefinicionPaso[],
): EstadoFlujo {
  const base = estadoFlujoInicial(pasos);
  if (typeof raw !== "object" || raw === null) return base;
  const r = raw as Record<string, unknown>;
  const ids = new Set(pasos.map((p) => p.id));
  const pasoActual =
    typeof r.pasoActual === "string" && ids.has(r.pasoActual)
      ? r.pasoActual
      : base.pasoActual;
  const visitados = Array.isArray(r.visitados)
    ? [
        ...new Set(
          r.visitados.filter(
            (v): v is string => typeof v === "string" && ids.has(v),
          ),
        ),
      ]
    : [];
  return {
    version: 1,
    pasoActual,
    visitados,
    plantilla: typeof r.plantilla === "string" ? r.plantilla : null,
    introCerrada: r.introCerrada === true,
  };
}

/**
 * Calcula el estado de cada paso a partir de los pendientes y los pasos
 * visitados.
 *
 * Un paso visitado y sin pendientes propios solo se marca `completo` si todos
 * los pasos requeridos anteriores también están cerrados. Si falta un paso
 * anterior, queda `bloqueado`: el usuario puede visitarlo y escribir, pero la
 * UI no debe venderlo como terminado. Los pasos opcionales no bloquean a los
 * siguientes.
 */
export function estadoDePasos(
  pasos: readonly DefinicionPaso[],
  pendientes: readonly Pendiente[],
  visitados: readonly string[],
): Record<string, EstadoPaso> {
  const resultado: Record<string, EstadoPaso> = {};

  for (let i = 0; i < pasos.length; i++) {
    const paso = pasos[i];
    const suyos = pendientes.filter((p) => p.pasoId === paso.id);

    if (suyos.some((p) => p.tipo === "problema")) {
      resultado[paso.id] = "con-problemas";
      continue;
    }
    if (suyos.length > 0) {
      resultado[paso.id] = "pendiente";
      continue;
    }
    if (paso.opcional && !visitados.includes(paso.id)) {
      resultado[paso.id] = "opcional";
      continue;
    }
    if (!visitados.includes(paso.id)) {
      resultado[paso.id] = "pendiente";
      continue;
    }

    const requisitoAbierto = pasos.slice(0, i).some((anterior) => {
      if (anterior.opcional) return false;
      const estado = resultado[anterior.id];
      return (
        estado === "pendiente" ||
        estado === "con-problemas" ||
        estado === "bloqueado"
      );
    });

    resultado[paso.id] = requisitoAbierto ? "bloqueado" : "completo";
  }

  return resultado;
}

export function indicePaso(
  pasos: readonly DefinicionPaso[],
  id: string,
): number {
  return pasos.findIndex((p) => p.id === id);
}

export function pasoAnterior(
  pasos: readonly DefinicionPaso[],
  id: string,
): string | null {
  const i = indicePaso(pasos, id);
  return i > 0 ? pasos[i - 1].id : null;
}

export function pasoSiguiente(
  pasos: readonly DefinicionPaso[],
  id: string,
): string | null {
  const i = indicePaso(pasos, id);
  return i >= 0 && i < pasos.length - 1 ? pasos[i + 1].id : null;
}

/** Estado global de la especialidad, para el índice de ingeniería. */
export type EstadoEspecialidad =
  "sin-iniciar" | "en-progreso" | "listo-para-revision" | "emitido";

export function estadoEspecialidad(opciones: {
  visitados: readonly string[];
  pendientes: readonly Pendiente[];
  emitido?: boolean;
}): EstadoEspecialidad {
  if (opciones.emitido) return "emitido";
  if (opciones.visitados.length === 0) return "sin-iniciar";
  return opciones.pendientes.length === 0
    ? "listo-para-revision"
    : "en-progreso";
}

export const ETIQUETA_ESTADO_ESPECIALIDAD: Record<EstadoEspecialidad, string> =
  {
    "sin-iniciar": "Sin iniciar",
    "en-progreso": "En progreso",
    "listo-para-revision": "Listo para revisión",
    emitido: "Emitido",
  };

/** Marca un paso como visitado sin duplicar. */
export function marcarVisitado(estado: EstadoFlujo, id: string): EstadoFlujo {
  return estado.visitados.includes(id)
    ? estado
    : { ...estado, visitados: [...estado.visitados, id] };
}
