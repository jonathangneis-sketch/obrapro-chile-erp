"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import { Loader2, Upload } from "lucide-react";
import {
  aNodosGantt,
  construirPrevia,
  type CampoImportacion,
  type FormatoFecha,
  type Mapeo,
  type PreviaImportacion,
} from "@/lib/domain/asistentes/lookahead/importacion";
import { ErrorLecturaExcel, leerFilasExcel } from "@/lib/domain/asistentes/lookahead/importacionExcel";
import { contarActividadesProgramacion, importarCronogramaAProgramacion } from "@/lib/services/asistentes/lookaheadClient";
import { formatoCorto } from "@/lib/domain/asistentes/lookahead/fechas";
import { avisoClase, botonPrimarioClase, botonSecundarioClase, errorClase, etiquetaClase, inputClase, tituloBloqueClase } from "./estilos";
import { num } from "./util";

const CAMPOS: Array<{ campo: CampoImportacion; etiqueta: string; obligatorio: boolean }> = [
  { campo: "id", etiqueta: "Id", obligatorio: true },
  { campo: "nombre", etiqueta: "Nombre", obligatorio: true },
  { campo: "inicio", etiqueta: "Inicio", obligatorio: true },
  { campo: "fin", etiqueta: "Fin", obligatorio: false },
  { campo: "duracion", etiqueta: "Duración", obligatorio: false },
  { campo: "predecesoras", etiqueta: "Predecesoras", obligatorio: false },
  { campo: "avance", etiqueta: "% avance", obligatorio: false },
];

const MAX_MENSAJES = 12;

function nombreColumna(v: unknown, i: number): string {
  const t = v === null || v === undefined ? "" : String(v).trim();
  return `${i + 1}. ${t || "(sin título)"}`;
}

/**
 * Importa un cronograma de Primavera P6 o MS Project exportado a Excel y lo
 * guarda en Programación (la misma pantalla y el mismo servicio de siempre).
 * Nada se escribe hasta que la persona revisa la vista previa y confirma.
 */
