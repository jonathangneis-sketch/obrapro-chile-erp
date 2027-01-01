"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { FileText, Loader2, Trash2, Upload, X } from "lucide-react";
import { B2BBadge, B2BPanel } from "@/components/b2b";
import {
  ETIQUETA_ROL,
  MAX_BYTES_ARCHIVO,
  MAX_CHARS_TEXTO_PEGADO,
  MAX_DOCUMENTOS,
  MAX_PAGINAS_TOTALES,
  ROLES_DOCUMENTO,
  type RolDocumento,
} from "@/lib/domain/asistentes/contratos/constantes";
import type { DocumentoRevision } from "@/lib/domain/asistentes/contratos/tipos";
import type { EntradaSubida } from "@/lib/services/asistentes/contratosClient";
import type { SubidaEnCurso } from "@/hooks/asistentes/useRevisorContratos";
import { avisoClase, botonMiniClase, botonPrimarioClase, errorClase, etiquetaClase, formatoTamano, inputClase, num } from "./estilos";

interface Props {
  documentos: DocumentoRevision[];
  subidas: SubidaEnCurso[];
  editable: boolean;
  trabajando: boolean;
  onSubir: (entradas: EntradaSubida[], rol: RolDocumento) => Promise<void>;
  onQuitar: (documentoId: string) => Promise<unknown>;
  onDescartarSubida: (clave: string) => void;
}

const ETIQUETA_SUBIDA: Record<SubidaEnCurso["estado"], string> = {
  en_cola: "En cola",
  subiendo: "Subiendo",
  procesando: "Extrayendo el texto de cada página…",
  listo: "Listo",
  error: "No se pudo subir",
};

function FilaSubida({ s, onDescartar }: { s: SubidaEnCurso; onDescartar: (clave: string) => void }) {
  const pct = Math.round(s.progreso * 100);
  const enCurso = s.estado === "subiendo" || s.estado === "procesando";
  return (
    <li className="min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-4" aria-live="polite">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <p className="min-w-0 break-all text-caption font-semibold text-[var(--text-primary)]">{s.nombre}</p>
        {s.estado === "error" || s.estado === "listo" ? (
          <B2BButton type="button" variant="ghost" className="inline-flex min-h-11 min-w-11 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]" onClick={() => onDescartar(s.clave)} aria-label={`Quitar aviso de ${s.nombre}`}>
            <X size={16} aria-hidden />
          </B2BButton>
        ) : null}
      </div>
      <p className={`mt-2 flex items-center gap-2 font-mono text-caption uppercase tracking-wider ${s.estado === "error" ? "text-[var(--status-error)]" : "text-[var(--text-secondary)]"}`}>
        {enCurso && <Loader2 size={12} className="animate-spin" aria-hidden />}
        {ETIQUETA_SUBIDA[s.estado]}
        {s.estado === "subiendo" ? ` · ${pct} %` : ""}
      </p>
      {(enCurso || s.estado === "listo") && (
        <div
          className="mt-2 h-1.5 w-full bg-[var(--border-default)]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={s.estado === "procesando" ? undefined : pct}
          aria-label={`Progreso de ${s.nombre}`}
        >
          <div className={`h-full bg-[var(--ink)] ${s.estado === "procesando" ? "animate-pulse" : ""}`} style={{ width: `${s.estado === "procesando" ? 100 : pct}%` }} />
        </div>
      )}
      {s.error && <p className="mt-2 text-caption leading-relaxed text-[var(--status-error)]">{s.error}</p>}
    </li>
  );
}

