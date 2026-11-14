import { BOMItemV1 } from "@/types/engineering";
import { TableroAuditResult } from "../engines/electric";
import { TramoAPResult, ArranqueResult } from "../engines/hydraulic";
import { GasSection, GasType } from "../engines/gas";
import type { GasTramoDomainInput } from "../domain/gas/types";
import type { ResumenEquipoGLP } from "@/lib/gas/ds66";

import { estadoHerramientaService } from "./estadoHerramientaService";
import { PartidaAPU } from "@/lib/engines/apuEngine";
import {
  CAPITULOS_NCH1156,
  CAPITULO_INSTALACIONES,
  nombreCapituloNCh,
  siguienteCodigoEnPrefijo,
} from "@/lib/data/apuData";

export interface BOMMaterial {
  material: string;
  cantidad: number;
  unidad: string;
}

interface CapituloPresupuesto {
  id: string;
  nombre: string;
  partidas: PartidaAPU[];
}

interface EstadoPresupuesto {
  capitulos: CapituloPresupuesto[];
  cierre: unknown;
  mandante: string;
  contratista: string;
  nombreProyecto?: string;
}

export class BOMService {
  /**
   * Sincroniza un listado de materiales (BOM V1) con el presupuesto del proyecto (capítulo NCh 1156 «3 Instalaciones»).
   * Persiste la integración directamente en Firestore como fuente de verdad.
   */
  public static async syncToBudget(
    projectId: string,
    bomItems: BOMItemV1[],
  ): Promise<void> {
    if (!projectId) return;

    try {
      // 1. Cargar estado actual de Presupuesto
      const result = await estadoHerramientaService.cargar<EstadoPresupuesto>(
        projectId,
        "presupuesto",
      );
      const estado = result.estado?.data;

      // Si el presupuesto no existe, lo inicializamos con lo mínimo
      // Base: los capítulos NCh 1156 (la misma que usa el puente APU → presupuesto).
      const presupuesto: EstadoPresupuesto = estado || {
        capitulos: CAPITULOS_NCH1156.map((c) => ({
          id: c.id,
          nombre: c.nombre,
          partidas: [],
        })),
        cierre: { gastosGeneralesPct: 12, utilidadPct: 8, imprevistosPct: 3 },
        mandante: "Mandante",
        contratista: "Contratista",
      };

      // 2. Buscar o crear el capítulo 3 (Instalaciones)
      let cap3 = presupuesto.capitulos.find(
        (c) => c.id === CAPITULO_INSTALACIONES,
      );
      if (!cap3) {
        cap3 = {
          id: CAPITULO_INSTALACIONES,
          nombre: nombreCapituloNCh(CAPITULO_INSTALACIONES) ?? "Instalaciones",
          partidas: [],
        };
        presupuesto.capitulos.push(cap3);
      }
      const codigos = cap3.partidas.map((p) => p.codigo);

      // 3. Inyectar / actualizar partidas del BOM
      bomItems.forEach((item) => {
        const existing = cap3!.partidas.find(
          (p) => p.descripcion === item.description,
        );

        if (existing) {
          existing.cantidad = item.quantity;
          existing.totalNeto = existing.cantidad * existing.precioUnitario;
        } else {
          // Correlativo (3.1, 3.2, …), no un sufijo aleatorio: así el código es
          // legible, ordenable y estable entre sincronizaciones.
          const nextCode = siguienteCodigoEnPrefijo(CAPITULO_INSTALACIONES, codigos);
          codigos.push(nextCode);
          cap3!.partidas.push({
            id: `bom_${crypto.randomUUID()}`,
            codigo: nextCode,
            descripcion: item.description,
            unidad: item.unit,
            cantidad: item.quantity,
            precioUnitario: 0,
            totalNeto: 0,
          });
        }
      });

      // 4. Guardar en Firestore
      await estadoHerramientaService.guardar(
        projectId,
        "presupuesto",
        presupuesto,
        "Integración desde Módulo BOM",
      );
    } catch (e) {
      console.error("[BOMService] Error syncing to APU budget:", e);
      throw new Error("No se pudo sincronizar con Firestore.");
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
      description: `Tablero de Distribución ${t.tipoEmpalme} (In= ${t.disyuntorGeneralAmp}A)`,
    });

    // 2. Disyuntor General
    bom.push({
      category: "Eléctrico",
      code: "DIS-GEN",
      unit: "UN",
      quantity: 1,
      description: `Disyuntor Termomagnético General Curva C ${t.phases}x${t.disyuntorGeneralAmp}A`,
    });

