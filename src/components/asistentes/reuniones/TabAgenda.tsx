"use client";
import { B2BButton } from "@/components/b2b/B2BButton";

import { useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ETIQUETA_TIPO_AGENDA } from "@/lib/domain/asistentes/reuniones/agenda";
import {
  ETIQUETA_TIPO_REUNION,
  TIPOS_REUNION,
  type Asistente,
  type ItemAgenda,
  type Reunion,
  type TipoReunion,
} from "@/lib/domain/asistentes/reuniones/tipos";
import type { ClienteReuniones } from "./clienteReuniones";
import { mensaje } from "./clienteReuniones";
import { BTN, BTN_MINI, BTN_SEC, Campo, Etiqueta, INPUT, Panel, Vacio, fechaCL } from "./ui";

const PRIORIDAD_TONO = { alta: "alerta", media: "neutro", baja: "neutro" } as const;

function PanelDatos({
  reunion,
  api,
  onCambio,
}: {
  reunion: Reunion;
  api: ClienteReuniones;
  onCambio: (r: Reunion) => void;
}) {
  const bloqueada = reunion.estado === "emitido";
  const [titulo, setTitulo] = useState(reunion.titulo);
  const [fecha, setFecha] = useState(reunion.fecha);
  const [hora, setHora] = useState(reunion.hora ?? "");
  const [lugar, setLugar] = useState(reunion.lugar ?? "");
  const [tipo, setTipo] = useState<TipoReunion>(reunion.tipo);
  const [asistentes, setAsistentes] = useState<Asistente[]>(reunion.asistentes);
  const [guardando, setGuardando] = useState(false);

  const cambiarAsistente = (i: number, p: Partial<Asistente>) =>
    setAsistentes((l) => l.map((a, j) => (j === i ? { ...a, ...p } : a)));

  async function guardar() {
    setGuardando(true);
    try {
      const { reunion: r } = await api.editar(reunion.id, {
        titulo,
        fecha,
        hora: hora || null,
        lugar: lugar || null,
        tipo,
        asistentes: asistentes.filter((a) => a.nombre.trim()),
      });
      onCambio(r);
      toast.success("Datos de la reunión guardados");
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Panel
      titulo="Datos y asistentes"
      nota="Los correos de los asistentes se usan para sugerir destinatarios del seguimiento."
      acciones={
        <B2BButton type="button" className={BTN} onClick={guardar} disabled={guardando || bloqueada}>
          {guardando ? "Guardando…" : "Guardar datos"}
        </B2BButton>
      }
    >
      <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
        <Campo etiqueta="Título">
          <input className={INPUT} value={titulo} onChange={(e) => setTitulo(e.target.value)} disabled={bloqueada} maxLength={160} />
        </Campo>
        <Campo etiqueta="Tipo">
          <select className={INPUT} value={tipo} onChange={(e) => setTipo(e.target.value as TipoReunion)} disabled={bloqueada}>
            {TIPOS_REUNION.map((t) => (
              <option key={t} value={t}>
                {ETIQUETA_TIPO_REUNION[t]}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Fecha">
          <input type="date" className={INPUT} value={fecha} onChange={(e) => setFecha(e.target.value)} disabled={bloqueada} />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Hora">
            <input type="time" className={INPUT} value={hora} onChange={(e) => setHora(e.target.value)} disabled={bloqueada} />
          </Campo>
          <Campo etiqueta="Lugar">
            <input className={INPUT} value={lugar} onChange={(e) => setLugar(e.target.value)} disabled={bloqueada} maxLength={160} />
          </Campo>
        </div>
      </div>

      <h3 className="mb-2 mt-5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-secondary)]">Asistentes</h3>
      {asistentes.length === 0 ? (
        <p className="mb-2 text-[12.5px] text-[var(--text-secondary)]">Aún no hay asistentes registrados.</p>
      ) : (
        <ul className="space-y-3">
          {asistentes.map((a, i) => (
            <li key={i} className="grid grid-cols-1 gap-2 border border-[var(--border-subtle)] p-3 @xl:grid-cols-[1.4fr_1fr_1fr_1.4fr_auto]">
              <input aria-label="Nombre" placeholder="Nombre" className={INPUT} value={a.nombre} onChange={(e) => cambiarAsistente(i, { nombre: e.target.value })} disabled={bloqueada} maxLength={120} />
              <input aria-label="Cargo" placeholder="Cargo" className={INPUT} value={a.cargo ?? ""} onChange={(e) => cambiarAsistente(i, { cargo: e.target.value })} disabled={bloqueada} maxLength={120} />
              <input aria-label="Empresa" placeholder="Empresa" className={INPUT} value={a.empresa ?? ""} onChange={(e) => cambiarAsistente(i, { empresa: e.target.value })} disabled={bloqueada} maxLength={120} />
              <input aria-label="Correo" type="email" placeholder="Correo" className={INPUT} value={a.email ?? ""} onChange={(e) => cambiarAsistente(i, { email: e.target.value })} disabled={bloqueada} maxLength={254} />
              <div className="flex items-center justify-between gap-2">
                <label className="flex min-h-11 items-center gap-2 text-[12.5px]">
                  <input type="checkbox" className="h-5 w-5" checked={a.presente} onChange={(e) => cambiarAsistente(i, { presente: e.target.checked })} disabled={bloqueada} />
                  Asistió
                </label>
                <B2BButton type="button" className={BTN_MINI} aria-label={`Quitar a ${a.nombre || "asistente"}`} onClick={() => setAsistentes((l) => l.filter((_, j) => j !== i))} disabled={bloqueada}>
                  <Trash2 size={14} aria-hidden />
                </B2BButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <B2BButton type="button" className={`${BTN_SEC} mt-3`} onClick={() => setAsistentes((l) => [...l, { nombre: "", presente: true }])} disabled={bloqueada}>
        <Plus size={14} aria-hidden /> Agregar asistente
      </B2BButton>
    </Panel>
  );
}

export function TabAgenda({
  reunion,
  api,
  onCambio,
}: {
  reunion: Reunion;
  api: ClienteReuniones;
  onCambio: (r: Reunion) => void;
}) {
  const bloqueada = reunion.estado === "emitido";
  const [regenerando, setRegenerando] = useState(false);
  const [tema, setTema] = useState("");
  const generados = reunion.agenda.filter((i) => i.tipo !== "manual");
  const manuales = reunion.agenda.filter((i) => i.tipo === "manual");

  async function regenerar() {
    setRegenerando(true);
    try {
      const { reunion: r } = await api.regenerarAgenda(reunion.id);
      onCambio(r);
      toast.success("Agenda actualizada con los datos de hoy");
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setRegenerando(false);
    }
  }

  async function guardarManuales(lista: ItemAgenda[]) {
    try {
      const { reunion: r } = await api.editar(reunion.id, {
        agendaManual: lista.map((m) => ({ id: m.id, titulo: m.titulo, detalle: m.detalle, responsable: m.responsable })),
      });
      onCambio(r);
    } catch (e) {
      toast.error(mensaje(e));
    }
  }

  function agregarTema() {
    const t = tema.trim();
    if (!t) return;
    setTema("");
    void guardarManuales([
      ...manuales,
      { id: "", tipo: "manual", titulo: t, detalle: null, responsable: null, prioridad: "media", fecha: null, diasAtraso: null, refId: null },
    ]);
  }

  return (
    <div className="space-y-5">
      <Panel
        titulo="Agenda automática"
        nota={
          reunion.agendaGeneradaEn
            ? `Armada por el sistema con compromisos, restricciones y partidas atrasadas. Última actualización: ${new Date(reunion.agendaGeneradaEn).toLocaleString("es-CL")}.`
            : "Armada por el sistema con compromisos, restricciones y partidas atrasadas."
        }
        acciones={
          <B2BButton type="button" className={BTN_SEC} onClick={regenerar} disabled={regenerando || bloqueada}>
            <RefreshCw size={14} aria-hidden className={regenerando ? "animate-spin" : ""} /> Actualizar agenda
          </B2BButton>
        }
      >
        {generados.length === 0 ? (
          <Vacio titulo="Agenda automática vacía">
            No hay compromisos abiertos de reuniones anteriores, tarjetas bloqueadas, restricciones ni partidas atrasadas registradas en la obra. Si esperabas ver
            algo, revisa el plan semanal y el cronograma. Puedes agregar temas a mano abajo.
          </Vacio>
        ) : (
          <ol className="divide-y divide-[var(--border-subtle)]">
            {generados.map((i, n) => (
              <li key={i.id} className="flex gap-3 py-3">
                <span className="w-6 shrink-0 font-mono text-[11px] text-[var(--text-muted)]">{n + 1}.</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Etiqueta tono={i.tipo === "compromiso_vencido" ? "alerta" : "neutro"}>{ETIQUETA_TIPO_AGENDA[i.tipo]}</Etiqueta>
                    {i.prioridad === "alta" ? <Etiqueta tono={PRIORIDAD_TONO.alta}>Prioridad alta</Etiqueta> : null}
                    {i.diasAtraso ? (
                      <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                        {i.diasAtraso} {i.tipo === "partida_atrasada" ? "días hábiles" : "días"} de atraso
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 break-words text-[13.5px] font-medium text-[var(--text-primary)]">{i.titulo}</p>
                  {i.detalle ? <p className="break-words text-[12.5px] leading-relaxed text-[var(--text-secondary)]">{i.detalle}</p> : null}
                  <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-wide text-[var(--text-muted)]">
                    {i.responsable ? `Responsable: ${i.responsable}` : "Sin responsable"}
                    {i.fecha ? ` · ${fechaCL(i.fecha)}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel titulo="Temas agregados a mano" nota="Se conservan al actualizar la agenda.">
        {manuales.length === 0 ? (
          <p className="mb-3 text-[12.5px] text-[var(--text-secondary)]">Ningún tema agregado.</p>
        ) : (
          <ul className="mb-3 divide-y divide-[var(--border-subtle)]">
            {manuales.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 break-words text-[13.5px]">{m.titulo}</span>
                <B2BButton type="button" className={BTN_MINI} aria-label={`Quitar tema ${m.titulo}`} onClick={() => void guardarManuales(manuales.filter((x) => x.id !== m.id))} disabled={bloqueada}>
                  <Trash2 size={14} aria-hidden />
                </B2BButton>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-2 @xl:flex-row">
          <input aria-label="Nuevo tema para la reunión"
            className={INPUT}
            placeholder="Nuevo tema para la reunión"
            value={tema}
            maxLength={200}
            onChange={(e) => setTema(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && agregarTema()}
            disabled={bloqueada}
          />
          <B2BButton type="button" className={BTN} onClick={agregarTema} disabled={bloqueada || !tema.trim()}>
            <Plus size={14} aria-hidden /> Agregar
          </B2BButton>
        </div>
      </Panel>

      <PanelDatos key={reunion.id + reunion.actualizadoEn} reunion={reunion} api={api} onCambio={onCambio} />
    </div>
  );
}
