"use client";

/**
 * Carga masiva de nómina.
 *
 * Sin nómina cargada no hay asistencia, ni liquidaciones, ni costos de mano de
 * obra: es la primera pantalla que usa una constructora nueva. El endpoint
 * existía desde antes, pero no había forma de llegar a él desde el producto.
 *
 * El flujo es deliberadamente en dos pasos: **revisar** (dry-run, no escribe
 * nada) y **confirmar**. Una carga de 300 personas con el sueldo en la columna
 * equivocada no se deshace con un click, así que la pantalla nunca importa
 * directo desde el archivo.
 */

import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { authFetch, mensajeDeError } from "@/lib/utils/authFetch";
import { useProyectosOrg } from "@/hooks/useProyectosOrg";
import {
  CAMPOS_OBLIGATORIOS,
  ETIQUETAS_CAMPO,
  columnasFaltantes,
  detectarMapeo,
  parsearNominaCsv,
  parsearNominaXlsx,
  plantillaNominaCsv,
  type ArchivoNomina,
} from "@/lib/rrhh/mapeoNominaArchivo";
import type { MapeoNómina } from "@/lib/rrhh/planNomina";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  Users,
} from "lucide-react";

interface ErrorFila {
  fila: number;
  campo: string;
  mensaje: string;
  valorOriginal?: string;
}

interface Resultado {
  dryRun?: boolean;
  creados?: number;
  aCrear?: number;
  omitidos?: number;
  yaExistentes?: number;
  errores: ErrorFila[];
  totalFilas: number;
  mensaje?: string;
}

const MAX_FILAS = 5000;

