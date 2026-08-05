/**
 * OBRAPRO CHILE — DOMINIO OBRA · Defaults
 */

import type { ParteDiario, EstadoDePagoObraFase3 } from "./tipos";

export function defaultParteDiario(
  proyectoId: string,
  organizationId: string,
  fecha: string,
  creadoPor: string = "sistema",
): ParteDiario {
  const ahora = new Date().toISOString();
  return {
    fecha,
    proyectoId,
    organizationId,
    condicionClimatica: "DESPEJADO",
    trabajoCompleto: true,
    dotacion: [],
    equipos: [],
    actividades: [],
    incidentes: "",
    observacionesCalidad: "",
    visitas: "",
    version: 1,
    creadoEn: ahora,
    creadoPor,
    actualizadoEn: ahora,
    actualizadoPor: creadoPor,
    razon: "Parte diario creado",
  };
}

export function defaultEstadoDePagoObraFase3(
  proyectoId: string,
  organizationId: string,
  numero: number,
  creadoPor: string = "sistema",
): EstadoDePagoObraFase3 {
  const ahora = new Date().toISOString();
  return {
    id: `ep-${proyectoId}-${numero}`,
    proyectoId,
    organizationId,
    numero,
    periodoDesde: ahora.split("T")[0],
    periodoHasta: ahora.split("T")[0],
    montoNeto: 0,
    montoIVA: 0,
    montoTotal: 0,
    estado: "BORRADOR",
    version: 1,
    creadoEn: ahora,
    creadoPor,
    actualizadoEn: ahora,
    actualizadoPor: creadoPor,
    razon: "Estado de pago creado",
  };
}
