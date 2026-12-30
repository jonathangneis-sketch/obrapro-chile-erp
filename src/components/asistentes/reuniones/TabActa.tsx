"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useMemo, useState, type ReactNode } from "react";
import { FileText, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AVISO_IA } from "@/lib/ai/asistentes/tipos";
import { resumenCitasActa, type ActaEdicion } from "@/lib/domain/asistentes/reuniones/acta";
import { esFechaISO } from "@/lib/domain/asistentes/reuniones/fechas";
import {
  CAUSAS_INCUMPLIMIENTO,
  INFO_CAUSAS,
  SEVERIDADES,
  type Acta,
  type CausaIncumplimiento,
  type CitaSegmento,
  type Reunion,
  type Severidad,
} from "@/lib/domain/asistentes/reuniones/tipos";
import type { ClienteReuniones } from "./clienteReuniones";
import { mensaje } from "./clienteReuniones";
import { CitaBadge } from "./CitaBadge";
import { PanelCorreo } from "./PanelCorreo";
import { Aviso, BTN, BTN_MINI, BTN_SEC, Campo, Etiqueta, INPUT, Panel, Vacio } from "./ui";

// ── Estado local de edición ──────────────────────────────────────────────────

type CitaEd = { segmento: number; cita: string } | null;
interface Base {
  /** Clave de React local (no se guarda). */
  k: string;
  /** Id del acta; los ítems nuevos no lo tienen y el servidor se lo asigna. */
  id?: string;
  cita: CitaEd;
}
interface EdAsistente extends Base {
  nombre: string;
  rol: string;
}
interface EdAcuerdo extends Base {
  descripcion: string;
}
interface EdCompromiso extends Base {
  descripcion: string;
  responsable: string;
  plazoTexto: string;
  fechaCompromiso: string;
}
interface EdRiesgo extends Base {
  descripcion: string;
  severidad: Severidad;
}
interface EdCausa extends Base {
  tarjetaId: string | null;
  causa: CausaIncumplimiento;
  justificacion: string;
}
interface Edicion {
  asistentes: EdAsistente[];
  acuerdos: EdAcuerdo[];
  compromisos: EdCompromiso[];
  riesgos: EdRiesgo[];
  causasPropuestas: EdCausa[];
  noEncontrado: string[];
}

let contador = 0;
const nuevaClave = () => `n${++contador}`;
const citaEd = (c: CitaSegmento | null): CitaEd => (c ? { segmento: c.segmento, cita: c.cita } : null);

function desdeActa(a: Acta | null): Edicion {
  if (!a) return { asistentes: [], acuerdos: [], compromisos: [], riesgos: [], causasPropuestas: [], noEncontrado: [] };
  return {
    asistentes: a.asistentes.map((x) => ({ k: x.id, id: x.id, nombre: x.nombre, rol: x.rol ?? "", cita: citaEd(x.cita) })),
    acuerdos: a.acuerdos.map((x) => ({ k: x.id, id: x.id, descripcion: x.descripcion, cita: citaEd(x.cita) })),
    compromisos: a.compromisos.map((x) => ({
      k: x.id,
      id: x.id,
      descripcion: x.descripcion,
      responsable: x.responsable,
      plazoTexto: x.plazoTexto ?? "",
      fechaCompromiso: x.fechaCompromiso ?? "",
      cita: citaEd(x.cita),
    })),
    riesgos: a.riesgos.map((x) => ({ k: x.id, id: x.id, descripcion: x.descripcion, severidad: x.severidad, cita: citaEd(x.cita) })),
    causasPropuestas: a.causasPropuestas.map((x) => ({
      k: x.id,
      id: x.id,
      tarjetaId: x.tarjetaId,
      causa: x.causa,
      justificacion: x.justificacion ?? "",
      cita: citaEd(x.cita),
    })),
    noEncontrado: [...a.noEncontrado],
  };
}

const cita = (c: CitaEd) => (c && c.cita.trim() ? { segmento: c.segmento, cita: c.cita.trim() } : null);

