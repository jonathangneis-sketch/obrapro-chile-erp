"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { toast } from "sonner";
import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CheckCircle2, AlertCircle, AlertTriangle, Undo2, Download } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { DropzoneCSV } from "@/components/proyectos/presupuesto/DropzoneCSV";
import { MappingWizard } from "@/components/proyectos/presupuesto/MappingWizard";
import { ValidationGrid } from "@/components/proyectos/presupuesto/ValidationGrid";
import { useImportadorPresupuesto } from "@/hooks/useImportadorPresupuesto";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  NOMBRE_ARCHIVO_PLANTILLA,
  generarPlantillaPresupuestoCsv,
} from "@/lib/import/plantillaPresupuesto";

/** Descarga la plantilla CSV (con `;` y BOM, para que Excel en Chile la abra bien). */
function descargarPlantilla() {
  const blob = new Blob([generarPlantillaPresupuestoCsv()], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = NOMBRE_ARCHIVO_PLANTILLA;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export default function ImportadorPresupuestoPage() {
  const params = useParams();
  const router = useRouter();
  const proyectoId = params?.id as string;

  const {
    file,
    rawHeaders,
    rawPreview,
    mapeo,
    setMapeo,
    isProcessing,
    progress,
    plan,
    handleFileUpload,
    simular,
    procesarImportacionFirebase,
    resumenPlan,
  } = useImportadorPresupuesto(proyectoId);

  /** Las partidas que desaparecen del CSV solo se borran si el usuario lo pide. */
  const [confirmarRetiros, setConfirmarRetiros] = useState(false);

  const isMapeoValido = Boolean(
    mapeo.codigo && mapeo.descripcion && mapeo.cantidad && mapeo.precioUnitario,
  );

  /** Lee el archivo elegido (CSV o .xlsx); si no sirve, explica por qué. */
  const handleArchivo = (archivo: File) => {
    handleFileUpload(archivo).catch((error: unknown) => {
      console.error(error);
      toast.error(mensajeErrorUsuario(error, "No se pudo leer el archivo."));
    });
  };

  /** Paso 1: dry-run. No escribe nada; solo muestra qué pasaría. */
  const handleSimular = async () => {
    try {
      await simular();
    } catch (error) {
      console.error(error);
      toast.error(
        mensajeErrorUsuario(error, "No se pudo leer el archivo."),
      );
    }
  };

  /** Paso 2: aplicar. Solo después de haber revisado el plan. */
  const handleImportar = async () => {
    try {
      const aplicado = await procesarImportacionFirebase(confirmarRetiros);
      toast.success(
        `Importado: ${aplicado.aCrear.length} nuevas, ${aplicado.aActualizar.length} actualizadas.`,
      );
      router.push(`/dashboard/proyectos/${proyectoId}?tab=presupuesto`);
    } catch (error) {
      console.error(error);
      toast.error(
        mensajeErrorUsuario(error, "Hubo un error al importar."),
      );
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
      <EncabezadoPagina
        seccion="Obra"
        titulo="Importar presupuesto"
        descripcion="Carga tu presupuesto en Excel (.xlsx) o en CSV (exportado desde Excel, Presto u Ondac). Las filas de título (solo código y nombre) dan el nombre a cada capítulo. Revisa el plan antes de aplicar: nada se escribe hasta que confirmes."
      />

      <div className="grid grid-cols-1 gap-8">
        {/* Paso 1: Subir Archivo */}
        <section>
          <h2 className="text-cuerpo font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2 uppercase tracking-widest">
            <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--bg-surface)] flex items-center justify-center text-caption">
              1
            </span>
            Sube tu Archivo
          </h2>
          <DropzoneCSV onFileSelect={handleArchivo} file={file} />
          <div className="mt-4 flex flex-col gap-2 @md:flex-row @md:items-center @md:justify-between">
            <p className="min-w-0 text-caption text-[var(--text-muted)]">
              ¿No tienes el formato? Descarga la plantilla con las columnas
              Código, Descripción, Unidad, Cantidad y Precio unitario.
            </p>
            <B2BButton
              type="button"
              variant="outline"
              tamano="sm"
              icon={Download}
              onClick={descargarPlantilla}
              className="w-full shrink-0 @md:w-auto"
            >
              Descargar plantilla
            </B2BButton>
          </div>
        </section>

        {file && rawHeaders.length > 0 && (
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-cuerpo font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2 uppercase tracking-widest mt-8">
              <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--bg-surface)] flex items-center justify-center text-caption">
                2
              </span>
              Mapea las Columnas
            </h2>
            <MappingWizard
              headers={rawHeaders}
              mapeo={mapeo}
              onMapeoChange={setMapeo}
            />
            <ValidationGrid previewData={rawPreview} mapeo={mapeo} />

            <div className="mt-8">
              <button
                onClick={handleSimular}
                disabled={!isMapeoValido || isProcessing}
                className="flex items-center gap-2 px-8 py-4 border border-[var(--primary)] text-[var(--primary)] rounded-xl text-caption font-black uppercase tracking-widest transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Undo2 size={16} /> Revisar antes de importar
              </button>
            </div>
          </motion.section>
        )}

        {/* Paso 3: el plan, y recién después la confirmación */}
        {plan && (
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-cuerpo font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2 uppercase tracking-widest mt-8">
              <span className="w-6 h-6 rounded-full bg-[var(--primary)] text-[var(--bg-surface)] flex items-center justify-center text-caption">
                3
              </span>
              Revisa y confirma
            </h2>

            <div className="grid grid-cols-2 @md:grid-cols-4 gap-4">
              <B2BPanel relleno="normal">
                <p className="text-titulo font-black">{plan.aCrear.length}</p>
                <p className="text-caption uppercase tracking-wider text-[var(--text-muted)]">
                  Nuevas
                </p>
              </B2BPanel>
              <B2BPanel relleno="normal">
                <p className="text-titulo font-black">{plan.aActualizar.length}</p>
                <p className="text-caption uppercase tracking-wider text-[var(--text-muted)]">
                  Actualizadas
                </p>
              </B2BPanel>
              <B2BPanel relleno="normal">
                <p className="text-titulo font-black">{plan.sinCambios.length}</p>
                <p className="text-caption uppercase tracking-wider text-[var(--text-muted)]">
                  Sin cambios
                </p>
              </B2BPanel>
              <B2BPanel relleno="normal">
                <p className="text-titulo font-black">{plan.aRetirar.length}</p>
                <p className="text-caption uppercase tracking-wider text-[var(--text-muted)]">
                  Faltan en el archivo
                </p>
              </B2BPanel>
            </div>

            {plan.titulos > 0 && (
              <p className="mt-4 text-caption text-[var(--text-secondary)]">
                {plan.titulos === 1
                  ? "1 fila de título: se usa como nombre, no como partida."
                  : `${plan.titulos} filas de título: se usan como nombre, no como partidas.`}
              </p>
            )}

            {/* Lo que el usuario DEBE saber antes de confirmar */}
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-4 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] text-[var(--text-primary)]">
                <CheckCircle2 size={18} className="mt-2 shrink-0" />
                <div className="text-caption">
                  <strong>Tu avance no se toca.</strong> Las partidas que ya
                  existen se actualizan solo en metrado y precio. El avance
                  físico y los costos incurridos quedan intactos, y los
                  partesdiarios y estados de pago siguen apuntando a la misma
                  partida. Antes de escribir nada se guarda un respaldo del
                  presupuesto actual.
                </div>
              </div>

              {plan.aRetirar.length > 0 && (
                <label className="flex items-start gap-4 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmarRetiros}
                    onChange={(e) => setConfirmarRetiros(e.target.checked)}
                    className="mt-2 shrink-0"
                  />
                  <div className="text-caption text-[var(--text-primary)]">
                    <strong>
                      Quitar {plan.aRetirar.length} partida
                      {plan.aRetirar.length === 1 ? "" : "s"} que no están en el
                      archivo.
                    </strong>{" "}
                    Por defecto <strong>se conservan</strong>. Si las marcas,
                    desaparecerán del presupuesto (existe un respaldo previo).
                  </div>
                </label>
              )}

              {plan.errores.length > 0 && (
                <div className="flex items-start gap-4 p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)]">
                  <AlertCircle size={18} className="mt-2 shrink-0" />
                  <div className="text-caption w-full">
                    <strong>
                      {plan.errores.length} fila
                      {plan.errores.length === 1 ? "" : "s"} no se pueden
                      importar
                    </strong>
                    <p className="mt-2 text-[var(--text-muted)]">
                      No se van a guardar como cero: quedan fuera y te las
                      mostramos para que las corrijas.
                    </p>
                    <ul className="mt-2 space-y-2 max-h-48 overflow-y-auto">
                      {plan.errores.map((e, i) => (
                        <li
                          key={`${e.fila}-${i}`}
                          className="font-mono text-caption"
                        >
                          Fila {e.fila} · {e.codigo} · {e.mensaje}{" "}
                          {e.valorOriginal && `("${e.valorOriginal}")`}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {plan.aCrear.length === 0 &&
                plan.aActualizar.length === 0 &&
                plan.errores.length === 0 && (
                  <div className="flex items-start gap-4 p-4 rounded-xl border border-[var(--border-default)]">
                    <AlertTriangle size={18} className="mt-2 shrink-0" />
                    <div className="text-caption">
                      El archivo no aporta ningún cambio: el presupuesto ya está
                      igual.
                    </div>
                  </div>
                )}
            </div>

            <div className="mt-8 flex justify-end">
              <B2BButton
                onClick={handleImportar}
                disabled={
                  isProcessing ||
                  plan.aCrear.length + plan.aActualizar.length === 0
                }
                tamano="lg" className="flex"
              >
                {isProcessing ? (
                  <>
                    <svg
                      className="animate-spin -ml-1 mr-3 h-4 w-4"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Importando ({progress}%)
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} /> Aplicar · {resumenPlan}
                  </>
                )}
              </B2BButton>
            </div>
          </motion.section>
        )}
      </div>
    </div>
  );
}
