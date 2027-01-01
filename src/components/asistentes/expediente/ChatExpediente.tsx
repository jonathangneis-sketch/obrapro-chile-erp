"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send } from "lucide-react";
import { B2BButton, B2BPanel } from "@/components/b2b";
import { usableParaRespuestas, type DocumentoExpediente, type MensajeChat } from "@/lib/domain/asistentes/expediente/tipos";
import { botonSecundarioClase, errorClase, etiquetaClase, inputClase } from "./estilos";
import { MensajeVista } from "./MensajeVista";

const EJEMPLOS = [
  "¿Qué exige la especificación para el hormigón de fundaciones?",
  "¿Dónde está el detalle de las juntas de dilatación?",
  "¿Qué se respondió en las consultas sobre el radier?",
];

interface Props {
  proyectoId: string;
  documentos: DocumentoExpediente[];
  mensajes: MensajeChat[];
  trabajando: boolean;
  error: string | null;
  onPreguntar: (pregunta: string, documentoIds?: string[]) => Promise<unknown>;
  onNuevaConversacion: () => Promise<unknown>;
  onIrABiblioteca: () => void;
}

export function ChatExpediente({ proyectoId, documentos, mensajes, trabajando, error, onPreguntar, onNuevaConversacion, onIrABiblioteca }: Props) {
  const [pregunta, setPregunta] = useState("");
  const [filtro, setFiltro] = useState("");
  const fin = useRef<HTMLDivElement>(null);

  const consultables = documentos.filter((d) => usableParaRespuestas(d) && d.vigente);
  const hayConsultables = consultables.length > 0;

  useEffect(() => {
    fin.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [mensajes.length, trabajando]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const texto = pregunta.trim();
    if (!texto || trabajando) return;
    const r = await onPreguntar(texto, filtro ? [filtro] : undefined);
    if (r) setPregunta("");
  };

  if (documentos.length === 0) {
    return (
      <B2BPanel relleno="amplio" vacio className="text-center">
        <p className="font-display text-titulo font-semibold text-[var(--text-primary)]">Sube especificaciones y planos para empezar</p>
        <p className="mx-auto mt-2 max-w-md text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          El asistente responde con citas verificadas de los documentos de esta obra. Todavía no hay ninguno en la biblioteca.
        </p>
        <B2BButton className="mx-auto mt-4 min-h-11" onClick={onIrABiblioteca}>
          Ir a la biblioteca
        </B2BButton>
      </B2BPanel>
    );
  }

  if (!hayConsultables) {
    return (
      <B2BPanel relleno="amplio" vacio className="text-center">
        <p className="font-display text-titulo font-semibold text-[var(--text-primary)]">Ningún documento se puede consultar</p>
        <p className="mx-auto mt-2 max-w-md text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          Los documentos de la biblioteca están escaneados (sin texto, requieren OCR). Sube versiones con texto seleccionable.
        </p>
        <B2BButton className="mx-auto mt-4 min-h-11" onClick={onIrABiblioteca}>
          Ir a la biblioteca
        </B2BButton>
      </B2BPanel>
    );
  }

  return (
    <div className="space-y-4">
      {mensajes.length === 0 ? (
        <B2BPanel relleno="normal">
          <p className="font-display text-titulo font-semibold text-[var(--text-primary)]">Pregunta sobre el expediente</p>
          <p className="mt-2 text-cuerpo leading-relaxed text-[var(--text-secondary)]">
            Cada afirmación llega con la cita textual y la página; el servidor comprueba que la cita exista en el documento. Si el expediente no lo dice, te lo dirá.
          </p>
          <p className={`${etiquetaClase} mt-4`}>Ejemplos</p>
          <ul className="flex flex-col gap-2">
            {EJEMPLOS.map((ej) => (
              <li key={ej}>
                <button type="button" className={`${botonSecundarioClase} w-full justify-start text-left normal-case tracking-normal`} onClick={() => setPregunta(ej)}>
                  <span className="break-words font-sans text-caption font-medium">{ej}</span>
                </button>
              </li>
            ))}
          </ul>
        </B2BPanel>
      ) : (
        <div className="space-y-4" aria-live="polite">
          {mensajes.map((m) => (
            <MensajeVista key={m.id} mensaje={m} proyectoId={proyectoId} />
          ))}
        </div>
      )}

      {trabajando && (
        <p className="flex items-center gap-2 text-cuerpo text-[var(--text-secondary)]" role="status">
          <Loader2 size={16} className="animate-spin" aria-hidden /> Buscando en el expediente y verificando las citas…
        </p>
      )}
      {error && (
        <p className={errorClase} role="alert">
          {error}
        </p>
      )}
      <div ref={fin} />

      <form onSubmit={enviar} className="space-y-4 border-t border-[var(--text-primary)] pt-4" aria-label="Preguntar al expediente">
        <div>
          <label htmlFor="exp-filtro" className={etiquetaClase}>
            Documentos a consultar
          </label>
          <select id="exp-filtro" className={inputClase} value={filtro} onChange={(e) => setFiltro(e.target.value)} disabled={trabajando}>
            <option value="">Todos los documentos vigentes ({consultables.length})</option>
            {consultables.map((d) => (
              <option key={d.id} value={d.id}>
                {d.titulo} (v{d.version})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="exp-pregunta" className={etiquetaClase}>
            Tu pregunta
          </label>
          <textarea
            id="exp-pregunta"
            className={`${inputClase} min-h-24 resize-y leading-relaxed`}
            value={pregunta}
            maxLength={2000}
            rows={3}
            placeholder="Ej.: ¿Qué espesor mínimo tiene la losa sobre terreno?"
            onChange={(e) => setPregunta(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) enviar(e);
            }}
            disabled={trabajando}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <B2BButton type="submit" icon={trabajando ? Loader2 : Send} className="min-h-11 flex-1 @md:flex-none" disabled={!pregunta.trim() || trabajando}>
            Preguntar
          </B2BButton>
          {mensajes.length > 0 && (
            <button type="button" className={botonSecundarioClase} onClick={() => onNuevaConversacion()} disabled={trabajando}>
              <RotateCcw size={14} aria-hidden /> Nueva conversación
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
