"use client";

/**
 * Declaraciones para la excepción de la tierra de servicio (RIC N°06 6.2).
 * Cada condición tiene tres estados: sin declarar, sí, no. Una condición sin
 * declarar deja el hallazgo en «verificar»; nunca acredita la excepción.
 */

import { B2BSelect } from "@/components/b2b/B2BInput";
import type { ProyectoRIC } from "@/lib/electrico/pliegos/verificador";

type Declaraciones = NonNullable<ProyectoRIC["tierraServicio"]>;

const CONDICIONES: { k: keyof Declaraciones; l: string }[] = [
  {
    k: "esquemaNeutralizacion",
    l: "Esquema de neutralización (TN, RIC N°05 6.4)",
  },
  {
    k: "generalCorteOmnipolar",
    l: "General que corta todos los activos, incluido el neutro",
  },
  {
    k: "diferencialAlimentadores300mA",
    l: "Diferencial 300 mA en todos los alimentadores (6.2.1)",
  },
  {
    k: "proteccionSobretension",
    l: "Sobretensión permanente y transitoria en tableros (6.2.2)",
  },
];

const aTexto = (v: boolean | undefined) =>
  v === undefined ? "" : v ? "si" : "no";
const deTexto = (v: string): boolean | undefined =>
  v === "si" ? true : v === "no" ? false : undefined;

export default function DeclaracionTierraServicio({
  valor,
  onChange,
}: {
  valor: Declaraciones | undefined;
  onChange: (v: Declaraciones) => void;
}) {
  const actual = valor ?? {};
  return (
    <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
      <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
        Tierra de servicio sobre 20 Ω · excepción RIC N°06 6.2
      </p>
      <p className="mt-2 text-caption text-[var(--text-secondary)]">
        Solo se acepta hasta 80 Ω con todas las condiciones declaradas «sí». Los
        diferenciales ≤ 30 mA de cada circuito se toman de la lista de
        circuitos.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        {CONDICIONES.map(({ k, l }) => (
          <label key={k} className="flex flex-col gap-2">
            <span className="text-caption text-[var(--text-primary)]">{l}</span>
            <B2BSelect
              value={aTexto(actual[k])}
              onChange={(e) => {
                // Sin declarar = sin la clave (Firestore no acepta undefined).
                const { [k]: _anterior, ...resto } = actual;
                void _anterior;
                const v = deTexto(e.target.value);
                onChange(v === undefined ? resto : { ...resto, [k]: v });
              }}
            >
              <option value="">Sin declarar</option>
              <option value="si">Sí</option>
              <option value="no">No</option>
            </B2BSelect>
          </label>
        ))}
      </div>
    </div>
  );
}
