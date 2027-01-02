"use client";
import { ordenesEnOtraMoneda } from "@/lib/domain/proyectos/costoDirecto";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

/**
 * ResumenDisponibleObra — Presupuesto · Comprometido · Gastado · Disponible
 *
 * ── Por qué existe (07-ago-2026) ──────────────────────────────────────────────
 * Hasta ahora el presupuesto solo mostraba el total contractual. El dinero ya
 * comprometido por órdenes de compra aprobadas no se veía en ninguna parte, así
 * que aprobar cinco OC grandes dejaba el presupuesto viéndose sano hasta que
 * llegaban todas juntas — el escenario clásico de sobregiro.
 *
 * `costoComprometido` empezó a persistirse en `presupuesto_partidas` con la
 * cascada de aprobación de OC (`procesarAprobacionCascade`). Este componente
 * es el que finalmente lo pone frente al administrador de obra.
 *
 * ── Corrección importante de criterio contable ────────────────────────────────
 * Los costos comprometido e incurrido son COSTO DIRECTO (lo que se paga a
 * proveedores y se consume en obra). El "total del presupuesto" que muestra el
 * panel es el total CONTRACTUAL: costo directo + gastos generales + imprevistos
 * + utilidad + IVA (cierre financiero).
 *
 * Restar costos directos de un total contractual daría un disponible
 * falsamente alto — justo el error que este componente existe para evitar. Por
 * eso la comparación se hace SIEMPRE contra el costo directo presupuestado.
 * El total contractual se muestra aparte, como referencia, nunca como base del
 * cálculo de disponible.
 */

import { useMemo } from "react";
import { motion } from "framer-motion";
import { TrendingDown, AlertTriangle } from "lucide-react";

export interface PartidaCostos {
  cantidad: number;
  precioUnitario: number;
  /**
   * @deprecated Como fuente de verdad. Se conserva solo como caché para el
   * Cost Ledger y la trazabilidad — ver la nota "Fuente única" más abajo.
   * El comprometido que muestra la UI se DERIVA de los ítems de OC.
   */
  costoComprometido?: number;
  costoIncurridoTotal?: number;
}

/** Ítem de OC, en la forma mínima que necesita el cálculo. */
export interface ItemOCCostos {
  partidaId?: string;
  cantidad: number;
  precioUnitario: number;
  /** Porcentaje 0-100. */
  descuento?: number;
  cantidadRecibidaAcumulada?: number;
}

/** OC en la forma mínima que necesita el cálculo. */
export interface OrdenCompraCostos {
  id?: string;
  estado: string;
  /** Sin dato = pesos. */
  moneda?: string;
  items: ItemOCCostos[];
}

/** Gasto (factura/boleta) en la forma mínima que necesita el cálculo. */
export interface GastoCostos {
  montoNeto: number;
  /** OC de origen. Si existe, su costo YA entró por bodega: no se vuelve a sumar. */
  ocId?: string;
}

export interface ResumenCostos {
  /** Costo directo presupuestado (Σ cantidad × precio unitario). */
  presupuestado: number;
  /** Comprometido imputado a una partida del presupuesto. */
  comprometidoImputado: number;
  /** Comprometido de ítems de OC SIN partidaId — dinero real, sin imputar. */
  comprometidoSinImputar: number;
  /**
   * Informativo: lo ya recibido de ítems de OC SIN partidaId, que está en bodega
   * sin imputar a una partida. NO entra al gastado: el costo se reconoce cuando
   * el material sale de bodega a una partida.
   */
  recibidoSinImputar: number;
  /** OC vigentes en UF o dólares: no guardan tipo de cambio y quedan fuera de los montos. */
  ocsEnOtraMoneda: number;
  /** Total comprometido. Alias histórico: `comprometido`. */
  comprometidoTotal: number;
  /** @deprecated Usar `comprometidoTotal`. Se mantiene por compatibilidad. */
  comprometido: number;
  /** Consumido realmente en obra. */
  gastado: number;
  /** presupuestado − comprometidoTotal − gastado. Puede ser negativo. */
  disponible: number;
  /** Porcentaje del costo directo ya usado (comprometido + gastado). */
  consumidoPct: number;
}

