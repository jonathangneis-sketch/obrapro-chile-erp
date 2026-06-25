import { BOMItemV1 } from "@/types/engineering";
import { TableroAuditResult } from "../engines/electric";
import { TramoAPResult, ArranqueResult } from "../engines/hydraulic";

export interface BOMMaterial {
  material: string;
  cantidad: number;
  unidad: string;
}

export class BOMService {
  /**
   * Sincroniza un listado de materiales (BOM V1) con el presupuesto del proyecto (Capítulo 3).
   * Persiste la integración en localStorage para interoperabilidad entre motores.
   */
  public static syncToBudget(projectId: string, bomItems: BOMItemV1[]): void {
    if (typeof window === "undefined" || !projectId) return;

    const projectKey = `project_data_${projectId}`;
    const projectRaw = localStorage.getItem(projectKey);
    
    if (projectRaw) {
      try {
        const projectData = JSON.parse(projectRaw);
        const presupuesto = projectData.presupuesto || [];
        
        bomItems.forEach(item => {
          // Buscamos si el material ya existe en el capítulo 3
          const existing = presupuesto.find((p: Record<string, unknown>) => p.descripcion === item.description && p.capituloId === "3");
          
          if (existing) {
            // Actualizamos la cantidad reemplazando la anterior (idealmente) o sumando.
            // Para ser seguros en iteraciones repetidas, si ya existe el mismo material exacto, asumimos que es el valor final.
            // Para simplicidad, vamos a asginar la cantidad directamente ya que el motor calcula el total de la especialidad.
            existing.cantidad = item.quantity;
          } else {
            const nextCode = `3.${Math.floor(Math.random() * 1000)}`;
            presupuesto.push({
              id: `bom_${Math.random().toString(36).substring(2, 9)}`,
              itemOndacId: item.code || "bom_imported",
              codigo: nextCode,
              descripcion: item.description,
              unidad: item.unit,
              cantidad: item.quantity,
              tipoInsumo: 3, // Material
              precioBase: 0, 
              capituloId: "3",
              capituloNombre: "3. Instalaciones"
            });
          }
        });
        
        projectData.presupuesto = presupuesto;
        localStorage.setItem(projectKey, JSON.stringify(projectData));
      } catch(e) {
        console.error("[BOMService] Error syncing to APU budget:", e);
      }
    }
  }

