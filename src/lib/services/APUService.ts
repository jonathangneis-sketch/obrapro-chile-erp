import { APU, APUDetail } from "@/types/apu";
import { sinLeyesDuplicadas } from "@/lib/apu/leyesSocialesDeApu";
import { APURepository } from "../repositories/APURepository";

export class APUService {
  private apuRepo: APURepository;

  constructor() {
    this.apuRepo = new APURepository();
  }

  /**
   * Calcula el costo de una línea de detalle aplicando fórmulas específicas.
   */
  public calculateDetailCost(
    detail: APUDetail,
    leyesSocialesPct: number,
  ): number {
    const qty = detail.rendimiento;
    const price = detail.recurso.precioSnapshot;

    // 1. Factor de Ajuste (Viene como multiplicador decimal, Ej: 1.05)
    let baseCost = qty * detail.factorAjuste * price;

    // 2. Leyes Sociales (Solo aplica matemáticamente a MANO_OBRA)
    // El porcentaje global viene como decimal (Ej: 0.45)
    if (detail.recurso.categoria === "MANO_OBRA") {
      const factorLeyes = 1 + leyesSocialesPct;
      baseCost = baseCost * factorLeyes;
    }

    // Red de seguridad: un número inválido nunca debe guardarse como NaN.
    if (!Number.isFinite(baseCost)) {
      throw new Error("Costo inválido: revisa rendimiento, factor de ajuste y precio de la línea.");
    }

    return Math.round(baseCost);
  }

  /**
   * Recalcula el costo directo total de un APU sumando todos sus detalles actualizados.
   */
  public calculateDirectCost(entrada: APU): APU {
    const apu = sinLeyesDuplicadas(entrada);
    let total = 0;

    const recalculatedDetails = apu.detalles.map((detail) => {
      const subtotal = this.calculateDetailCost(detail, apu.leyesSocialesPct);
      total += subtotal;
      return { ...detail, subtotal };
    });

    const recursosIds = Array.from(
      new Set(recalculatedDetails.map((d) => d.recurso.recursoId)),
    );

    return {
      ...apu,
      detalles: recalculatedDetails,
      recursosIds,
      costoDirecto: total,
    };
  }

  /**
   * Crea un nuevo APU tras calcular su costo real
   */
  async createAPU(
    apuData: Omit<APU, "costoDirecto" | "recursosIds">,
  ): Promise<APU> {
    const apuCalculado = this.calculateDirectCost({
      ...apuData,
      costoDirecto: 0,
      recursosIds: [],
    });
    await this.apuRepo.create(apuCalculado);
    return apuCalculado;
  }

  /**
   * Actualiza los detalles de un APU y recalcula automáticamente su costo directo
   */
  async updateAPU(id: string, apuData: Partial<APU>): Promise<void> {
    if (apuData.detalles) {
      // Fetch current APU to merge and calculate
      const current = await this.apuRepo.getById(id);
      if (!current) throw new Error("APU no encontrado");

      const mergedAPU = { ...current, ...apuData };
      const recalculated = this.calculateDirectCost(mergedAPU);

      await this.apuRepo.update(id, {
        detalles: recalculated.detalles,
        costoDirecto: recalculated.costoDirecto,
      });
    } else {
      await this.apuRepo.update(id, apuData);
    }
  }
}