/**
 * Estados de OC que comprometen presupuesto.
 *
 * OJO: NO incluye `PENDIENTE_APROBACION`. El compromiso nace con la aprobación
 * (`procesarAprobacionCascade` corre al pasar a APROBADA); una OC que aún espera
 * visto bueno no ha comprometido nada y contarla infla el consumido. El código
 * anterior usaba `estado !== "BORRADOR" && estado !== "ANULADA"`, que sí la
 * incluía.
 *
 * `RECEPCIONADA` sí está: no hace falta excluirla porque sus ítems tendrán
 * `cantidadRecibidaAcumulada === cantidad` y aportarán 0 pendiente. Esa es la
 * ventaja de derivar en vez de acumular — el número se corrige solo.
 */
const ESTADOS_QUE_COMPROMETEN = [
  "APROBADA",
  "ENVIADA",
  "RECEPCIONADA_PARCIAL",
  "RECEPCIONADA",
];

/** Valor neto de un ítem: cantidad × precio × (1 − descuento). Sin IVA. */
function valorNeto(
  cantidad: number,
  precioUnitario: number,
  descuento = 0,
): number {
  return cantidad * precioUnitario * (1 - descuento / 100);
}

/**
 * Fuente ÚNICA de las métricas de costo de obra.
 *
 * ── Por qué esta función es la única implementación (2026-08-13) ─────────────
 * Existían TRES cálculos distintos del mismo par comprometido/incurrido —aquí,
 * en `finanzas/presupuestos/page.tsx` y en `PanelPresupuestoMaestro`— con
 * criterios incompatibles entre sí:
 *
 *   · IVA: aquí neto, en las otras dos `oc.total` (con IVA) → 19% de diferencia
 *     sistemática entre pantallas para la misma obra.
 *   · Universo: aquí solo lo imputado a partida; en las otras la OC completa.
 *   · Liberación: en las otras, una OC ya recepcionada y consumida seguía
 *     contando como comprometida para siempre.
 *   · Doble conteo: en las otras, `costoIncurridoTotal` (consumo de bodega)
 *     + `gastos.montoNeto` (la factura de ESE MISMO material) se sumaban juntos.
 *
 * Reglas que aplica ahora, y por qué:
 *
 * 1. TODO EN NETO. El IVA es crédito fiscal recuperable, no costo de obra.
 * 2. COMPROMETIDO = lo aprobado y AÚN NO RECIBIDO. Se deriva de los ítems de
 *    OC (`cantidad − cantidadRecibidaAcumulada`), no del rollup persistido
 *    `costoComprometido`. Un valor derivado no puede driftear: se recalcula del
 *    dato origen cada vez. El rollup queda como caché para el Cost Ledger.
 * 3. INCURRIDO = consumo imputado a partida
 *              + facturas SIN `ocId` (servicios, subcontratos, fletes: no
 *                entran por bodega, así que no están en `costoIncurridoTotal`)
 *    Lo ya recibido de ítems de OC SIN `partidaId` NO es incurrido: queda en
 *    bodega y entra a `costoIncurridoTotal` al salir hacia una partida. Se
 *    expone aparte en `recibidoSinImputar` (antes se sumaba aquí y se contaba
 *    dos veces en cuanto se consumía).
 *    Las facturas CON `ocId` no se suman: su costo ya entró por el consumo de
 *    bodega. Sumarlas sería contar el mismo peso dos veces.
 *
 * Es una función pura: se testea sin React ni Firestore.
 *
 * @param ocs   Si se omite, el comprometido cae al rollup persistido (modo
 *              degradado, para llamadores que aún no cargan OC).
 * @param gastos Si se omite, no se suman facturas.
 */