    // 3. Diferenciales
    t.diferenciales?.forEach((dif, i) => {
      bom.push({
        category: "Eléctrico",
        code: `DIF-${String(i + 1).padStart(2, "0")}`,
        unit: "UN",
        quantity: 1,
        description: `Interruptor Diferencial ${dif.capacidadAmp}A / ${dif.sensibilidadMa}mA`,
      });
    });

    // 4. Disyuntores de Circuitos
    const breakerCounts: Record<string, number> = {};
    t.circuits.forEach((c) => {
      const bKey = `${c.phases}x${c.disyuntorAmp}A`;
      breakerCounts[bKey] = (breakerCounts[bKey] || 0) + 1;
    });

    Object.entries(breakerCounts).forEach(([bKey, qty]) => {
      bom.push({
        category: "Eléctrico",
        code: "DIS-CIR",
        unit: "UN",
        quantity: qty,
        description: `Disyuntor Termomagnético Curva C ${bKey}`,
      });
    });

    // 5. Conductores (agrupando por sección y tipo)
    const wireLengths: Record<string, number> = {};
    t.circuits.forEach((c) => {
      const wKey = `${c.sectionMm2}mm2 ${c.conductorTipo}`;
      const multiplicadorCables = c.numConductores + 1;
      wireLengths[wKey] =
        (wireLengths[wKey] || 0) + c.lengthMeters * multiplicadorCables;
    });

    Object.entries(wireLengths).forEach(([wKey, lengthM]) => {
      bom.push({
        category: "Eléctrico",
        code: "CABLE",
        unit: "M",
        quantity: Math.ceil(lengthM * 1.1), // 10% pérdida
        description: `Conductor Eléctrico ${wKey}`,
      });
    });

    // 6. Canalizaciones (Ductos)
    const ductLengths: Record<string, number> = {};
    t.circuits.forEach((c) => {
      const dKey = c.canalizacionId;
      ductLengths[dKey] = (ductLengths[dKey] || 0) + c.lengthMeters;
    });

    Object.entries(ductLengths).forEach(([dKey, lengthM]) => {
      bom.push({
        category: "Eléctrico",
        code: "DUCTO",
        unit: "M",
        quantity: Math.ceil(lengthM * 1.05), // 5% pérdida
        description: `Canalización ${dKey.replace("_", " ").toUpperCase()}`,
      });
    });

    // 7. Conductor de Protección (Tierra PE) — RIC N°18
    //    Se calcula la longitud total de conductor PE (verde/amarillo)
    //    siguiendo la misma ruta que los conductores activos.
    //    Sección mínima según RIC N°18: 4 mm² para circuitos ≤16A.
    const totalPELengthM = t.circuits.reduce(
      (acc, c) => acc + c.lengthMeters,
      0,
    );
    if (totalPELengthM > 0) {
      // Determinar sección PE según la mayor sección de fase
      const maxPhaseSectionMm2 = Math.max(
        ...t.circuits.map((c) => c.sectionMm2),
      );
      const peSectionMm2 = maxPhaseSectionMm2 <= 4 ? 4 : maxPhaseSectionMm2;

      bom.push({
        category: "Eléctrico",
        code: "CABLE-PE",
        unit: "M",
        quantity: Math.ceil(totalPELengthM * 1.1), // 10% pérdida
        description: `Cable Tierra TW ${peSectionMm2}mm² verde/amarillo (PE — RIC N°18)`,
      });
    }

    // 8. Gabinete de Tablero (Caja)
    // Cálculo de polos DIN
    const polosGeneral = t.phases === 3 ? 4 : 2; // Asumimos corte omnipolar para empalme/general (4 polos trif, 2 polos mono)
    const polosDiferenciales =
      (t.diferenciales?.length || 0) * (t.phases === 3 ? 4 : 2);
    const polosCircuitos = t.circuits.reduce(
      (acc, c) => acc + (c.phases === 3 ? 3 : 1),
      0,
    );

    // Dejamos un 20% de reserva según RIC N°2
    const totalPolosRequeridos = Math.ceil(
      (polosGeneral + polosDiferenciales + polosCircuitos) * 1.2,
    );

    // Tamaños comerciales de tableros
    const commercialSizes = [8, 12, 18, 24, 36, 48, 72, 96];
    const size = commercialSizes.find((s) => s >= totalPolosRequeridos) || 96;

