"use client";

/**
 * Los dos métodos de 63.3 lado a lado: vaporización (Tabla XVIII, f.6) y
 * consumo diario (Tabla XVII, f.7). Se adopta el mayor (63.3.4), se duplica
 * por la reposición (63.3.5) y se dice cuál dominó. Cada método lleva la
 * marca de tabla no contrastada. Las cifras vienen de `metodosCilindrosGLP`.
 */

import { motion } from "framer-motion";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import type { ResultadoDimensionamientoGLP } from "@/lib/gas/ds66";
import {
  etiquetaTemperaturaGLP,
  metodosCilindrosGLP,
  type MetodoCilindrosVista,
} from "@/lib/gas/glpVista";

const coma = (n: number, d: number) => n.toFixed(d).replace(".", ",");

function Metodo({
  titulo,
  m,
  sinCalculo,
}: {
  titulo: string;
  m: MetodoCilindrosVista | null;
  sinCalculo: string;
}) {
  return (
    <B2BPanel relleno="normal" className="flex flex-col gap-2" style={m?.domina ? { borderColor: "var(--primary)" } : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          {titulo}
        </span>
        {m?.domina && <B2BBadge tono="pro">Domina · se adopta</B2BBadge>}
      </div>
      {m ? (
        <>
          <p className="font-mono text-caption text-[var(--text-muted)]">
            {m.referencia}
          </p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 font-mono text-caption">
            <dt className="text-[var(--text-muted)]">
              {m.dato.etiqueta} ({m.dato.tabla})
            </dt>
            <dd className="text-right text-[var(--text-primary)]">
              {coma(m.dato.valor, 1)} {m.dato.unidad}
            </dd>
            <dt className="text-[var(--text-muted)]">{m.expresion}</dt>
            <dd className="text-right text-[var(--text-primary)]">
              {coma(m.nCalculado, 2)}
            </dd>
            <dt className="text-[var(--text-muted)]">Entero superior</dt>
            <dd className="text-right text-[var(--text-primary)]">
              {m.nEnServicio}
            </dd>
            <dt className="text-[var(--text-muted)]">
              × 2 reposición (63.3.5)
            </dt>
            <dd className="text-right font-bold text-[var(--text-primary)]">
              {m.conReposicion}
            </dd>
          </dl>
          {m.marca && (
            <B2BBadge tono="neutro" className="self-start">
              {m.marca}
            </B2BBadge>
          )}
        </>
      ) : (
        <p className="text-caption text-[var(--text-secondary)]">{sinCalculo}</p>
      )}
    </B2BPanel>
  );
}

export default function MetodosCilindrosGLP({
  r,
}: {
  r: ResultadoDimensionamientoGLP;
}) {
  const { vaporizacion, consumo } = metodosCilindrosGLP(r);
  const temperatura = etiquetaTemperaturaGLP(r);
  const sinTemperatura = r.temperaturaC === null;
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="flex flex-col gap-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Metodo
          titulo="Por vaporización"
          m={vaporizacion}
          sinCalculo={
            sinTemperatura
              ? `${temperatura}: la comuna no está en la tabla de temperaturas (63.3.3).`
              : "Sin razón de vaporización para estos datos (Tabla XVIII)."
          }
        />
        <Metodo
          titulo="Por consumo diario"
          m={consumo}
          sinCalculo={
            sinTemperatura
              ? `${temperatura}: la comuna no está en la tabla de temperaturas (63.3.3).`
              : "La Tabla XVII no trae esta combinación de artefactos: sólo rige la vaporización."
          }
        />
      </div>
      {r.equipo && (
        <p className="text-caption text-[var(--text-secondary)]">
          Se adoptan{" "}
          <b className="font-mono text-[var(--text-primary)]">
            {r.equipo.cilindrosTotales} cilindros
          </b>{" "}
          ({r.equipo.cilindrosEnServicio} en servicio + igual cantidad de
          reposición, 63.3.4 y 63.3.5). Domina{" "}
          {r.gobernadoPor === "consumo"
            ? "el consumo diario (f.7)"
            : "la vaporización (f.6)"}
          . Estimación de referencia: no es una verificación de cumplimiento.
        </p>
      )}
    </motion.div>
  );
}
