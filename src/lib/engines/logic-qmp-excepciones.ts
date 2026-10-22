/**
 * LOGIC QMP EXCEPCIONES — Caudal Máximo Probable de redes de agua potable.
 *
 * Reglas (RIDAA DS 50 Art. 52 b y excepciones NCh 2485):
 *   1 artefacto   → QMP = QI del artefacto
 *   2 artefactos  → QMP = QI₁ + QI₂
 *   ≥3 artefactos → QMP = 1,7391 · (ΣQI)^0,6891, acotado entre la suma de los
 *                   dos mayores QI (resguardo) y ΣQI (máximo de diseño)
 *
 * Antes, con 3 o más artefactos, devolvía "la suma de los 2 mayores QI", una
 * regla que no está en el reglamento, y la tabla de QI no coincidía con el
 * Anexo 3 (inodoro 6 en vez de 10 L/min, lavamanos 3 en vez de 8...).
 */
import { gastoInstalado, qmpFormula } from "@/lib/sanitario/ridaa";

/** Caudales individuales QI por tipo de artefacto — RIDAA Anexo 3 (L/min agua fría) */
export const QI_ARTEFACTOS: Record<string, number> = {
  wc: 10, // Inodoro corriente
  lavamanos: 8, // Lavatorio
  ducha: 10, // Baño lluvia
  tina: 15, // Baño tina
  lavaplatos: 12,
  lavadero: 15,
  lavadora: 15, // se trata como lavadero
  lavamanos_publico: 8,
  urinario: 6,
  bidet: 6,
  lavacopas: 12,
  bebedero: 5,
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
      const qi = art.qi ?? gastoInstalado(art.id, "fria") ?? QI_ARTEFACTOS[art.id] ?? 8.0;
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
      // Regla 3: fórmula del Art. 52 b.b, acotada por abajo por los 2 mayores QI
      // y por arriba por el gasto instalado (Art. 52 b.d)
      const sumQI = instancias.reduce((a, b) => a + b.qi, 0);
      const piso = ordenadas[0].qi + ordenadas[1].qi;
      qmpLmin = Math.min(sumQI, Math.max(qmpFormula(sumQI), piso));
      regla = "3_o_mas_artefactos";
      descripcion =
        `RIDAA Art.52 b.b — ≥3 artefactos (${total}): QMP = 1,7391·(ΣQI=${sumQI.toFixed(1)})^0,6891` +
        ` = ${qmpFormula(sumQI).toFixed(1)} L/min (mín. ${piso.toFixed(1)}, máx. ΣQI)`;
      // La fórmula considera todos los artefactos instalados
      detalle.forEach((d) => {
        d.incluido = true;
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
    return gastoInstalado(artefactoId, "fria") ?? QI_ARTEFACTOS[artefactoId] ?? 8.0;
  }

  /** Indica si aplica la excepción (1 o 2 artefactos, no fórmula cinética) */
  static aplicaExcepcion(totalArtefactos: number): boolean {
    return totalArtefactos <= 2;
  }
}
