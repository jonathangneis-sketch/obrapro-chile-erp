"use client";

/**
 * Documentos de Empresa — F30-1, Reglamento Interno (RIOHS), póliza de
 * mutual.
 *
 * REESCRITO 2026-08-21 (auditoría de Documentación Laboral, gap #3): la
 * versión anterior era `DOCS_EMPRESA`, un array hardcodeado con el
 * comentario "Mocks basados en la realidad de la constructora" — ningún
 * botón subía nada, y el botón "Simular Bloqueo F30-1" solo disparaba un
 * toast sin conectar a ningún sistema real.
 *
 * Decisión sobre "Simular Bloqueo F30-1": se ELIMINA. No existe ningún
 * webhook ni integración real con el módulo de Finanzas/Licitaciones que
 * bloquear — construir uno sería inventar un sistema de gobernanza nuevo no
 * pedido por esta tarea. Lo honesto es mostrar el estado real (vencido /
 * por vencer / vigente / sin subir) calculado desde el documento
 * efectivamente cargado, y que sea la propia constructora quien decida qué
 * hacer con esa alerta — no fingir un bloqueo automático que no existe.
 *
 * Ahora los documentos se suben de verdad (Storage vía
 * `uploadDocumentoEmpresa`) y quedan persistidos en Firestore
 * (`documentos_empresa`, vía `rrhhDocumentosApplicationService`), con
 * vencimiento declarado por quien sube y estado calculado por
 * `calcularEstadoDocumentoEmpresa` (función pura, testeada).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ShieldCheck, FileText, AlertCircle, ShieldAlert, AlertTriangle,
  FileWarning, UploadCloud, Loader2, ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { rrhhDocumentosApplicationService } from "@/lib/services/rrhhDocumentosApplicationService";
import { uploadDocumentoEmpresa } from "@/lib/services/storageService";
import { calcularEstadoDocumentoEmpresa } from "@/lib/domain/hr/documentosEmpresaCalculos";
import {
  CATALOGO_DOCUMENTOS_EMPRESA,
  type DocumentoEmpresa,
  type EstadoDocumentoEmpresa,
  type TipoDocumentoEmpresa,
} from "@/types/documentosEmpresa";

const ESTADO_ESTILO: Record<
  EstadoDocumentoEmpresa,
  { icono: typeof ShieldCheck; clases: string; etiqueta: string }
> = {
  vigente: { icono: ShieldCheck, clases: "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] text-[var(--status-success)]", etiqueta: "Vigente" },
  por_vencer: { icono: AlertTriangle, clases: "bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] text-[var(--status-warning)]", etiqueta: "Por vencer" },
  vencido: { icono: FileWarning, clases: "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] text-[var(--status-error)] animate-pulse", etiqueta: "Vencido" },
  sin_subir: { icono: AlertCircle, clases: "bg-[var(--bg-base)] border-[var(--border-subtle)] text-[var(--text-muted)]", etiqueta: "Sin subir" },
};

function FilaDocumento({
  tipo,
  nombre,
  entidad,
  descripcion,
  documento,
  organizationId,
  subidoPorUid,
  onSubido,
}: {
  tipo: TipoDocumentoEmpresa;
  nombre: string;
  entidad: string;
  descripcion: string;
  documento: DocumentoEmpresa | undefined;
  organizationId: string;
  subidoPorUid: string;
  onSubido: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [guardandoVencimiento, setGuardandoVencimiento] = useState(false);

  const estado = calcularEstadoDocumentoEmpresa(documento);
  const { icono: Icono, clases, etiqueta } = ESTADO_ESTILO[estado];

  const handleArchivo = async (file: File | undefined) => {
    if (!file) return;
    setSubiendo(true);
    try {
      const url = await uploadDocumentoEmpresa(organizationId, tipo, file);
      await rrhhDocumentosApplicationService.guardarDocumentoEmpresa(organizationId, tipo, {
        ...(documento?.vencimiento && { vencimiento: documento.vencimiento }),
        documentoUrl: url,
        documentoNombre: file.name,
        subidoPor: subidoPorUid,
      });
      toast.success(`${nombre} actualizado.`);
      onSubido();
    } catch (error) {
      console.error("Error subiendo documento de empresa:", error);
      toast.error(error instanceof Error ? error.message : "No se pudo subir el documento.");
    } finally {
      setSubiendo(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  /**
   * El campo de vencimiento se guarda al soltar el foco (no hay estado local
   * que "sincronizar" desde `documento` vía efecto — el valor mostrado ES
   * `documento.vencimiento`, siempre la fuente de verdad de Firestore). Solo
   * tiene sentido si ya existe un documento subido: una fecha de caducidad
   * sin archivo que caduque no significa nada.
   */
  const handleVencimientoBlur = async (nuevoValor: string) => {
    if (!documento?.documentoUrl) return;
    if (nuevoValor === (documento.vencimiento ?? "")) return;
    setGuardandoVencimiento(true);
    try {
      await rrhhDocumentosApplicationService.guardarDocumentoEmpresa(organizationId, tipo, {
        ...(nuevoValor && { vencimiento: nuevoValor }),
        documentoUrl: documento.documentoUrl,
        documentoNombre: documento.documentoNombre ?? "",
        subidoPor: documento.subidoPor ?? subidoPorUid,
      });
      toast.success("Vencimiento actualizado.");
      onSubido();
    } catch (error) {
      console.error("Error actualizando vencimiento:", error);
      toast.error("No se pudo actualizar el vencimiento.");
    } finally {
      setGuardandoVencimiento(false);
    }
  };

  return (
    <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @md:p-6 flex flex-col @2xl:flex-row @2xl:items-center gap-6 shadow-sm hover:shadow-md transition-shadow">
      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 border ${clases}`}>
        <Icono size={28} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className="text-[10px] font-bold px-2 py-0.5 bg-[var(--bg-base)] text-[var(--text-secondary)] rounded uppercase tracking-widest">
            {entidad}
          </span>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-widest ${
            estado === "vencido" ? "bg-[var(--status-error)] text-[var(--bg-surface)]" :
            estado === "por_vencer" ? "bg-[var(--status-warning)] text-[var(--bg-surface)]" :
            estado === "vigente" ? "bg-[var(--status-success)] text-[var(--bg-surface)]" :
            "bg-[var(--border-default)] text-[var(--text-secondary)] "
          }`}>
            {etiqueta}
          </span>
        </div>
        <h3 className="text-lg font-black text-[var(--text-primary)] break-words">{nombre}</h3>
        <p className="text-sm font-medium text-[var(--text-muted)] mt-1">{descripcion}</p>

        <div className="flex flex-wrap items-center gap-2 mt-3">
          <label className="text-xs font-mono text-[var(--text-muted)]">Vencimiento:</label>
          <input
            // `key` fuerza que el input vuelva a tomar `defaultValue` cuando el
            // documento persistido cambia (ej. tras recargar la lista) — sin
            // necesidad de un `useEffect` que "sincronice" un estado local.
            key={`${tipo}-${documento?.vencimiento ?? "sin-fecha"}`}
            type="date"
            defaultValue={documento?.vencimiento ?? ""}
            disabled={!documento?.documentoUrl || guardandoVencimiento}
            onBlur={(e) => void handleVencimientoBlur(e.target.value)}
            title={!documento?.documentoUrl ? "Sube el documento primero" : undefined}
            className="text-xs font-mono px-2 py-1 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded outline-none focus:border-[var(--status-info)] disabled:opacity-50"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 shrink-0 @2xl:w-48">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          className="hidden"
          onChange={(e) => void handleArchivo(e.target.files?.[0])}
        />
        <button
          type="button"
          disabled={subiendo || !organizationId}
          onClick={() => inputRef.current?.click()}
          className="flex items-center justify-center gap-2 w-full py-2.5 bg-[var(--primary)] hover:brightness-110 text-[var(--bg-surface)] font-bold rounded-xl text-sm transition-colors shadow-sm disabled:opacity-50"
        >
          {subiendo ? <Loader2 size={16} className="animate-spin" /> : <UploadCloud size={16} />}
          {documento?.documentoUrl ? "Actualizar Versión" : "Subir Archivo"}
        </button>
        {documento?.documentoUrl && (
          <a
            href={documento.documentoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-[var(--bg-base)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] font-bold rounded-xl text-sm transition-colors border border-[var(--border-subtle)]"
          >
            <FileText size={16} />
            Ver documento
            <ExternalLink size={12} />
          </a>
        )}
      </div>
    </div>
  );
}