function TarjetaDocumento({
  doc,
  editable,
  trabajando,
  onQuitar,
}: {
  doc: DocumentoRevision;
  editable: boolean;
  trabajando: boolean;
  onQuitar: (id: string) => Promise<unknown>;
}) {
  const [confirmar, setConfirmar] = useState(false);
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
          <h3 className="break-words text-cuerpo font-semibold leading-snug text-[var(--text-primary)]">{doc.nombre}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <B2BBadge>{doc.id}</B2BBadge>
            <B2BBadge>{ETIQUETA_ROL[doc.rol]}</B2BBadge>
            <B2BBadge tono={doc.excluido ? "alerta" : doc.paginasSinTexto.length > 0 ? "pro" : "ok"}>
              {doc.excluido ? "Excluido del análisis" : doc.paginasSinTexto.length > 0 ? "Texto parcial" : "Con texto"}
            </B2BBadge>
          </div>
          <p className="mt-2 font-mono text-caption uppercase tracking-wider text-[var(--text-secondary)]">
            {num(doc.paginas)} {doc.origen === "texto" ? (doc.paginas === 1 ? "sección" : "secciones") : doc.paginas === 1 ? "página" : "páginas"}
            {!doc.excluido && ` · ${num(doc.caracteres)} caracteres`}
          </p>
          {doc.excluido && (
            <p className="mt-2 text-caption leading-relaxed text-[var(--status-error)]">
              {doc.motivoExclusion ?? "Sin texto extraíble (PDF escaneado): requiere OCR."} El asistente no lo leyó y nada de lo que diga se considera en el informe.
            </p>
          )}
          {!doc.excluido && doc.paginasSinTexto.length > 0 && (
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
              {doc.paginasSinTexto.length} {doc.paginasSinTexto.length === 1 ? "página sin texto" : "páginas sin texto"} (planos o imágenes): no se analizan. Páginas {doc.paginasSinTexto.slice(0, 12).join(", ")}
              {doc.paginasSinTexto.length > 12 ? "…" : ""}.
            </p>
          )}
        </div>
      </div>
      {editable && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-4">
          {confirmar ? (
            <div className="flex flex-wrap items-center gap-2" role="alertdialog" aria-label={`Confirmar que se quita ${doc.nombre}`}>
              <span className="text-caption text-[var(--text-secondary)]">¿Quitar este documento y su texto?</span>
              <B2BButton
                type="button"
                className={botonPrimarioClase}
                disabled={trabajando}
                onClick={async () => {
                  await onQuitar(doc.id);
                  setConfirmar(false);
                }}
              >
                Sí, quitar
              </B2BButton>
              <B2BButton type="button" className={botonMiniClase} onClick={() => setConfirmar(false)}>
                Cancelar
              </B2BButton>
            </div>
          ) : (
            <B2BButton type="button" className={botonMiniClase} onClick={() => setConfirmar(true)} disabled={trabajando}>
              <Trash2 size={14} aria-hidden /> Quitar
            </B2BButton>
          )}
        </div>
      )}
    </motion.li>
  );
}

