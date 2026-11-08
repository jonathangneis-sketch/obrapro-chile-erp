import { APUDetallado } from "./apuEngine";

export interface AuditResult {
  score: number;
  warnings: string[];
  tips: string[];
}

export class APUAuditorService {
  /**
   * Revisa la coherencia del APU con reglas HEURÍSTICAS de buena práctica
   * (umbrales orientativos de ObraPro). No citan ni reemplazan normativa:
   * la exigencia real está en las especificaciones técnicas del proyecto.
   */
  public static audit(apu: APUDetallado): AuditResult {
    const warnings: string[] = [];
    const tips: string[] = [];
    let score = 100;

    // 1. Validar Mano de Obra
    if (apu.manoObra.length === 0) {
      warnings.push("La partida no tiene Mano de Obra. Si es instalación, esto es un error grave.");
      score -= 20;
    } else {
      const rendimientos = apu.manoObra.map(m => m.rendimientoHD || 0);
      const minRend = Math.min(...rendimientos);
      const maxRend = Math.max(...rendimientos);
      
      if (maxRend > 5) {
        warnings.push("Existe un rendimiento HD inusualmente alto (> 5 HD por unidad). Revisa la unidad de medida.");
        score -= 10;
      }
      if (minRend < 0.001 && minRend > 0) {
        warnings.push("Existe un rendimiento HD excesivamente bajo (< 0.001 HD). Puede haber un error de ceros.");
        score -= 5;
      }
    }

    // 2. Validar Materiales y Equipos
    if (apu.materiales.length === 0 && (!apu.subcontratos || apu.subcontratos.length === 0)) {
      tips.push("Partida sin materiales. Si es una partida de obra gruesa (hormigón, moldaje), agrega los insumos base.");
    }
    
    // 3. Proporcionalidad Costo
    const costoMO = apu.costoManoObra || 0;
    const costoMat = apu.costoMateriales || 0;
    const costoTotal = apu.precioUnitario || 0;

    if (costoTotal > 0) {
      if (costoMO / costoTotal > 0.8) {
        tips.push("El costo de la partida es >80% Mano de Obra. Es intensiva en labor (ej: excavación manual, afinado). Verifica si puedes mecanizarla.");
      }
      if (costoMat / costoTotal > 0.85) {
        tips.push("Partida altamente dependiente del precio de materiales (>85%). Se recomienda cotizar al menos 3 proveedores.");
      }
    }

    // 4. Keyword analysis (Ejemplo Hormigón)
    const desc = apu.descripcion.toLowerCase();
    if (desc.includes("hormigón") || desc.includes("hormigon")) {
      const tieneVibrador = apu.herramientas.some(h => h.descripcion.toLowerCase().includes("vibrador"));
      if (!tieneVibrador) {
        warnings.push("Partida de hormigón sin 'Vibrador' en Equipos. El hormigón estructural normalmente se compacta por vibrado: verifica lo que exige la especificación técnica del proyecto.");
        score -= 15;
      }
      const tienePerdida = apu.materiales.some(m => (m.consumo || 1) > 1.02);
      if (!tienePerdida) {
        tips.push("El consumo de hormigón suele tener 3-5% de pérdida por derrames y bombas. Te sugerimos subir el consumo a 1.05 m3/m3.");
      }
    }
    
    if (desc.includes("excavación") || desc.includes("excavacion")) {
      const contemplaRetiro = [...apu.materiales, ...apu.herramientas, ...(apu.subcontratos ?? [])].some((r) =>
        /esponj|retiro|transporte|botadero|camión|camion/i.test(r.descripcion),
      );
      if (!contemplaRetiro) {
        tips.push("Excavación sin retiro ni transporte de material: considera el esponjamiento y el costo de botadero si el material sale de la obra.");
      }
    }

    return {
      score: Math.max(0, score),
      warnings,
      tips
    };
  }
}
