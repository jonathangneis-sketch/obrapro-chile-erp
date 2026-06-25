import { PuntoTopografico, MovimientoTierras } from '../domain/topografia/types';

export class TopografiaEngine {
  /**
   * Calcula el área de un polígono cerrado 2D (Norte, Este) usando la fórmula de Gauss (Shoelace).
   */
  static calcularAreaSuperficie(puntos: PuntoTopografico[]): number {
    if (puntos.length < 3) return 0;

    let area = 0;
    const n = puntos.length;

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += (puntos[i].este * puntos[j].norte) - (puntos[j].este * puntos[i].norte);
    }

    return Math.abs(area) / 2;
  }

  /**
   * Calcula el perímetro 2D del polígono.
   */
  static calcularPerimetro(puntos: PuntoTopografico[]): number {
    if (puntos.length < 2) return 0;

    let perimetro = 0;
    const n = puntos.length;

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dx = puntos[j].este - puntos[i].este;
      const dy = puntos[j].norte - puntos[i].norte;
      perimetro += Math.sqrt(dx * dx + dy * dy);
    }

    return perimetro;
  }

  /**
   * Simulación simplificada de movimiento de tierras comparando terreno natural con una cota rasante.
   */
  static simularMovimientoTierras(puntos: PuntoTopografico[], areaM2: number, cotaRasante: number, esponjamientoPct = 20): MovimientoTierras {
    if (puntos.length === 0 || areaM2 <= 0) {
      return {
        volumenCorteM3: 0,
        volumenTerraplenM3: 0,
        volumenNetoM3: 0,
        esponjamientoPct,
        volumenTransportarM3: 0,
      };
    }

    // Calculamos cota promedio del terreno natural (simplificación volumétrica)
    const sumaCotas = puntos.reduce((sum, p) => sum + p.cota, 0);
    const cotaPromedio = sumaCotas / puntos.length;

    const diferencia = cotaPromedio - cotaRasante;
    
    let volumenCorteM3 = 0;
    let volumenTerraplenM3 = 0;

    if (diferencia > 0) {
      // Terreno más alto que rasante -> Corte
      volumenCorteM3 = areaM2 * diferencia;
    } else if (diferencia < 0) {
      // Terreno más bajo que rasante -> Terraplén
      volumenTerraplenM3 = areaM2 * Math.abs(diferencia);
    }

    const volumenNetoM3 = volumenCorteM3 - volumenTerraplenM3;
    
    // Volumen a botadero (solo aplica si hay más corte que terraplén)
    const volumenTransportarM3 = volumenNetoM3 > 0 
      ? volumenNetoM3 * (1 + (esponjamientoPct / 100)) 
      : 0;

    return {
      volumenCorteM3: Math.round(volumenCorteM3 * 100) / 100,
      volumenTerraplenM3: Math.round(volumenTerraplenM3 * 100) / 100,
      volumenNetoM3: Math.round(volumenNetoM3 * 100) / 100,
      esponjamientoPct,
      volumenTransportarM3: Math.round(volumenTransportarM3 * 100) / 100,
    };
  }
}
