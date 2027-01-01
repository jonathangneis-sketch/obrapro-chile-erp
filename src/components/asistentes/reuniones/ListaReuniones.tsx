"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import type { ListaReuniones as Lista } from "@/lib/domain/asistentes/reuniones/respuestas";
import { ETIQUETA_TIPO_REUNION, TIPOS_REUNION, type TipoReunion } from "@/lib/domain/asistentes/reuniones/tipos";
import { fechaISOChile } from "@/lib/utils/fechaChile";
import { crearCliente, mensaje } from "./clienteReuniones";
import { Aviso, BTN, BTN_SEC, Campo, Etiqueta, INPUT, Panel, Vacio, fechaCL } from "./ui";

const ESTADO_TEXTO = { borrador: "Borrador", revisado: "Revisado", emitido: "Emitido" } as const;

export function ListaReuniones({ proyectoId }: { proyectoId: string }) {
  const router = useRouter();
  const api = useMemo(() => crearCliente(proyectoId), [proyectoId]);
  const [lista, setLista] = useState<Lista | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);
  const [fecha, setFecha] = useState(() => fechaISOChile());
  const [tipo, setTipo] = useState<TipoReunion>("coordinacion_semanal");
  const [titulo, setTitulo] = useState("");
  const [hora, setHora] = useState("");
  const [lugar, setLugar] = useState("");
  const [creando, setCreando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setLista(await api.listar());
      setError(null);
    } catch (e) {
      setError(mensaje(e));
    }
  }, [api]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial desde la API
    void cargar();
  }, [cargar]);

  async function crear() {
    setCreando(true);
    try {
      const { reunion } = await api.crear({
        titulo: titulo.trim() || undefined,
        fecha,
        hora: hora || null,
        lugar: lugar.trim() || null,
        tipo,
      });
      router.push(`/dashboard/proyectos/${proyectoId}/asistentes/reuniones/${reunion.id}`);
    } catch (e) {
      toast.error(mensaje(e));
      setCreando(false);
    }
  }

  if (error && !lista) {
    return (
      <div className="space-y-4">
        <Aviso tono="alerta">{error}</Aviso>
        <B2BButton type="button" className={BTN_SEC} onClick={() => void cargar()}>Reintentar</B2BButton>
      </div>
    );
  }
  if (!lista) {
    return (
      <p className="flex items-center gap-2 py-10 text-cuerpo text-[var(--text-secondary)]" role="status">
        <Loader2 size={16} className="animate-spin" aria-hidden /> Cargando reuniones…
      </p>
    );
  }

  const c = lista.compromisos;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-6">
      <Panel
        titulo="Compromisos de la obra"
        nota="Suma de todas las reuniones y los agregados a mano. «Vencido» se calcula por la fecha."
        acciones={
          <B2BButton type="button" className={BTN} onClick={() => setNueva((v) => !v)} aria-expanded={nueva}>
            <Plus size={14} aria-hidden /> Nueva reunión
          </B2BButton>
        }
      >
        <p className="flex flex-wrap gap-2">
          <Etiqueta tono={c.vencido > 0 ? "alerta" : "neutro"}>{c.vencido} vencidos</Etiqueta>
          <Etiqueta>{c.abierto} abiertos</Etiqueta>
          <Etiqueta tono={c.cumplido > 0 ? "ok" : "neutro"}>{c.cumplido} cumplidos</Etiqueta>
        </p>
      </Panel>

      {nueva ? (
        <Panel titulo="Nueva reunión" nota="Se arma la agenda automáticamente con los datos de la obra. Después cargas la transcripción y generas el acta.">
          <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
            <Campo etiqueta="Tipo">
              <select className={INPUT} value={tipo} onChange={(e) => setTipo(e.target.value as TipoReunion)}>
                {TIPOS_REUNION.map((t) => <option key={t} value={t}>{ETIQUETA_TIPO_REUNION[t]}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Fecha"><input type="date" className={INPUT} value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
            <Campo etiqueta="Título (opcional)"><input className={INPUT} value={titulo} maxLength={160} onChange={(e) => setTitulo(e.target.value)} placeholder={ETIQUETA_TIPO_REUNION[tipo]} /></Campo>
            <div className="grid grid-cols-2 gap-4">
              <Campo etiqueta="Hora"><input type="time" className={INPUT} value={hora} onChange={(e) => setHora(e.target.value)} /></Campo>
              <Campo etiqueta="Lugar"><input className={INPUT} value={lugar} maxLength={160} onChange={(e) => setLugar(e.target.value)} /></Campo>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <B2BButton type="button" className={BTN} onClick={crear} disabled={creando || !fecha}>{creando ? "Creando…" : "Crear reunión"}</B2BButton>
            <B2BButton type="button" className={BTN_SEC} onClick={() => setNueva(false)}>Cancelar</B2BButton>
          </div>
        </Panel>
      ) : null}

      <Panel titulo={`Reuniones (${lista.reuniones.length})`}>
        {lista.reuniones.length === 0 ? (
          <Vacio titulo="Todavía no hay reuniones">
            Crea la primera: el asistente prepara la agenda con los compromisos y las partidas atrasadas de la obra, y luego arma el acta desde la transcripción (texto, .vtt, .srt o .docx). No transcribe audio ni video.
          </Vacio>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {lista.reuniones.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/dashboard/proyectos/${proyectoId}/asistentes/reuniones/${r.id}`}
                  className="flex min-h-11 flex-col gap-2 py-4 hover:bg-[var(--bg-elevated)] @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4 @xl:px-2"
                >
                  <div className="min-w-0">
                    <p className="break-words text-caption font-medium text-[var(--text-primary)]">{r.titulo}</p>
                    <p className="font-mono text-caption uppercase tracking-wide text-[var(--text-secondary)]">
                      {fechaCL(r.fecha)}
                      {r.hora ? ` · ${r.hora}` : ""} · {ETIQUETA_TIPO_REUNION[r.tipo]} · {r.asistentes} asistente(s)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Etiqueta tono={r.estado === "emitido" ? "tinta" : "neutro"}>{ESTADO_TEXTO[r.estado]}</Etiqueta>
                    <Etiqueta>{r.tieneTranscripcion ? "Con transcripción" : "Sin transcripción"}</Etiqueta>
                    <Etiqueta>{r.tieneActa ? "Con acta" : "Sin acta"}</Etiqueta>
                    {r.ppc !== null ? <Etiqueta>PPC {r.ppc.toLocaleString("es-CL")} %</Etiqueta> : null}
                    {r.compromisos.vencido > 0 ? <Etiqueta tono="alerta">{r.compromisos.vencido} vencidos</Etiqueta> : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </motion.div>
  );
}
