"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState } from "react";
import { Send } from "lucide-react";
import { Aviso, Boton, Tarjeta } from "@/components/portal/ui";
import { Campo } from "./Campo";

/**
 * Nueva solicitud de vacaciones. El servidor calcula los días hábiles (sin
 * sábados, domingos ni feriados) y valida contra el saldo: acá solo se
 * comprueba lo que el propio formulario puede detectar sin viajar.
 */
export function FormularioVacaciones({
  authFetch,
  onEnviada,
  onCancelar,
}: {
  authFetch: (input: string, init?: RequestInit) => Promise<Response>;
  /** Recibe cuántos días hábiles descontará la solicitud si se aprueba. */
  onEnviada: (diasCobrados: number | null) => void;
  onCancelar: () => void;
}) {
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (fechaFin < fechaInicio) {
      setError("El último día no puede ser anterior al primer día.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      const res = await authFetch("/api/portal/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fechaInicio, fechaFin, observaciones }),
      });
      const cuerpo = (await res.json().catch(() => ({}))) as { error?: string; diasCobrados?: unknown };
      if (!res.ok) throw new Error(cuerpo.error ?? "No se pudo enviar la solicitud. Inténtalo de nuevo.");
      onEnviada(typeof cuerpo.diasCobrados === "number" ? cuerpo.diasCobrados : null);
    } catch (err) {
      setError(mensajeErrorUsuario(err, "No se pudo enviar la solicitud. Inténtalo de nuevo."));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Tarjeta>
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <p className="font-display text-[20px] font-bold leading-tight text-[var(--pt-text)]">Pedir vacaciones</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Campo etiqueta="Primer día">
            {(p) => <input {...p} type="date" required value={fechaInicio} onChange={(e) => setFechaInicio(e.target.value)} />}
          </Campo>
          <Campo etiqueta="Último día">
            {(p) => <input {...p} type="date" required min={fechaInicio || undefined} value={fechaFin} onChange={(e) => setFechaFin(e.target.value)} />}
          </Campo>
        </div>

        <Aviso>
          Contamos solo los días hábiles: no entran sábados, domingos ni feriados. Si eliges un día inhábil como primer día, la
          solicitud parte el siguiente día hábil.
        </Aviso>

        <Campo etiqueta="Comentario (opcional)">
          {(p) => (
            <textarea
              {...p}
              rows={3}
              maxLength={500}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Por ejemplo: viaje familiar"
              className={`${p.className} py-3`}
            />
          )}
        </Campo>

        {error && (
          <Aviso tono="peligro" titulo="No se envió">
            {error}
          </Aviso>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Boton type="submit" completo icono={Send} cargando={enviando}>
            Enviar a mi jefatura
          </Boton>
          <Boton completo variante="secundario" disabled={enviando} onClick={onCancelar}>
            Cancelar
          </Boton>
        </div>
      </form>
    </Tarjeta>
  );
}
