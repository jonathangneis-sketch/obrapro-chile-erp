/**
 * Emisión en LOTE de liquidaciones de un periodo: genera el PDF oficial y avisa
 * por correo a cada trabajador, uno por uno.
 *
 * SERVER-ONLY. Diseñado para no pasar de los límites de una función serverless
 * ni de la cuota del proveedor de correo (Resend ≈ 2 envíos/s):
 *
 *  · Serie, no paralelo, con una pausa entre trabajadores.
 *  · Cada llamada procesa como máximo `MAX_POR_LLAMADA` liquidaciones y devuelve
 *    un cursor (`siguiente`) para que el cliente continúe.
 *  · Idempotente: lo ya avisado (`notificadaEn`) y lo ya firmado no se vuelve a
 *    emitir, salvo que se pida `reintentar`. Repetir la llamada tras un corte no
 *    manda correos dobles.
 *  · Un fallo de un trabajador no detiene al resto: cada uno queda con su
 *    resultado.
 */
import { liquidacionAdminRepository } from "@/lib/repositories/LiquidacionAdminRepository";
import { liquidacionEmisionService } from "@/lib/services/liquidacionEmisionService";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

export const MAX_POR_LLAMADA = 20;
/** ~2 correos por segundo es el tope de Resend: se deja margen. */
export const PAUSA_ENTRE_ENVIOS_MS = 600;

export type EstadoLote =
  | "enviada"
  | "sin_correo"
  | "error"
  | "omitida_firmada"
  | "omitida_ya_enviada";

export interface ResultadoLoteFila {
  liquidacionId: string;
  trabajador: string;
  estado: EstadoLote;
  detalle?: string;
}

export interface ResultadoLote {
  periodo: string;
  /** Liquidaciones que quedaban por revisar al empezar esta llamada. */
  pendientesAlEmpezar: number;
  resultados: ResultadoLoteFila[];
  /** Cursor para la siguiente llamada; `null` cuando ya no queda nada. */
  siguiente: string | null;
}

/**
 * Orden estable (por id) y corte por cursor: lo que sigue después de `desde`.
 * Pura, para poder probarla sin Firestore.
 */
export function ordenarDesde(
  liquidaciones: LiquidacionSueldo[],
  desde?: string,
): LiquidacionSueldo[] {
  return [...liquidaciones]
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((l) => !desde || l.id > desde);
}

/** ¿Hay que emitir/avisar esta liquidación en el lote? Si no, por qué se omite. */
export function clasificarParaLote(
  l: LiquidacionSueldo,
  reintentar: boolean,
): "procesar" | "omitida_firmada" | "omitida_ya_enviada" {
  if (l.firmadaEn) return "omitida_firmada";
  if (l.notificadaEn && !reintentar) return "omitida_ya_enviada";
  return "procesar";
}

export interface LoteInput {
  organizationId: string;
  periodo: string;
  actorUid: string;
  actorRol?: string;
  appOrigin: string;
  ipCliente?: string;
  reintentar?: boolean;
  desde?: string;
  /** Solo para pruebas. */
  pausaMs?: number;
  maxPorLlamada?: number;
}

const dormir = (ms: number) =>
  ms > 0 ? new Promise<void>((r) => setTimeout(r, ms)) : Promise.resolve();

export const liquidacionLoteService = {
  async emitirLote(input: LoteInput): Promise<ResultadoLote> {
    const maximo = input.maxPorLlamada ?? MAX_POR_LLAMADA;
    const pausa = input.pausaMs ?? PAUSA_ENTRE_ENVIOS_MS;
    const reintentar = Boolean(input.reintentar);

    const todas = await liquidacionAdminRepository.listLiquidacionesPorPeriodo(
      input.organizationId,
      input.periodo,
    );
    const cola = ordenarDesde(todas, input.desde);

    const resultados: ResultadoLoteFila[] = [];
    let procesadasConEnvio = 0;
    let ultimoId: string | null = null;
    let indice = 0;

    for (; indice < cola.length; indice++) {
      const liq = cola[indice];
      const clase = clasificarParaLote(liq, reintentar);
      if (clase !== "procesar") {
        // Las omitidas no cuentan para el tope: son gratis.
        resultados.push({
          liquidacionId: liq.id,
          trabajador: liq.trabajadorNombre,
          estado: clase,
        });
        ultimoId = liq.id;
        continue;
      }
      if (procesadasConEnvio >= maximo) break;

      if (procesadasConEnvio > 0) await dormir(pausa);
      procesadasConEnvio++;
      ultimoId = liq.id;

      try {
        const r = await liquidacionEmisionService.emitirYNotificar({
          liquidacionId: liq.id,
          organizationId: input.organizationId,
          actorUid: input.actorUid,
          actorRol: input.actorRol,
          appOrigin: input.appOrigin,
          ipCliente: input.ipCliente,
          notificar: true,
        });
        if (!r.ok) {
          resultados.push({
            liquidacionId: liq.id,
            trabajador: liq.trabajadorNombre,
            estado: r.motivo === "ya_firmada" ? "omitida_firmada" : "error",
            detalle: r.motivo,
          });
        } else if (r.correo?.enviado) {
          resultados.push({
            liquidacionId: liq.id,
            trabajador: liq.trabajadorNombre,
            estado: "enviada",
            detalle: r.correo.destinatario,
          });
        } else if (r.correo?.destinatario) {
          resultados.push({
            liquidacionId: liq.id,
            trabajador: liq.trabajadorNombre,
            estado: "error",
            detalle: r.correo.error,
          });
        } else {
          resultados.push({
            liquidacionId: liq.id,
            trabajador: liq.trabajadorNombre,
            estado: "sin_correo",
            detalle: r.correo?.error,
          });
        }
      } catch (err) {
        console.error("[liquidacionLoteService] Falló", liq.id, err);
        resultados.push({
          liquidacionId: liq.id,
          trabajador: liq.trabajadorNombre,
          estado: "error",
          detalle: "Error interno al emitir.",
        });
      }
    }

    return {
      periodo: input.periodo,
      pendientesAlEmpezar: cola.length,
      resultados,
      siguiente: indice < cola.length ? ultimoId : null,
    };
  },
};
