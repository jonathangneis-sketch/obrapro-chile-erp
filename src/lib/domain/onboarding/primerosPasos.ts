/**
 * OBRAPRO CHILE — Guía de primeros pasos de una empresa recién registrada.
 *
 * Función pura: recibe lo que ya existe en la cuenta y dice qué pasos del
 * arranque están hechos. Regla de fondo: un dato faltante, ilegible o negativo
 * NUNCA marca un paso como hecho. Es mejor mostrar un paso pendiente de más
 * que felicitar a alguien por algo que no hizo.
 */

export interface EstadoPrimerosPasos {
  /** Razón social y RUT de la empresa cargados. */
  perfilEmpresaCompleto: boolean;
  /** Hay un correo al que pueden llegar los avisos de RR.HH. */
  tieneCorreoRrhh: boolean;
  cantidadObras: number;
  /** Obras con al menos una partida de presupuesto cargada. */
  obrasConPresupuesto: number;
  cantidadTrabajadores: number;
  /** Miembros de la organización, contando a quien la creó. */
  cantidadMiembrosEquipo: number;
  /**
   * false si el plan de la empresa no incluye Capital Humano: ese paso no se
   * muestra (mandar a alguien a un módulo que no puede operar sería un callejón).
   * Cualquier otro valor se trata como "disponible".
   */
  rrhhDisponible?: boolean;
}

export type IdPrimerPaso =
  | "empresa"
  | "obra"
  | "presupuesto"
  | "trabajadores"
  | "equipo";

export interface PrimerPaso {
  id: IdPrimerPaso;
  titulo: string;
  descripcion: string;
  href: string;
  hecho: boolean;
  /** Paso que no se puede hacer todavía (ej. cargar presupuesto sin obra). */
  bloqueado: boolean;
}

export interface ResultadoPrimerosPasos {
  pasos: PrimerPaso[];
  completados: number;
  total: number;
  terminado: boolean;
}

/** Entero >= 0; cualquier otra cosa (undefined, NaN, negativo, texto) cuenta como 0. */
function cantidadSegura(valor: unknown): number {
  return typeof valor === "number" && Number.isFinite(valor) && valor > 0
    ? Math.floor(valor)
    : 0;
}

export function calcularPrimerosPasos(
  estado: Partial<EstadoPrimerosPasos> | null | undefined,
): ResultadoPrimerosPasos {
  const e = estado ?? {};
  const obras = cantidadSegura(e.cantidadObras);

  // Orden (30-dic-2026): primero lo que muestra el valor de ObraPro (obra con
  // presupuesto, donde aparece el control de costos), después lo que lo
  // multiplica (equipo y dotación) y al final el trámite de la ficha. Antes
  // la guía partía por los datos de la empresa y el «ajá» quedaba en el paso 3.
  const pasos: PrimerPaso[] = [
    {
      id: "obra",
      titulo: "Crea tu primera obra",
      descripcion: "Con la obra creada puedes cargar presupuesto, avance y costos.",
      href: "/dashboard/proyectos/nuevo",
      hecho: obras > 0,
      bloqueado: false,
    },
    {
      id: "presupuesto",
      titulo: "Carga el presupuesto de la obra",
      descripcion: "Entra a tu obra e importa o escribe las partidas del presupuesto.",
      href: "/dashboard/proyectos",
      hecho: cantidadSegura(e.obrasConPresupuesto) > 0,
      bloqueado: obras === 0,
    },
    {
      id: "equipo",
      titulo: "Invita a tu equipo",
      descripcion: "Suma a cada persona con su rol. Los usuarios internos dependen de tu plan; los invitados de solo lectura (mandante, ITO) no ocupan cupo.",
      href: "/dashboard/configuracion/equipo",
      hecho: cantidadSegura(e.cantidadMiembrosEquipo) > 1,
      bloqueado: false,
    },
    {
      id: "trabajadores",
      titulo: "Agrega a tus trabajadores",
      descripcion: "Registra la dotación para controlar asistencia, contratos y liquidaciones.",
      href: "/dashboard/rrhh",
      hecho: cantidadSegura(e.cantidadTrabajadores) > 0,
      bloqueado: false,
    },
    {
      id: "empresa",
      titulo: "Completa los datos de tu empresa",
      descripcion:
        "Razón social, RUT y correo de RR.HH. Sin ese correo, los avisos de vencimientos solo llegan a la campana.",
      href: "/dashboard/empresa/perfil",
      hecho: e.perfilEmpresaCompleto === true && e.tieneCorreoRrhh === true,
      bloqueado: false,
    },
  ];

  return resumirPasos(e.rrhhDisponible === false ? pasos.filter((p) => p.id !== "trabajadores") : pasos);
}

/**
 * El paso que conviene hacer ahora: el primero pendiente que se puede abrir.
 * `null` si no queda ninguno disponible (todo hecho o todo bloqueado).
 */
export function siguientePaso(pasos: readonly PrimerPaso[]): PrimerPaso | null {
  return pasos.find((p) => !p.hecho && !p.bloqueado) ?? null;
}

/** Cuenta avance sobre una lista de pasos (también sirve tras ocultar los que el rol no puede abrir). */
export function resumirPasos(pasos: PrimerPaso[]): ResultadoPrimerosPasos {
  const completados = pasos.filter((p) => p.hecho).length;
  const total = pasos.length;
  return { pasos, completados, total, terminado: total > 0 && completados === total };
}
