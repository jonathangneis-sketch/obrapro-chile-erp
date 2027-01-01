"use client";

import { useState } from "react";
import { GitCompare, Loader2 } from "lucide-react";
import { B2BButton, B2BPanel } from "@/components/b2b";
import { ETIQUETA_TIPO, usableParaRespuestas, type DocumentoExpediente, type MensajeChat } from "@/lib/domain/asistentes/expediente/tipos";
import { botonSecundarioClase, errorClase, etiquetaClase, inputClase } from "./estilos";
import { MensajeVista } from "./MensajeVista";

type Modo = "documentos" | "tema";

interface Props {
  proyectoId: string;
  documentos: DocumentoExpediente[];
  trabajando: boolean;
  error: string | null;
  onComparar: (
    e: { modo: "documentos"; documentoIdA: string; documentoIdB: string; tema?: string } | { modo: "tema"; tema: string },
  ) => Promise<{ mensajes: MensajeChat[] } | null>;
  onIrABiblioteca: () => void;
}

/** Modo Comparar: contradicciones entre dos documentos o sobre un tema. */
export function CompararExpediente({ proyectoId, documentos, trabajando, error, onComparar, onIrABiblioteca }: Props) {
  const [modo, setModo] = useState<Modo>("documentos");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [tema, setTema] = useState("");
  const [resultado, setResultado] = useState<MensajeChat | null>(null);

  const comparables = documentos.filter(usableParaRespuestas);

  if (comparables.length === 0) {
    return (
      <B2BPanel relleno="amplio" vacio className="text-center">
        <p className="font-display text-titulo font-semibold text-[var(--text-primary)]">
          {documentos.length === 0 ? "Sube especificaciones y planos para empezar" : "Ningún documento se puede comparar"}
        </p>
        <p className="mx-auto mt-2 max-w-md text-cuerpo leading-relaxed text-[var(--text-secondary)]">
          {documentos.length === 0
            ? "Para buscar contradicciones hacen falta al menos dos documentos con texto en la biblioteca."
            : "Los documentos de la biblioteca están escaneados (sin texto). Sube versiones con texto seleccionable."}
        </p>
        <B2BButton className="mx-auto mt-4 min-h-11" onClick={onIrABiblioteca}>
          Ir a la biblioteca
        </B2BButton>
      </B2BPanel>
    );
  }

  const valido = modo === "documentos" ? !!a && !!b && a !== b : tema.trim().length > 0;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valido || trabajando) return;
    setResultado(null);
    const r =
      modo === "documentos"
        ? await onComparar({ modo, documentoIdA: a, documentoIdB: b, ...(tema.trim() ? { tema: tema.trim() } : {}) })
        : await onComparar({ modo, tema: tema.trim() });
    const respuesta = r?.mensajes.find((m) => m.rol === "asistente") ?? null;
    if (respuesta) setResultado(respuesta);
  };

  const opcion = (d: DocumentoExpediente) => (
    <option key={d.id} value={d.id}>
      {d.titulo} · v{d.version}
      {d.vigente ? "" : " (anterior)"} · {ETIQUETA_TIPO[d.tipo]}
    </option>
  );

  return (
    <div className="space-y-6">
      <B2BPanel relleno="normal">
        <form onSubmit={enviar} className="space-y-4" aria-label="Comparar documentos del expediente">
          <div>
            <h2 className="font-display text-titulo font-semibold text-[var(--text-primary)]">Buscar contradicciones</h2>
            <p className="mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
              El asistente compara y cita ambos lados de cada diferencia; el servidor verifica las dos citas. Puedes comparar dos documentos (también una versión anterior contra la vigente) o buscar un tema entre todos.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Qué comparar">
            {(["documentos", "tema"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={modo === m}
                onClick={() => setModo(m)}
                className={`${botonSecundarioClase} ${modo === m ? "bg-[var(--ink)] text-[var(--bg-surface)] hover:bg-[var(--ink)]" : ""}`}
              >
                {m === "documentos" ? "Dos documentos" : "Un tema"}
              </button>
            ))}
          </div>

          {modo === "documentos" && (
            <div className="grid gap-4 @md:grid-cols-2">
              <div>
                <label htmlFor="cmp-a" className={etiquetaClase}>
                  Documento A
                </label>
                <select id="cmp-a" className={inputClase} value={a} onChange={(e) => setA(e.target.value)} disabled={trabajando}>
                  <option value="">Elige un documento…</option>
                  {comparables.map(opcion)}
                </select>
              </div>
              <div>
                <label htmlFor="cmp-b" className={etiquetaClase}>
                  Documento B
                </label>
                <select id="cmp-b" className={inputClase} value={b} onChange={(e) => setB(e.target.value)} disabled={trabajando}>
                  <option value="">Elige un documento…</option>
                  {comparables.filter((d) => d.id !== a).map(opcion)}
                </select>
              </div>
            </div>
          )}

          <div>
            <label htmlFor="cmp-tema" className={etiquetaClase}>
              {modo === "documentos" ? "Tema (opcional, recomendado en documentos extensos)" : "Tema a revisar"}
            </label>
            <input
              id="cmp-tema"
              className={inputClase}
              value={tema}
              maxLength={500}
              placeholder="Ej.: resistencia del hormigón de fundaciones"
              onChange={(e) => setTema(e.target.value)}
              disabled={trabajando}
            />
          </div>

          <B2BButton type="submit" icon={trabajando ? Loader2 : GitCompare} className="min-h-11 w-full @md:w-auto" disabled={!valido || trabajando}>
            {trabajando ? "Comparando…" : "Comparar"}
          </B2BButton>
          {error && (
            <p className={errorClase} role="alert">
              {error}
            </p>
          )}
        </form>
      </B2BPanel>

      {resultado && (
        <section aria-label="Resultado de la comparación" aria-live="polite">
          <MensajeVista mensaje={resultado} proyectoId={proyectoId} />
        </section>
      )}
    </div>
  );
}
