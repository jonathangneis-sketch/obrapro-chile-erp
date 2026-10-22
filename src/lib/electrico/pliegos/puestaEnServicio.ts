/**
 * RIC N°19 — Puesta en servicio (Res. Ex. SEC N°33.877/2020).
 * Inspección (6), pruebas y ensayos (7), tipos de verificación (8) y
 * declaración de puesta en servicio (9). Tablas 19.1 y 19.2.1.
 *
 * Los valores medidos en obra los declara el instalador; este módulo los
 * contrasta con los límites del pliego. Sin medición declarada → «verificar».
 */

import { crearHallazgo as hz, mostrar } from "./hallazgoBase";
import type { HallazgoRIC } from "./verificador";

export type TensionCircuitoAislamiento = "MBT" | "HASTA_500V" | "SOBRE_500V";

/** Tabla 19.1 — tensión de ensayo en c.c. (V) y resistencia de aislamiento mínima (MΩ), 1 minuto (7.3.2). */
export function aislamientoMinimo(tipo: TensionCircuitoAislamiento): { tensionEnsayoV: number; minMOhm: number } {
  if (tipo === "MBT") return { tensionEnsayoV: 250, minMOhm: 0.25 };
  if (tipo === "HASTA_500V") return { tensionEnsayoV: 500, minMOhm: 0.5 };
  return { tensionEnsayoV: 1000, minMOhm: 1.0 };
}

/** 7.3.6 — con equipos que no se pueden desconectar, tensión reducida a 250 V c.c. pero mínimo 1 MΩ. */
export const AISLAMIENTO_TENSION_REDUCIDA = { tensionEnsayoV: 250, minMOhm: 1.0 } as const;

export type CurvaMagnetotermico = "B" | "C" | "D";

/**
 * Tabla 19.2.1 — Zs máxima (Ω) en 220 V L-N, actuación en 0,2 s.
 * Clave: corriente nominal In (A). Valores transcritos tal cual del pliego.
 */
const ZS_MAX_OHM: Record<CurvaMagnetotermico, Record<number, number>> = {
  B: { 2: 22, 4: 11, 6: 7.3, 10: 4.4, 16: 2.8, 20: 2.2, 25: 1.8, 32: 1.4, 35: 1.3, 40: 1.1, 50: 0.9, 63: 0.7 },
  C: { 2: 11, 4: 5.5, 6: 3.65, 10: 2.2, 16: 1.4, 20: 1.1, 25: 0.9, 32: 0.7, 35: 0.65, 40: 0.55, 50: 0.45, 63: 0.35 },
  D: { 2: 5.5, 4: 2.8, 6: 1.83, 10: 1.1, 16: 0.7, 20: 0.55, 25: 0.45, 32: 0.34, 35: 0.31, 40: 0.27, 50: 0.22, 63: 0.17 },
};

/** Zs máxima de la Tabla 19.2.1, o `undefined` si la In no figura en la tabla. */
export function zsMaximaOhm(curva: CurvaMagnetotermico, inA: number): number | undefined {
  return ZS_MAX_OHM[curva][inA];
}

/** Anexo 19.2 (TT) — impedancia de bucle de defecto inferior a 80 Ω. */
export const ZS_TT_MAX_OHM = 80;
/** 7.6.6.4 — con doble protección diferencial (≤ 300 mA la máxima), bucle ≤ 80 Ω sin importar In. */
export const ZS_DOBLE_DIFERENCIAL_MAX_OHM = 80;
export const SENSIBILIDAD_MAX_DOBLE_DIFERENCIAL_MA = 300;

/** 7.6.4.2 — límite de R_A × I_d (V): CA 50 V (25 V a la intemperie/húmedo), CC 120 V (60 V). */
export function limiteRaIdVoltios(red: "CA" | "CC", intemperieOHumedo: boolean): number {
  if (red === "CA") return intemperieOHumedo ? 25 : 50;
  return intemperieOHumedo ? 60 : 120;
}

/** 7.2.1 — fuente de ensayo de continuidad: 4 V a 24 V en vacío y al menos 0,2 A. */
export const CONTINUIDAD = { tensionVacioMinV: 4, tensionVacioMaxV: 24, corrienteMinA: 0.2 } as const;

/** 9.1.1 — la comunicación de puesta en servicio se declara con 15 días hábiles de anticipación. */
export const DIAS_HABILES_ANTICIPACION_DECLARACION = 15;

