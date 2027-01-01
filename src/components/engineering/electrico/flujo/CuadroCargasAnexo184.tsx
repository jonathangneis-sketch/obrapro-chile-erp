"use client";

/**
 * Cuadros de carga del Anexo 18.4 (RIC N°18), figuras 18.4.1 a 18.4.5.
 *
 * Las columnas, las filas y los totales los arma la función pura
 * `cuadrosAnexo184`: esta vista solo los dibuja, con los mismos rótulos y
 * agrupaciones del anexo. En pantallas angostas la tabla se desplaza dentro de
 * su panel, sin desplazar la página.
 */

import { motion } from "framer-motion";
import { Fragment, useMemo } from "react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import type { TableroAuditResult } from "@/lib/engines/electric";
import {
  cuadrosAnexo184,
  POR_DECLARAR,
  type AlimentadorAnexo184,
  type CuadroFigura,
  type DesignacionTableros,
  type Encabezado,
  type ResumenAlimentadores,
  type ResumenCargas,
} from "@/lib/electrico/cuadroAnexo184";

const n = (v: number, d = 0) =>
  v.toLocaleString("es-CL", {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  });

const TH =
  "border border-[var(--border-default)] px-2 py-2 text-center font-mono text-caption font-bold uppercase tracking-wider text-[var(--text-muted)]";
const TD =
  "border border-[var(--border-subtle)] px-2 py-2 text-center font-mono text-caption tabular-nums text-[var(--text-primary)]";
const TD_TOTAL = `${TD} font-bold`;
const NOTA =
  "border-t border-[var(--border-default)] px-4 py-2 text-caption leading-snug text-[var(--text-muted)]";

/** Celda con el valor, o atenuada cuando el dato no se declaró. */
function Celda({ valor, clase = TD }: { valor: string; clase?: string }) {
  const falta = valor === POR_DECLARAR;
  return (
    <td className={clase} style={falta ? { color: "var(--text-muted)" } : undefined}>
      {valor === "" ? " " : valor}
    </td>
  );
}

/** Dos filas de encabezado: columnas simples con rowSpan y grupos con colSpan. */
function Encabezados({
  columnaTablero,
  encabezados,
}: {
  columnaTablero?: string;
  encabezados: Encabezado[];
}) {
  const hayGrupos = encabezados.some((e) => e.tipo === "grupo");
  return (
    <thead>
      <tr>
        {columnaTablero && (
          <th className={TH} rowSpan={hayGrupos ? 2 : 1}>
            {columnaTablero}
          </th>
        )}
        {encabezados.map((e) =>
          e.tipo === "simple" ? (
            <th key={e.id} className={TH} rowSpan={hayGrupos ? 2 : 1}>
              {e.titulo}
            </th>
          ) : (
            <th key={e.titulo} className={TH} colSpan={e.hijos.length}>
              {e.titulo}
            </th>
          ),
        )}
      </tr>
      {hayGrupos && (
        <tr>
          {encabezados
            .filter((e): e is Extract<Encabezado, { tipo: "grupo" }> => e.tipo === "grupo")
            .flatMap((e) =>
              e.hijos.map((h) => (
                <th key={h.id} className={TH}>
                  {h.titulo}
                </th>
              )),
            )}
        </tr>
      )}
    </thead>
  );
}

function columnasDe(encabezados: Encabezado[]): string[] {
  return encabezados.flatMap((e) =>
    e.tipo === "simple" ? [e.id] : e.hijos.map((h) => h.id),
  );
}