export function calcularResumenCostos(
  partidas: PartidaCostos[],
  ocs?: OrdenCompraCostos[],
  gastos?: GastoCostos[],
): ResumenCostos {
  let presupuestado = 0;
  let gastado = 0;
  let comprometidoRollup = 0;

  for (const p of partidas) {
    presupuestado += p.cantidad * p.precioUnitario;
    gastado += p.costoIncurridoTotal ?? 0;
    comprometidoRollup += p.costoComprometido ?? 0;
  }

  let comprometidoImputado = 0;
  let comprometidoSinImputar = 0;
  let recibidoSinImputar = 0;

  // UF 500 sumadas como $500 escondían la compra; se cuentan aparte y se avisa.
  const enOtraMoneda = ordenesEnOtraMoneda(ocs ?? []);
  let ocsEnOtraMoneda = 0;

  if (ocs) {
    for (const oc of ocs) {
      if ((oc.moneda ?? "CLP") !== "CLP") {
        if (ESTADOS_QUE_COMPROMETEN.includes(oc.estado)) ocsEnOtraMoneda++;
        continue;
      }
      // Anular el saldo de una OC no deshace lo que ya llegó: eso sigue siendo costo.
      const anulada = oc.estado === "ANULADA";
      if (!anulada && !ESTADOS_QUE_COMPROMETEN.includes(oc.estado)) continue;
      for (const item of oc.items ?? []) {
        const recibido = item.cantidadRecibidaAcumulada ?? 0;
        const pendiente = anulada ? 0 : Math.max(0, item.cantidad - recibido);
        const compromiso = valorNeto(
          pendiente,
          item.precioUnitario,
          item.descuento,
        );

        if (item.partidaId) {
          comprometidoImputado += compromiso;
        } else {
          comprometidoSinImputar += compromiso;
          // Lo ya recibido de un ítem sin partida queda EN BODEGA. Su costo entra
          // a `costoIncurridoTotal` cuando sale de bodega hacia una partida
          // (`bodegaMovimientoStock`), igual que en el EVM y la ficha. Sumarlo
          // también aquí lo contaba dos veces en cuanto se consumía. Se informa
          // aparte, sin entrar al gastado ni al disponible.
          recibidoSinImputar += valorNeto(recibido, item.precioUnitario, item.descuento);
        }
      }
    }
  } else {
    // Modo degradado: sin OC no se puede derivar, se usa la caché.
    comprometidoImputado = comprometidoRollup;
  }

  if (gastos) {
    for (const g of gastos) {
      if (g.ocId && !enOtraMoneda.has(g.ocId)) continue; // ya contabilizado vía consumo de bodega
      gastado += g.montoNeto ?? 0;
    }
  }

  const comprometidoTotal = comprometidoImputado + comprometidoSinImputar;
  const disponible = presupuestado - comprometidoTotal - gastado;
  const consumidoPct =
    presupuestado > 0
      ? ((comprometidoTotal + gastado) / presupuestado) * 100
      : 0;

  return {
    presupuestado,
    comprometidoImputado,
    comprometidoSinImputar,
    recibidoSinImputar,
    ocsEnOtraMoneda,
    comprometidoTotal,
    comprometido: comprometidoTotal,
    gastado,
    disponible,
    consumidoPct,
  };
}

/**
 * Obra sobrepasada: lo incurrido MÁS lo comprometido supera el costo directo
 * presupuestado. Es el mismo criterio que el «disponible» de
 * `calcularResumenCostos` (disponible < 0). Mirar solo lo incurrido escondía
 * las obras cuyas OC aprobadas ya excedían el presupuesto.
 */
export function esObraSobrepasada(f: {
  presupuestado: number;
  incurrido: number;
  comprometido: number;
}): boolean {
  return f.incurrido + f.comprometido > f.presupuestado;
}

function formatCLP(n: number): string {
  return formatCLPCanonical(n);
}

interface Props {
  partidas: PartidaCostos[];
}

