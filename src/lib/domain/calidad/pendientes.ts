/** Pendientes de calidad de una obra, para el Inicio. Función pura. */
import { contarProbetas, type Hormigonado } from "./hormigones";
import { estadoProtocolo, type Protocolo } from "./protocolos";

export interface ResumenPendientesCalidad {
  /** Sin resultado y con fecha de ensayo entre hoy y los próximos 7 días. */
  probetasPorEnsayar: number;
  /** Sin resultado y con la fecha de ensayo ya pasada. */
  probetasVencidas: number;
  protocolosObservados: number;
}

export function resumenPendientesCalidad(
  hormigonados: readonly Pick<Hormigonado, "fecha" | "probetas">[],
  protocolos: readonly Pick<Protocolo, "puntos" | "aprobadoEn" | "aprobadoPor">[],
  hoyISO: string,
): ResumenPendientesCalidad {
  const { porEnsayar, vencidas } = contarProbetas(hormigonados, hoyISO);
  return {
    probetasPorEnsayar: porEnsayar,
    probetasVencidas: vencidas,
    protocolosObservados: protocolos.filter((p) => estadoProtocolo(p) === "Observado").length,
  };
}
