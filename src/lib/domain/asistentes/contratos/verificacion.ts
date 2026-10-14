/**
 * Qué citas "cuentan" para decidir si un informe puede pasar de borrador a
 * revisado: las de lo que sigue vigente (riesgos y conflictos no descartados,
 * penalidades y datos del contrato). Una cita no verificada nunca se oculta
 * ni se da por buena: la persona tiene que verla y reconocerlo.
 */
import type { CitaGuardada, RevisionContrato } from "./tipos";

export function citasVigentes(rev: Pick<RevisionContrato, "riesgos" | "conflictos" | "penalidades" | "datosContrato">): CitaGuardada[] {
  return [
    ...(rev.riesgos ?? []).filter((r) => r.estado !== "descartado").map((r) => r.cita),
    ...(rev.conflictos ?? []).filter((c) => c.estado !== "descartado").flatMap((c) => [c.citaA, c.citaB]),
    ...(rev.penalidades ?? []).map((p) => p.cita),
    ...(rev.datosContrato?.montoContrato ? [rev.datosContrato.montoContrato.cita] : []),
    ...(rev.datosContrato?.plazoContractual ? [rev.datosContrato.plazoContractual.cita] : []),
  ];
}

export function contarNoVerificadasVigentes(rev: Parameters<typeof citasVigentes>[0]): number {
  return citasVigentes(rev).filter((c) => !c.verificada).length;
}
