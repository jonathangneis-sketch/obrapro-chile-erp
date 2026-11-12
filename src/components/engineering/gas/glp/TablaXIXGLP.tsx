"use client";

/**
 * Tabla XIX (distancias mínimas de seguridad, Art. 65) completa, con la fila
 * resaltada según los cilindros calculados, y las notas del Art. 65 que el
 * motor ya tiene cuantificadas. La tabla es una transcripción no contrastada
 * con el Diario Oficial: se rotula así.
 */

import { B2BBadge, B2BPanel } from "@/components/b2b";
import { distanciasSeguridadGLP } from "@/lib/gas/ds66";
import { filasTablaXIX, MARCA_TABLA_NO_CONTRASTADA } from "@/lib/gas/glpVista";

const m = (n: number) => `${String(n).replace(".", ",")} m`;

const COLUMNAS = [
  "Cilindros",
  "Aberturas",
  "Cond. < 380 V",
  "Cond. ≥ 380 V",
  "Cámaras / vías",
  "Chispas",
];

export default function TablaXIXGLP({ cilindros }: { cilindros: number }) {
  const { filas, contrastada } = filasTablaXIX(cilindros);
  const { notas } = distanciasSeguridadGLP(cilindros);
  return (
    <B2BPanel relleno="normal" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Tabla XIX · distancias mínimas (Art. 65)
        </span>
        {!contrastada && (
          <B2BBadge tono="neutro">{MARCA_TABLA_NO_CONTRASTADA}</B2BBadge>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] border-collapse font-mono text-[11px]">
          <thead>
            <tr className="border-b border-[var(--border-default)] text-left text-[9.5px] uppercase tracking-widest text-[var(--text-muted)]">
              {COLUMNAS.map((c) => (
                <th key={c} scope="col" className="px-2 py-1.5 font-bold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr
                key={f.rango}
                aria-current={f.aplica ? "true" : undefined}
                className="border-b border-[var(--border-subtle)]"
                style={
                  f.aplica
                    ? {
                        background: "var(--bg-elevated)",
                        boxShadow: "inset 3px 0 0 var(--primary)",
                        color: "var(--text-primary)",
                        fontWeight: 700,
                      }
                    : { color: "var(--text-secondary)" }
                }
              >
                <td className="px-2 py-1.5">
                  {f.rango}
                  {f.aplica && (
                    <B2BBadge tono="pro" className="ml-2">
                      Aplica
                    </B2BBadge>
                  )}
                </td>
                <td className="px-2 py-1.5">{m(f.aberturasM)}</td>
                <td className="px-2 py-1.5">{m(f.conductoresMenor380VM)}</td>
                <td className="px-2 py-1.5">
                  {m(f.conductoresMayorIgual380VM)}
                </td>
                <td className="px-2 py-1.5">{m(f.camarasViasM)}</td>
                <td className="px-2 py-1.5">{m(f.chispasM)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filas.some((f) => f.aplica) && (
        <p className="text-[11px] text-[var(--text-secondary)]">
          Sin fila para {cilindros} cilindros: verificar.
        </p>
      )}
      <details className="text-[10px] leading-snug text-[var(--text-secondary)]">
        <summary className="cursor-pointer py-1 font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Notas del Art. 65 y reglas 65.1 a 65.5
        </summary>
        <ul className="mt-2 flex flex-col gap-1">
          {notas.map((n) => (
            <li key={n.ref}>
              <span className="font-mono font-bold text-[var(--text-muted)]">
                {n.ref}
              </span>{" "}
              {n.texto}
            </li>
          ))}
        </ul>
      </details>
    </B2BPanel>
  );
}
