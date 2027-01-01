"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Clock, FileText, Loader2, Trash2, Upload, XCircle } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BConfirmModal } from "@/components/b2b/B2BConfirmModal";
import { B2BKpi } from "@/components/b2b/B2BKpi";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { cdeService, type CDEDocumento } from "@/lib/services/cdeService";
import { useAuth } from "@/contexts/AuthContext";
import { ROLES_BORRA_DOCUMENTOS } from "@/lib/domain/rbac/permissions";
import {
  CARPETAS_CDE,
  CARPETA_CDE_POR_DEFECTO,
  MAX_BYTES_ARCHIVO_CDE,
  fechaCorta,
  nombreCarpetaCDE,
  resumirDocumentosCDE,
  validarArchivoCDE,
  type EstadoDocumentoCDE,
} from "@/lib/domain/documentos/carpetasCDE";

const BADGE: Record<EstadoDocumentoCDE, "aprobado" | "pendiente" | "observado"> = {
  Aprobado: "aprobado",
  Pendiente: "pendiente",
  Rechazado: "observado",
};

export default function DocumentacionPage() {
  const params = useParams();
  const proyectoId = (params?.id as string | undefined) ?? "";
  const { sesion } = useAuth();
  const puedeBorrar = ROLES_BORRA_DOCUMENTOS.includes(sesion?.rolAplicacion ?? "");

  const [carpeta, setCarpeta] = useState<string>(CARPETA_CDE_POR_DEFECTO);
  const [docs, setDocs] = useState<CDEDocumento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [subiendo, setSubiendo] = useState<{ nombre: string; pct: number } | null>(null);
  const [docAEliminar, setDocAEliminar] = useState<CDEDocumento | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // La lista se mantiene sola: cada cambio (subida, estado, borrado) llega por la suscripción.
  useEffect(() => {
    if (!proyectoId) {
      const t = setTimeout(() => setCargando(false), 0);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCargando(true), 0);
    const cancelar = cdeService.subscribeToDocuments(proyectoId, carpeta, (lista) => {
      clearTimeout(t);
      setDocs(lista);
      setCargando(false);
    });
    return () => {
      clearTimeout(t);
      cancelar();
    };
  }, [proyectoId, carpeta]);

  // El enlace se pide al abrir: dura pocos minutos y la API revisa la sesión.
  // La pestaña se abre antes de esperar para que el navegador no la bloquee.
  const abrir = useCallback(
    async (d: CDEDocumento) => {
      const pestana = window.open("", "_blank");
      try {
        const url = await cdeService.enlaceDescarga(proyectoId, d.id);
        if (pestana) {
          pestana.opener = null;
          pestana.location.href = url;
        } else {
          window.location.assign(url);
        }
      } catch (err) {
        pestana?.close();
        console.error("[documentacion] error al abrir", err);
        toast.error(`No se pudo abrir «${d.nombre}». Inténtalo de nuevo.`);
      }
    },
    [proyectoId],
  );

  const subir = useCallback(
    async (archivos: FileList | null) => {
      if (!archivos || archivos.length === 0 || !proyectoId) return;
      let subidos = 0;
      for (const archivo of Array.from(archivos)) {
        const problema = validarArchivoCDE(archivo);
        if (problema) {
          toast.error(problema);
          continue;
        }
        setSubiendo({ nombre: archivo.name, pct: 0 });
        try {
          await cdeService.uploadDocument(proyectoId, carpeta, archivo, (pct) =>
            setSubiendo({ nombre: archivo.name, pct: Math.round(pct) }),
          );
          subidos++;
        } catch (err) {
          console.error("[documentacion] error al subir", err);
          toast.error(`No se pudo subir «${archivo.name}». Revisa tu conexión e inténtalo de nuevo.`);
        }
      }
      setSubiendo(null);
      if (inputRef.current) inputRef.current.value = "";
      if (subidos > 0) toast.success(subidos === 1 ? "Documento subido." : `${subidos} documentos subidos.`);
    },
    [proyectoId, carpeta],
  );

  const cambiarEstado = useCallback(
    async (d: CDEDocumento, estado: EstadoDocumentoCDE) => {
      try {
        await cdeService.updateDocumentStatus(proyectoId, d.id, estado);
      } catch (err) {
        console.error("[documentacion] error al cambiar estado", err);
        toast.error("No se pudo cambiar el estado del documento.");
      }
    },
    [proyectoId],
  );

  const confirmarEliminacion = useCallback(async () => {
    if (!docAEliminar) return;
    setEliminando(true);
    try {
      await cdeService.deleteDocument(
        proyectoId,
        docAEliminar.id,
        docAEliminar.nombre,
        docAEliminar.folderId,
      );
      toast.success("Documento eliminado.");
      setDocAEliminar(null);
    } catch (err) {
      console.error("[documentacion] error al eliminar", err);
      toast.error("No se pudo eliminar el documento.");
    } finally {
      setEliminando(false);
    }
  }, [proyectoId, docAEliminar]);

  const resumen = resumirDocumentosCDE(docs);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 @md:px-6 @3xl:px-8">
      <EncabezadoPagina
        icono={FileText}
        seccion="Control documental"
        titulo="Documentación del proyecto"
        descripcion="Planos, especificaciones, certificados y actas de la obra, ordenados por carpeta."
        acciones={
          <>
            <input
              ref={inputRef}
              type="file"
              multiple
              className="sr-only"
              aria-label="Elegir archivos para subir"
              onChange={(e) => void subir(e.target.files)}
            />
            <B2BButton
              icon={Upload}
              cargando={subiendo !== null}
              disabled={!proyectoId || subiendo !== null}
              onClick={() => inputRef.current?.click()}
            >
              Subir a «{nombreCarpetaCDE(carpeta)}»
            </B2BButton>
          </>
        }
      />

      <div role="tablist" aria-label="Carpetas" className="mb-6 flex flex-wrap gap-2">
        {CARPETAS_CDE.map((c) => {
          const activa = c.id === carpeta;
          return (
            <B2BButton
              key={c.id}
              role="tab"
              aria-selected={activa}
              variant={activa ? "primary" : "outline"}
              onClick={() => setCarpeta(c.id)}
            >
              {c.nombre}
            </B2BButton>
          );
        })}
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 @3xl:grid-cols-4">
        <B2BKpi etiqueta="Documentos en la carpeta" valor={resumen.total} icono={FileText} />
        <B2BKpi etiqueta="Aprobados" valor={resumen.aprobados} icono={CheckCircle2} />
        <B2BKpi etiqueta="Pendientes" valor={resumen.pendientes} icono={Clock} alerta={resumen.pendientes > 0} />
        <B2BKpi etiqueta="Rechazados" valor={resumen.rechazados} icono={XCircle} alerta={resumen.rechazados > 0} />
      </div>

      {subiendo && (
        <B2BPanel relleno="normal" className="mb-4" role="status" aria-live="polite">
          <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
            Subiendo «{subiendo.nombre}» · {subiendo.pct} %
          </p>
          <div className="mt-2 h-1 w-full bg-[var(--bg-elevated)]">
            <div className="h-1 bg-[var(--text-primary)]" style={{ width: `${subiendo.pct}%` }} />
          </div>
        </B2BPanel>
      )}

      {cargando && (
        <B2BPanel relleno="amplio" className="flex items-center gap-4">
          <Loader2 size={18} className="animate-spin text-[var(--primary)]" aria-hidden />
          <p className="font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">Cargando documentos…</p>
        </B2BPanel>
      )}

      {!cargando && docs.length === 0 && (
        <B2BPanel vacio className="text-center">
          <div className="px-4 py-12">
            <FileText size={36} className="mx-auto mb-4 text-[var(--text-muted)] opacity-50" aria-hidden />
            <p className="mb-2 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Carpeta vacía
            </p>
            <p className="mx-auto max-w-md text-cuerpo text-[var(--text-secondary)]">
              Sube los archivos de «{nombreCarpetaCDE(carpeta)}» con el botón de arriba. Máximo{" "}
              {MAX_BYTES_ARCHIVO_CDE / (1024 * 1024)} MB por archivo.
            </p>
          </div>
        </B2BPanel>
      )}

      {!cargando && docs.length > 0 && (
        <ul className="space-y-2" aria-label={`Documentos de ${nombreCarpetaCDE(carpeta)}`}>
          {docs.map((d) => (
            <li key={d.id}>
              <B2BPanel relleno="normal" className="flex flex-col gap-4 @2xl:flex-row @2xl:items-center @2xl:justify-between">
                <div className="min-w-0">
                  <B2BButton
                    type="button"
                    variant="ghost"
                    tamano="sm"
                    onClick={() => void abrir(d)}
                    className="-ml-3.5 max-w-full shrink justify-start text-cuerpo underline-offset-2 hover:underline"
                  >
                    <span className="truncate">{d.nombre}</span>
                  </B2BButton>
                  <p className="mt-2 font-mono text-caption uppercase tracking-widest text-[var(--text-muted)]">
                    {d.tipo} · {d.tamanio} · {fechaCorta(d.fecha)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={BADGE[d.estado]} label={d.estado} />
                  {d.estado !== "Aprobado" && (
                    <B2BButton tamano="sm" variant="outline" onClick={() => void cambiarEstado(d, "Aprobado")}>
                      Aprobar
                    </B2BButton>
                  )}
                  {d.estado !== "Rechazado" && (
                    <B2BButton tamano="sm" variant="outline" onClick={() => void cambiarEstado(d, "Rechazado")}>
                      Rechazar
                    </B2BButton>
                  )}
                  {d.estado !== "Pendiente" && (
                    <B2BButton tamano="sm" variant="ghost" onClick={() => void cambiarEstado(d, "Pendiente")}>
                      Volver a pendiente
                    </B2BButton>
                  )}
                  {puedeBorrar && (
                    <B2BButton
                      tamano="icono"
                      variant="ghost"
                      icon={Trash2}
                      aria-label={`Eliminar ${d.nombre}`}
                      onClick={() => setDocAEliminar(d)}
                    />
                  )}
                </div>
              </B2BPanel>
            </li>
          ))}
        </ul>
      )}

      <B2BConfirmModal
        abierto={docAEliminar !== null}
        onCerrar={() => setDocAEliminar(null)}
        onConfirmar={confirmarEliminacion}
        titulo="Eliminar documento"
        mensaje={
          docAEliminar
            ? `¿Eliminar «${docAEliminar.nombre}»? El archivo se borra del almacenamiento y no se puede recuperar.`
            : ""
        }
        textoConfirmar="Eliminar"
        cargando={eliminando}
      />
    </div>
  );
}