export default function ImportarNominaPage() {
  const { proyectos, loading: cargandoProyectos } = useProyectosOrg();

  const inputRef = useRef<HTMLInputElement>(null);
  const [nombreArchivo, setNombreArchivo] = useState<string>("");
  const [archivo, setArchivo] = useState<ArchivoNomina | null>(null);
  const [mapeo, setMapeo] = useState<MapeoNómina | null>(null);
  const [proyectoId, setProyectoId] = useState("");
  const [leyendo, setLeyendo] = useState(false);

  const [revisando, setRevisando] = useState(false);
  const [resultadoRevision, setResultadoRevision] = useState<Resultado | null>(
    null,
  );

  const [importando, setImportando] = useState(false);
  const [resultadoFinal, setResultadoFinal] = useState<Resultado | null>(null);
  /** La carga se hizo sin obra: hay que avisarlo de forma persistente, no solo en un toast. */
  const [sinObra, setSinObra] = useState(false);

  const faltantes = mapeo ? columnasFaltantes(mapeo) : [];
  const puedeRevisar =
    archivo !== null &&
    mapeo !== null &&
    faltantes.length === 0 &&
    archivo.filas.length > 0 &&
    archivo.filas.length <= MAX_FILAS;

  const resumenErrores = useMemo(() => {
    const errores = resultadoRevision?.errores ?? [];
    const porCampo = new Map<string, number>();
    for (const e of errores)
      porCampo.set(e.campo, (porCampo.get(e.campo) ?? 0) + 1);
    return [...porCampo.entries()].sort((a, b) => b[1] - a[1]);
  }, [resultadoRevision]);

  const limpiar = () => {
    setNombreArchivo("");
    setArchivo(null);
    setMapeo(null);
    setResultadoRevision(null);
    setResultadoFinal(null);
    setSinObra(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const leerArchivo = async (file: File) => {
    setLeyendo(true);
    setResultadoRevision(null);
    setResultadoFinal(null);
    setSinObra(false);
    try {
      const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
      let leido: ArchivoNomina;

      if (extension === "csv" || extension === "txt") {
        leido = parsearNominaCsv(await file.text());
      } else if (extension === "xlsx") {
        leido = await parsearNominaXlsx(await file.arrayBuffer());
      } else {
        throw new Error(
          `No se puede leer «.${extension}». Guarda la planilla como .xlsx o .csv y vuelve a intentarlo.`,
        );
      }

      setNombreArchivo(file.name);
      setArchivo(leido);
      setMapeo(detectarMapeo(leido.encabezados));

      if (leido.filas.length === 0) {
        toast.warning(
          "El archivo tiene encabezados pero ninguna fila con datos.",
        );
      } else if (leido.filas.length > MAX_FILAS) {
        toast.error(
          `El archivo tiene ${leido.filas.length} filas y el máximo por carga es ${MAX_FILAS}. Divídelo en varios archivos.`,
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "No se pudo leer el archivo.",
      );
      limpiar();
    } finally {
      setLeyendo(false);
    }
  };

  const descargarPlantilla = () => {
    const blob = new Blob([plantillaNominaCsv()], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla-nomina-obrapro.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const enviar = async (dryRun: boolean): Promise<Resultado> => {
    if (!archivo || !mapeo) throw new Error("Falta el archivo o el mapeo.");
    const res = await authFetch("/api/rrhh/trabajadores/importar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filas: archivo.filas,
        mapeo,
        dryRun,
        ...(proyectoId ? { proyectoId } : {}),
      }),
    });
    if (!res.ok) {
      throw new Error(
        await mensajeDeError(res, "No se pudo procesar el archivo."),
      );
    }
    return (await res.json()) as Resultado;
  };

  const revisar = async () => {
    try {
      setRevisando(true);
      setResultadoFinal(null);
      const r = await enviar(true);
      setResultadoRevision(r);
      toast.success("Revisión lista. No se escribió nada todavía.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo revisar.");
    } finally {
      setRevisando(false);
    }
  };

  const importar = async () => {
    try {
      setImportando(true);
      const r = await enviar(false);
      setResultadoFinal(r);
      setSinObra(!proyectoId && (r.creados ?? 0) > 0);
      setResultadoRevision(null);
      if ((r.creados ?? 0) > 0) {
        toast.success(`${r.creados} trabajadores cargados.`);
      } else {
        toast.warning(r.mensaje ?? "No se cargó ningún trabajador nuevo.");
      }
      // Se limpia el archivo para que un segundo click no repita la carga.
      setArchivo(null);
      setMapeo(null);
      setNombreArchivo("");
      if (inputRef.current) inputRef.current.value = "";
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo importar.");
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="bg-[var(--bg-base)] text-[var(--text-primary)] pb-24 font-sans">
      <div className="mx-auto w-full max-w-5xl p-4 @md:p-6 @3xl:p-8">
        <EncabezadoPagina
          seccion="Recursos humanos"
          icono={Users}
          titulo="Carga masiva de nómina"
          descripcion="Sube la planilla de la empresa, revisa a qué campo quedó cada columna y confirma. El primer paso no escribe nada: muestra exactamente qué entraría, qué ya existe y qué filas tienen error."
        />

        {/* Resultado final */}
        {resultadoFinal && (
          <div className="rounded-xl border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] p-4 mb-6">
            <div className="flex items-start gap-3">
              <CheckCircle2
                size={20}
                className="text-[var(--status-success)] shrink-0 mt-0.5"
              />
              <div>
                <p className="text-sm font-bold">
                  Carga terminada: {resultadoFinal.creados ?? 0} trabajadores
                  nuevos.
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {resultadoFinal.omitidos ?? 0} ya existían por RUT ·{" "}
                  {resultadoFinal.errores.length} con error ·{" "}
                  {resultadoFinal.totalFilas} filas leídas.
                </p>
                {sinObra && (
                  <p className="text-xs text-[var(--status-warning)] mt-2">
                    Quedaron sin obra asignada. Asígnalos desde la ficha de cada
                    trabajador cuando la obra exista; la nómina y las
                    liquidaciones ya funcionan sin ese dato.
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mt-3">
                  <Link
                    href="/dashboard/rrhh/trabajadores"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground,#fff)] px-3 py-2 text-xs font-bold"
                  >
                    Ver nómina
                  </Link>
                  <button
                    type="button"
                    onClick={() => setResultadoFinal(null)}
                    className="rounded-lg border border-[var(--border-default)] px-3 py-2 text-xs font-bold"
                  >
                    Cargar otro archivo
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {!resultadoFinal && (
          <>
            {/* Paso 1: archivo */}
            <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @md:p-5 mb-4">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-[var(--primary-foreground,#fff)] text-[10px] font-black grid place-items-center">
                  1
                </span>
                <h2 className="text-sm font-bold">Sube la planilla</h2>
                <button
                  type="button"
                  onClick={descargarPlantilla}
                  className="ml-auto inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Download size={14} />
                  Descargar plantilla
                </button>
              </div>
              <p className="text-xs text-[var(--text-muted)] mb-4">
                Acepta .xlsx o .csv. Si tu planilla viene de Excel, guárdala
                como CSV UTF-8 o súbela directamente en .xlsx.
              </p>

              <label
                className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 cursor-pointer transition-colors ${
                  archivo
                    ? "border-[color-mix(in_srgb,var(--status-success)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-success)_5%,transparent)]"
                    : "border-[var(--border-default)] hover:border-[var(--primary)]"
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void leerArchivo(file);
                  }}
                />
                {leyendo ? (
                  <>
                    <Loader2
                      size={22}
                      className="animate-spin text-[var(--text-muted)]"
                    />
                    <span className="text-sm text-[var(--text-secondary)]">
                      Leyendo archivo…
                    </span>
                  </>
                ) : archivo ? (
                  <>
                    <FileSpreadsheet
                      size={24}
                      className="text-[var(--status-success)]"
                    />
                    <span className="text-sm font-bold">{nombreArchivo}</span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {archivo.filas.length} filas ·{" "}
                      {archivo.encabezados.length} columnas
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] underline underline-offset-2">
                      Elegir otro archivo
                    </span>
                  </>
                ) : (
                  <>
                    <Upload size={24} className="text-[var(--text-muted)]" />
                    <span className="text-sm font-semibold">
                      Haz click o arrastra el archivo acá
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      .xlsx o .csv, hasta 5.000 filas
                    </span>
                  </>
                )}
              </label>
            </section>

            {/* Paso 2: mapeo y destino */}
            {archivo && mapeo && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @md:p-5 mb-4">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-[var(--primary-foreground,#fff)] text-[10px] font-black grid place-items-center">
                    2
                  </span>
                  <h2 className="text-sm font-bold">
                    Revisa las columnas y el destino
                  </h2>
                </div>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  Detectamos las columnas por su nombre. Si alguna quedó mal,
                  cámbiala acá. Las marcadas con * son obligatorias.
                </p>

                <div className="grid gap-3 @md:grid-cols-2">
                  {(
                    Object.keys(ETIQUETAS_CAMPO) as Array<keyof MapeoNómina>
                  ).map((campo) => (
                    <label key={campo} className="block">
                      <span className="block text-xs font-semibold mb-1">
                        {ETIQUETAS_CAMPO[campo]}
                        {CAMPOS_OBLIGATORIOS.includes(campo) && (
                          <span className="text-[var(--status-error)]"> *</span>
                        )}
                      </span>
                      <select
                        value={mapeo[campo]}
                        onChange={(e) =>
                          setMapeo((prev) =>
                            prev ? { ...prev, [campo]: e.target.value } : prev,
                          )
                        }
                        className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-[var(--primary)]"
                      >
                        <option value="">— Sin usar —</option>
                        {archivo.encabezados.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>

                {faltantes.length > 0 && (
                  <div className="mt-4 rounded-lg border border-[color-mix(in_srgb,var(--status-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] p-3 text-xs">
                    Falta asignar: <strong>{faltantes.join(", ")}</strong>.
                  </div>
                )}

                <label className="block mt-4">
                  <span className="block text-xs font-semibold mb-1">
                    Obra de destino
                  </span>
                  <select
                    value={proyectoId}
                    onChange={(e) => setProyectoId(e.target.value)}
                    disabled={cargandoProyectos}
                    className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-[var(--primary)] disabled:opacity-60"
                  >
                    <option value="">
                      {cargandoProyectos
                        ? "Cargando obras…"
                        : "— Sin obra por ahora —"}
                    </option>
                    {proyectos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre}
                      </option>
                    ))}
                  </select>
                  <span className="block text-[11px] text-[var(--text-muted)] mt-1">
                    Opcional. Si todavía no creaste la obra, deja este campo
                    vacío: la nómina queda cargada en la empresa y puedes
                    asignar a cada trabajador más adelante.
                  </span>
                </label>

                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    onClick={() => void revisar()}
                    disabled={!puedeRevisar || revisando}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground,#fff)] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                  >
                    {revisando ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : null}
                    Revisar sin importar
                  </button>
                </div>
              </section>
            )}

            {/* Paso 3: resultado del dry-run */}
            {resultadoRevision && (
              <section className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl p-4 @md:p-5">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-[var(--primary-foreground,#fff)] text-[10px] font-black grid place-items-center">
                    3
                  </span>
                  <h2 className="text-sm font-bold">Confirma la carga</h2>
                </div>
                <p className="text-xs text-[var(--text-muted)] mb-4">
                  La revisión no escribió nada. Revisa los números antes de
                  confirmar.
                </p>

                <div className="grid grid-cols-2 @md:grid-cols-4 gap-3 mb-4">
                  <div className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                      Filas leídas
                    </span>
                    <p className="text-xl font-black">
                      {resultadoRevision.totalFilas}
                    </p>
                  </div>
                  <div className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                      Se crearán
                    </span>
                    <p className="text-xl font-black text-[var(--status-success)]">
                      {resultadoRevision.aCrear ?? 0}
                    </p>
                  </div>
                  <div className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                      Ya existen
                    </span>
                    <p className="text-xl font-black">
                      {resultadoRevision.yaExistentes ?? 0}
                    </p>
                  </div>
                  <div className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg p-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                      Con error
                    </span>
                    <p className="text-xl font-black text-[var(--status-error)]">
                      {resultadoRevision.errores.length}
                    </p>
                  </div>
                </div>

                {resumenErrores.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-bold mb-2 flex items-center gap-1.5">
                      <AlertTriangle
                        size={14}
                        className="text-[var(--status-warning)]"
                      />
                      {resultadoRevision.errores.length} filas no se importarán
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mb-2">
                      {resumenErrores
                        .map(([campo, n]) => `${campo}: ${n}`)
                        .join(" · ")}
                    </p>
                    <div className="max-h-56 overflow-auto rounded-lg border border-[var(--border-default)]">
                      <table className="w-full text-xs">
                        <thead className="bg-[var(--bg-base)] sticky top-0">
                          <tr>
                            <th className="text-left px-3 py-2 font-bold">
                              Fila
                            </th>
                            <th className="text-left px-3 py-2 font-bold">
                              Campo
                            </th>
                            <th className="text-left px-3 py-2 font-bold">
                              Problema
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {resultadoRevision.errores
                            .slice(0, 200)
                            .map((e, i) => (
                              <tr
                                key={`${e.fila}-${e.campo}-${i}`}
                                className="border-t border-[var(--border-default)]"
                              >
                                <td className="px-3 py-1.5 font-mono">
                                  {e.fila}
                                </td>
                                <td className="px-3 py-1.5">{e.campo}</td>
                                <td className="px-3 py-1.5 text-[var(--text-secondary)]">
                                  {e.mensaje}
                                  {e.valorOriginal
                                    ? ` («${e.valorOriginal}»)`
                                    : ""}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    {resultadoRevision.errores.length > 200 && (
                      <p className="text-[11px] text-[var(--text-muted)] mt-1">
                        Mostrando los primeros 200 errores.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Se importarán{" "}
                    <strong>{resultadoRevision.aCrear ?? 0}</strong>{" "}
                    trabajadores
                    {resultadoRevision.errores.length > 0
                      ? ` y se omitirán ${resultadoRevision.errores.length} filas con error.`
                      : "."}{" "}
                    Los RUT ya existentes no se duplican.
                  </p>
                  <button
                    type="button"
                    onClick={() => void importar()}
                    disabled={
                      importando || (resultadoRevision.aCrear ?? 0) === 0
                    }
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground,#fff)] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
                  >
                    {importando ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={15} />
                    )}
                    Importar {resultadoRevision.aCrear ?? 0} trabajadores
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
