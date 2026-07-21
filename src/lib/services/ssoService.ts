/**
 * SSO Service — Lógica de negocio para Prevención de Riesgos
 * Stateless: recibe datos, retorna resultados calculados
 *
 * ObraPro Chile v2.0
 */

import { ssoRepository } from "@/lib/repositories/ssoRepository";
import {
  calcularTasasSUSESO,
  evaluarIPER,
  resumirAccidentes,
} from "@/lib/engines/sso";
import type {
  AccidenteRegistro,
  IPERItem,
  ResultadoSUSESO,
} from "@/lib/engines/sso";

// ── Dashboard SSO ─────────────────────────────────────────────────────────────

export interface DashboardSSO {
  accidentes: AccidenteRegistro[];
  iper: IPERItem[];
  tasas: ResultadoSUSESO;
  resumenAccidentes: ReturnType<typeof resumirAccidentes>;
  iperStats: {
    total: number;
    intolerables: number;
    importantes: number;
    cerrados: number;
    pendientes: number;
  };
}

export const ssoService = {
  /**
   * Carga todos los datos SSO de un proyecto y calcula los KPIs
   * @param proyectoId ID del proyecto Firestore
   * @param horasHombre Horas-hombre trabajadas en el período
   * @param trabajadoresPromedio Plantilla promedio
   */
  async getDashboard(
    proyectoId: string,
    horasHombre: number,
    trabajadoresPromedio?: number,
  ): Promise<DashboardSSO> {
    const [accidentes, iper] = await Promise.all([
      ssoRepository.getAccidentes(proyectoId),
      ssoRepository.getIPER(proyectoId),
    ]);

    const resumenAccidentes = resumirAccidentes(accidentes);

    const tasas = calcularTasasSUSESO({
      accidentes: resumenAccidentes.total,
      diasPerdidos: resumenAccidentes.diasPerdidosTotal,
      horasHombre,
      trabajadoresPromedio,
    });

    // Stats IPER
    const iperConNivel = iper.map((item) => ({
      ...item,
      resultado: evaluarIPER({
        probabilidad: item.probabilidad,
        consecuencia: item.consecuencia,
      }),
    }));

    const iperStats = {
      total: iper.length,
      intolerables: iperConNivel.filter(
        (i) => i.resultado.clasificacion === "intolerable",
      ).length,
      importantes: iperConNivel.filter(
        (i) => i.resultado.clasificacion === "importante",
      ).length,
      cerrados: iper.filter((i) => i.estado === "cerrado").length,
      pendientes: iper.filter((i) => i.estado === "pendiente").length,
    };

    return { accidentes, iper, tasas, resumenAccidentes, iperStats };
  },

  // ── Accidentes ──────────────────────────────────────────────────────────────

  async registrarAccidente(
    proyectoId: string,
    data: Omit<AccidenteRegistro, "id">,
  ): Promise<string> {
    return ssoRepository.addAccidente(proyectoId, data);
  },

  async resolverAccidente(
    proyectoId: string,
    accidenteId: string,
  ): Promise<void> {
    return ssoRepository.updateAccidente(proyectoId, accidenteId, {
      resuelto: true,
    });
  },

  async eliminarAccidente(
    proyectoId: string,
    accidenteId: string,
  ): Promise<void> {
    return ssoRepository.deleteAccidente(proyectoId, accidenteId);
  },

  // ── Matriz IPER ─────────────────────────────────────────────────────────────

  async crearItemIPER(
    proyectoId: string,
    data: Omit<IPERItem, "id">,
  ): Promise<string> {
    return ssoRepository.addIPER(proyectoId, data);
  },

  async actualizarEstadoIPER(
    proyectoId: string,
    iperId: string,
    estado: IPERItem["estado"],
  ): Promise<void> {
    return ssoRepository.updateIPER(proyectoId, iperId, { estado });
  },

  async eliminarItemIPER(proyectoId: string, iperId: string): Promise<void> {
    return ssoRepository.deleteIPER(proyectoId, iperId);
  },
};
