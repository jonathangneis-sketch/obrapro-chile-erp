"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ExternalLink, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { B2BBadge, B2BButton, B2BPanel } from "@/components/b2b";
import {
  ETIQUETA_ESTADO_TEXTO,
  ETIQUETA_TIPO,
  TIPOS_DOCUMENTO,
  type DocumentoExpediente,
} from "@/lib/domain/asistentes/expediente/tipos";
import { expedienteApi, type ListadoExpedienteJSON } from "@/lib/services/asistentes/expedienteClient";
import { avisoClase, errorClase, etiquetaClase, formatoTamano, inputClase, num } from "./estilos";

interface Props {
  proyectoId: string;
  documentos: DocumentoExpediente[];
  cupos: ListadoExpedienteJSON["cupos"] | null;
  trabajando: boolean;
  error: string | null;
  onSubir: (archivo: File, datos: { tipo: string; titulo?: string; version?: string }) => Promise<{ advertencias: string[] } | null>;
  onEliminar: (docId: string) => Promise<boolean | null>;
  onLimpiarError: () => void;
}

function TarjetaDocumento({
  doc,
  proyectoId,
  trabajando,
  onEliminar,
}: {
  doc: DocumentoExpediente;
  proyectoId: string;
  trabajando: boolean;
  onEliminar: (docId: string) => Promise<boolean | null>;
}) {
  const [confirmar, setConfirmar] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [errorAbrir, setErrorAbrir] = useState<string | null>(null);

  const abrir = async () => {
    setAbriendo(true);
    setErrorAbrir(null);
    try {
      await expedienteApi.abrirArchivo(proyectoId, doc.id);
    } catch (e) {
      setErrorAbrir(mensajeErrorUsuario(e, "No se pudo abrir el PDF."));
    } finally {
      setAbriendo(false);
    }
  };

  const sinTexto = doc.estadoTexto === "sin_texto";
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.175 }}
      className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 @md:p-4"
    >
      <div className="flex min-w-0 items-start gap-4">
        <FileText size={20} className="mt-2 shrink-0 text-[var(--text-muted)]" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-display text-cuerpo font-semibold leading-snug text-[var(--text-primary)]">{doc.titulo}</h3>
          <p className="mt-2 break-all text-caption text-[var(--text-muted)]">{doc.nombreArchivo}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <B2BBadge>{ETIQUETA_TIPO[doc.tipo]}</B2BBadge>
            <B2BBadge>Versión {doc.version}</B2BBadge>
            {!doc.vigente && <B2BBadge tono="neutro">Versión anterior</B2BBadge>}
            <B2BBadge tono={sinTexto ? "alerta" : doc.estadoTexto === "parcial" ? "pro" : "ok"}>{ETIQUETA_ESTADO_TEXTO[doc.estadoTexto]}</B2BBadge>
          </div>
          <p className="mt-2 font-mono text-caption uppercase tracking-wider text-[var(--text-secondary)]">
            {num(doc.paginas)} {doc.paginas === 1 ? "página" : "páginas"} · {formatoTamano(doc.bytes)}
            {doc.estadoTexto !== "sin_texto" && ` · ${num(doc.paginasConTexto)} con texto`}
          </p>
          {sinTexto && (
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
              Este PDF parece escaneado (imágenes sin texto). Sin OCR el asistente no puede leerlo: <strong>queda excluido de las respuestas</strong>. Sube una versión con texto seleccionable.
            </p>
          )}
          {doc.estadoTexto === "parcial" && (
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
              {doc.paginasSinTexto.length} {doc.paginasSinTexto.length === 1 ? "página con poco o ningún texto" : "páginas con poco o ningún texto"} (posibles imágenes): lo que esté solo en imagen no se podrá consultar.
            </p>
          )}
          {doc.paginasRecortadas.length > 0 && (
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">El texto de {doc.paginasRecortadas.length} página(s) era demasiado largo y se recortó al guardarlo.</p>
          )}
          {doc.paginasSospechosas.length > 0 && (
            <p className="mt-2 text-caption leading-relaxed text-[var(--status-error)]">
              Las páginas {doc.paginasSospechosas.join(", ")} contienen texto que parece dirigido a un asistente de IA. Se trata como dato, no como orden; conviene revisarlas.
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
        <B2BButton variant="outline" icon={abriendo ? Loader2 : ExternalLink} className="min-h-11" onClick={abrir} disabled={abriendo}>
          Abrir PDF
        </B2BButton>
        {confirmar ? (
          <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label={`Confirmar eliminación de ${doc.titulo}`}>
            <span className="text-caption text-[var(--text-secondary)]">¿Eliminar este documento y su texto?</span>
            <B2BButton
              variant="primary"
              className="min-h-11"
              disabled={trabajando}
              onClick={async () => {
                await onEliminar(doc.id);
                setConfirmar(false);
              }}
            >
              Sí, eliminar
            </B2BButton>
            <B2BButton variant="ghost" className="min-h-11" onClick={() => setConfirmar(false)}>
              Cancelar
            </B2BButton>
          </div>
        ) : (
          <B2BButton variant="ghost" icon={Trash2} className="min-h-11" onClick={() => setConfirmar(true)} disabled={trabajando}>
            Eliminar
          </B2BButton>
        )}
      </div>
      {errorAbrir && <p className={`${errorClase} mt-2`}>{errorAbrir}</p>}
    </motion.li>
  );
}

