"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useMemo, useState } from "react";
import { Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CompromisoConEstado, EstadoCompromiso, Reunion } from "@/lib/domain/asistentes/reuniones/tipos";
import type { ClienteReuniones } from "./clienteReuniones";
import { mensaje } from "./clienteReuniones";
import { CitaBadge } from "./CitaBadge";
import { Aviso, BTN, BTN_MINI, BTN_SEC, Campo, Etiqueta, INPUT, Panel, Vacio, fechaCL } from "./ui";

type Filtro = "reunion" | "abiertos" | "todos";

const ESTADO_TONO: Record<EstadoCompromiso, "neutro" | "ok" | "alerta"> = { abierto: "neutro", cumplido: "ok", vencido: "alerta" };
const ESTADO_TEXTO: Record<EstadoCompromiso, string> = { abierto: "Abierto", cumplido: "Cumplido", vencido: "Vencido" };

function Fila({
  c,
  api,
  editable,
  onVerSegmento,
  onCambio,
}: {
  c: CompromisoConEstado;
  api: ClienteReuniones;
  editable: boolean;
  onVerSegmento?: (n: number) => void;
  onCambio: () => void | Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [descripcion, setDescripcion] = useState(c.descripcion);
  const [responsable, setResponsable] = useState(c.responsable);
  const [fecha, setFecha] = useState(c.fechaCompromiso ?? "");
  const [nota, setNota] = useState(c.nota ?? "");
  const [ocupado, setOcupado] = useState(false);

  async function ejecutar(accion: () => Promise<unknown>, ok?: string) {
    setOcupado(true);
    try {
      await accion();
      if (ok) toast.success(ok);
      await onCambio();
      setEditando(false);
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Etiqueta tono={ESTADO_TONO[c.estadoEfectivo]}>{ESTADO_TEXTO[c.estadoEfectivo]}</Etiqueta>
        {c.estadoEfectivo === "vencido" && c.diasAtraso ? (
          <span className="font-mono text-[11px] text-[var(--status-error)]">{c.diasAtraso} día{c.diasAtraso === 1 ? "" : "s"} de atraso</span>
        ) : null}
        <Etiqueta>{c.origen === "acta" ? "Del acta" : "Manual"}</Etiqueta>
      </div>

      {editando ? (
        <div className="space-y-2">
          <Campo etiqueta="Descripción"><textarea className={`${INPUT} min-h-20`} value={descripcion} maxLength={1000} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
          <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
            <Campo etiqueta="Responsable"><input className={INPUT} value={responsable} maxLength={120} onChange={(e) => setResponsable(e.target.value)} /></Campo>
            <Campo etiqueta="Fecha comprometida"><input type="date" className={INPUT} value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
          </div>
          <Campo etiqueta="Nota"><input className={INPUT} value={nota} maxLength={500} onChange={(e) => setNota(e.target.value)} /></Campo>
          <div className="flex flex-wrap gap-2">
            <B2BButton
              type="button"
              className={BTN}
              disabled={ocupado || !descripcion.trim() || !responsable.trim()}
              onClick={() =>
                void ejecutar(
                  () => api.editarCompromiso(c.id, { descripcion: descripcion.trim(), responsable: responsable.trim(), fechaCompromiso: fecha || null, nota: nota.trim() || null }),
                  "Compromiso actualizado",
                )
              }
            >
              Guardar
            </B2BButton>
            <B2BButton type="button" className={BTN_SEC} onClick={() => setEditando(false)}>Cancelar</B2BButton>
          </div>
        </div>
      ) : (
        <>
          <p className="break-words text-[13.5px] font-medium text-[var(--text-primary)]">{c.descripcion}</p>
          <p className="font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
            Responsable: {c.responsable} · {c.fechaCompromiso ? `Fecha: ${fechaCL(c.fechaCompromiso)}` : "Sin fecha (no vence solo)"}
            {c.estado === "cumplido" && c.cumplidoEn ? ` · Cumplido el ${fechaCL(c.cumplidoEn)}` : ""}
          </p>
          {c.nota ? <p className="break-words text-[12.5px] text-[var(--text-secondary)]">{c.nota}</p> : null}
          {c.origen === "acta" ? <CitaBadge cita={c.cita} onVerSegmento={onVerSegmento} /> : null}
          {editable ? (
            <div className="flex flex-wrap gap-2">
              {c.estado === "abierto" ? (
                <B2BButton type="button" className={BTN_MINI} disabled={ocupado} onClick={() => void ejecutar(() => api.editarCompromiso(c.id, { estado: "cumplido" }), "Marcado como cumplido")}>
                  <Check size={13} aria-hidden /> Marcar cumplido
                </B2BButton>
              ) : (
                <B2BButton type="button" className={BTN_MINI} disabled={ocupado} onClick={() => void ejecutar(() => api.editarCompromiso(c.id, { estado: "abierto" }), "Compromiso reabierto")}>
                  <RotateCcw size={13} aria-hidden /> Reabrir
                </B2BButton>
              )}
              <B2BButton type="button" className={BTN_MINI} disabled={ocupado} onClick={() => setEditando(true)}>
                <Pencil size={13} aria-hidden /> Editar
              </B2BButton>
              {c.origen === "manual" ? (
                <B2BButton type="button" className={BTN_MINI} disabled={ocupado} aria-label="Eliminar compromiso" onClick={() => void ejecutar(() => api.eliminarCompromiso(c.id), "Compromiso eliminado")}>
                  <Trash2 size={13} aria-hidden /> Eliminar
                </B2BButton>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </li>
  );
}

function FormularioNuevo({ reunionId, api, onCambio }: { reunionId: string | null; api: ClienteReuniones; onCambio: () => void | Promise<void> }) {
  const [descripcion, setDescripcion] = useState("");
  const [responsable, setResponsable] = useState("");
  const [fecha, setFecha] = useState("");
  const [guardando, setGuardando] = useState(false);

  async function crear() {
    setGuardando(true);
    try {
      await api.crearCompromiso({ reunionId, descripcion: descripcion.trim(), responsable: responsable.trim(), fechaCompromiso: fecha || null });
      setDescripcion("");
      setResponsable("");
      setFecha("");
      toast.success("Compromiso agregado");
      await onCambio();
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-2">
      <Campo etiqueta="Nuevo compromiso"><textarea aria-label="Qué se comprometió a hacer" className={`${INPUT} min-h-20`} value={descripcion} maxLength={1000} onChange={(e) => setDescripcion(e.target.value)} placeholder="Qué se comprometió a hacer" /></Campo>
      <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
        <Campo etiqueta="Responsable"><input className={INPUT} value={responsable} maxLength={120} onChange={(e) => setResponsable(e.target.value)} /></Campo>
        <Campo etiqueta="Fecha comprometida (opcional)"><input type="date" className={INPUT} value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
      </div>
      <B2BButton type="button" className={BTN} onClick={crear} disabled={guardando || !descripcion.trim() || !responsable.trim()}>
        <Plus size={14} aria-hidden /> {guardando ? "Agregando…" : "Agregar compromiso"}
      </B2BButton>
    </div>
  );
}

/**
 * Compromisos. «Vencido» lo calcula el código por la fecha (nunca se guarda ni
 * lo decide el modelo). Los que vienen del acta pasan a seguimiento cuando el
 * acta se marca como revisada; mientras es borrador solo se listan.
 */
export function TabCompromisos({
  reunion,
  compromisos,
  api,
  onVerSegmento,
  onCambio,
}: {
  reunion: Reunion;
  compromisos: CompromisoConEstado[];
  api: ClienteReuniones;
  onVerSegmento: (n: number) => void;
  onCambio: () => void | Promise<void>;
}) {
  const [filtro, setFiltro] = useState<Filtro>("reunion");
  const [todos, setTodos] = useState<CompromisoConEstado[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const emitida = reunion.estado === "emitido";

  async function cambiarFiltro(f: Filtro) {
    setFiltro(f);
    if (f === "reunion") return;
    setCargando(true);
    try {
      const r = await api.compromisos();
      setTodos(r.compromisos);
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setCargando(false);
    }
  }

  async function recargar() {
    await onCambio();
    if (filtro !== "reunion") {
      try {
        setTodos((await api.compromisos()).compromisos);
      } catch {
        /* se conserva la lista anterior */
      }
    }
  }

  const lista = useMemo(() => {
    if (filtro === "reunion") return compromisos;
    const base = todos ?? [];
    return filtro === "abiertos" ? base.filter((c) => c.estadoEfectivo !== "cumplido") : base;
  }, [filtro, compromisos, todos]);

  const conteo = useMemo(() => {
    const r: Record<EstadoCompromiso, number> = { abierto: 0, cumplido: 0, vencido: 0 };
    for (const c of lista) r[c.estadoEfectivo]++;
    return r;
  }, [lista]);

  const delActaBorrador = reunion.estado === "borrador" && !!reunion.acta ? reunion.acta.compromisos : [];

  return (
    <div className="space-y-5">
      <Panel
        titulo="Seguimiento de compromisos"
        nota="Un compromiso está vencido cuando su fecha ya pasó y sigue abierto. Sin fecha, nunca vence solo."
        acciones={
          <div role="group" aria-label="Filtro" className="flex flex-wrap gap-2">
            {(
              [
                ["reunion", "Esta reunión"],
                ["abiertos", "Abiertos de la obra"],
                ["todos", "Todos de la obra"],
              ] as const
            ).map(([f, t]) => (
              <B2BButton key={f} type="button" aria-pressed={filtro === f} className={filtro === f ? BTN : BTN_SEC} onClick={() => void cambiarFiltro(f)}>
                {t}
              </B2BButton>
            ))}
          </div>
        }
      >
        <p className="mb-3 flex flex-wrap gap-2">
          <Etiqueta tono={conteo.vencido > 0 ? "alerta" : "neutro"}>{conteo.vencido} vencidos</Etiqueta>
          <Etiqueta>{conteo.abierto} abiertos</Etiqueta>
          <Etiqueta tono={conteo.cumplido > 0 ? "ok" : "neutro"}>{conteo.cumplido} cumplidos</Etiqueta>
        </p>

        {cargando ? (
          <p className="text-[13px] text-[var(--text-secondary)]" role="status">Cargando compromisos de la obra…</p>
        ) : lista.length === 0 ? (
          <Vacio titulo="Sin compromisos">
            {reunion.estado === "borrador" && delActaBorrador.length > 0
              ? "El acta tiene compromisos propuestos, pero pasan a seguimiento cuando la marques como revisada."
              : filtro === "reunion"
                ? "Esta reunión aún no tiene compromisos en seguimiento. Los del acta se incorporan al marcar el acta como revisada; también puedes agregar uno a mano abajo."
                : "La obra no tiene compromisos registrados con este filtro."}
          </Vacio>
        ) : (
          <ul className="divide-y divide-[var(--border-subtle)]">
            {lista.map((c) => (
              <Fila key={c.id} c={c} api={api} editable={!emitida || c.reunionId !== reunion.id} onVerSegmento={c.reunionId === reunion.id ? onVerSegmento : undefined} onCambio={recargar} />
            ))}
          </ul>
        )}
      </Panel>

      {reunion.estado === "borrador" && delActaBorrador.length > 0 && filtro === "reunion" ? (
        <Panel titulo="Propuestos en el acta (aún en borrador)" nota="Solo lectura: se editan en la pestaña Acta.">
          <Aviso>Estos compromisos todavía no están en seguimiento ni alimentan la agenda de la próxima reunión.</Aviso>
          <ul className="mt-3 divide-y divide-[var(--border-subtle)]">
            {delActaBorrador.map((c) => (
              <li key={c.id} className="space-y-1 py-3">
                <p className="break-words text-[13.5px]">{c.descripcion}</p>
                <p className="font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-secondary)]">
                  Responsable: {c.responsable} · {c.fechaCompromiso ? fechaCL(c.fechaCompromiso) : c.plazoTexto ? `Plazo dicho: ${c.plazoTexto}` : "Sin plazo"}
                </p>
                <CitaBadge cita={c.cita} onVerSegmento={onVerSegmento} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {!emitida ? (
        <Panel titulo="Agregar compromiso a mano">
          <FormularioNuevo reunionId={reunion.id} api={api} onCambio={recargar} />
        </Panel>
      ) : null}
    </div>
  );
}
