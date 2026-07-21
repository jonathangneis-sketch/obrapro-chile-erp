/**
 * LOGIC QMP EXCEPCIONES — NCh2485 Art.5.2.1
 * Reglas especiales de Caudal Máximo Probable para redes con pocos artefactos.
 * Se aplica ANTES de la fórmula cinética general (Hunter adaptada).
 *
 * Reglas:
 *   1 artefacto  → QMP = QI del artefacto
 *   2 artefactos → QMP = QI₁ + QI₂
 *   ≥3 artefactos → QMP = suma de los 2 mayores QI individuales
 */

/** Caudales individuales QI por tipo de artefacto — NCh2485 Tabla 3 (L/min) */
export const QI_ARTEFACTOS: Record<string, number> = {
  wc: 6.0, // Inodoro de cisterna
  lavamanos: 3.0, // Lavamanos / Lave manos
  ducha: 6.0, // Ducha individual
  tina: 9.0, // Bañera / Tina
  lavaplatos: 6.0, // Lavaplatos doméstico
  lavadero: 6.0, // Lavadero / Pila de lavar
  lavadora: 6.0, // Lavadora doméstica
  // Aliases habituales
  lavamanos_publico: 4.5,
  urinario: 3.0,
  bebedero: 1.5,
};

export interface ArtefactoInput {
  id: string; // debe matchear key de QI_ARTEFACTOS
  cantidad: number; // cantidad de ese artefacto
  qi?: number; // QI manual si el id no está en la tabla
}

export type ReglaNch2485 =
  | "1_artefacto"
  | "2_artefactos"
  | "3_o_mas_artefactos";

export interface ResultadoQMPExcepcion {
  qmpLmin: number; // QMP resultante (L/min)
  qmpLs: number; // QMP en L/s
  reglaAplicada: ReglaNch2485;
  descripcionRegla: string;
  totalArtefactos: number; // conteo total de instancias de artefactos
  detalle: { id: string; qi: number; incluido: boolean }[];
}

export class LogicQMPExcepciones {
  /**
   * Calcula el QMP según las excepciones NCh2485 Art.5.2.1
   * @param artefactos Lista de artefactos con su tipo y cantidad
   * @returns Resultado con QMP y regla aplicada
   */
  static calcularQMP(artefactos: ArtefactoInput[]): ResultadoQMPExcepcion {
    // Expandir artefactos por cantidad, asignar QI
    const instancias: { id: string; qi: number }[] = [];
    for (const art of artefactos) {
      const qi = art.qi ?? QI_ARTEFACTOS[art.id] ?? 3.0;
      for (let i = 0; i < Math.max(1, art.cantidad); i++) {
        instancias.push({ id: art.id, qi });
      }
    }

    const total = instancias.length;

    if (total === 0) {
      return {
        qmpLmin: 0,
        qmpLs: 0,
        reglaAplicada: "1_artefacto",
        descripcionRegla: "Sin artefactos — QMP = 0",
        totalArtefactos: 0,
        detalle: [],
      };
    }

    // Ordenar por QI descendente
    const ordenadas = [...instancias].sort((a, b) => b.qi - a.qi);

    let qmpLmin: number;
    let regla: ReglaNch2485;
    let descripcion: string;
    const detalle = instancias.map((inst) => ({
      id: inst.id,
      qi: inst.qi,
      incluido: false,
    }));

    if (total === 1) {
      // Regla 1: QMP = QI del único artefacto
      qmpLmin = ordenadas[0].qi;
      regla = "1_artefacto";
      descripcion = "NCh2485 Art.5.2.1 — 1 artefacto: QMP = QI del artefacto";
      detalle.forEach((d) => {
        d.incluido = true;
      });
    } else if (total === 2) {
      // Regla 2: QMP = QI₁ + QI₂
      qmpLmin = ordenadas[0].qi + ordenadas[1].qi;
      regla = "2_artefactos";
      descripcion = "NCh2485 Art.5.2.1 — 2 artefactos: QMP = QI₁ + QI₂";
      detalle.forEach((d) => {
        d.incluido = true;
      });
    } else {
      // Regla 3: QMP = suma de los 2 mayores QI individuales
      qmpLmin = ordenadas[0].qi + ordenadas[1].qi;
      regla = "3_o_mas_artefactos";
      descripcion =
        `NCh2485 Art.5.2.1 — ≥3 artefactos (${total} total): QMP = suma 2 mayores QI` +
        ` (${ordenadas[0].qi.toFixed(1)} + ${ordenadas[1].qi.toFixed(1)} L/min)`;
      // Marcar los 2 incluidos (primeros en lista ordenada)
      const incluirIds = new Set<number>();
      ordenadas.slice(0, 2).forEach((inst, idx) => {
        const globalIdx = instancias.findIndex(
          (original, i) =>
            original.id === inst.id &&
            original.qi === inst.qi &&
            !incluirIds.has(i),
        );
        if (globalIdx >= 0) {
          incluirIds.add(globalIdx);
          detalle[globalIdx].incluido = true;
        }
      });
    }

    return {
      qmpLmin: Math.round(qmpLmin * 100) / 100,
      qmpLs: Math.round((qmpLmin / 60) * 10000) / 10000,
      reglaAplicada: regla,
      descripcionRegla: descripcion,
      totalArtefactos: total,
      detalle,
    };
  }

  /** Retorna el QI de un artefacto por su ID */
  static getQI(artefactoId: string): number {
    return QI_ARTEFACTOS[artefactoId] ?? 3.0;
  }

  /** Indica si aplica la excepción (1 o 2 artefactos, no fórmula cinética) */
  static aplicaExcepcion(totalArtefactos: number): boolean {
    return totalArtefactos <= 2;
  }
}