/** Devuelve el acta lista para enviar, o el primer problema que la persona debe corregir. */
function aEdicion(e: Edicion): { acta: ActaEdicion } | { error: string } {
  for (const c of e.compromisos) {
    if (!c.descripcion.trim()) return { error: "Hay un compromiso sin descripción." };
    if (!c.responsable.trim()) return { error: "Todo compromiso necesita un responsable (escribe «Sin asignar» si no se definió)." };
    if (c.fechaCompromiso && !esFechaISO(c.fechaCompromiso)) return { error: "Hay un compromiso con fecha inválida." };
  }
  if (e.acuerdos.some((x) => !x.descripcion.trim())) return { error: "Hay un acuerdo sin texto." };
  if (e.riesgos.some((x) => !x.descripcion.trim())) return { error: "Hay un riesgo sin texto." };
  if (e.asistentes.some((x) => !x.nombre.trim())) return { error: "Hay un asistente sin nombre." };
  return {
    acta: {
      asistentes: e.asistentes.map((x) => ({ id: x.id, nombre: x.nombre.trim(), rol: x.rol.trim() || null, cita: cita(x.cita) })),
      acuerdos: e.acuerdos.map((x) => ({ id: x.id, descripcion: x.descripcion.trim(), cita: cita(x.cita) })),
      compromisos: e.compromisos.map((x) => ({
        id: x.id,
        descripcion: x.descripcion.trim(),
        responsable: x.responsable.trim(),
        plazoTexto: x.plazoTexto.trim() || null,
        fechaCompromiso: x.fechaCompromiso || null,
        cita: cita(x.cita),
      })),
      riesgos: e.riesgos.map((x) => ({ id: x.id, descripcion: x.descripcion.trim(), severidad: x.severidad, cita: cita(x.cita) })),
      causasPropuestas: e.causasPropuestas.map((x) => ({
        id: x.id,
        tarjetaId: x.tarjetaId,
        causa: x.causa,
        justificacion: x.justificacion.trim() || null,
        cita: cita(x.cita),
      })),
      noEncontrado: e.noEncontrado.map((n) => n.trim()).filter(Boolean),
    },
  };
}

// ── Piezas de edición ────────────────────────────────────────────────────────