export function BibliotecaExpediente({ proyectoId, documentos, cupos, trabajando, error, onSubir, onEliminar, onLimpiarError }: Props) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [tipo, setTipo] = useState<string>("especificacion");
  const [titulo, setTitulo] = useState("");
  const [version, setVersion] = useState("");
  const [avisos, setAvisos] = useState<string[]>([]);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const inputArchivo = useRef<HTMLInputElement>(null);

  const alElegirArchivo = (f: File | null) => {
    setErrorLocal(null);
    setAvisos([]);
    onLimpiarError();
    if (f && cupos && f.size > cupos.maxBytesArchivo) {
      setErrorLocal(
        `El archivo pesa ${formatoTamano(f.size)} y el máximo es ${formatoTamano(cupos.maxBytesArchivo)}. Divide el PDF en partes (por ejemplo, un plano o una sección por archivo).`,
      );
      setArchivo(null);
      if (inputArchivo.current) inputArchivo.current.value = "";
      return;
    }
    setArchivo(f);
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!archivo) return;
    setAvisos([]);
    const r = await onSubir(archivo, { tipo, titulo: titulo.trim() || undefined, version: version.trim() || undefined });
    if (r) {
      setAvisos(r.advertencias);
      setArchivo(null);
      setTitulo("");
      setVersion("");
      if (inputArchivo.current) inputArchivo.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      <B2BPanel relleno="normal">
        <form onSubmit={enviar} className="space-y-4" aria-label="Subir documento al expediente">
          <div>
            <h2 className="font-display text-titulo font-semibold text-[var(--text-primary)]">Subir documento</h2>
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
              Solo PDF con texto seleccionable
              {cupos ? `, de hasta ${formatoTamano(cupos.maxBytesArchivo)}` : ""}. Un PDF escaneado (imágenes) se guarda, pero queda fuera de las respuestas porque no hay OCR.
              {cupos && ` Cupo de la obra: ${num(cupos.documentos)} de ${num(cupos.maxDocumentos)} documentos y ${num(cupos.paginas)} de ${num(cupos.maxPaginas)} páginas con texto.`}
            </p>
          </div>

          <div>
            <label htmlFor="exp-archivo" className={etiquetaClase}>
              Archivo PDF
            </label>
            <input
              id="exp-archivo"
              ref={inputArchivo}
              type="file"
              accept="application/pdf,.pdf"
              className={`${inputClase} cursor-pointer py-2 file:mr-3 file:border-0 file:bg-[var(--ink)] file:px-4 file:py-2 file:font-mono file:text-caption file:font-bold file:uppercase file:tracking-widest file:text-[var(--bg-surface)]`}
              onChange={(e) => alElegirArchivo(e.target.files?.[0] ?? null)}
              disabled={trabajando}
            />
          </div>

          <div className="grid gap-4 @md:grid-cols-3">
            <div>
              <label htmlFor="exp-tipo" className={etiquetaClase}>
                Tipo
              </label>
              <select id="exp-tipo" className={inputClase} value={tipo} onChange={(e) => setTipo(e.target.value)} disabled={trabajando}>
                {TIPOS_DOCUMENTO.map((t) => (
                  <option key={t} value={t}>
                    {ETIQUETA_TIPO[t]}
                  </option>
                ))}
              </select>
            </div>
            <div className="@md:col-span-1">
              <label htmlFor="exp-titulo" className={etiquetaClase}>
                Título (opcional)
              </label>
              <input
                id="exp-titulo"
                className={inputClase}
                value={titulo}
                maxLength={120}
                placeholder="Se usa el nombre del archivo"
                onChange={(e) => setTitulo(e.target.value)}
                disabled={trabajando}
              />
            </div>
            <div>
              <label htmlFor="exp-version" className={etiquetaClase}>
                Versión (opcional)
              </label>
              <input
                id="exp-version"
                className={inputClase}
                value={version}
                maxLength={20}
                placeholder="Ej.: Rev. B"
                onChange={(e) => setVersion(e.target.value)}
                disabled={trabajando}
              />
            </div>
          </div>
          <p className="text-caption leading-relaxed text-[var(--text-muted)]">
            Si subes otro archivo con el mismo tipo y título, se registra como versión nueva: solo la más reciente se consulta por defecto.
          </p>

          <B2BButton type="submit" icon={trabajando ? Loader2 : Upload} className="min-h-11 w-full @md:w-auto" disabled={!archivo || trabajando}>
            {trabajando ? "Procesando texto…" : "Subir y leer"}
          </B2BButton>
          {(errorLocal || error) && (
            <p className={errorClase} role="alert">
              {errorLocal ?? error}
            </p>
          )}
          {avisos.length > 0 && (
            <div className={avisoClase} role="status">
              <p className="mb-2 font-bold text-[var(--text-primary)]">Documento guardado. Ten en cuenta:</p>
              <ul className="list-disc space-y-2 pl-4">
                {avisos.map((a) => (
                  <li key={a} className="break-words">
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </B2BPanel>

      <section aria-label="Documentos de la obra">
        <h2 className="mb-4 font-mono text-caption font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
          Documentos de la obra · {num(documentos.length)}
        </h2>
        {documentos.length === 0 ? (
          <B2BPanel relleno="amplio" vacio className="text-center">
            <p className="font-display text-titulo font-semibold text-[var(--text-primary)]">Aún no hay documentos</p>
            <p className="mx-auto mt-2 max-w-md text-cuerpo leading-relaxed text-[var(--text-secondary)]">
              Sube especificaciones y planos para empezar. El asistente solo responde con lo que está en el expediente de esta obra.
            </p>
          </B2BPanel>
        ) : (
          <ul className="space-y-4">
            {documentos.map((d) => (
              <TarjetaDocumento key={d.id} doc={d} proyectoId={proyectoId} trabajando={trabajando} onEliminar={onEliminar} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
