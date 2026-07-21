import {
  PuntoTopografico,
  MovimientoTierras,
} from "../domain/topografia/types";

export class TopografiaEngine {
  /**
   * Calcula el área y perímetro de un polígono cerrado 2D (Norte, Este) usando la fórmula de Gauss (Shoelace).
   */
  static calcularPoligono(puntos: PuntoTopografico[]): {
    area: number;
    perimetro: number;
  } {
    if (!puntos || puntos.length < 3) {
      throw new Error(
        "Se requieren al menos 3 puntos para calcular un polígono.",
      );
    }

    let area = 0;
    let perimetro = 0;
    const n = puntos.length;

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      // Área (Shoelace)
      area +=
        puntos[i].este * puntos[j].norte - puntos[j].este * puntos[i].norte;

      // Perímetro
      const dx = puntos[j].este - puntos[i].este;
      const dy = puntos[j].norte - puntos[i].norte;
      perimetro += Math.sqrt(dx * dx + dy * dy);
    }

    return {
      area: Math.abs(area) / 2,
      perimetro,
    };
  }

  /**
   * Movimiento de tierras comparando terreno natural con una cota rasante.
   *
   * MÉTODO: promedio ponderado por punto (cada punto representa area/n del
   * polígono). Calcula corte y relleno POR PUNTO y luego suma — a diferencia
   * de una versión anterior que promediaba todas las cotas ANTES de comparar
   * contra la rasante, lo cual colapsaba cualquier terreno irregular a "solo
   * corte" o "solo relleno" y nunca podía mostrar ambos a la vez. Un terreno
   * real casi siempre tiene zonas altas y bajas simultáneas respecto de la
   * rasante — este método sí las captura.
   *
   * LIMITACIÓN HONESTA: sigue siendo una aproximación de orden cero (asume
   * que cada punto representa la misma fracción de área, area/n), no un
   * método de grilla ni triangulación (TIN/Delaunay) ponderada por área real
   * de influencia de cada punto. Para un cubicación de movimiento de tierras
   * definitiva (cobro real a un cliente) se requiere levantamiento con malla
   * regular o superficie TIN y software topográfico especializado — este
   * cálculo es solo un prediseño referencial.
   */
  static calcularMovimientoTierras(
    puntos: PuntoTopografico[],
    areaM2: number,
    cotaRasante: number,
    esponjamientoPct = 25,
  ): MovimientoTierras {
    if (puntos.length === 0 || areaM2 <= 0) {
      return {
        volumenCorteM3: 0,
        volumenTerraplenM3: 0,
        volumenNetoM3: 0,
        esponjamientoPct,
        volumenTransportarM3: 0,
      };
    }

    const areaPorPuntoM2 = areaM2 / puntos.length;
    let volumenCorteM3 = 0;
    let volumenTerraplenM3 = 0;

    for (const p of puntos) {
      const diferencia = p.cota - cotaRasante;
      if (diferencia > 0) {
        volumenCorteM3 += diferencia * areaPorPuntoM2;
      } else if (diferencia < 0) {
        volumenTerraplenM3 += Math.abs(diferencia) * areaPorPuntoM2;
      }
    }

    const volumenNetoM3 = volumenCorteM3 - volumenTerraplenM3;

    // Volumen a botadero (solo aplica si hay más corte que terraplén)
    const volumenTransportarM3 =
      volumenNetoM3 > 0 ? volumenNetoM3 * (1 + esponjamientoPct / 100) : 0;

    return {
      volumenCorteM3: Math.round(volumenCorteM3 * 100) / 100,
      volumenTerraplenM3: Math.round(volumenTerraplenM3 * 100) / 100,
      volumenNetoM3: Math.round(volumenNetoM3 * 100) / 100,
      esponjamientoPct,
      volumenTransportarM3: Math.round(volumenTransportarM3 * 100) / 100,
    };
  }
}
