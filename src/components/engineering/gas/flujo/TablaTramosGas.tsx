"use client";

/**
 * Tabla de tramos con la pérdida acumulada por recorrido y el recorrido
 * crítico. Sólo presenta `GasNetworkResult` (motor Renouard por recorrido).
 * La pérdida admisible (Tabla VIII) no está contrastada: queda «verificar».
 */

import { motion } from "framer-motion";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import { LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII } from "@/lib/engines/gas";
import type { GasNetworkResult } from "@/lib/domain/gas/types";

const pa = (n: number) => `${n.toFixed(1).replace(".", ",")} Pa`;
const mt = (n: number) => `${n.toFixed(2).replace(".", ",")} m`;

export default function TablaTramosGas({ red }: { red: GasNetworkResult }) {
  const porRecorrido = red.modoAcumulacion === "recorrido";
  const critico = red.recorridoCritico ?? null;
  const excede = red.deltaPTotalPa > red.deltaPMaxPermitidoPa;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
    >
      <B2BPanel relleno="normal" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
            Tramos y recorrido crítico
          </span>
          {porRecorrido ? (
            <B2BBadge tono="neutro">Acumulado por recorrido</B2BBadge>
          ) : (
            <B2BBadge tono="alerta">Sin nodos: suma en serie</B2BBadge>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 font-mono text-[11px] sm:grid-cols-3">
          <div>
            <span className="block text-[9.5px] uppercase text-[var(--text-muted)]">
              ΔP recorrido crítico
            </span>
            <span className="font-bold text-[var(--text-primary)]">
              {pa(red.deltaPTotalPa)}
            </span>
            {critico && (
              <span className="block text-[var(--text-secondary)]">
                {critico.nodos.join(" → ")}
              </span>
            )}
          </div>
          <div>
            <span className="block text-[9.5px] uppercase text-[var(--text-muted)]">
              Admisible (Tabla VIII)
            </span>
            <span className="text-[var(--text-primary)]">
              ≤ {red.deltaPMaxPermitidoPa} Pa de referencia
            </span>
            <span className="block">
              <B2BBadge tono={excede ? "alerta" : "neutro"}>
                {excede
                  ? "Supera la referencia"
                  : LIMITES_PERDIDA_VERIFICADOS_CONTRA_TABLA_VIII
                    ? "Dentro del límite"
                    : "Verificar · sin contrastar"}
              </B2BBadge>
            </span>
          </div>
          <div>
            <span className="block text-[9.5px] uppercase text-[var(--text-muted)]">
              Suma de todos los tramos
            </span>
            <span className="text-[var(--text-secondary)]">
              {pa(red.sumaTodosLosTramosPa ?? red.deltaPTotalPa)}
            </span>
            <span className="block text-[9.5px] text-[var(--text-muted)]">
              No es un recorrido: sólo referencia.
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-collapse font-mono text-[11px]">
            <thead>
              <tr className="border-b border-[var(--border-default)] text-left text-[9.5px] uppercase tracking-widest text-[var(--text-muted)]">
                <th scope="col" className="px-2 py-1.5">
                  Tramo
                </th>
                <th scope="col" className="px-2 py-1.5">
                  Nodos
                </th>
                <th scope="col" className="px-2 py-1.5 text-right">
                  L
                </th>
                <th scope="col" className="px-2 py-1.5 text-right">
                  ΔP tramo
                </th>
                <th scope="col" className="px-2 py-1.5 text-right">
                  ΔP recorrido
                </th>
              </tr>
            </thead>
            <tbody>
              {red.tramoResults.map((t) => {
                const enCritico = porRecorrido && t.enRecorridoCritico;
                return (
                  <tr
                    key={t.tramo.id}
                    className="border-b border-[var(--border-subtle)]"
                    style={
                      enCritico
                        ? {
                            background: "var(--bg-elevated)",
                            boxShadow: "inset 3px 0 0 var(--primary)",
                            color: "var(--text-primary)",
                          }
                        : { color: "var(--text-secondary)" }
                    }
                  >
                    <td className="px-2 py-1.5">
                      {t.tramo.nombre}
                      {t.esCritico && (
                        <B2BBadge tono="pro" className="ml-2">
                          Extremo crítico
                        </B2BBadge>
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      {t.tramo.desde && t.tramo.hasta
                        ? `${t.tramo.desde} → ${t.tramo.hasta}`
                        : "Sin registro"}
                    </td>
                    <td className="px-2 py-1.5 text-right">
                      {mt(t.tramo.longitudFisicaM)}
                    </td>
                    <td className="px-2 py-1.5 text-right">{pa(t.deltaPPa)}</td>
                    <td className="px-2 py-1.5 text-right">
                      {pa(t.deltaPAcumPa)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {porRecorrido && (red.recorridos?.length ?? 0) > 1 && (
          <details className="text-[11px] text-[var(--text-secondary)]">
            <summary className="cursor-pointer py-1 font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Recorridos hasta cada artefacto ({red.recorridos?.length})
            </summary>
            <ul className="mt-2 flex flex-col gap-1 font-mono">
              {red.recorridos?.map((r) => (
                <li key={r.nodoTerminal} className="flex flex-wrap gap-2">
                  <span className="text-[var(--text-primary)]">
                    {r.nodos.join(" → ")}
                  </span>
                  <span>
                    {mt(r.longitudM)} · {pa(r.deltaPPa)}
                  </span>
                  {critico?.nodoTerminal === r.nodoTerminal && (
                    <B2BBadge tono="pro">Crítico</B2BBadge>
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}

        {!porRecorrido && red.tramoResults.length > 1 && (
          <p className="text-[11px] text-[var(--text-secondary)]">
            Los tramos no declaran nodos «desde» y «hasta»: se sumaron todos
            como un solo recorrido (resultado conservador). Decláralos en el
            paso «Red» para acumular la pérdida por recorrido.
          </p>
        )}
        <p className="text-[9.5px] text-[var(--text-muted)]">
          Renouard BP: fórmula de uso habitual; el DS N°66 remite a las fórmulas
          f.1/f.2 y a la Tabla VIII del Diario Oficial del 19-07-2007, sin
          contrastar.
        </p>
      </B2BPanel>
    </motion.div>
  );
}