/** Cita de un ítem: marca de verificación del servidor + corrección por la persona. */
function CitaEditor({
  valor,
  guardada,
  onChange,
  onVerSegmento,
  disabled,
}: {
  valor: CitaEd;
  guardada: CitaSegmento | null;
  onChange: (c: CitaEd) => void;
  onVerSegmento: (n: number) => void;
  disabled: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const modificada = !!valor && (!guardada || guardada.segmento !== valor.segmento || guardada.cita !== valor.cita.trim());
  return (
    <div className="min-w-0">
      {valor && guardada && !modificada ? (
        <CitaBadge cita={guardada} onVerSegmento={onVerSegmento} />
      ) : valor ? (
        <Etiqueta>Cita modificada · se verifica al guardar</Etiqueta>
      ) : (
        <Etiqueta>Sin cita · agregado a mano</Etiqueta>
      )}
      {!disabled ? (
        <div className="mt-1">
          <B2BButton
            type="button"
            variant="ghost"
            className="min-h-11 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] underline-offset-2 hover:text-[var(--text-primary)] hover:underline"
            onClick={() => (valor ? setEditando((v) => !v) : (onChange({ segmento: 1, cita: "" }), setEditando(true)))}
            aria-expanded={editando}
          >
            {valor ? (editando ? "Cerrar edición de cita" : "Editar cita") : "Agregar cita"}
          </B2BButton>
          {editando && valor ? (
            <div className="space-y-2 border-l-2 border-[var(--border-default)] pl-3">
              <div className="grid grid-cols-[6rem_1fr] gap-2">
                <Campo etiqueta="Segmento">
                  <input
                    type="number"
                    min={1}
                    className={INPUT}
                    value={valor.segmento}
                    onChange={(e) => onChange({ ...valor, segmento: Math.max(1, Math.floor(Number(e.target.value)) || 1) })}
                  />
                </Campo>
                <Campo etiqueta="Extracto textual de la transcripción">
                  <textarea className={`${INPUT} min-h-20`} value={valor.cita} maxLength={800} onChange={(e) => onChange({ ...valor, cita: e.target.value })} />
                </Campo>
              </div>
              <div className="flex flex-wrap gap-2">
                {guardada?.motivo === "otra_pagina" && guardada.segmentoEncontrado ? (
                  <B2BButton type="button" className={BTN_MINI} onClick={() => onChange({ ...valor, segmento: guardada.segmentoEncontrado! })}>
                    Usar segmento {guardada.segmentoEncontrado}
                  </B2BButton>
                ) : null}
                <B2BButton
                  type="button"
                  className={BTN_MINI}
                  onClick={() => {
                    onChange(null);
                    setEditando(false);
                  }}
                >
                  Quitar cita
                </B2BButton>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function Fila({ children, onQuitar, disabled, etiquetaQuitar }: { children: ReactNode; onQuitar: () => void; disabled: boolean; etiquetaQuitar: string }) {
  return (
    <li className="space-y-3 border border-[var(--border-subtle)] p-3">
      {children}
      {!disabled ? (
        <div className="flex justify-end">
          <B2BButton type="button" className={BTN_MINI} onClick={onQuitar} aria-label={etiquetaQuitar}>
            <Trash2 size={14} aria-hidden /> Quitar
          </B2BButton>
        </div>
      ) : null}
    </li>
  );
}

function Seccion({
  titulo,
  cantidad,
  vacio,
  onAgregar,
  etiquetaAgregar,
  disabled,
  children,
}: {
  titulo: string;
  cantidad: number;
  vacio: string;
  onAgregar: () => void;
  etiquetaAgregar: string;
  disabled: boolean;
  children: ReactNode;
}) {
  return (
    <Panel
      titulo={`${titulo} (${cantidad})`}
      acciones={
        !disabled ? (
          <B2BButton type="button" className={BTN_MINI} onClick={onAgregar}>
            <Plus size={13} aria-hidden /> {etiquetaAgregar}
          </B2BButton>
        ) : undefined
      }
    >
      {cantidad === 0 ? <p className="text-[12.5px] text-[var(--text-secondary)]">{vacio}</p> : <ul className="space-y-3">{children}</ul>}
    </Panel>
  );
}

// ── Pestaña ──────────────────────────────────────────────────────────────────

export function TabActa({
  reunion,
  api,
  iaDisponible,
  onCambio,
  onVerSegmento,
}: {
  reunion: Reunion;
  api: ClienteReuniones;
  /** El plan incluye IA (la generación la necesita; editar y escribir a mano no). */
  iaDisponible: boolean;
  onCambio: (r: Reunion) => void;
  onVerSegmento: (n: number) => void;
}) {
  const acta = reunion.acta;
  const emitida = reunion.estado === "emitido";
  const [ed, setEd] = useState<Edicion>(() => desdeActa(acta));
  const [sucio, setSucio] = useState(false);
  const [trabajando, setTrabajando] = useState<"guardar" | "generar" | null>(null);
  const [confirmarReemplazo, setConfirmarReemplazo] = useState(false);
  // El padre monta esta pestaña con `key={reunion.actualizadoEn}`: si la reunión cambia en el servidor, el formulario se rearma con lo guardado.

  const resumen = useMemo(() => (acta ? resumenCitasActa(acta) : null), [acta]);
  const tieneTranscripcion = !!reunion.transcripcion;
  const puedeGenerar = tieneTranscripcion && reunion.estado === "borrador" && iaDisponible;

  function cambiar<K extends keyof Edicion>(clave: K, fn: (l: Edicion[K]) => Edicion[K]) {
    setEd((e) => ({ ...e, [clave]: fn(e[clave]) }));
    setSucio(true);
  }
  const editarItem = <K extends "asistentes" | "acuerdos" | "compromisos" | "riesgos" | "causasPropuestas">(
    clave: K,
    k: string,
    parche: Partial<Edicion[K][number]>,
  ) => cambiar(clave, (l) => (l as Base[]).map((x) => (x.k === k ? { ...x, ...parche } : x)) as Edicion[K]);
  const quitarItem = (clave: "asistentes" | "acuerdos" | "compromisos" | "riesgos" | "causasPropuestas", k: string) =>
    cambiar(clave, (l) => (l as Base[]).filter((x) => x.k !== k) as never);
  const guardadaDe = (clave: "asistentes" | "acuerdos" | "compromisos" | "riesgos" | "causasPropuestas", id?: string): CitaSegmento | null =>
    id && acta ? ((acta[clave] as { id: string; cita: CitaSegmento | null }[]).find((x) => x.id === id)?.cita ?? null) : null;

  async function guardar() {
    const r = aEdicion(ed);
    if ("error" in r) return toast.error(r.error);
    setTrabajando("guardar");
    try {
      const { reunion: nueva } = await api.guardarActa(reunion.id, r.acta);
      setSucio(false);
      setEd(desdeActa(nueva.acta));
      onCambio(nueva);
      toast.success(reunion.estado === "revisado" ? "Acta guardada; volvió a borrador para una nueva revisión" : "Acta guardada y citas verificadas de nuevo");
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setTrabajando(null);
    }
  }

  async function generar(reemplazar: boolean) {
    setConfirmarReemplazo(false);
    setTrabajando("generar");
    try {
      const { reunion: nueva, desdeCache } = await api.generarActa(reunion.id, { reemplazar });
      setSucio(false);
      setEd(desdeActa(nueva.acta));
      onCambio(nueva);
      toast.success(desdeCache ? "Las entradas no cambiaron: se muestra el acta ya generada (sin consumir consulta)" : "Acta generada. Revisa cada cita antes de marcarla como revisada.");
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setTrabajando(null);
    }
  }

  async function empezarEnBlanco() {
    setTrabajando("guardar");
    try {
      const { reunion: nueva } = await api.guardarActa(reunion.id, { asistentes: [], acuerdos: [], compromisos: [], riesgos: [], causasPropuestas: [], noEncontrado: [] });
      onCambio(nueva);
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setTrabajando(null);
    }
  }

  const botonGenerar = (
    <B2BButton
      type="button"
      className={acta ? BTN_SEC : BTN}
      disabled={!puedeGenerar || trabajando !== null}
      onClick={() => (acta?.editadaPorPersona ? setConfirmarReemplazo(true) : void generar(false))}
    >
      <Sparkles size={14} aria-hidden /> {trabajando === "generar" ? "Generando…" : acta ? "Generar de nuevo" : "Generar acta"}
    </B2BButton>
  );

  const motivoSinGenerar = !tieneTranscripcion
    ? "Primero carga la transcripción (pestaña Transcripción)."
    : reunion.estado !== "borrador"
      ? "El acta ya fue revisada o emitida. Vuelve a borrador para generarla de nuevo."
      : !iaDisponible
        ? "Generar el acta con el asistente requiere un plan que incluya IA. Puedes escribirla a mano."
        : null;

  // ── Sin acta ──
  if (!acta) {
    return (
      <div className="space-y-5">
        <Panel titulo="Acta de la reunión" nota="El asistente propone el acta desde la transcripción; cada ítem trae la cita al segmento donde se dijo, y el servidor verifica que el extracto exista.">
          <Vacio titulo="Todavía no hay acta">
            <p>Genera un borrador con acuerdos, compromisos, riesgos y causas propuestas, o empieza en blanco y escríbela tú. En ambos casos la revisas antes de emitirla.</p>
          </Vacio>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {botonGenerar}
            <B2BButton type="button" className={BTN_SEC} onClick={empezarEnBlanco} disabled={trabajando !== null || emitida}>
              <FileText size={14} aria-hidden /> Empezar en blanco
            </B2BButton>
          </div>
          {motivoSinGenerar ? <p className="mt-2 text-[12.5px] text-[var(--text-secondary)]">{motivoSinGenerar}</p> : null}
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {acta.generadaConIA ? <Aviso>{AVISO_IA}</Aviso> : null}
      {acta.editadaPorPersona ? <Aviso>Esta acta tiene ediciones hechas por una persona.</Aviso> : null}

      <Panel
        titulo="Verificación de citas"
        nota="El servidor comprueba que cada extracto aparezca en el segmento citado. «No verificada» no significa que sea falso: significa que debes mirar la transcripción."
        acciones={
          <>
            {botonGenerar}
            <B2BButton type="button" className={BTN} onClick={guardar} disabled={trabajando !== null || emitida || !sucio}>
              <Save size={14} aria-hidden /> {trabajando === "guardar" ? "Guardando…" : "Guardar acta"}
            </B2BButton>
          </>
        }
      >
        {resumen ? (
          <p className="flex flex-wrap items-center gap-2 text-[13px]">
            <Etiqueta tono="ok">{resumen.verificadas} verificadas</Etiqueta>
            <Etiqueta tono={resumen.noVerificadas > 0 ? "alerta" : "neutro"}>{resumen.noVerificadas} no verificadas</Etiqueta>
            <Etiqueta>{resumen.sinCita} sin cita</Etiqueta>
          </p>
        ) : null}
        {sucio ? <p className="mt-2 text-[12.5px] text-[var(--text-secondary)]">Tienes cambios sin guardar. Al guardar, las citas se verifican de nuevo.</p> : null}
        {reunion.estado === "revisado" ? <p className="mt-2 text-[12.5px] text-[var(--text-secondary)]">Si guardas cambios, el acta vuelve a «borrador» para una nueva revisión.</p> : null}
        {emitida ? <p className="mt-2 text-[12.5px] text-[var(--text-secondary)]">El acta está emitida y no se puede editar.</p> : null}
        {motivoSinGenerar && !emitida ? <p className="mt-2 text-[12.5px] text-[var(--text-muted)]">Generar de nuevo no está disponible: {motivoSinGenerar}</p> : null}
        {confirmarReemplazo ? (
          <div className="mt-3 space-y-2">
            <Aviso tono="alerta">Generar de nuevo reemplaza el acta, incluidas tus ediciones, y consume una consulta de tu plan. ¿Continuar?</Aviso>
            <div className="flex flex-wrap gap-2">
              <B2BButton type="button" className={BTN} onClick={() => void generar(true)}>
                Sí, reemplazar el acta
              </B2BButton>
              <B2BButton type="button" className={BTN_SEC} onClick={() => setConfirmarReemplazo(false)}>
                Cancelar
              </B2BButton>
            </div>
          </div>
        ) : null}
      </Panel>

      <Seccion titulo="Asistentes" cantidad={ed.asistentes.length} vacio="Ningún asistente en el acta." etiquetaAgregar="Agregar" disabled={emitida}
        onAgregar={() => cambiar("asistentes", (l) => [...l, { k: nuevaClave(), nombre: "", rol: "", cita: null }])}>
        {ed.asistentes.map((x) => (
          <Fila key={x.k} disabled={emitida} onQuitar={() => quitarItem("asistentes", x.k)} etiquetaQuitar={`Quitar asistente ${x.nombre}`}>
            <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
              <Campo etiqueta="Nombre"><input className={INPUT} value={x.nombre} maxLength={120} disabled={emitida} onChange={(e) => editarItem("asistentes", x.k, { nombre: e.target.value })} /></Campo>
              <Campo etiqueta="Rol / cargo"><input className={INPUT} value={x.rol} maxLength={120} disabled={emitida} onChange={(e) => editarItem("asistentes", x.k, { rol: e.target.value })} /></Campo>
            </div>
            <CitaEditor valor={x.cita} guardada={guardadaDe("asistentes", x.id)} disabled={emitida} onVerSegmento={onVerSegmento} onChange={(c) => editarItem("asistentes", x.k, { cita: c })} />
          </Fila>
        ))}
      </Seccion>

      <Seccion titulo="Acuerdos" cantidad={ed.acuerdos.length} vacio="No se registraron acuerdos." etiquetaAgregar="Agregar acuerdo" disabled={emitida}
        onAgregar={() => cambiar("acuerdos", (l) => [...l, { k: nuevaClave(), descripcion: "", cita: null }])}>
        {ed.acuerdos.map((x) => (
          <Fila key={x.k} disabled={emitida} onQuitar={() => quitarItem("acuerdos", x.k)} etiquetaQuitar="Quitar acuerdo">
            <Campo etiqueta="Acuerdo"><textarea className={`${INPUT} min-h-20`} value={x.descripcion} maxLength={1000} disabled={emitida} onChange={(e) => editarItem("acuerdos", x.k, { descripcion: e.target.value })} /></Campo>
            <CitaEditor valor={x.cita} guardada={guardadaDe("acuerdos", x.id)} disabled={emitida} onVerSegmento={onVerSegmento} onChange={(c) => editarItem("acuerdos", x.k, { cita: c })} />
          </Fila>
        ))}
      </Seccion>

      <Seccion titulo="Compromisos" cantidad={ed.compromisos.length} vacio="No se registraron compromisos." etiquetaAgregar="Agregar compromiso" disabled={emitida}
        onAgregar={() => cambiar("compromisos", (l) => [...l, { k: nuevaClave(), descripcion: "", responsable: "", plazoTexto: "", fechaCompromiso: "", cita: null }])}>
        {ed.compromisos.map((x) => (
          <Fila key={x.k} disabled={emitida} onQuitar={() => quitarItem("compromisos", x.k)} etiquetaQuitar="Quitar compromiso">
            <Campo etiqueta="Compromiso"><textarea className={`${INPUT} min-h-20`} value={x.descripcion} maxLength={1000} disabled={emitida} onChange={(e) => editarItem("compromisos", x.k, { descripcion: e.target.value })} /></Campo>
            <div className="grid grid-cols-1 gap-2 @xl:grid-cols-3">
              <Campo etiqueta="Responsable"><input className={INPUT} value={x.responsable} maxLength={120} disabled={emitida} onChange={(e) => editarItem("compromisos", x.k, { responsable: e.target.value })} /></Campo>
              <Campo etiqueta="Plazo dicho" ayuda="Tal como se dijo («para el viernes»)."><input className={INPUT} value={x.plazoTexto} maxLength={120} disabled={emitida} onChange={(e) => editarItem("compromisos", x.k, { plazoTexto: e.target.value })} /></Campo>
              <Campo etiqueta="Fecha comprometida" ayuda={x.plazoTexto && !x.fechaCompromiso ? "El plazo era ambiguo: elige la fecha tú." : undefined}>
                <input type="date" className={INPUT} value={x.fechaCompromiso} disabled={emitida} onChange={(e) => editarItem("compromisos", x.k, { fechaCompromiso: e.target.value })} />
              </Campo>
            </div>
            <CitaEditor valor={x.cita} guardada={guardadaDe("compromisos", x.id)} disabled={emitida} onVerSegmento={onVerSegmento} onChange={(c) => editarItem("compromisos", x.k, { cita: c })} />
          </Fila>
        ))}
      </Seccion>

      <Seccion titulo="Riesgos y preocupaciones" cantidad={ed.riesgos.length} vacio="No se registraron riesgos." etiquetaAgregar="Agregar riesgo" disabled={emitida}
        onAgregar={() => cambiar("riesgos", (l) => [...l, { k: nuevaClave(), descripcion: "", severidad: "media", cita: null }])}>
        {ed.riesgos.map((x) => (
          <Fila key={x.k} disabled={emitida} onQuitar={() => quitarItem("riesgos", x.k)} etiquetaQuitar="Quitar riesgo">
            <div className="grid grid-cols-1 gap-2 @xl:grid-cols-[1fr_10rem]">
              <Campo etiqueta="Riesgo"><textarea className={`${INPUT} min-h-20`} value={x.descripcion} maxLength={1000} disabled={emitida} onChange={(e) => editarItem("riesgos", x.k, { descripcion: e.target.value })} /></Campo>
              <Campo etiqueta="Severidad">
                <select className={INPUT} value={x.severidad} disabled={emitida} onChange={(e) => editarItem("riesgos", x.k, { severidad: e.target.value as Severidad })}>
                  {SEVERIDADES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
                </select>
              </Campo>
            </div>
            <CitaEditor valor={x.cita} guardada={guardadaDe("riesgos", x.id)} disabled={emitida} onVerSegmento={onVerSegmento} onChange={(c) => editarItem("riesgos", x.k, { cita: c })} />
          </Fila>
        ))}
      </Seccion>

      <Seccion titulo="Causas propuestas de incumplimiento" cantidad={ed.causasPropuestas.length}
        vacio="El asistente no propuso causas. Las eliges tú en la pestaña PPC." etiquetaAgregar="Agregar causa" disabled={emitida}
        onAgregar={() => cambiar("causasPropuestas", (l) => [...l, { k: nuevaClave(), tarjetaId: null, causa: "otras", justificacion: "", cita: null }])}>
        {ed.causasPropuestas.map((x) => (
          <Fila key={x.k} disabled={emitida} onQuitar={() => quitarItem("causasPropuestas", x.k)} etiquetaQuitar="Quitar causa">
            <div className="grid grid-cols-1 gap-2 @xl:grid-cols-2">
              <Campo etiqueta="Causa" ayuda={INFO_CAUSAS[x.causa].descripcion}>
                <select className={INPUT} value={x.causa} disabled={emitida} onChange={(e) => editarItem("causasPropuestas", x.k, { causa: e.target.value as CausaIncumplimiento })}>
                  {CAUSAS_INCUMPLIMIENTO.map((c) => <option key={c} value={c}>{INFO_CAUSAS[c].etiqueta}</option>)}
                </select>
              </Campo>
              <Campo etiqueta="Justificación"><input className={INPUT} value={x.justificacion} maxLength={400} disabled={emitida} onChange={(e) => editarItem("causasPropuestas", x.k, { justificacion: e.target.value })} /></Campo>
            </div>
            <p className="font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-muted)]">{x.tarjetaId ? `Tarjeta ${x.tarjetaId}` : "Causa general de la semana"} · se confirma en la pestaña PPC</p>
            <CitaEditor valor={x.cita} guardada={guardadaDe("causasPropuestas", x.id)} disabled={emitida} onVerSegmento={onVerSegmento} onChange={(c) => editarItem("causasPropuestas", x.k, { cita: c })} />
          </Fila>
        ))}
      </Seccion>

      <Panel titulo="Lo que no se encontró en la transcripción" nota="Temas que se esperaba ver (por ejemplo, el PPC o un responsable) y que la reunión no menciona. Nada de esto se inventó.">
        {ed.noEncontrado.length === 0 ? <p className="text-[12.5px] text-[var(--text-secondary)]">Nada pendiente.</p> : null}
        <ul className="space-y-2">
          {ed.noEncontrado.map((n, i) => (
            <li key={i} className="flex gap-2">
              <input aria-label={`No encontrado ${i + 1}`} className={INPUT} value={n} maxLength={300} disabled={emitida} onChange={(e) => cambiar("noEncontrado", (l) => l.map((x, j) => (j === i ? e.target.value : x)))} />
              {!emitida ? (
                <B2BButton type="button" className={BTN_MINI} aria-label="Quitar" onClick={() => cambiar("noEncontrado", (l) => l.filter((_, j) => j !== i))}>
                  <Trash2 size={14} aria-hidden />
                </B2BButton>
              ) : null}
            </li>
          ))}
        </ul>
        {!emitida ? (
          <B2BButton type="button" className={`${BTN_MINI} mt-3`} onClick={() => cambiar("noEncontrado", (l) => [...l, ""])}>
            <Plus size={13} aria-hidden /> Agregar
          </B2BButton>
        ) : null}
      </Panel>

      <PanelCorreo reunion={reunion} api={api} onCambio={onCambio} />
    </div>
  );
}