    bom.push({
      category: "Eléctrico",
      code: "TAB-GAB",
      unit: "UN",
      quantity: 1,
      description: `Gabinete Tablero Eléctrico Superficie IP54 - ${size} Módulos DIN (Reserva 20% incl.)`,
    });

    return bom;
  }

  /**
   * Genera un listado de materiales a partir de la red hidráulica interior.
   */
  public static extractFromHydraulic(
    tramos: TramoAPResult[],
    arranque?: ArranqueResult,
  ): BOMItemV1[] {
    const bom: BOMItemV1[] = [];

    if (arranque) {
      bom.push({
        category: "Sanitario",
        code: "MED-01",
        unit: "UN",
        quantity: 1,
        description: `Medidor de Agua Potable ${arranque.nombreMedidor} (D= ${arranque.diametroMedidorMm}mm)`,
      });
    }

    // Tuberías agrupadas por material y diámetro
    const tubeLengths: Record<string, number> = {};
    tramos.forEach((t) => {
      const key = `${t.tramo.material} - ${t.tramo.diametroNominal}`;
      tubeLengths[key] = (tubeLengths[key] || 0) + t.tramo.longitudM;
    });

    Object.entries(tubeLengths).forEach(([key, lengthM]) => {
      bom.push({
        category: "Sanitario",
        code: "TUB",
        unit: "M",
        quantity: Math.ceil(lengthM * 1.05), // 5% pérdida
        description: `Tubería Agua Potable ${key}`,
      });
    });

    // Fittings
    const fittingsCounts: Record<string, number> = {};
    tramos.forEach((t) => {
      if (t.tramo.fittings) {
        Object.entries(t.tramo.fittings).forEach(([fittingKey, count]) => {
          if (typeof count === "number" && count > 0) {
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
        description: `Pieza Especial AP: ${key}`,
      });
    });

    return bom;
  }

  /**
   * Genera un listado de materiales a partir de la red de Gas (Tuberías, Fittings, Cilindros).
   */
  public static extractFromGas(
    sections: GasSection[],
    gasType: GasType,
  ): BOMItemV1[] {
    const bom: BOMItemV1[] = [];

    // 1. Tuberías (Agrupadas por diámetro)
    const tubeLengths: Record<string, number> = {};
    sections.forEach((s) => {
      const key = `${s.diameterMm}mm`;
      tubeLengths[key] = (tubeLengths[key] || 0) + s.lengthPhysicalMeters;
    });

    Object.entries(tubeLengths).forEach(([key, length]) => {
      bom.push({
        category: "Gas",
        code: `TUB-GAS-${key}`,
        unit: "M",
        quantity: Math.ceil(length * 1.05), // 5% pérdida
        description: `Tubería Cobre Tipo L Gas Diám. ${key}`,
      });
    });

    // 2. Fittings
    const fittingsCounts: Record<string, number> = {};
    sections.forEach((s) => {
      const d = s.diameterMm;
      if (s.fittings.codos90 > 0)
        fittingsCounts[`Codo 90° Cu L ${d}mm`] =
          (fittingsCounts[`Codo 90° Cu L ${d}mm`] || 0) + s.fittings.codos90;
      if (s.fittings.codos45 > 0)
        fittingsCounts[`Codo 45° Cu L ${d}mm`] =
          (fittingsCounts[`Codo 45° Cu L ${d}mm`] || 0) + s.fittings.codos45;
      if (s.fittings.teesFlujoDirecto > 0 || s.fittings.teesFlujoDerivado > 0) {
        fittingsCounts[`Tee Cu L ${d}mm`] =
          (fittingsCounts[`Tee Cu L ${d}mm`] || 0) +
          s.fittings.teesFlujoDirecto +
          s.fittings.teesFlujoDerivado;
      }
      if (s.fittings.llavesPaso > 0)
        fittingsCounts[`Llave de Paso Gas ${d}mm`] =
          (fittingsCounts[`Llave de Paso Gas ${d}mm`] || 0) +
          s.fittings.llavesPaso;
    });

    Object.entries(fittingsCounts).forEach(([desc, count]) => {
      bom.push({
        category: "Gas",
        code: "FIT-GAS",
        unit: "UN",
        quantity: count,
        description: desc,
      });
    });

    // El motor legacy no tiene superficie, régimen de consumo ni tabla validada;
    // por eso no estima cilindros desde una potencia o un caudal de red.
    if (gasType === "GN") {
      bom.push({
        category: "Gas",
        code: "MED-GN",
        unit: "UN",
        quantity: 1,
        description: `Medidor de Gas Natural (Empalme)`,
      });
    }

    return bom;
  }

  /**
   * BOM desde el nuevo motor DDD (GasTramoDomainInput[] + GasNetworkResult).
   * Reemplaza extractFromGas para redes calculadas con auditGasNetwork (DS N°66 Renouard).
   */
  public static extractFromGasDDD(
    tramos: GasTramoDomainInput[],
    gasType: GasType,
    equipoGLP?: Pick<
      ResumenEquipoGLP,
      "cilindrosTotales" | "capacidadKg" | "contrastado"
    > | null,
  ): BOMItemV1[] {
    const bom: BOMItemV1[] = [];

    // 1. Tuberías agrupadas por material + diámetro
    const tubMap: Record<
      string,
      { length: number; material: string; diam: number }
    > = {};
    tramos.forEach((t) => {
      const key = `${t.material}-${t.diametroInteriorMm}mm`;
      if (!tubMap[key])
        tubMap[key] = {
          length: 0,
          material: t.material,
          diam: t.diametroInteriorMm,
        };
      tubMap[key].length += t.longitudFisicaM;
    });
    Object.entries(tubMap).forEach(([, v]) => {
      bom.push({
        category: "Gas",
        code: `TUB-GAS-${v.diam}mm`,
        unit: "M",
        quantity: Math.ceil(v.length * 1.05),
        description: `Tubería ${v.material} Gas Ø ${v.diam} mm (int.)`,
      });
    });

    // 2. Accesorios por tipo y diámetro
    const fitMap: Record<string, number> = {};
    tramos.forEach((t) => {
      const d = t.diametroInteriorMm;
      const f = t.fittings;
      if (f.codos90 > 0)
        fitMap[`Codo 90° ${t.material} Ø${d}mm`] =
          (fitMap[`Codo 90° ${t.material} Ø${d}mm`] || 0) + f.codos90;
      if (f.codos45 > 0)
        fitMap[`Codo 45° ${t.material} Ø${d}mm`] =
          (fitMap[`Codo 45° ${t.material} Ø${d}mm`] || 0) + f.codos45;
      const tees = f.teesFlujoDirecto + f.teesFlujoDerivado;
      if (tees > 0)
        fitMap[`Tee ${t.material} Ø${d}mm`] =
          (fitMap[`Tee ${t.material} Ø${d}mm`] || 0) + tees;
      if (f.llavesPaso > 0)
        fitMap[`Llave de Paso Gas Ø${d}mm`] =
          (fitMap[`Llave de Paso Gas Ø${d}mm`] || 0) + f.llavesPaso;
    });
    Object.entries(fitMap).forEach(([desc, count]) => {
      bom.push({
        category: "Gas",
        code: "FIT-GAS",
        unit: "UN",
        quantity: count,
        description: desc,
      });
    });

    // 3. Equipo GLP: sólo desde el dimensionamiento DS 66 con sus datos completos.
    const qty = equipoGLP?.cilindrosTotales;
    if (gasType === "GLP" && qty && qty > 0) {
      const capacidad = equipoGLP.capacidadKg;
      const notaEstimativa = equipoGLP.contrastado
        ? ""
        : " (estimativo; contrastar Tablas XVI–XIX con el Diario Oficial)";
      bom.push({
        category: "Gas",
        code: `CIL-${capacidad}`,
        unit: "UN",
        quantity: qty,
        description: `Cilindro GLP ${capacidad} kg — equipo DS 66${notaEstimativa}`,
      });
      bom.push({
        category: "Gas",
        code: "REG-GLP",
        unit: "UN",
        quantity: 1,
        description: `Regulador GLP 1ª etapa para ${qty} cilindros${notaEstimativa}`,
      });
      bom.push({
        category: "Gas",
        code: "COL-GLP",
        unit: "UN",
        quantity: 1,
        description: `Colector/Manifold GLP ${qty} cilindros${notaEstimativa}`,
      });
    } else if (gasType === "GN") {
      bom.push({
        category: "Gas",
        code: "MED-GN",
        unit: "UN",
        quantity: 1,
        description: "Medidor Gas Natural (empalme)",
      });
    }

    return bom;
  }
}
