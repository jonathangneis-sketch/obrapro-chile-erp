import { AusenciasRepository } from "@/lib/repositories/AusenciasRepository";
import {
  REGLAS_AUSENCIA,
  ausenciasQueSeCruzan,
  diasDeAusencia,
  validarAusencia,
  type AusenciaRRHH,
  type TipoAusencia,
} from "@/lib/domain/hr/ausencias";
import { FERIADOS_NACIONALES } from "@/lib/utils/vacaciones";

export interface NuevaAusencia {
  trabajadorId: string;
  trabajadorNombre?: string;
  trabajadorRut?: string;
  tipo: TipoAusencia;
  fechaInicio: string;
  fechaFin: string;
  folioLicencia?: string;
  tipoLicencia?: string;
  observaciones?: string;
}

/**
 * Registro de licencias y permisos. Valida con las mismas reglas que muestra
 * el formulario y guarda los días calculados (hábiles o corridos según el
 * tipo) para que la cifra no cambie si mañana se agrega un feriado.
 */
export const ausenciasApplicationService = {
  listar(orgId: string): Promise<AusenciaRRHH[]> {
    return AusenciasRepository.listar(orgId);
  },

  async registrar(orgId: string, data: NuevaAusencia, usuario: string): Promise<{ id: string; advertencias: string[] }> {
    const { errores, advertencias } = validarAusencia(data, FERIADOS_NACIONALES);
    if (errores.length) throw new Error(errores.join(" "));
    const cruces = ausenciasQueSeCruzan(await AusenciasRepository.listar(orgId), data);
    if (cruces.length) {
      const c = cruces[0];
      throw new Error(
        `Ya hay ${REGLAS_AUSENCIA[c.tipo]?.etiqueta.toLowerCase() ?? "una ausencia"} registrada del ${c.fechaInicio.split("-").reverse().join("-")} ` +
          `al ${c.fechaFin.split("-").reverse().join("-")} que se cruza con estas fechas. Anúlala o ajusta las fechas.`,
      );
    }
    const dias = diasDeAusencia(data.tipo, data.fechaInicio, data.fechaFin, FERIADOS_NACIONALES);
    const id = await AusenciasRepository.crear(orgId, {
      ...data,
      folioLicencia: data.tipo === "licencia_medica" ? data.folioLicencia?.trim() || undefined : undefined,
      tipoLicencia: data.tipo === "licencia_medica" ? data.tipoLicencia || undefined : undefined,
      observaciones: data.observaciones?.trim() || undefined,
      dias,
      creadoPor: usuario,
    });
    return { id, advertencias };
  },

  anular(id: string, motivo: string, usuario: string): Promise<void> {
    if (!motivo.trim()) throw new Error("Indica por qué se anula.");
    return AusenciasRepository.anular(id, motivo.trim(), usuario);
  },
};