/** Ensayos de 7.1.3, en el orden exigido por el pliego. */
export const ENSAYOS_7_1_3 = [
  ["7.1.3.1", "Continuidad de conductores de protección y uniones equipotenciales"],
  ["7.1.3.2", "Resistencia de aislamiento"],
  ["7.1.3.3", "Separación de circuitos (MBTS/MBTP/separación eléctrica)"],
  ["7.1.3.4", "Resistencia/impedancia de suelos y paredes"],
  ["7.1.3.5", "Protección o desconexión automática de la alimentación"],
  ["7.1.3.6", "Protección complementaria"],
  ["7.1.3.7", "Polaridad"],
  ["7.1.3.8", "Orden de las fases"],
  ["7.1.3.9", "Caída de tensión"],
  ["7.1.3.10", "Pruebas de funcionalidad"],
  ["7.1.3.11", "Niveles de iluminación y ensayos de emergencia/señalética de evacuación"],
] as const;
export type NumeralEnsayo = (typeof ENSAYOS_7_1_3)[number][0];

export interface MedicionAislamiento {
  circuito: string;
  tipo: TensionCircuitoAislamiento;
  medidoMOhm?: number;
  /** 7.3.6 — se usó tensión reducida (250 V) por no poder desconectar equipos. */
  tensionReducida?: boolean;
}

export interface MedicionBucle {
  circuito: string;
  curva: CurvaMagnetotermico;
  inA: number;
  zsMedidaOhm?: number;
}

export interface DatosPuestaEnServicio {
  /** 5.4 · 8.1.1.2 — verificación por instalador autorizado de la clase que corresponda. */
  verificadoPorInstaladorAutorizado?: boolean;
  /** 6.1 — inspección inicial hecha antes de alimentar la instalación. */
  inspeccionAntesDeEnergizar?: boolean;
  /** 7.1.3 — ensayos realizados (por numeral). Los que no apliquen se marcan `null`. */
  ensayos?: Partial<Record<NumeralEnsayo, boolean | null>>;
  /** 7.1.3 — los ensayos se hicieron en el orden del pliego. */
  ensayosEnOrden?: boolean;
  continuidad?: { tensionVacioV?: number; corrienteA?: number };
  aislamiento?: MedicionAislamiento[];
  esquemaTierra?: "TN-S" | "TN-C-S" | "TN-C" | "TT" | "IT";
  bucle?: MedicionBucle[];
  /** Anexo 19.2 TT — Zs medida del esquema TT. */
  zsTTOhm?: number;
  /** 7.6.6.4 — doble protección diferencial en el camino de retorno. */
  dobleDiferencial?: { sensibilidadMaxMa: number; zsMedidaOhm?: number };
  /** 7.6.4.2 — IT: R_A × I_d. */
  it?: { red: "CA" | "CC"; intemperieOHumedo: boolean; raOhm?: number; idA?: number };
  /** 7.6.7 — protectores diferenciales verificados con instrumento IEC 61557-6. */
  diferencialesVerificados?: boolean;
  /** 7.1.5 — instalaciones RIC N°15 / N°09: ensayos con procedimiento específico de la SEC. */
  incluyeRecargaVEOAutogeneracion?: boolean;
  /** 8.1.2.3 — informe de verificación inicial por tablero. */
  informeVerificacionInicialPorTablero?: boolean;
  /** 8.1.2.3 — informe fotográfico de ensayos y etapas de ejecución. */
  informeFotografico?: boolean;
  /** 9.2.8.1 — planos as-built y memoria según RIC N°18. */
  asBuiltYMemoria?: boolean;
  /** 9.2.8.2 — declaración del instalador. */
  declaracionInstalador?: boolean;
  /** 9.2.8.4 — certificados de tercera parte cuando corresponden. */
  certificadosTerceraParte?: boolean | null;
  /** 9.1.1 — días hábiles de anticipación con que se comunica a la SEC. */
  diasHabilesAnticipacion?: number;
  /** 9.2.1 — Informe de Condiciones Previas / Factibilidad Técnica de Suministro solicitado a la distribuidora. */
  factibilidadTecnicaSolicitada?: boolean;
  /** 9.2.3 — instalaciones de varios instaladores en un mismo alimentador. */
  variosInstaladores?: boolean;
  instaladorCoordinador?: boolean;
}

