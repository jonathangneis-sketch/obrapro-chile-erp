import { TableroAuditResult, RICCircuitComputed } from "./electric";

export type ConformitySeverity = "bloqueante" | "advertencia" | "desviacion" | "omitir";
export type ConformityStatus = "conforme" | "no_conforme" | "advertencia" | "desviacion" | "pendiente";

export interface RicRuleResult {
  ok: boolean;
  msg: string;
  det: string;
  warn?: boolean;
  supuesto?: boolean;
}

export interface RicRule {
  id: string;
  ref: string;
  ambito: "tablero" | "circuito" | "empalme" | "spt" | "global";
  sev: ConformitySeverity;
  aplica: string[]; // e.g. ["nueva", "remodelacion", "regularizacion"]
  enReg: ConformitySeverity;
  verificada: boolean;
  activa: boolean;
  severidadSiSupuesto?: ConformitySeverity;
  eval: (ctx: RicRuleContext) => RicRuleResult | null;
}

export interface RicRuleContext {
  tot: { pi: number; pd: number; I: number; n: number };
  circuitos: RICCircuitComputed[];
  tablero: {
    nombre: string;
    tipo: string;
    ip: string;
    altura: number;
    /**
     * Declaraciones del proyectista sobre el tablero. `undefined` = sin declarar:
     * la regla queda «por verificar», nunca se da por cumplida.
     */
    omnipolar: boolean | undefined;
    piloto: boolean | undefined;
    instrumentos: boolean | undefined;
    itm_general: number;
    /** Icu del general declarado (kA); null = sin declarar (no se supone). */
    icu_gen: number | null;
  };
  /** Icc en el empalme informada por la distribuidora (kA); null = sin declarar. */
  empalme: { icc_valor: number | null; icc_origen: string };
  sistema: { tipo_uso: string };
  meta: { tipo_trabajo: string; licencia: string };
}

