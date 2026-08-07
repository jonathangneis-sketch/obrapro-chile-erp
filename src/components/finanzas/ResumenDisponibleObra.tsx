"use client";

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
 * + utilidad + IVA (cierre NCh 1156).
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
  costoComprometido?: number;
  costoIncurridoTotal?: number;
}

export interface ResumenCostos {
  /** Costo directo presupuestado (Σ cantidad × precio unitario). */
  presupuestado: number;
  /** Aprobado en OC y aún no recibido/consumido. */
  comprometido: number;
  /** Consumido realmente en obra. */
  gastado: number;
  /** presupuestado − comprometido − gastado. Puede ser negativo. */
  disponible: number;
  /** Porcentaje del costo directo ya usado (comprometido + gastado). */
  consumidoPct: number;
}

/**
 * Calcula el resumen. Exportado aparte de la UI para poder testearlo sin
 * montar React.
 */
export function calcularResumenCostos(
  partidas: PartidaCostos[],
): ResumenCostos {
  let presupuestado = 0;
  let comprometido = 0;
  let gastado = 0;

  for (const p of partidas) {
    presupuestado += p.cantidad * p.precioUnitario;
    comprometido += p.costoComprometido ?? 0;
    gastado += p.costoIncurridoTotal ?? 0;
  }

  const disponible = presupuestado - comprometido - gastado;
  const consumidoPct =
    presupuestado > 0 ? ((comprometido + gastado) / presupuestado) * 100 : 0;

  return { presupuestado, comprometido, gastado, disponible, consumidoPct };
}

function formatCLP(n: number): string {
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);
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
    ? "var(--danger, #D64545)"
    : enRiesgo
      ? "var(--warning, #C77700)"
      : "var(--success, #2E9E6B)";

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
          fontSize: 9.5,
          fontWeight: 700,
          letterSpacing: "0.09em",
          textTransform: "uppercase",
          color: "var(--text-muted)",
          marginBottom: 5,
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
            fontSize: 9.5,
            color: "var(--text-muted)",
            marginTop: 3,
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
          gap: 4,
          padding: 10,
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
            padding: "9px 14px",
            background: `color-mix(in srgb, ${colorDisponible} 8%, transparent)`,
            borderTop: "1px solid var(--border-subtle)",
          }}
        >
          {sobregirado ? (
            <AlertTriangle
              size={13}
              style={{ color: colorDisponible, flexShrink: 0, marginTop: 1 }}
            />
          ) : (
            <TrendingDown
              size={13}
              style={{ color: colorDisponible, flexShrink: 0, marginTop: 1 }}
            />
          )}
          <span
            style={{
              fontSize: 10.5,
              color: "var(--text-secondary)",
              lineHeight: 1.5,
            }}
          >
            {sobregirado ? (
              <>
                <strong style={{ color: "var(--text-primary)" }}>
                  Costo directo sobregirado en {formatCLP(Math.abs(r.disponible))}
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