export function verificarPuestaEnServicioRIC19(d: DatosPuestaEnServicio): HallazgoRIC[] {
  const P = "RIC N°19";
  const out: HallazgoRIC[] = [];
  const decl = (v: boolean | null | undefined, ok: string, no: string) => (v === undefined ? "No declarado." : v === null ? "No aplica." : v ? ok : no);

  out.push(hz("N19-5.4", P, "5.4 · 8.1.1.2", "bloqueante", "Verificación por instalador eléctrico autorizado de la clase correspondiente", d.verificadoPorInstaladorAutorizado,
    decl(d.verificadoPorInstaladorAutorizado, "Declarado.", "La verificación debe hacerla un instalador autorizado.")));
  out.push(hz("N19-6.1", P, "6.1", "bloqueante", "Inspección inicial previa a pruebas y ensayos, antes de alimentar la instalación", d.inspeccionAntesDeEnergizar,
    decl(d.inspeccionAntesDeEnergizar, "Declarada.", "La inspección debe preceder a las pruebas y a la energización.")));

  // 7.1.3 — ensayos
  for (const [num, nombre] of ENSAYOS_7_1_3) {
    const v = d.ensayos?.[num];
    out.push(hz(`N19-${num}`, P, num, "advertencia", `Ensayo: ${nombre}`, v, decl(v, "Realizado.", "No realizado.")));
  }
  out.push(hz("N19-7.1.3-orden", P, "7.1.3", "advertencia", "Los ensayos se realizan en el orden indicado (7.1.3.1 a 7.1.3.11)", d.ensayosEnOrden,
    decl(d.ensayosEnOrden, "En orden.", "Fuera del orden exigido.")));

  // 7.2.1 continuidad
  const cont = d.continuidad;
  if (cont) {
    const tensionOk =
      cont.tensionVacioV === undefined ? undefined : cont.tensionVacioV >= CONTINUIDAD.tensionVacioMinV && cont.tensionVacioV <= CONTINUIDAD.tensionVacioMaxV;
    const corrOk = cont.corrienteA === undefined ? undefined : cont.corrienteA >= CONTINUIDAD.corrienteMinA;
    const ok = tensionOk === undefined || corrOk === undefined ? undefined : tensionOk && corrOk;
    out.push(hz("N19-7.2.1", P, "7.2.1", "advertencia", "Ensayo de continuidad con fuente de 4 a 24 V en vacío y ≥ 0,2 A", ok,
      `Tensión en vacío ${mostrar(cont.tensionVacioV, "V")}, corriente ${mostrar(cont.corrienteA, "A")}.`));
  }

  // 7.3 / Tabla 19.1 aislamiento
  for (const m of d.aislamiento ?? []) {
    const lim = m.tensionReducida ? AISLAMIENTO_TENSION_REDUCIDA : aislamientoMinimo(m.tipo);
    out.push(hz(`N19-7.3-${m.circuito}`, P, m.tensionReducida ? "7.3.6" : "7.3.2 · Tabla 19.1", "bloqueante",
      `${m.circuito}: aislamiento ≥ ${lim.minMOhm} MΩ a ${lim.tensionEnsayoV} V c.c. durante 1 min`,
      m.medidoMOhm === undefined ? undefined : m.medidoMOhm >= lim.minMOhm,
      `Medido ${mostrar(m.medidoMOhm, "MΩ")}.`));
  }

  // 7.6 desconexión automática
  const esq = d.esquemaTierra;
  if (esq === "TN-S" || esq === "TN-C-S" || esq === "TN-C") {
    for (const b of d.bucle ?? []) {
      const lim = zsMaximaOhm(b.curva, b.inA);
      if (lim === undefined) {
        out.push(hz(`N19-7.6.6-${b.circuito}`, P, "7.6.6 · Tabla 19.2.1", "informativa", `${b.circuito}: Zs máxima — ${b.inA} A curva ${b.curva} no figura en la Tabla 19.2.1`, undefined,
          "Calcular Zs máxima con la corriente de actuación instantánea del dispositivo y el tiempo de corte del RIC N°05."));
      } else {
        out.push(hz(`N19-7.6.6-${b.circuito}`, P, "7.6.6 · Tabla 19.2.1", "bloqueante", `${b.circuito}: Zs ≤ ${lim} Ω (${b.inA} A, curva ${b.curva}, 220 V, 0,2 s)`,
          b.zsMedidaOhm === undefined ? undefined : b.zsMedidaOhm <= lim, `Zs medida ${mostrar(b.zsMedidaOhm, "Ω")}.`));
      }
    }
  }
  if (esq === "TT") {
    out.push(hz("N19-7.6.3-Zs", P, "Anexo 19.2 (TT)", "bloqueante", `Impedancia de bucle de defecto inferior a ${ZS_TT_MAX_OHM} Ω`,
      d.zsTTOhm === undefined ? undefined : d.zsTTOhm < ZS_TT_MAX_OHM, `Zs medida ${mostrar(d.zsTTOhm, "Ω")}.`));
  }
  if (d.dobleDiferencial) {
    const dd = d.dobleDiferencial;
    const ok = dd.zsMedidaOhm === undefined ? undefined : dd.sensibilidadMaxMa <= SENSIBILIDAD_MAX_DOBLE_DIFERENCIAL_MA && dd.zsMedidaOhm <= ZS_DOBLE_DIFERENCIAL_MAX_OHM;
    out.push(hz("N19-7.6.6.4", P, "7.6.6.4", "advertencia", "Con doble protección diferencial (≤ 300 mA): bucle ≤ 80 Ω sin importar In", ok,
      `Sensibilidad máxima ${dd.sensibilidadMaxMa} mA; Zs ${mostrar(dd.zsMedidaOhm, "Ω")}.`));
  }
  if (esq === "IT" && d.it) {
    const lim = limiteRaIdVoltios(d.it.red, d.it.intemperieOHumedo);
    const prod = d.it.raOhm === undefined || d.it.idA === undefined ? undefined : d.it.raOhm * d.it.idA;
    out.push(hz("N19-7.6.4.2", P, "7.6.4.2", "bloqueante", `Esquema IT (${d.it.red}): R_A × I_d ≤ ${lim} V`, prod === undefined ? undefined : prod <= lim,
      `R_A × I_d = ${prod === undefined ? "—" : `${prod.toFixed(1)} V`}.`));
  }
  out.push(hz("N19-7.6.7", P, "7.6.7", "bloqueante", "Funcionamiento de los protectores diferenciales verificado con instrumento IEC 61557-6", d.diferencialesVerificados,
    decl(d.diferencialesVerificados, "Verificados.", "Falta verificar los diferenciales.")));

  if (d.incluyeRecargaVEOAutogeneracion) {
    out.push(hz("N19-7.1.5", P, "7.1.5", "informativa", "Ensayos de RIC N°15 (recarga VE) y RIC N°09 (autogeneración) con procedimientos específicos de la SEC", null,
      "Los procedimientos de ensayo los fija la Superintendencia; no están codificados."));
  }

  // 8.1.2.3 informe
  out.push(hz("N19-8.1.2.3-1", P, "8.1.2.3 (1)", "bloqueante", "Informe de verificación inicial por tablero, con revisión documental, inspección y ensayos", d.informeVerificacionInicialPorTablero,
    decl(d.informeVerificacionInicialPorTablero, "Presente.", "Falta el informe por tablero.")));
  out.push(hz("N19-8.1.2.3-2", P, "8.1.2.3 (2)", "advertencia", "Informe fotográfico de cada prueba/ensayo y de las etapas de ejecución", d.informeFotografico,
    decl(d.informeFotografico, "Presente.", "Falta el informe fotográfico.")));

  // 9 declaración
  const dias = d.diasHabilesAnticipacion;
  out.push(hz("N19-9.1.1", P, "9.1.1", "bloqueante", `Comunicar la puesta en servicio con ${DIAS_HABILES_ANTICIPACION_DECLARACION} días hábiles de anticipación a la SEC`,
    dias === undefined ? undefined : dias >= DIAS_HABILES_ANTICIPACION_DECLARACION, `Anticipación declarada ${mostrar(dias, "días hábiles")}.`));
  out.push(hz("N19-9.2.1", P, "9.2.1", "advertencia", "Informe de Condiciones Previas / Factibilidad Técnica de Suministro solicitado a la distribuidora antes del proyecto", d.factibilidadTecnicaSolicitada,
    decl(d.factibilidadTecnicaSolicitada, "Solicitado.", "No se solicitó la factibilidad de suministro.")));
  if (d.variosInstaladores) {
    out.push(hz("N19-9.2.3", P, "9.2.3 · 9.2.5", "bloqueante", "Instalador coordinador (de la clase del total) cuando varios instaladores comparten un alimentador", d.instaladorCoordinador,
      decl(d.instaladorCoordinador, "Designado.", "Falta designar al instalador coordinador.")));
  }
  out.push(hz("N19-9.2.8.1", P, "9.2.8.1", "bloqueante", "Antecedentes: planos as-built y memoria explicativa según RIC N°18", d.asBuiltYMemoria, decl(d.asBuiltYMemoria, "Presentados.", "Faltan as-built y/o memoria.")));
  out.push(hz("N19-9.2.8.2", P, "9.2.8.2", "bloqueante", "Declaración del instalador autorizado (ejecución, pruebas y ensayos conforme al proyecto)", d.declaracionInstalador, decl(d.declaracionInstalador, "Presentada.", "Falta la declaración del instalador.")));
  out.push(hz("N19-9.2.8.4", P, "9.2.8.4", "advertencia", "Certificados de tercera parte, según corresponda", d.certificadosTerceraParte, decl(d.certificadosTerceraParte, "Presentados.", "Faltan certificados de tercera parte.")));
  return out;
}