export const RIC_REGLAS: RicRule[] = [
  {
    id: "RESERVA_TABLERO_25",
    ref: "RIC N°02, 6.1.16.3",
    ambito: "tablero",
    sev: "bloqueante",
    aplica: ["nueva"],
    enReg: "desviacion",
    verificada: true,
    activa: true,
    eval: (ctx) => {
      if (ctx.meta.tipo_trabajo !== "nueva") return null;
      // Cálculo simplificado de reserva 25%
      const reserva = Math.ceil(ctx.tot.n * 0.25);
      return {
        ok: true,
        warn: true,
        msg: `Reserva 25% exigida: prever ${reserva} módulo(s) libres en total (se confirma en el armado del tablero).`,
        det: `RIC N°02 6.1.16.3: se debe dejar espacio libre disponible para futuras ampliaciones de al menos un 25%.`
      };
    }
  },
  {
    id: "OMNIPOLAR_GENERAL",
    ref: "RIC N°02, 6.6.2",
    ambito: "tablero",
    sev: "bloqueante",
    aplica: ["nueva", "remodelacion", "regularizacion"],
    enReg: "desviacion",
    verificada: true,
    activa: true,
    eval: (ctx) => {
      const n = ctx.tot.n;
      if (n <= 3) return { ok: true, msg: `Tablero domiciliario de ${n} circuitos: omnipolar general no exigido (excepción ≤3 circuitos).`, det: "" };
      if (ctx.tablero.omnipolar === undefined) {
        return {
          ok: true,
          warn: true,
          supuesto: true,
          msg: `Interruptor general omnipolar por verificar: obligatorio con ${n}>3 circuitos y aún no se declara.`,
          det: `Declararlo en «Cálculo». Excepción solo para domiciliarios hasta 3 circuitos.`
        };
      }
      return {
        ok: ctx.tablero.omnipolar,
        msg: ctx.tablero.omnipolar ? `Interruptor general omnipolar declarado (corta todos los activos incl. neutro).` : `Falta interruptor general omnipolar. Obligatorio con ${n}>3 circuitos.`,
        det: `Excepción solo para domiciliarios hasta 3 circuitos.`
      };
    }
  },
  {
    id: "PILOTO_FASE",
    ref: "RIC N°02, 6.2.14",
    ambito: "tablero",
    sev: "bloqueante",
    aplica: ["nueva", "remodelacion", "regularizacion"],
    enReg: "desviacion",
    verificada: true,
    activa: true,
    eval: (ctx) => {
      const n = ctx.tot.n;
      if (n <= 3) return { ok: true, msg: `≤3 circuitos: luz piloto no exigida (excepción domiciliaria).`, det: "" };
      if (ctx.tablero.piloto === undefined) {
        return {
          ok: true,
          warn: true,
          supuesto: true,
          msg: `Luz piloto por fase por verificar: obligatoria con ${n}>3 circuitos y aún no se declara.`,
          det: `Declararla en «Cálculo».`
        };
      }
      return {
        ok: ctx.tablero.piloto,
        msg: ctx.tablero.piloto ? `Luz piloto de presencia de energía por fase declarada.` : `Falta indicador visual / luz piloto por fase. Obligatorio con ${n}>3 circuitos.`,
        det: ""
      };
    }
  },
  {
    id: "MAX_25_CIRCUITOS",
    ref: "RIC N°02, 6.6.1",
    ambito: "tablero",
    sev: "bloqueante",
    aplica: ["nueva", "remodelacion", "regularizacion"],
    enReg: "bloqueante",
    verificada: true,
    activa: true,
    eval: (ctx) => {
      const n = ctx.tot.n;
      return {
        ok: n <= 25,
        msg: n <= 25 ? `${n} circuitos por protección general (máx. 25).` : `${n} circuitos supera el máximo de 25 por protección general.`,
        det: ""
      };
    }
  },
  {
    id: "INSTRUMENTOS_100A",
    ref: "RIC N°02, 6.2.13",
    ambito: "tablero",
    sev: "advertencia",
    aplica: ["nueva", "remodelacion"],
    enReg: "omitir",
    verificada: true,
    activa: true,
    eval: (ctx) => {
      const itmGeneral = ctx.tablero.itm_general || 0;
      if (itmGeneral < 100) return null;
      if (ctx.tablero.instrumentos === undefined) {
        return {
          ok: true,
          warn: true,
          supuesto: true,
          msg: `Instrumentos de medida (V e I por fase) por verificar: exigidos con general ≥100 A y aún no se declaran.`,
          det: `Declararlos en «Cálculo».`
        };
      }
      return {
        ok: ctx.tablero.instrumentos,
        msg: ctx.tablero.instrumentos ? `Instrumentos de medida (V e I por fase) declarados.` : `Tablero ≥100 A: deben instalarse instrumentos de medida de tensión y corriente por fase.`,
        det: ""
      };
    }
  }
];

export function runRicRules(ctx: RicRuleContext) {
  const out = [];
  for (const R of RIC_REGLAS) {
    if (!R.activa) continue;
    if (!R.aplica.includes(ctx.meta.tipo_trabajo)) continue;
    let res;
    try { res = R.eval(ctx); } catch (e) { res = null; }
    if (!res) continue;

    let sevBase = R.sev;
    if (res.supuesto && R.severidadSiSupuesto) sevBase = R.severidadSiSupuesto;

    let estado: ConformityStatus;
    if (res.ok) {
      if (res.warn) estado = "advertencia";
      else if (R.verificada === false) estado = "pendiente";
      else estado = "conforme";
    } else {
      if (ctx.meta.tipo_trabajo === "regularizacion") {
        if (R.enReg === "bloqueante") estado = "no_conforme";
        else if (R.enReg === "desviacion") estado = "desviacion";
        else estado = "advertencia";
      } else {
        estado = (sevBase === "bloqueante") ? "no_conforme" : "advertencia";
      }
    }
    out.push({ ...R, res, estado, sevEff: sevBase });
  }
  return out;
}