  /**
   * Genera un listado de materiales (BOM V1) a partir de los resultados de auditoría eléctrica.
   */
  public static extractFromElectrical(result: TableroAuditResult): BOMItemV1[] {
    const bom: BOMItemV1[] = [];
    const t = result.computedTablero;

    if (!t) return bom;

    // 1. Tablero
    bom.push({
      category: "Eléctrico",
      code: "TAB-01",
      unit: "UN",
      quantity: 1,
      description: `Tablero de Distribución ${t.tipoEmpalme} (In= ${t.disyuntorGeneralAmp}A)`
    });

    // 2. Disyuntor General
    bom.push({
      category: "Eléctrico",
      code: "DIS-GEN",
      unit: "UN",
      quantity: 1,
      description: `Disyuntor Termomagnético General Curva C ${t.phases}x${t.disyuntorGeneralAmp}A`
    });

    // 3. Diferenciales
    t.diferenciales?.forEach((dif, i) => {
      bom.push({
        category: "Eléctrico",
        code: `DIF-${String(i + 1).padStart(2, '0')}`,
        unit: "UN",
        quantity: 1,
        description: `Interruptor Diferencial ${dif.capacidadAmp}A / ${dif.sensibilidadMa}mA`
      });
    });

    // 4. Disyuntores de Circuitos
    const breakerCounts: Record<string, number> = {};
    t.circuits.forEach(c => {
      const bKey = `${c.phases}x${c.disyuntorAmp}A`;
      breakerCounts[bKey] = (breakerCounts[bKey] || 0) + 1;
    });

    Object.entries(breakerCounts).forEach(([bKey, qty]) => {
      bom.push({
        category: "Eléctrico",
        code: "DIS-CIR",
        unit: "UN",
        quantity: qty,
        description: `Disyuntor Termomagnético Curva C ${bKey}`
      });
    });

    // 5. Conductores (agrupando por sección y tipo)
    const wireLengths: Record<string, number> = {};
    t.circuits.forEach(c => {
      const wKey = `${c.sectionMm2}mm2 ${c.conductorTipo}`;
      const multiplicadorCables = c.numConductores + 1; 
      wireLengths[wKey] = (wireLengths[wKey] || 0) + (c.lengthMeters * multiplicadorCables);
    });

    Object.entries(wireLengths).forEach(([wKey, lengthM]) => {
      bom.push({
        category: "Eléctrico",
        code: "CABLE",
        unit: "M",
        quantity: Math.ceil(lengthM * 1.1), // 10% pérdida
        description: `Conductor Eléctrico ${wKey}`
      });
    });

    // 6. Canalizaciones (Ductos)
    const ductLengths: Record<string, number> = {};
    t.circuits.forEach(c => {
      const dKey = c.canalizacionId;
      ductLengths[dKey] = (ductLengths[dKey] || 0) + c.lengthMeters;
    });

    Object.entries(ductLengths).forEach(([dKey, lengthM]) => {
      bom.push({
        category: "Eléctrico",
        code: "DUCTO",
        unit: "M",
        quantity: Math.ceil(lengthM * 1.05), // 5% pérdida
        description: `Canalización ${dKey.replace('_', ' ').toUpperCase()}`
      });
    });

    // 7. Conductor de Protección (Tierra PE) — RIC N°18
    //    Se calcula la longitud total de conductor PE (verde/amarillo)
    //    siguiendo la misma ruta que los conductores activos.
    //    Sección mínima según RIC N°18: 4 mm² para circuitos ≤16A.
    const totalPELengthM = t.circuits.reduce((acc, c) => acc + c.lengthMeters, 0);
    if (totalPELengthM > 0) {
      // Determinar sección PE según la mayor sección de fase
      const maxPhaseSectionMm2 = Math.max(...t.circuits.map(c => c.sectionMm2));
      const peSectionMm2 = maxPhaseSectionMm2 <= 4 ? 4 : maxPhaseSectionMm2;

      bom.push({
        category: "Eléctrico",
        code: "CABLE-PE",
        unit: "M",
        quantity: Math.ceil(totalPELengthM * 1.1), // 10% pérdida
        description: `Cable Tierra TW ${peSectionMm2}mm² verde/amarillo (PE — RIC N°18)`
      });
    }

    return bom;
  }

  /**
   * Genera un listado de materiales a partir de la red hidráulica interior.
   */
  public static extractFromHydraulic(tramos: TramoAPResult[], arranque?: ArranqueResult): BOMItemV1[] {
    const bom: BOMItemV1[] = [];

    if (arranque) {
      bom.push({
        category: "Sanitario",
        code: "MED-01",
        unit: "UN",
        quantity: 1,
        description: `Medidor de Agua Potable ${arranque.nombreMedidor} (D= ${arranque.diametroMedidorMm}mm)`
      });
    }

    // Tuberías agrupadas por material y diámetro
    const tubeLengths: Record<string, number> = {};
    tramos.forEach(t => {
      const key = `${t.tramo.material} - ${t.tramo.diametroNominal}`;
      tubeLengths[key] = (tubeLengths[key] || 0) + t.tramo.longitudM;
    });

    Object.entries(tubeLengths).forEach(([key, lengthM]) => {
      bom.push({
        category: "Sanitario",
        code: "TUB",
        unit: "M",
        quantity: Math.ceil(lengthM * 1.05), // 5% pérdida
        description: `Tubería Agua Potable ${key}`
      });
    });

    // Fittings
    const fittingsCounts: Record<string, number> = {};
    tramos.forEach(t => {
      if (t.tramo.fittings) {
        Object.entries(t.tramo.fittings).forEach(([fittingKey, count]) => {
          if (typeof count === 'number' && count > 0) {
             const key = `${fittingKey} - ${t.tramo.diametroNominal} (${t.tramo.material})`;
             fittingsCounts[key] = (fittingsCounts[key] || 0) + count;
          }
        });
      }
    });

    Object.entries(fittingsCounts).forEach(([key, count]) => {
      bom.push({
        category: "Sanitario",
        code: "FIT",
        unit: "UN",
        quantity: count,
        description: `Pieza Especial AP: ${key}`
      });
    });

    return bom;
  }
}
