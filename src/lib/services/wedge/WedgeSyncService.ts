import { CubicacionPayload, VinculoAPU, EnsayoSuelos } from "@/types/engineering/wedge";
import { APURepository } from "@/lib/repositories/APURepository";

export class WedgeSyncService {
  private apuRepo: APURepository;

  constructor() {
    this.apuRepo = new APURepository();
  }

  /**
   * Procesa un Ensayo de Suelos y propaga el impacto de esponjamiento
   * a los APUs vinculados (Ej: Excavación o Transporte de escombros).
   */
  async procesarEnsayoSuelos(ensayo: EnsayoSuelos, vinculos: VinculoAPU[], projectId: string) {
    // Sin un esponjamiento numérico finito no hay factor que calcular. No se
    // asume un valor por defecto (0 % sería afirmar que el suelo no se
    // expande): no se calcula ni se guarda el costo y se registra el motivo.
    if (!Number.isFinite(ensayo.esponjamiento)) {
      console.warn(
        `[WEDGE Sync] Ensayo ${ensayo.codigoEnsayo} sin esponjamiento válido (${ensayo.esponjamiento}): no se actualiza ningún APU.`,
      );
      return [];
    }

    const factorAjuste = 1 + (ensayo.esponjamiento / 100);
    
    console.log(`[WEDGE Sync] Ensayo Suelos recibido. Esponjamiento: ${ensayo.esponjamiento}% -> Factor = ${factorAjuste}`);

    const cubicacion: CubicacionPayload = {
      id: crypto.randomUUID(),
      especialidad: "SUELOS",
      timestamp: new Date().toISOString(),
      projectId,
      valor: factorAjuste,
      unidad: "FACTOR",
      vinculosAPU: vinculos,
      origenReferencia: ensayo.codigoEnsayo,
      notas: `Ajuste por esponjamiento (${ensayo.esponjamiento}%) de ensayo ${ensayo.codigoEnsayo}`,
    };

    return this.inyectarCubicacion(cubicacion);
  }

  /**
   * Inyecta la cubicación en el presupuesto actualizando los APUs afectados.
   */
  async inyectarCubicacion(payload: CubicacionPayload) {
    // Un valor no finito (NaN, ±Infinity) contaminaría el subtotal y el costo
    // directo del APU maestro (y de todo presupuesto que lo use): no se inyecta.
    if (!Number.isFinite(payload.valor)) {
      console.warn(
        `[WEDGE Sync] Cubicación ${payload.id} (${payload.especialidad}) con valor no finito (${payload.valor}): no se actualiza ningún APU.`,
      );
      return [];
    }

    console.log(`[WEDGE Sync] Inyectando cubicación desde ${payload.especialidad}...`);
    
    const apusActualizados = [];

    for (const vinculo of payload.vinculosAPU) {
      const apu = await this.apuRepo.getById(vinculo.apuId);
      if (!apu) {
        console.warn(`[WEDGE Sync] APU ${vinculo.apuId} no encontrado.`);
        continue;
      }

      let modificado = false;

      // Aplicar impacto al APU
      if (vinculo.parametroAfectado === "FACTOR_AJUSTE") {
        if (vinculo.detalleId) {
          const det = apu.detalles.find(d => d.id === vinculo.detalleId);
          if (det) {
            det.factorAjuste = payload.valor;
            // Recalcular subtotal
            const factorLeyes = det.recurso.categoria === "MANO_OBRA" ? 1 + apu.leyesSocialesPct : 1;
            det.subtotal = Number((det.rendimiento * det.factorAjuste * det.recurso.precioSnapshot * factorLeyes).toFixed(2));
            modificado = true;
          }
        }
      } else if (vinculo.parametroAfectado === "RENDIMIENTO") {
         if (vinculo.detalleId) {
          const det = apu.detalles.find(d => d.id === vinculo.detalleId);
          if (det) {
            det.rendimiento = payload.valor;
            const factorLeyes = det.recurso.categoria === "MANO_OBRA" ? 1 + apu.leyesSocialesPct : 1;
            det.subtotal = Number((det.rendimiento * det.factorAjuste * det.recurso.precioSnapshot * factorLeyes).toFixed(2));
            modificado = true;
          }
        }
      }

      if (modificado) {
        // Recalcular Costo Directo Total
        apu.costoDirecto = Number(apu.detalles.reduce((sum, d) => sum + d.subtotal, 0).toFixed(2));
        apu.actualizadoEn = new Date().toISOString();
        
        // Guardar cambios reales
        await this.apuRepo.update(apu.id, apu);
        apusActualizados.push(apu.id);
        console.log(`[WEDGE Sync] APU ${apu.id} actualizado exitosamente vía WEDGE.`);
      }
    }

    return apusActualizados;
  }
}
