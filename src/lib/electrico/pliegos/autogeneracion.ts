/**
 * RIC N°09 — Sistemas de autogeneración en paralelo con la red, sin inyección
 * (Res. Ex. SEC N°33.877/2020). Alcance (2): no aplica a las instalaciones del
 * inciso sexto del art. 149 ni al art. 149 bis de la LGSE (inyección a la red),
 * ni a sistemas aislados (5.13), ni a transferencia abierta (5.14).
 */

import { crearHallazgo as hz, menorOIgual, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

/** 6.6.7 — regulación del relé de potencia inversa (Nema 32). */
export function reglaReleReversa(potenciaGeneracionKw: number) {
  const tiempoS = potenciaGeneracionKw <= 300 ? 10 : potenciaGeneracionKw <= 1500 ? 5 : 2;
  return { tiempoOperacionS: tiempoS, pickupFraccionPotenciaNominal: 0.02 };
}

/** 6.4.1 — sensibilidad máxima del diferencial (tipo A o B): 30 mA < 10 kW; 300 mA desde 10 kW. */
export function diferencialMaximoMa(potenciaGeneracionKw: number): number {
  return potenciaGeneracionKw < 10 ? 30 : 300;
}

/** 6.5.2.3 / 6.5.2.5 — protección RI centralizada obligatoria sobre 100 kW; complementaria hasta 100 kW. */
export function proteccionRIObligatoria(potenciaGeneracionKw: number): "CENTRALIZADA" | "COMPLEMENTARIA" {
  return potenciaGeneracionKw > 100 ? "CENTRALIZADA" : "COMPLEMENTARIA";
}

/**
 * 6.6.8 — exención de la protección de potencia inversa. Exige sistema de
 * inyección cero y una de dos condiciones.
 */
export function exentaProteccionPotenciaInversa(p: {
  tieneInyeccionCero: boolean;
  potenciaGeneracionKw: number;
  capacidadEmpalmeKw: number;
  empalmeBTDomiciliarioHasta10kW?: boolean;
}): boolean {
  if (!p.tieneInyeccionCero) return false;
  const fraccion = p.potenciaGeneracionKw / p.capacidadEmpalmeKw;
  if (p.potenciaGeneracionKw <= 300 && fraccion <= 0.1) return true; // 6.6.8.1
  if (p.empalmeBTDomiciliarioHasta10kW && fraccion <= 0.3) return true; // 6.6.8.2
  return false;
}

/** 6.7.3 — tiempo máximo de actuación del control de inyección cero (s) y ajuste máximo. */
export function tiempoMaxInyeccionCeroS(potenciaGeneracionKw: number): number {
  return potenciaGeneracionKw > 1500 ? 2 : 5;
}
export const AJUSTE_MAX_INYECCION_CERO_FRACCION = 0.02;
export const TIEMPO_MAX_ANTI_ISLA_S = 2; // 6.5.6.1
export const TIEMPO_MAX_INTERRUPTOR_ACOPLAMIENTO_MS = 200; // 6.5.7.5
export const POTENCIA_MIN_MONITOREO_GENERACION_KW = 30; // 8.2 (superior a)
export const POTENCIA_RESPONSABLE_TECNICO_KW = 300; // 9.6 (superior a)

/** 10.5 — tolerancias máximas de sincronización. */
export const TOLERANCIAS_SINCRONIZACION = { desfaseGrados: 10, diferenciaFrecuenciaHz: 0.5, diferenciaTensionFraccion: 0.1 } as const;
/** 10.6 / 10.8 — factor de corriente de conmutación kimáx. */
export const KI_MAX_ASINCRONICO = 4;
export const KI_MAX_ALTERNADOR_ALTA_FRECUENCIA = 1.2; // «menor a»
export const TENSION_TRANSITORIA_MIN_PU = 0.9; // 10.9

/** 11.3 / 11.8 — placa de advertencia en la caja de empalme y rotulación. */
export const PLACA_EMPALME = {
  texto: "PRECAUCIÓN — ESTA PROPIEDAD CUENTA CON UN SISTEMA DE AUTOGENERACIÓN",
  minAnchoMm: 70,
  minAltoMm: 40,
  minLetraMm: 5,
  minLetraProcedimientoMm: 6,
} as const;

export interface DatosAutogeneracion {
  potenciaGeneracionKw: number;
  capacidadEmpalmeKw: number;
  empalmeBTDomiciliarioHasta10kW?: boolean;
  /** Alcance del pliego */
  inyectaARed?: boolean;
  aislado?: boolean;
  transferenciaAbierta?: boolean;
  usaConvertidoresEstaticos?: boolean;
  // 6.2–6.7
  proteccionSobrecorrienteFases?: boolean;
  diferencialMaMax?: number;
  diferencialTipoAoB?: boolean;
  proteccionRI?: "CENTRALIZADA" | "COMPLEMENTARIA";
  funcionesRI?: { sobreBajaTension?: boolean; sobreBajaFrecuencia?: boolean; antiIsla?: boolean };
  tiempoAntiIslaS?: number;
  tiempoInterruptorAcoplamientoMs?: number;
  acoplamientoDosElementosEnSerie?: boolean;
  tieneReleReversa?: boolean;
  reversaTiempoS?: number;
  reversaPickupFraccion?: number;
  reversaMicroprocesado?: boolean;
  tieneInyeccionCero?: boolean;
  inyeccionCeroTiempoS?: number;
  inyeccionCeroAutorizadaSEC?: boolean;
  // 5.6/5.7/5.9
  factibilidadDistribuidora?: boolean;
  instaladorClaseAoB?: boolean;
  // 8.2 / 9.6
  equipoMonitoreoGeneracion?: boolean;
  responsableTecnicoDesignado?: boolean;
  // 11
  placaEnCajaEmpalme?: boolean;
}

const P = "RIC N°09";

export function verificarAutogeneracionRIC09(d: DatosAutogeneracion): HallazgoRIC[] {
  const out: HallazgoRIC[] = [];

  if (d.inyectaARed || d.aislado || d.transferenciaAbierta) {
    const motivo = d.inyectaARed
      ? "inyecta energía a la red (art. 149 bis LGSE): el RIC N°09 no aplica; rige la norma técnica de conexión y operación de equipamiento de generación (NTCO-EG)"
      : d.aislado
        ? "sistema aislado (5.13): se declara por instrucción técnica de la Superintendencia"
        : "transferencia abierta (5.14): las disposiciones del pliego no le son aplicables";
    out.push(hz("N09-2", P, d.inyectaARed ? "2" : d.aislado ? "5.13" : "5.14", "informativa", "Alcance del pliego", null, `El sistema ${motivo}.`));
    return out;
  }

  out.push(hz("N09-5.2", P, "5.2", "bloqueante", "Potencia máxima de autogeneración ≤ capacidad del empalme",
    d.potenciaGeneracionKw <= d.capacidadEmpalmeKw, `${d.potenciaGeneracionKw} kW de generación · empalme ${d.capacidadEmpalmeKw} kW.`));
  out.push(hz("N09-5.6", P, "5.6 · 5.9", "bloqueante", "Informe de factibilidad técnica de la distribuidora y proyecto bajo instalador clase A o B",
    d.factibilidadDistribuidora === undefined || d.instaladorClaseAoB === undefined ? undefined : d.factibilidadDistribuidora && d.instaladorClaseAoB,
    `Factibilidad: ${d.factibilidadDistribuidora === undefined ? "—" : d.factibilidadDistribuidora ? "sí" : "falta"} · instalador A/B: ${d.instaladorClaseAoB === undefined ? "—" : d.instaladorClaseAoB ? "sí" : "falta"}.`));

  out.push(hz("N09-6.3", P, "6.2.1 · 6.3.1", "bloqueante", "Protección de sobrecorriente de fases: interruptor termomagnético omnipolar (bipolar monofásico, tetrapolar trifásico)", d.proteccionSobrecorrienteFases,
    d.proteccionSobrecorrienteFases === undefined ? "No declarada." : d.proteccionSobrecorrienteFases ? "Declarada." : "Falta."));
  const difMax = diferencialMaximoMa(d.potenciaGeneracionKw);
  out.push(hz("N09-6.4.1", P, "6.4.1", "bloqueante", `Falla a tierra: diferencial tipo A o B con sensibilidad ≤ ${difMax} mA`,
    d.diferencialMaMax === undefined ? undefined : d.diferencialMaMax <= difMax && d.diferencialTipoAoB !== false, `Declarado ${mostrar(d.diferencialMaMax, "mA")}.`));

  const tipoRI = proteccionRIObligatoria(d.potenciaGeneracionKw);
  out.push(hz("N09-6.5.2", P, tipoRI === "CENTRALIZADA" ? "6.5.2.3" : "6.5.2.5", "bloqueante", `Protección RI ${tipoRI === "CENTRALIZADA" ? "centralizada (> 100 kW)" : "complementaria (≤ 100 kW)"}`,
    d.proteccionRI === undefined ? undefined : d.proteccionRI === tipoRI, `Declarada: ${d.proteccionRI ?? "—"}.`));
  if (d.funcionesRI) {
    const f = d.funcionesRI;
    out.push(hz("N09-6.2.3", P, "6.2.3", "bloqueante", "Protección RI con funciones de sobre/baja tensión (59/27), sobre/baja frecuencia (81O/81U) y anti-isla",
      f.sobreBajaTension === undefined || f.sobreBajaFrecuencia === undefined || f.antiIsla === undefined ? undefined : f.sobreBajaTension && f.sobreBajaFrecuencia && f.antiIsla, "Funciones declaradas."));
  }
  out.push(hz("N09-6.5.6.1", P, "6.5.6.1", "bloqueante", `Anti-isla: desconexión en ≤ ${TIEMPO_MAX_ANTI_ISLA_S} s (ROCOF, Vector Shift o equivalente)`,
    menorOIgual(d.tiempoAntiIslaS, TIEMPO_MAX_ANTI_ISLA_S), `Declarado ${mostrar(d.tiempoAntiIslaS, "s")}.`));
  out.push(hz("N09-6.5.7.5", P, "6.5.7.5", "bloqueante", `Interruptor de acoplamiento: desconexión desde la falla en ≤ ${TIEMPO_MAX_INTERRUPTOR_ACOPLAMIENTO_MS} ms`,
    menorOIgual(d.tiempoInterruptorAcoplamientoMs, TIEMPO_MAX_INTERRUPTOR_ACOPLAMIENTO_MS), `Declarado ${mostrar(d.tiempoInterruptorAcoplamientoMs, "ms")}.`));
  out.push(hz("N09-6.5.7.6", P, "6.5.7.6", "bloqueante", "Interruptor de acoplamiento con dos elementos de interrupción galvánica en serie (criterio N-1)", d.acoplamientoDosElementosEnSerie,
    d.acoplamientoDosElementosEnSerie === undefined ? "No declarado." : d.acoplamientoDosElementosEnSerie ? "Declarado." : "Debe tener redundancia."));

  const exenta = exentaProteccionPotenciaInversa({
    tieneInyeccionCero: !!d.tieneInyeccionCero,
    potenciaGeneracionKw: d.potenciaGeneracionKw,
    capacidadEmpalmeKw: d.capacidadEmpalmeKw,
    empalmeBTDomiciliarioHasta10kW: d.empalmeBTDomiciliarioHasta10kW,
  });
  if (exenta) {
    out.push(hz("N09-6.6.8", P, "6.6.8", "informativa", "Exención de la protección de potencia inversa (con inyección cero y límites de potencia)", null,
      "Se cumplen las condiciones de exención; el sistema de inyección cero debe ir en el tablero de punto de conexión sellable (6.7.7)."));
  } else {
    const reg = reglaReleReversa(d.potenciaGeneracionKw);
    out.push(hz("N09-6.6.1", P, "6.2.4 · 6.6", "bloqueante", "Protección de potencia inversa (Nema 32) en el punto de conexión", d.tieneReleReversa,
      d.tieneReleReversa === undefined ? "No declarada." : d.tieneReleReversa ? "Declarada." : "Falta el relé de potencia inversa."));
    if (d.tieneReleReversa) {
      out.push(hz("N09-6.6.7", P, "6.6.7", "bloqueante", `Relé 32: tiempo de operación ≤ ${reg.tiempoOperacionS} s y pick-up ≤ 2 % de la potencia nominal`,
        d.reversaTiempoS === undefined || d.reversaPickupFraccion === undefined ? undefined : d.reversaTiempoS <= reg.tiempoOperacionS && d.reversaPickupFraccion <= reg.pickupFraccionPotenciaNominal,
        `Declarado ${mostrar(d.reversaTiempoS, "s")} · pick-up ${d.reversaPickupFraccion === undefined ? "—" : `${(d.reversaPickupFraccion * 100).toFixed(1)} %`}.`));
      if (d.potenciaGeneracionKw > 100) {
        out.push(hz("N09-6.6.6", P, "6.6.6", "bloqueante", "Generación > 100 kW: relé de potencia inversa microprocesado", d.reversaMicroprocesado,
          d.reversaMicroprocesado === undefined ? "No declarado." : d.reversaMicroprocesado ? "Declarado." : "Debe ser microprocesado."));
      }
    }
  }
  if (d.usaConvertidoresEstaticos) {
    out.push(hz("N09-6.7.1", P, "6.7.1 · 6.7.2", "bloqueante", "Convertidores estáticos: sistema de control de inyección cero autorizado por la Superintendencia", d.tieneInyeccionCero && d.inyeccionCeroAutorizadaSEC,
      d.tieneInyeccionCero === undefined ? "No declarado." : !d.tieneInyeccionCero ? "Falta el control de inyección cero." : d.inyeccionCeroAutorizadaSEC === undefined ? "Falta declarar la autorización SEC." : d.inyeccionCeroAutorizadaSEC ? "Declarado." : "El sistema debe estar autorizado."));
    const tMax = tiempoMaxInyeccionCeroS(d.potenciaGeneracionKw);
    out.push(hz("N09-6.7.3", P, "6.7.3", "bloqueante", `Inyección cero: actuación ≤ ${tMax} s y ajustes ≤ 2 % de la potencia nominal`, menorOIgual(d.inyeccionCeroTiempoS, tMax), `Declarado ${mostrar(d.inyeccionCeroTiempoS, "s")}.`));
  }
  if (d.potenciaGeneracionKw > POTENCIA_MIN_MONITOREO_GENERACION_KW) {
    out.push(hz("N09-8.2", P, "8.2", "bloqueante", "Más de 30 kW: equipo de monitoreo exclusivo de la generación, en el tablero de autogeneración y rotulado", d.equipoMonitoreoGeneracion,
      d.equipoMonitoreoGeneracion === undefined ? "No declarado." : d.equipoMonitoreoGeneracion ? "Declarado." : "Falta el equipo de monitoreo."));
  }
  if (d.potenciaGeneracionKw > POTENCIA_RESPONSABLE_TECNICO_KW) {
    out.push(hz("N09-9.6", P, "9.6", "bloqueante", "Más de 300 kW: responsable técnico designado", d.responsableTecnicoDesignado,
      d.responsableTecnicoDesignado === undefined ? "No declarado." : d.responsableTecnicoDesignado ? "Designado." : "Falta designar al responsable técnico."));
  }
  out.push(hz("N09-11.2", P, "11.2–11.3", "bloqueante", `Placa «${PLACA_EMPALME.texto}» en la caja de empalme (≥ ${PLACA_EMPALME.minAnchoMm} × ${PLACA_EMPALME.minAltoMm} mm, letra ≥ ${PLACA_EMPALME.minLetraMm} mm)`, d.placaEnCajaEmpalme,
    d.placaEnCajaEmpalme === undefined ? "No declarada." : d.placaEnCajaEmpalme ? "Declarada." : "Falta la placa."));
  out.push(hz("N09-5.7", P, "5.7 · 5.8", "informativa", "Comunicación de energización ante la Superintendencia antes de la puesta en servicio", null,
    "Adjuntar factibilidad técnica, estudios y datos técnicos; luego notificar la entrada en operación a la distribuidora (5.10)."));
  return out;
}