export default function DocumentosEmpresaPage() {
  const { sesion } = useAuth();
  const organizationId = sesion?.organizationId;
  const uid = sesion?.uid ?? "desconocido";

  const [documentos, setDocumentos] = useState<DocumentoEmpresa[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    if (!organizationId) {
      // Sin organización no hay nada que cargar: no dejar el loader girando.
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorCarga(null);
    try {
      const lista = await rrhhDocumentosApplicationService.listDocumentosEmpresa(organizationId);
      setDocumentos(lista);
    } catch (error) {
      console.error("Error cargando documentos de empresa:", error);
      // Si falla la carga NO se debe pintar todo como "Sin subir" (ni el aviso
      // de documentos vencidos): sería afirmar algo que no se sabe.
      setErrorCarga("No se pudieron cargar los documentos de empresa.");
      setDocumentos([]);
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    (async () => {
      await cargar();
    })();
  }, [cargar]);

  const porTipo = useMemo(() => {
    const mapa = new Map<TipoDocumentoEmpresa, DocumentoEmpresa>();
    for (const d of documentos) mapa.set(d.tipo, d);
    return mapa;
  }, [documentos]);

  const alertas = useMemo(
    () =>
      CATALOGO_DOCUMENTOS_EMPRESA.filter((c) => {
        const estado = calcularEstadoDocumentoEmpresa(porTipo.get(c.tipo));
        return estado === "vencido" || estado === "sin_subir";
      }).length,
    [porTipo],
  );

  return (
    <div className="flex flex-col gap-8 p-4 @md:p-6 @4xl:p-12 bg-[var(--bg-base)]">
      <div className="max-w-[1400px] mx-auto w-full flex flex-col gap-6">
        <div className="flex flex-col @2xl:flex-row @2xl:items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-3">
              <ShieldCheck className="text-[var(--status-success)] shrink-0" size={32} />
              Documentos de Empresa
            </h1>
            <p className="text-[var(--text-muted)] mt-2 text-sm max-w-3xl">
              Documentación corporativa obligatoria ante fiscalizaciones de la DT, Seremi y mandantes.
              Sube la versión vigente de cada documento y su fecha de vencimiento.
            </p>
          </div>

          {alertas > 0 && !errorCarga && (
            <div className="flex items-center gap-2 px-4 py-2 bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl font-bold text-sm">
              <ShieldAlert size={16} /> {alertas} documento{alertas > 1 ? "s" : ""} vencido{alertas > 1 ? "s" : ""} o sin subir
            </div>
          )}
        </div>

        {loading ? (
          <div className="py-20 text-center text-[var(--text-muted)] font-medium">
            <Loader2 size={20} className="animate-spin inline-block mr-2" /> Cargando documentos...
          </div>
        ) : errorCarga ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl p-4 border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] text-sm">
            <AlertTriangle size={18} /> {errorCarga}
            <button onClick={() => void cargar()} className="ml-auto px-3 py-1.5 rounded-lg border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-bold">
              Reintentar
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {CATALOGO_DOCUMENTOS_EMPRESA.map((c) => (
              <FilaDocumento
                key={c.tipo}
                tipo={c.tipo}
                nombre={c.nombre}
                entidad={c.entidad}
                descripcion={c.descripcion}
                documento={porTipo.get(c.tipo)}
                organizationId={organizationId ?? ""}
                subidoPorUid={uid}
                onSubido={() => void cargar()}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
