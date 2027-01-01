"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Loader2, RefreshCw, Save, Sparkles } from "lucide-react";
import { AVISO_IA, type EstadoAsistente } from "@/lib/ai/asistentes/tipos";
import { HREF_PLANES } from "@/config/navegacion";
import type { ResumenGuardado } from "@/lib/services/asistentes/lookaheadClient";
import { avisoClase, botonPrimarioClase, botonSecundarioClase, etiquetaClase, inputClase, tituloBloqueClase } from "./estilos";
import { horaChile } from "./formato";

const ETIQUETA_ESTADO_RESUMEN: Record<EstadoAsistente, string> = {
  borrador: "Borrador",
  revisado: "Revisado",
  emitido: "Emitido",
};

interface Props {
  resumen: ResumenGuardado | null;
  iaDisponible: boolean;
  trabajando: null | "resumen" | "guardar" | "tarjetas" | "snapshot";
  onGenerar: (regenerar: boolean) => void;
  onGuardar: (p: { texto: string; accionesSugeridas: string[]; estado: EstadoAsistente }) => Promise<boolean>;
}

function Editor({ resumen, iaDisponible, trabajando, onGenerar, onGuardar }: Props) {
  const [texto, setTexto] = useState(resumen?.texto ?? "");
  const [acciones, setAcciones] = useState((resumen?.accionesSugeridas ?? []).join("\n"));
  const [confirmando, setConfirmando] = useState(false);
  const estado: EstadoAsistente = resumen?.estado ?? "borrador";
  const emitido = estado === "emitido";
  const ocupado = trabajando !== null;
  const listaAcciones = acciones.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 10);
  const cambio = texto !== (resumen?.texto ?? "") || listaAcciones.join("\n") !== (resumen?.accionesSugeridas ?? []).join("\n");
  const vacio = texto.trim().length === 0;

  const guardar = (nuevo: EstadoAsistente) => onGuardar({ texto: texto.trim(), accionesSugeridas: listaAcciones, estado: nuevo });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="border border-[var(--text-primary)] px-2 py-0.5 font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          {ETIQUETA_ESTADO_RESUMEN[estado]}
        </span>
        {resumen?.editadoEn ? (
          <span className="font-mono text-caption uppercase tracking-wider text-[var(--text-muted)]">Editado {horaChile(resumen.editadoEn)}</span>
        ) : null}
      </div>

      <div>
        <label htmlFor="lh-resumen-texto" className={etiquetaClase}>
          Resumen para la reunión
        </label>
        <textarea
          id="lh-resumen-texto"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          readOnly={emitido}
          rows={6}
          maxLength={6000}
          placeholder="Escribe el resumen o redáctalo con IA. Las cifras deben coincidir con las del tablero."
          className={`${inputClase} resize-y leading-relaxed`}
        />
      </div>
      <div>
        <label htmlFor="lh-resumen-acciones" className={etiquetaClase}>
          Acciones sugeridas (una por línea, máximo 10)
        </label>
        <textarea
          id="lh-resumen-acciones"
          value={acciones}
          onChange={(e) => setAcciones(e.target.value)}
          readOnly={emitido}
          rows={4}
          className={`${inputClase} resize-y leading-relaxed`}
        />
      </div>

      {resumen?.generadoConIA ? <p className={avisoClase}>{AVISO_IA}</p> : null}
      {resumen && resumen.cifrasNoRespaldadas.length > 0 ? (
        <p className="border border-[var(--status-warning)] bg-[var(--bg-surface)] p-4 text-caption leading-relaxed text-[var(--text-primary)]">
          <strong>Revisa estas cifras:</strong> {resumen.cifrasNoRespaldadas.join(", ")} no aparecen en los datos calculados. Corrígelas o bórralas antes de marcar el resumen como revisado.
        </p>
      ) : null}

      {emitido ? (
        <p className={avisoClase}>Este resumen está emitido y ya no se puede modificar. El tablero sigue recalculándose con los datos de hoy.</p>
      ) : (
        <div className="flex flex-col gap-2 @md:flex-row @md:flex-wrap">
          <button type="button" disabled={ocupado || vacio || !cambio} onClick={() => void guardar(estado === "revisado" ? "borrador" : estado)} className={botonSecundarioClase}>
            {trabajando === "guardar" ? <Loader2 size={13} className="animate-spin" aria-hidden /> : <Save size={13} aria-hidden />}
            Guardar borrador
          </button>
          {estado === "borrador" ? (
            <button type="button" disabled={ocupado || vacio} onClick={() => void guardar("revisado")} className={botonPrimarioClase}>
              <Check size={13} aria-hidden /> Marcar como revisado
            </button>
          ) : null}
          {estado === "revisado" && !cambio ? (
            confirmando ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={async () => {
                  await guardar("emitido");
                  setConfirmando(false);
                }}
                className={botonPrimarioClase}
              >
                <Check size={13} aria-hidden /> Confirmar: emitir sin más cambios
              </button>
            ) : (
              <button type="button" disabled={ocupado} onClick={() => setConfirmando(true)} className={botonPrimarioClase}>
                Emitir resumen
              </button>
            )
          ) : null}
        </div>
      )}

      {iaDisponible && !emitido ? (
        <div className="border-t border-[var(--border-subtle)] pt-4">
          <button type="button" disabled={ocupado} onClick={() => onGenerar(!!resumen?.generadoConIA)} className={botonSecundarioClase}>
            {trabajando === "resumen" ? (
              <Loader2 size={13} className="animate-spin" aria-hidden />
            ) : resumen?.generadoConIA ? (
              <RefreshCw size={13} aria-hidden />
            ) : (
              <Sparkles size={13} aria-hidden />
            )}
            {resumen?.generadoConIA ? "Volver a redactar con IA" : "Redactar con IA"}
          </button>
          <p className="mt-2 text-caption leading-snug text-[var(--text-muted)]">
            Usa 1 consulta de tu cuota mensual. La IA solo redacta sobre las cifras ya calculadas; si los datos no cambiaron reutiliza el resumen anterior sin descontar cuota.
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** Resumen opcional para la reunión: editable, con estados y sin depender de la IA. */
export function ResumenEditable(props: Props) {
  const clave = `${props.resumen?.editadoEn ?? ""}|${props.resumen?.trazabilidad?.entradasHash ?? ""}|${props.resumen?.estado ?? "nuevo"}`;
  return (
    <section aria-labelledby="lh-resumen" className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <h2 id="lh-resumen" className={tituloBloqueClase}>
        Resumen para la reunión
      </h2>
      {!props.iaDisponible ? (
        <p className="mb-4 mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
          Tu plan no incluye IA: el tablero, las restricciones y las exportaciones funcionan igual y puedes escribir el resumen a mano.{" "}
          <Link href={HREF_PLANES} className="font-semibold text-[var(--text-primary)] underline underline-offset-4">
            Ver planes
          </Link>
        </p>
      ) : (
        <p className="mb-4 mt-2 text-caption leading-relaxed text-[var(--text-secondary)]">
          Opcional. Puedes redactarlo con IA o escribirlo tú; en ambos casos pasa por borrador, revisado y emitido.
        </p>
      )}
      <Editor key={clave} {...props} />
    </section>
  );
}
