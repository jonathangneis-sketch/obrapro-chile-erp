"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useRef, useState } from "react";
import { FileText, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Reunion, Segmento } from "@/lib/domain/asistentes/reuniones/tipos";
import type { ClienteReuniones } from "./clienteReuniones";
import { mensaje } from "./clienteReuniones";
import { Aviso, BTN, BTN_SEC, Etiqueta, INPUT, Panel, Vacio } from "./ui";

export function TabTranscripcion({
  reunion,
  segmentos,
  api,
  segmentoDestacado,
  onCambio,
}: {
  reunion: Reunion;
  segmentos: Segmento[];
  api: ClienteReuniones;
  segmentoDestacado: number | null;
  onCambio: () => void | Promise<void>;
}) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const inputArchivo = useRef<HTMLInputElement>(null);
  const bloqueada = reunion.estado !== "borrador";
  const t = reunion.transcripcion;

  async function ejecutar(accion: () => Promise<unknown>, ok: string) {
    setEnviando(true);
    try {
      await accion();
      toast.success(ok);
      setTexto("");
      await onCambio();
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setEnviando(false);
      if (inputArchivo.current) inputArchivo.current.value = "";
    }
  }

  return (
    <div className="space-y-5">
      <Panel
        titulo={t ? "Reemplazar transcripción" : "Cargar transcripción"}
        nota="Archivos .txt, .vtt, .srt o .docx (máx. 5 MB), o texto pegado. El asistente trabaja sobre texto: no transcribe audio ni video."
      >
        {bloqueada ? (
          <Aviso>El acta ya fue revisada o emitida. Vuelve a borrador para cambiar la transcripción.</Aviso>
        ) : (
          <div className="space-y-4">
            <div>
              <input
                ref={inputArchivo}
                type="file"
                accept=".txt,.vtt,.srt,.docx"
                className="sr-only"
                id="archivo-transcripcion"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void ejecutar(() => api.subirArchivo(reunion.id, f), "Transcripción cargada");
                }}
                disabled={enviando}
              />
              <label htmlFor="archivo-transcripcion" className={`${BTN_SEC} cursor-pointer ${enviando ? "pointer-events-none opacity-40" : ""}`}>
                <Upload size={14} aria-hidden /> Subir archivo
              </label>
            </div>
            <div>
              <label htmlFor="texto-transcripcion" className="mb-1 block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                O pegar el texto
              </label>
              <textarea
                id="texto-transcripcion"
                className={`${INPUT} min-h-40 font-mono text-[12.5px]`}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder={"[00:01:10] Lucía Vera: Me comprometo a entregar los planos el viernes…"}
                disabled={enviando}
              />
              <B2BButton type="button" className={`${BTN} mt-2`} disabled={enviando || !texto.trim()} onClick={() => void ejecutar(() => api.pegarTexto(reunion.id, texto), "Transcripción cargada")}>
                {enviando ? "Procesando…" : "Usar este texto"}
              </B2BButton>
            </div>
          </div>
        )}
      </Panel>

      {!t ? (
        <Vacio titulo="Sin transcripción">
          Cuando cargues la transcripción aparecerá aquí dividida en segmentos numerados, con hablante y hora si el archivo los trae. Cada cita del acta apunta a uno de estos segmentos.
        </Vacio>
      ) : (
        <Panel
          titulo="Transcripción"
          nota={`${t.segmentos} segmento(s) · ${t.caracteres.toLocaleString("es-CL")} caracteres · formato ${t.formato}${t.nombreArchivo ? ` · ${t.nombreArchivo}` : ""}`}
        >
          {t.hablantes.length > 0 ? (
            <p className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--text-secondary)]">
              Hablantes detectados: {t.hablantes.map((h) => <Etiqueta key={h}>{h}</Etiqueta>)}
            </p>
          ) : null}
          {t.advertencias.map((a) => (
            <div key={a} className="mb-3">
              <Aviso>{a}</Aviso>
            </div>
          ))}
          <ol className="divide-y divide-[var(--border-subtle)]">
            {segmentos.map((s) => (
              <li
                key={s.n}
                id={`seg-${s.n}`}
                className={`flex gap-3 py-3 ${segmentoDestacado === s.n ? "bg-[var(--bg-elevated)] outline outline-2 outline-[var(--primary)]" : ""}`}
              >
                <span className="flex w-10 shrink-0 items-start gap-1 font-mono text-[11px] text-[var(--text-muted)]">
                  <FileText size={12} className="mt-0.5" aria-hidden />
                  {s.n}
                </span>
                <div className="min-w-0 flex-1">
                  {s.hablante || s.inicio ? (
                    <p className="font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
                      {[s.hablante, s.inicio].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  <p className="break-words text-[13.5px] leading-relaxed text-[var(--text-primary)]">{s.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      )}
    </div>
  );
}
