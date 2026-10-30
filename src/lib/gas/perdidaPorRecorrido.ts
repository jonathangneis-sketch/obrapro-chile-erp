/**
 * Pérdida de presión acumulada POR RECORRIDO en una red ramificada de gas.
 *
 * La pérdida que se controla es la del recorrido desde el punto de
 * abastecimiento hasta cada artefacto (nodo terminal), y la que decide es la
 * del recorrido más desfavorable. Sumar la ΔP de todos los tramos —incluidas
 * las ramas en paralelo— no corresponde a ningún recorrido real del gas: es
 * el error de la maqueta de referencia (y lo era del motor hasta 0.C, que
 * acumulaba en el orden de la tabla).
 *
 * La admisibilidad de esa pérdida (Tabla VIII del DS 66) no se decide aquí:
 * la tabla es imagen del Diario Oficial del 19-07-2007 y queda «verificar»
 * (ver `src/lib/gas/flujo.ts`).
 *
 * Función pura y determinista: sin I/O. La red debe ser un árbol con un solo
 * punto de abastecimiento; si no lo es, se devuelven errores y ningún
 * recorrido (el llamador decide el respaldo y lo declara).
 */

export interface TramoRecorridoEntrada {
  id: string;
  /** Nodo de inicio del tramo (aguas arriba). */
  desde: string;
  /** Nodo de término del tramo (aguas abajo). */
  hasta: string;
  /** Longitud física del tramo (m). Sólo informativa para el recorrido. */
  largoM: number;
  /** Pérdida de presión del tramo (Pa), ya calculada por el método elegido. */
  deltaPPa: number;
}

export interface RecorridoGas {
  /** Nodo terminal (artefacto o extremo de la red). */
  nodoTerminal: string;
  /** Nodos desde el punto de abastecimiento hasta el terminal. */
  nodos: string[];
  /** Tramos en orden aguas abajo. */
  tramoIds: string[];
  longitudM: number;
  deltaPPa: number;
}

export interface ResultadoPerdidaPorRecorrido {
  valido: boolean;
  /** Punto de abastecimiento (único nodo que no es «hasta» de ningún tramo). */
  nodoOrigen: string | null;
  /** ΔP acumulada desde el origen hasta el nodo «hasta» de cada tramo (Pa). */
  acumuladoPorTramoPa: Record<string, number>;
  /** Un recorrido por nodo terminal, en el orden en que aparecen en la tabla. */
  recorridos: RecorridoGas[];
  /** Recorrido de mayor ΔP (empate: el más largo; luego el primero). */
  critico: RecorridoGas | null;
  /** Suma de la ΔP de todos los tramos: sólo para mostrar la diferencia. */
  sumaTodosLosTramosPa: number;
  errores: string[];
}

const limpiar = (s: string) => String(s ?? "").trim();

function invalido(
  errores: string[],
  sumaTodosLosTramosPa: number,
): ResultadoPerdidaPorRecorrido {
  return {
    valido: false,
    nodoOrigen: null,
    acumuladoPorTramoPa: {},
    recorridos: [],
    critico: null,
    sumaTodosLosTramosPa,
    errores,
  };
}