export function PanelDocumentos({ documentos, subidas, editable, trabajando, onSubir, onQuitar, onDescartarSubida }: Props) {
  const [modo, setModo] = useState<"archivos" | "texto">("archivos");
  const [rol, setRol] = useState<RolDocumento>("bases");
  const [archivos, setArchivos] = useState<File[]>([]);
  const [texto, setTexto] = useState("");
  const [nombreTexto, setNombreTexto] = useState("");
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const inputArchivo = useRef<HTMLInputElement>(null);

  const subiendo = subidas.some((s) => s.estado === "en_cola" || s.estado === "subiendo" || s.estado === "procesando");
  const cupo = MAX_DOCUMENTOS - documentos.length;

  const elegir = (lista: FileList | null) => {
    setErrorLocal(null);
    const f = Array.from(lista ?? []);
    if (f.length === 0) return setArchivos([]);
    const grande = f.find((x) => x.size > MAX_BYTES_ARCHIVO);
    if (grande) {
      setErrorLocal(`«${grande.name}» pesa ${formatoTamano(grande.size)} y el máximo por archivo es ${formatoTamano(MAX_BYTES_ARCHIVO)}. Comprime el PDF o súbelo en partes.`);
      setArchivos([]);
      if (inputArchivo.current) inputArchivo.current.value = "";
      return;
    }
    if (f.length > cupo) {
      setErrorLocal(`Solo caben ${cupo} documento(s) más (máximo ${MAX_DOCUMENTOS} por revisión). Elige menos archivos.`);
      setArchivos([]);
      if (inputArchivo.current) inputArchivo.current.value = "";
      return;
    }
    setArchivos(f);
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorLocal(null);
    if (modo === "archivos") {
      if (archivos.length === 0) return;
      const lote = archivos;
      setArchivos([]);
      if (inputArchivo.current) inputArchivo.current.value = "";
      await onSubir(lote.map((archivo) => ({ archivo })), rol);
    } else {
      if (texto.trim().length < 40) return setErrorLocal("Pega al menos 40 caracteres del documento.");
      if (texto.length > MAX_CHARS_TEXTO_PEGADO) return setErrorLocal(`El texto supera ${num(MAX_CHARS_TEXTO_PEGADO)} caracteres. Divídelo en dos documentos.`);
      const nombre = nombreTexto.trim() || `${ETIQUETA_ROL[rol]} (texto pegado)`;
      const t = texto;
      setTexto("");
      setNombreTexto("");
      await onSubir([{ texto: t, nombre }], rol);
    }
  };

  return (
    <div className="space-y-4">
      {editable && (
        <B2BPanel relleno="normal">
          <form onSubmit={enviar} className="space-y-4" aria-label="Agregar documentos a la revisión">
            <div>
              <h3 className="font-display text-titulo font-semibold text-[var(--text-primary)]">Agregar documentos</h3>
              <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
                PDF con texto seleccionable o archivo .txt, de hasta {formatoTamano(MAX_BYTES_ARCHIVO)} cada uno. Hasta {MAX_DOCUMENTOS} documentos y {num(MAX_PAGINAS_TOTALES)} páginas por revisión. Un PDF escaneado (solo imágenes) queda registrado pero <strong>excluido</strong>: no hay OCR y el asistente no lo lee.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] p-1 @md:w-fit" role="tablist" aria-label="Forma de agregar el documento">
              {(["archivos", "texto"] as const).map((m) => (
                <B2BButton
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={modo === m}
                  onClick={() => {
                    setModo(m);
                    setErrorLocal(null);
                  }}
                  className={`min-h-11 px-4 font-mono text-caption font-bold uppercase tracking-widest transition-colors ${
                    modo === m ? "bg-[var(--ink)] text-[var(--bg-surface)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {m === "archivos" ? "Subir archivos" : "Pegar texto"}
                </B2BButton>
              ))}
            </div>

            <div>
              <label htmlFor="rc-rol" className={etiquetaClase}>
                ¿Qué documento es?
              </label>
              <select id="rc-rol" className={inputClase} value={rol} onChange={(e) => setRol(e.target.value as RolDocumento)} disabled={subiendo}>
                {ROLES_DOCUMENTO.map((r) => (
                  <option key={r} value={r}>
                    {ETIQUETA_ROL[r]}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-caption text-[var(--text-muted)]">El rol se aplica a todos los archivos de este envío. Una adenda o las respuestas a consultas suelen modificar a las bases.</p>
            </div>

            {modo === "archivos" ? (
              <div>
                <label htmlFor="rc-archivos" className={etiquetaClase}>
                  Archivos
                </label>
                <input
                  id="rc-archivos"
                  ref={inputArchivo}
                  type="file"
                  multiple
                  accept="application/pdf,.pdf,text/plain,.txt"
                  className={`${inputClase} cursor-pointer py-2 file:mr-3 file:border-0 file:bg-[var(--ink)] file:px-4 file:py-2 file:font-mono file:text-caption file:font-bold file:uppercase file:tracking-widest file:text-[var(--bg-surface)]`}
                  onChange={(e) => elegir(e.target.files)}
                  disabled={subiendo || cupo <= 0}
                />
                {archivos.length > 0 && (
                  <p className="mt-2 break-words text-caption text-[var(--text-secondary)]">
                    {archivos.length} archivo(s): {archivos.map((a) => `${a.name} (${formatoTamano(a.size)})`).join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="rc-nombre" className={etiquetaClase}>
                    Nombre del documento
                  </label>
                  <input id="rc-nombre" className={inputClase} value={nombreTexto} onChange={(e) => setNombreTexto(e.target.value)} maxLength={120} placeholder="Ej.: Adenda N° 1" disabled={subiendo} />
                </div>
                <div>
                  <label htmlFor="rc-texto" className={etiquetaClase}>
                    Texto del documento
                  </label>
                  <textarea id="rc-texto" className={`${inputClase} min-h-40`} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Pega aquí el texto de las bases, el contrato o la adenda…" disabled={subiendo} />
                  <p className="mt-2 text-caption text-[var(--text-muted)]">{num(texto.length)} de {num(MAX_CHARS_TEXTO_PEGADO)} caracteres. El texto se divide en secciones para poder citarlas.</p>
                </div>
              </div>
            )}

            {errorLocal && (
              <p className={errorClase} role="alert">
                {errorLocal}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <B2BButton type="submit" className={botonPrimarioClase} disabled={subiendo || trabajando || cupo <= 0 || (modo === "archivos" ? archivos.length === 0 : texto.trim().length === 0)}>
                {subiendo ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <Upload size={14} aria-hidden />}
                {subiendo ? "Subiendo…" : modo === "archivos" ? "Subir" : "Agregar texto"}
              </B2BButton>
            </div>
            {cupo <= 0 && <p className={avisoClase}>La revisión ya tiene {MAX_DOCUMENTOS} documentos. Quita alguno para agregar otro.</p>}
          </form>
        </B2BPanel>
      )}

      {subidas.length > 0 && (
        <ul className="space-y-2" aria-label="Subidas en curso">
          {subidas.map((s) => (
            <FilaSubida key={s.clave} s={s} onDescartar={onDescartarSubida} />
          ))}
        </ul>
      )}

      {documentos.length === 0 ? (
        <B2BPanel relleno="normal" vacio className="text-center">
          <p className="font-mono text-caption font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">Todavía no hay documentos</p>
          <p className="mx-auto mt-2 max-w-xl text-caption leading-relaxed text-[var(--text-secondary)]">Sube las bases, el contrato, las adendas y las respuestas a consultas para que el asistente los revise juntos.</p>
        </B2BPanel>
      ) : (
        <ul className="grid gap-4 @2xl:grid-cols-2" aria-label="Documentos de la revisión">
          {documentos.map((d) => (
            <TarjetaDocumento key={d.id} doc={d} editable={editable} trabajando={trabajando} onQuitar={onQuitar} />
          ))}
        </ul>
      )}
    </div>
  );
}