export default function ResumenDisponibleObra({ partidas }: Props) {
  const r = useMemo(() => calcularResumenCostos(partidas), [partidas]);

  if (r.presupuestado <= 0) return null;

  const sobregirado = r.disponible < 0;
  // Sobre 85 % del costo directo consumido, la obra entra en zona de riesgo.
  const enRiesgo = !sobregirado && r.consumidoPct >= 85;

  const colorDisponible = sobregirado
    ? "var(--status-error)"
    : enRiesgo
      ? "var(--status-warning)"
      : "var(--status-success)";

  const celda = (
    etiqueta: string,
    valor: number,
    color: string,
    nota?: string,
    destacado = false,
  ) => (
    <div
      style={{
        flex: "1 1 150px",
        padding: destacado ? "12px 16px" : "12px 14px",
        background: destacado
          ? `color-mix(in srgb, ${color} 9%, transparent)`
          : "transparent",
        borderRadius: 10,
        border: destacado
          ? `1px solid color-mix(in srgb, ${color} 32%, transparent)`
          : "1px solid transparent",
      }}
    >
      <div
        style={{
          fontSize: "var(--tipo-caption)",
          fontWeight: 700,
          letterSpacing: "0.09em",
          textTransform: "uppercase",
          color: "var(--text-muted)",
          marginBottom: 8,
        }}
      >
        {etiqueta}
      </div>
      <div
        style={{
          fontSize: destacado ? 21 : 17,
          fontWeight: 800,
          fontVariantNumeric: "tabular-nums",
          fontFamily: "var(--font-mono, monospace)",
          color,
          lineHeight: 1.1,
        }}
      >
        {formatCLP(valor)}
      </div>
      {nota && (
        <div
          style={{
            fontSize: "var(--tipo-caption)",
            color: "var(--text-muted)",
            marginTop: 3.0,
          }}
        >
          {nota}
        </div>
      )}
    </div>
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      style={{
        background: "var(--bg-surface)",
        border: "1px solid var(--border-default)",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          padding: 8,
          alignItems: "stretch",
        }}
      >
        {celda(
          "Costo directo",
          r.presupuestado,
          "var(--text-primary)",
          "presupuestado",
        )}
        {celda(
          "Comprometido",
          r.comprometido,
          "var(--text-secondary)",
          "OC aprobadas, sin recibir",
        )}
        {celda(
          "Gastado",
          r.gastado,
          "var(--text-secondary)",
          "consumido en obra",
        )}
        {celda(
          "Disponible real",
          r.disponible,
          colorDisponible,
          `${r.consumidoPct.toFixed(1)} % del costo directo usado`,
          true,
        )}
      </div>

      {/* Barra de consumo */}
      <div
        style={{
          height: 5,
          background: "var(--bg-elevated)",
          overflow: "hidden",
          display: "flex",
        }}
      >
        <div
          style={{
            width: `${Math.min(100, (r.gastado / r.presupuestado) * 100)}%`,
            background: "var(--primary)",
            transition: "width var(--duration-normal, 175ms) ease",
          }}
          title="Gastado"
        />
        <div
          style={{
            width: `${Math.min(
              100,
              (r.comprometido / r.presupuestado) * 100,
            )}%`,
            background: "color-mix(in srgb, var(--primary) 45%, transparent)",
            transition: "width var(--duration-normal, 175ms) ease",
          }}
          title="Comprometido"
        />
      </div>

      {(sobregirado || enRiesgo) && (
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 8,
            padding: "8px 16px",
            background: `color-mix(in srgb, ${colorDisponible} 8%, transparent)`,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          {sobregirado ? (
            <AlertTriangle
              size={13}
              style={{ color: colorDisponible, flexShrink: 0, marginTop: 1.0 }}
            />
          ) : (
            <TrendingDown
              size={13}
              style={{ color: colorDisponible, flexShrink: 0, marginTop: 1.0 }}
            />
          )}
          <span
            style={{
              fontSize: "var(--tipo-caption)",
              color: "var(--text-secondary)",
              lineHeight: 1.5,
            }}
          >
            {sobregirado ? (
              <>
                <strong style={{ color: "var(--text-primary)" }}>
                  Costo directo sobregirado en{" "}
                  {formatCLP(Math.abs(r.disponible))}
                </strong>{" "}
                — lo comprometido y gastado supera lo presupuestado. Revisar
                órdenes de compra aprobadas antes de emitir nuevas.
              </>
            ) : (
              <>
                <strong style={{ color: "var(--text-primary)" }}>
                  Queda {(100 - r.consumidoPct).toFixed(1)} % del costo directo
                </strong>{" "}
                — considerando lo ya comprometido en órdenes de compra, no solo
                lo gastado.
              </>
            )}
          </span>
        </div>
      )}
    </motion.div>
  );
}