/** Construye el árbol desde/hasta y acumula la ΔP por recorrido. */
export function perdidaPorRecorrido(
  tramos: readonly TramoRecorridoEntrada[],
): ResultadoPerdidaPorRecorrido {
  const errores: string[] = [];
  const sumaTodosLosTramosPa = tramos.reduce(
    (s, t) => s + (Number.isFinite(t.deltaPPa) ? t.deltaPPa : 0),
    0,
  );

  if (tramos.length === 0) return invalido(["Sin tramos."], 0);

  const ids = new Set<string>();
  const entrante = new Map<string, TramoRecorridoEntrada>();
  const salientes = new Map<string, TramoRecorridoEntrada[]>();
  const nodos: string[] = [];
  const verNodo = (n: string) => {
    if (!salientes.has(n)) {
      salientes.set(n, []);
      nodos.push(n);
    }
  };

  for (const t of tramos) {
    const desde = limpiar(t.desde);
    const hasta = limpiar(t.hasta);
    const nombre = `«${t.id}»`;
    if (ids.has(t.id)) errores.push(`Tramo ${nombre} repetido.`);
    ids.add(t.id);
    if (!desde || !hasta) {
      errores.push(`Tramo ${nombre} sin nodo «desde» o «hasta».`);
      continue;
    }
    if (desde === hasta) {
      errores.push(`Tramo ${nombre} empieza y termina en el nodo ${desde}.`);
      continue;
    }
    if (!Number.isFinite(t.deltaPPa) || t.deltaPPa < 0) {
      errores.push(`Tramo ${nombre} con pérdida de presión inválida.`);
    }
    if (!Number.isFinite(t.largoM) || t.largoM < 0) {
      errores.push(`Tramo ${nombre} con longitud inválida.`);
    }
    verNodo(desde);
    verNodo(hasta);
    const previo = entrante.get(hasta);
    if (previo) {
      errores.push(
        `El nodo ${hasta} recibe dos tramos («${previo.id}» y ${nombre}): la red no es ramificada (malla o tramo duplicado) y el cálculo por recorrido no aplica.`,
      );
    } else {
      entrante.set(hasta, { ...t, desde, hasta });
    }
    salientes.get(desde)!.push({ ...t, desde, hasta });
  }
  if (errores.length) return invalido(errores, sumaTodosLosTramosPa);

  const origenes = nodos.filter((n) => !entrante.has(n));
  if (origenes.length !== 1) {
    return invalido(
      [
        origenes.length === 0
          ? "La red no tiene punto de abastecimiento: los tramos forman un ciclo."
          : `La red tiene ${origenes.length} nodos sin tramo de llegada (${origenes.join(", ")}): debe haber un solo punto de abastecimiento y todos los tramos conectados a él.`,
      ],
      sumaTodosLosTramosPa,
    );
  }
  const nodoOrigen = origenes[0];

  // Recorrido en profundidad desde el origen, respetando el orden de la tabla.
  const acumuladoPorTramoPa: Record<string, number> = {};
  const recorridos: RecorridoGas[] = [];
  const visitados = new Set<string>([nodoOrigen]);
  const pila: {
    nodo: string;
    nodos: string[];
    tramoIds: string[];
    longitudM: number;
    deltaPPa: number;
  }[] = [
    {
      nodo: nodoOrigen,
      nodos: [nodoOrigen],
      tramoIds: [],
      longitudM: 0,
      deltaPPa: 0,
    },
  ];
  while (pila.length) {
    const p = pila.pop()!;
    const hijos = salientes.get(p.nodo) ?? [];
    if (hijos.length === 0) {
      recorridos.push({
        nodoTerminal: p.nodo,
        nodos: p.nodos,
        tramoIds: p.tramoIds,
        longitudM: p.longitudM,
        deltaPPa: p.deltaPPa,
      });
      continue;
    }
    for (let i = hijos.length - 1; i >= 0; i--) {
      const t = hijos[i];
      visitados.add(t.hasta);
      const deltaPPa = p.deltaPPa + t.deltaPPa;
      acumuladoPorTramoPa[t.id] = deltaPPa;
      pila.push({
        nodo: t.hasta,
        nodos: [...p.nodos, t.hasta],
        tramoIds: [...p.tramoIds, t.id],
        longitudM: p.longitudM + t.largoM,
        deltaPPa,
      });
    }
  }
  // Con un solo origen y un solo tramo de llegada por nodo, lo no alcanzado es un ciclo aparte.
  const sueltos = nodos.filter((n) => !visitados.has(n));
  if (sueltos.length) {
    return invalido(
      [
        `Los nodos ${sueltos.join(", ")} forman un ciclo sin conexión con el punto de abastecimiento ${nodoOrigen}.`,
      ],
      sumaTodosLosTramosPa,
    );
  }

  let critico: RecorridoGas | null = null;
  for (const r of recorridos) {
    if (
      !critico ||
      r.deltaPPa > critico.deltaPPa ||
      (r.deltaPPa === critico.deltaPPa && r.longitudM > critico.longitudM)
    ) {
      critico = r;
    }
  }

  return {
    valido: true,
    nodoOrigen,
    acumuladoPorTramoPa,
    recorridos,
    critico,
    sumaTodosLosTramosPa,
    errores: [],
  };
}