function Cuadro({ cuadro }: { cuadro: CuadroFigura }) {
  if (cuadro.filas.length === 0) return null;
  const ids = columnasDe(cuadro.encabezados);
  return (
    <B2BPanel className="overflow-hidden">
      <p className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
        {cuadro.titulo} · Figura {cuadro.figura}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse">
          <Encabezados
            columnaTablero={cuadro.columnaTablero}
            encabezados={cuadro.encabezados}
          />
          <tbody>
            {cuadro.filas.map((f, i) => (
              <tr key={f.numero}>
                {i === 0 && (
                  <td className={TD} rowSpan={cuadro.filas.length}>
                    {cuadro.designacion}
                  </td>
                )}
                {ids.map((id) => (
                  <Celda key={id} valor={f.celdas[id] ?? ""} />
                ))}
              </tr>
            ))}
            <tr>
              <td className={TD_TOTAL}>TOTAL</td>
              {ids.map((id) => (
                <Celda key={id} valor={cuadro.total[id] ?? ""} clase={TD_TOTAL} />
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {cuadro.nota && <p className={NOTA}>{cuadro.nota}</p>}
    </B2BPanel>
  );
}

function ResumenDeCargas({ resumen }: { resumen: ResumenCargas }) {
  return (
    <B2BPanel className="overflow-hidden">
      <p className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
        Cuadro resumen de cargas · Figura 18.4.4
      </p>
      {!resumen.exigible && (
        <p className="border-b border-[var(--border-subtle)] px-4 py-2 text-caption leading-snug text-[var(--text-muted)]">
          RIC N°18 6.3.17 lo exige cuando el proyecto tiene más de un cuadro de
          carga. Aquí se muestra como referencia.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse">
          <thead>
            <tr>
              {resumen.bloques.map((b) => (
                <th key={b.tablero} className={TH} colSpan={3}>
                  {b.tablero}
                </th>
              ))}
            </tr>
            <tr>
              {resumen.bloques.map((b) => (
                <EncabezadoBloque key={b.tablero} etiquetaCantidad={b.etiquetaCantidad} />
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({
              length: Math.max(1, ...resumen.bloques.map((b) => b.filas.length)),
            }).map((_, i) => (
              <tr key={i}>
                {resumen.bloques.map((b) => {
                  const f = b.filas[i];
                  return f ? (
                    <Fragment key={b.tablero}>
                      <td className={`${TD} text-left`}>{f.designacion}</td>
                      <td className={TD}>{n(f.cantidad)}</td>
                      <td className={TD}>{n(f.potenciaKw, 2)}</td>
                    </Fragment>
                  ) : (
                    <Fragment key={b.tablero}>
                      <td className={TD}>&nbsp;</td>
                      <td className={TD}>&nbsp;</td>
                      <td className={TD}>&nbsp;</td>
                    </Fragment>
                  );
                })}
              </tr>
            ))}
            <tr>
              {resumen.bloques.map((b, i) => (
                <Fragment key={b.tablero}>
                  <td className={TD_TOTAL}>{i === 0 ? "TOTALES" : " "}</td>
                  <td className={TD_TOTAL}>{n(b.totales.cantidad)}</td>
                  <td className={TD_TOTAL}>{n(b.totales.potenciaKw, 2)}</td>
                </Fragment>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="border-t border-[var(--border-default)] px-4 py-2 font-mono text-caption font-bold text-[var(--text-primary)]">
        Potencia total: {n(resumen.potenciaTotalKw, 2)} kW
      </p>
      <p className={NOTA}>{resumen.nota}</p>
    </B2BPanel>
  );
}

function EncabezadoBloque({ etiquetaCantidad }: { etiquetaCantidad: string }) {
  return (
    <>
      <th className={TH}>DESIGNACION</th>
      <th className={TH}>{etiquetaCantidad}</th>
      <th className={TH}>POTENCIA kW</th>
    </>
  );
}

function ResumenDeAlimentadores({ resumen }: { resumen: ResumenAlimentadores }) {
  if (resumen.filas.length === 0) return null;
  const ids = columnasDe(resumen.encabezados);
  return (
    <B2BPanel className="overflow-hidden">
      <p className="border-b border-[var(--border-default)] bg-[var(--bg-elevated)] px-4 py-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
        Cuadro de resumen de alimentadores · Figura 18.4.5
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] border-collapse">
          <Encabezados encabezados={resumen.encabezados} />
          <tbody>
            {resumen.filas.map((f, i) => (
              <tr key={i}>
                {ids.map((id) => (
                  <Celda key={id} valor={f[id] ?? ""} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </B2BPanel>
  );
}

export default function CuadroCargasAnexo184({
  audit,
  tableros,
  alimentador,
}: {
  audit: TableroAuditResult | null;
  tableros?: DesignacionTableros;
  alimentador?: AlimentadorAnexo184;
}) {
  const cuadros = useMemo(
    () => (audit ? cuadrosAnexo184({ audit, tableros, alimentador }) : null),
    [audit, tableros, alimentador],
  );

  if (!cuadros || !audit || audit.computedTablero.circuits.length === 0)
    return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid gap-4"
    >
      <p className="text-caption leading-snug text-[var(--text-muted)]">
        Cuadros del Anexo 18.4 de RIC N°18, con las columnas de las figuras
        18.4.1 a 18.4.5. Lo que no se declaró dice «{POR_DECLARAR}»; no se
        rellena con valores supuestos.
      </p>
      {cuadros.cuadros.map((c) => (
        <Cuadro key={c.figura} cuadro={c} />
      ))}
      <ResumenDeCargas resumen={cuadros.resumenCargas} />
      <ResumenDeAlimentadores resumen={cuadros.resumenAlimentadores} />
    </motion.div>
  );
}
