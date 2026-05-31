import { ThermalEngine, ThermalComplex, ZonaClimatica } from "@/lib/engines/thermal";
import { BOMSerializer } from "@/lib/services/bom/serializers";

export const ThermalAdapter = {
  
  executeAndGetBOM(complexes: ThermalComplex[], thermalZone: ZonaClimatica) {
    const result = ThermalEngine.auditProject(complexes, thermalZone);
    const bomItems = complexes.flatMap(c => 
      c.layers
        .filter(l => l.conductivityLambda < 0.1) // Solamente aislantes
        .map(l => ({
          code: l.id + "_insulation",
          description: `Aislante Térmico: ${l.name} (e=${l.thicknessMeters}m)`,
          category: "Aislación Térmica",
          quantity: 1, 
          unit: "m²"
        }))
    );
    return {
      result,
      bomJson: BOMSerializer.toJSON(bomItems)
    };
  }
};
