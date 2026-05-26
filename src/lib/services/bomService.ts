export interface BOMMaterial {
  material: string;
  cantidad: number;
  unidad: string;
}

export class BOMService {
  /**
   * Extrae, agrupa y consolida los materiales hacia el capítulo 3 (Instalaciones) NCh 1156.
   * Aplica factor de pérdida (5% extra para tubos/cañerías, 0% por defecto).
   */
  public static extractMaterials(projectId: string, moduleType: string, data: BOMMaterial[]): BOMMaterial[] {
    const consolidated = new Map<string, BOMMaterial>();

    data.forEach(item => {
      // Normalizar nombre
      const key = item.material.trim().toUpperCase();
      let cantidadToAdd = item.cantidad;

      // Aplicar factor de merma (por ejemplo, 5% si es cable o tubería)
      const materialLower = item.material.toLowerCase();
      if (materialLower.includes("cable") || materialLower.includes("tubo") || materialLower.includes("cañería") || materialLower.includes("caneria")) {
        cantidadToAdd *= 1.05; // 5% de pérdida
      }

      if (consolidated.has(key)) {
        const existing = consolidated.get(key)!;
        existing.cantidad += cantidadToAdd;
      } else {
        consolidated.set(key, { ...item, cantidad: cantidadToAdd });
      }
    });

    const result = Array.from(consolidated.values());
    
    // Simulate updating a local database or localStorage to sync with Presupuesto
    if (typeof window !== "undefined") {
      const dbKey = `bom_${projectId}`;
      const existingDbStr = localStorage.getItem(dbKey);
      let existingDb: BOMMaterial[] = [];
      if (existingDbStr) {
        try {
          existingDb = JSON.parse(existingDbStr);
        } catch(e) {}
      }
      
      // Merge with existing BOM standalone store
      result.forEach(r => {
        const key = r.material.trim().toUpperCase();
        const found = existingDb.find(e => e.material.trim().toUpperCase() === key);
        if (found) {
          found.cantidad += r.cantidad;
        } else {
          existingDb.push(r);
        }
      });
      localStorage.setItem(dbKey, JSON.stringify(existingDb));

      // Mapear automáticamente bajo el Capítulo 3: Instalaciones del presupuesto (PROTOCOL_02)
      const projectKey = `project_data_${projectId}`;
      const projectRaw = localStorage.getItem(projectKey);
      if (projectRaw) {
        try {
          const projectData = JSON.parse(projectRaw);
          const presupuesto = projectData.presupuesto || [];
          
          result.forEach(r => {
            // Find existing matching description in chapter 3
            const existing = presupuesto.find((p: any) => p.descripcion === r.material && p.capituloId === "3");
            if (existing) {
              existing.cantidad += r.cantidad;
            } else {
              const nextCode = `3.${Math.floor(Math.random() * 1000)}`;
              presupuesto.push({
                id: `bom_${Math.random().toString(36).substring(2, 9)}`,
                itemOndacId: "bom_imported",
                codigo: nextCode,
                descripcion: r.material,
                unidad: r.unidad,
                cantidad: r.cantidad,
                tipoInsumo: 3, // Material
                precioBase: 0, // Pendiente actualizar precio
                capituloId: "3",
                capituloNombre: "3. Instalaciones"
              });
            }
          });
          
          projectData.presupuesto = presupuesto;
          localStorage.setItem(projectKey, JSON.stringify(projectData));
        } catch(e) {
          console.error("Error updating project APU from BOM:", e);
        }
      }
    }

    return result;
  }
}