export function ImportadorCronograma({ proyectoId, alImportar }: { proyectoId: string; alImportar: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [archivo, setArchivo] = useState<string | null>(null);
  const [filas, setFilas] = useState<unknown[][] | null>(null);
  const [mapeo, setMapeo] = useState<Mapeo | undefined>(undefined);
  const [formato, setFormato] = useState<FormatoFecha>("dmy");
  const [existentes, setExistentes] = useState<number | null>(null);
  const [reemplazar, setReemplazar] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [importando, setImportando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<string | null>(null);
  const entradaId = useId();
  const entrada = useRef<HTMLInputElement>(null);

  const previa: PreviaImportacion | null = useMemo(() => (filas ? construirPrevia(filas, { mapeo, formatoFecha: formato }) : null), [filas, mapeo, formato]);
  const encabezados = useMemo(() => (filas && previa && previa.filaEncabezados >= 0 ? (filas[previa.filaEncabezados] ?? []) : []), [filas, previa]);

  const reiniciar = useCallback(() => {
    setArchivo(null);
    setFilas(null);
    setMapeo(undefined);
    setReemplazar(false);
    setError(null);
    if (entrada.current) entrada.current.value = "";
  }, []);

  const abrir = async () => {
    setAbierto(true);
    setListo(null);
    try {
      setExistentes(await contarActividadesProgramacion(proyectoId));
    } catch {
      setExistentes(null);
    }
  };

  const alElegir = async (f: File | undefined) => {
    if (!f) return;
    reiniciar();
    setLeyendo(true);
    try {
      const leidas = await leerFilasExcel(f);
      setFilas(leidas);
      setArchivo(f.name);
    } catch (e) {
      setError(e instanceof ErrorLecturaExcel ? e.message : "No se pudo leer el archivo.");
    } finally {
      setLeyendo(false);
    }
  };

  const cambiarColumna = (campo: CampoImportacion, valor: string) => {
    if (!previa) return;
    const siguiente: Mapeo = { ...(mapeo ?? previa.mapeo) };
    if (valor === "") delete siguiente[campo];
    else siguiente[campo] = Number(valor);
    setMapeo(siguiente);
  };

  const importar = async () => {
    if (!previa || !archivo) return;
    setImportando(true);
    setError(null);
    try {
      const r = await importarCronogramaAProgramacion(proyectoId, aNodosGantt(previa.validas), { reemplazar, archivo, semanaLaboral: previa.semanaLaboral });
      setListo(`Se importaron ${num(r.importadas)} actividades a Programación${r.reemplazadas > 0 ? ` (reemplazaron a ${num(r.reemplazadas)})` : ""}.`);
      reiniciar();
      setAbierto(false);
      alImportar();
    } catch (e) {
      setError(mensajeErrorUsuario(e, "No se pudo importar el cronograma."));
    } finally {
      setImportando(false);
    }
  };

  const necesitaConfirmar = (existentes ?? 0) > 0;
  const mapeoActual = mapeo ?? previa?.mapeo ?? {};

  if (!abierto) {
    return (
      <div className="space-y-2">
        <button type="button" onClick={() => void abrir()} className={botonSecundarioClase}>
          <Upload size={13} aria-hidden /> Cargar cronograma desde Excel
        </button>
        {listo ? (
          <p role="status" className="text-caption text-[var(--text-primary)]">
            {listo}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <section aria-labelledby="lh-import" className="space-y-4 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="lh-import" className={tituloBloqueClase}>
            Importar cronograma desde Excel
          </h2>
          <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
            Exporta tu programa de Primavera P6 o MS Project a Excel (.xlsx) con las columnas Id, Nombre, Inicio, Fin y Predecesoras. Se guarda en la pantalla Programación; antes verás una vista previa.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            reiniciar();
            setAbierto(false);
          }}
          className={botonSecundarioClase}
        >
          Cerrar
        </button>
      </div>

      {necesitaConfirmar ? (
        <p className={avisoClase}>
          Esta obra ya tiene {num(existentes ?? 0)} actividades en Programación. Importar las reemplazará (la versión actual queda en el historial de Programación).
        </p>
      ) : null}

      <div>
        <label htmlFor={entradaId} className={etiquetaClase}>
          Archivo Excel (.xlsx, hasta 10 MB)
        </label>
        <input
          ref={entrada}
          id={entradaId}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={leyendo || importando}
          onChange={(e) => void alElegir(e.target.files?.[0])}
          className={`${inputClase} file:mr-3 file:border-0 file:bg-transparent file:font-mono file:text-caption file:font-bold file:uppercase`}
        />
        {leyendo ? (
          <p className="mt-2 flex items-center gap-2 text-caption text-[var(--text-secondary)]" role="status">
            <Loader2 size={13} className="animate-spin" aria-hidden /> Leyendo el archivo…
          </p>
        ) : null}
      </div>

      {error ? (
        <p className={errorClase} role="alert">
          {error}
        </p>
      ) : null}

      {previa && filas ? (
        <div className="space-y-4">
          <div>
            <p className={`${etiquetaClase} mb-2`}>Columnas del archivo</p>
            <div className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-4">
              {CAMPOS.map(({ campo, etiqueta, obligatorio }) => (
                <div key={campo} className="min-w-0">
                  <label htmlFor={`${entradaId}-${campo}`} className={etiquetaClase}>
                    {etiqueta}
                    {obligatorio ? " (obligatoria)" : ""}
                  </label>
                  <select
                    id={`${entradaId}-${campo}`}
                    value={mapeoActual[campo] === undefined ? "" : String(mapeoActual[campo])}
                    onChange={(e) => cambiarColumna(campo, e.target.value)}
                    className={inputClase}
                  >
                    <option value="">No usar</option>
                    {encabezados.map((h, i) => (
                      <option key={i} value={i}>
                        {nombreColumna(h, i)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
              <div className="min-w-0">
                <label htmlFor={`${entradaId}-fmt`} className={etiquetaClase}>
                  Orden de las fechas
                </label>
                <select id={`${entradaId}-fmt`} value={formato} onChange={(e) => setFormato(e.target.value as FormatoFecha)} className={inputClase}>
                  <option value="dmy">Día / mes / año (12-10-2026)</option>
                  <option value="mdy">Mes / día / año (10-12-2026)</option>
                </select>
              </div>
            </div>
          </div>

          <p className="text-caption text-[var(--text-primary)]" role="status">
            {num(previa.filasLeidas)} filas leídas · <strong>{num(previa.validas.length)} válidas</strong> · {num(previa.filasDescartadas)} descartadas
          </p>

          {previa.errores.length > 0 ? (
            <div className={errorClase} role="alert">
              <p className="mb-2 font-semibold">Errores que impiden importar o descartan filas</p>
              <ul className="list-disc space-y-2 pl-5 text-caption">
                {previa.errores.slice(0, MAX_MENSAJES).map((m, i) => (
                  <li key={i}>
                    {m.fila !== null ? `Fila ${m.fila}: ` : ""}
                    {m.texto}
                  </li>
                ))}
              </ul>
              {previa.errores.length > MAX_MENSAJES ? <p className="mt-2 text-caption">… y {previa.errores.length - MAX_MENSAJES} más.</p> : null}
            </div>
          ) : null}
          {previa.advertencias.length > 0 ? (
            <div className={avisoClase}>
              <p className="mb-2 font-semibold text-[var(--text-primary)]">Advertencias</p>
              <ul className="list-disc space-y-2 pl-5">
                {previa.advertencias.slice(0, MAX_MENSAJES).map((m, i) => (
                  <li key={i}>
                    {m.fila !== null ? `Fila ${m.fila}: ` : ""}
                    {m.texto}
                  </li>
                ))}
              </ul>
              {previa.advertencias.length > MAX_MENSAJES ? <p className="mt-2">… y {previa.advertencias.length - MAX_MENSAJES} más.</p> : null}
            </div>
          ) : null}

          {previa.validas.length > 0 ? (
            <div>
              <p className={`${etiquetaClase} mb-2`}>Vista previa (primeras {Math.min(8, previa.validas.length)} filas)</p>
              <ul className="divide-y divide-[var(--border-subtle)] border border-[var(--border-default)]">
                {previa.validas.slice(0, 8).map((f) => (
                  <li key={f.id} className="min-w-0 p-2 text-caption">
                    <span className="font-mono text-caption text-[var(--text-muted)]">{f.id} · </span>
                    <span className="break-words font-semibold text-[var(--text-primary)]">{f.nombre}</span>
                    <span className="block font-mono text-caption uppercase tracking-wider text-[var(--text-muted)]">
                      {formatoCorto(f.inicio)} a {f.fin ? formatoCorto(f.fin) : "fin por duración"} · {f.duracionDias} día(s) hábil(es)
                      {f.predecesoras.length > 0 ? ` · pred. ${f.predecesoras.join(", ")}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {necesitaConfirmar ? (
            <label className="flex min-h-11 cursor-pointer items-start gap-4 text-caption text-[var(--text-primary)]">
              <input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} className="mt-2 h-4 w-4 shrink-0 accent-[var(--ink)]" />
              <span>Confirmo que quiero reemplazar las {num(existentes ?? 0)} actividades actuales de Programación.</span>
            </label>
          ) : null}

          <button
            type="button"
            onClick={() => void importar()}
            disabled={!previa.puedeImportar || importando || (necesitaConfirmar && !reemplazar)}
            className={botonPrimarioClase}
          >
            {importando ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Upload size={13} aria-hidden />}
            Importar {num(previa.validas.length)} actividades
          </button>
        </div>
      ) : null}
    </section>
  );
}
