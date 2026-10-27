"use client";

import { motion } from "framer-motion";
import ReactMarkdown, { type Components } from "react-markdown";
import { Bot } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Un turno de conversación con un asistente IA.
 *
 * Las burbujas son deliberadamente sobrias: el contenido técnico manda y el
 * color no compite con las alertas del ERP. La respuesta se renderiza como
 * Markdown sin `dangerouslySetInnerHTML`; react-markdown descarta HTML crudo y
 * normaliza los enlaces peligrosos antes de dibujarlos.
 */
export interface MensajeIA {
  id: string;
  rol: "usuario" | "asistente";
  contenido: string;
  /** La respuesta todavía se está escribiendo (solo SSE del copiloto). */
  escribiendo?: boolean;
}

const componentesMarkdown: Components = {
  p: ({ children }) => (
    <p className="mb-2 text-[13.5px] leading-relaxed text-[var(--text-primary)] last:mb-0">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h3 className="mb-2 mt-4 font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] first:mt-0">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h3 className="mb-2 mt-4 font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] first:mt-0">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 className="mb-1.5 mt-3 font-mono text-[10.5px] font-bold uppercase tracking-widest text-[var(--text-secondary)] first:mt-0">
      {children}
    </h4>
  ),
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-[var(--text-primary)] last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 text-[13.5px] leading-relaxed text-[var(--text-primary)] last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-0.5">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-[var(--text-primary)]">
      {children}
    </strong>
  ),
  em: ({ children }) => <em className="italic">{children}</em>,
  blockquote: ({ children }) => (
    <blockquote className="my-3 border-l-2 border-[var(--primary)] pl-3 text-[var(--text-secondary)]">
      {children}
    </blockquote>
  ),
  code: ({ className, children }) => {
    const esBloque = Boolean(className?.includes("language-"));
    if (esBloque) {
      return (
        <code className="block overflow-x-auto whitespace-pre bg-[var(--bg-base)] p-3 font-mono text-[12px] leading-relaxed text-[var(--text-primary)]">
          {children}
        </code>
      );
    }
    return (
      <code className="bg-[var(--bg-elevated)] px-1 py-0.5 font-mono text-[12px] text-[var(--text-primary)]">
        {children}
      </code>
    );
  },
  pre: ({ children }) => <pre className="my-2 min-w-0">{children}</pre>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[var(--primary)] underline underline-offset-2"
    >
      {children}
    </a>
  ),
  hr: () => <hr className="my-4 border-[var(--border-default)]" />,
  table: ({ children }) => (
    <div className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-left text-[12.5px]">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-[var(--border-default)] px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-[var(--text-secondary)]">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-[var(--border-default)] px-2 py-1 align-top text-[var(--text-primary)]">
      {children}
    </td>
  ),
};

export function MensajeAsistente({
  mensaje,
  etiquetaAsistente = "Asistente IA",
  className,
}: {
  mensaje: MensajeIA;
  etiquetaAsistente?: string;
  className?: string;
}) {
  const esUsuario = mensaje.rol === "usuario";

  if (esUsuario) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.15 }}
        className={cn(
          "ml-auto max-w-[92%] break-words bg-[var(--ink)] px-4 py-3 text-[var(--bg-surface)] @md:max-w-[82%]",
          className,
        )}
      >
        <p className="mb-1 font-mono text-[9.5px] font-bold uppercase tracking-widest opacity-70">
          Tú
        </p>
        <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">
          {mensaje.contenido}
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className={cn(
        "min-w-0 border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 @md:p-4",
        className,
      )}
    >
      <p className="mb-2 flex items-center gap-1.5 font-mono text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
        <Bot size={12} aria-hidden />
        {etiquetaAsistente}
      </p>
      {mensaje.contenido ? (
        <div className="min-w-0">
          <ReactMarkdown components={componentesMarkdown}>
            {mensaje.contenido}
          </ReactMarkdown>
          {mensaje.escribiendo && (
            <span
              aria-hidden
              className="mt-1 inline-block h-3.5 w-1.5 animate-pulse bg-[var(--text-primary)] align-middle"
            />
          )}
        </div>
      ) : (
        <p className="text-[13px] text-[var(--text-muted)]">Preparando respuesta…</p>
      )}
    </motion.div>
  );
}
