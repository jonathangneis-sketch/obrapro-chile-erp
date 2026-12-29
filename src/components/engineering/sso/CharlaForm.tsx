"use client";

/** Formulario de una charla de seguridad (nueva o corrección). */
import { useState } from "react";
import { Megaphone } from "lucide-react";
import { B2BButton, B2BField, B2BInput, B2BModal, B2BSelect } from "@/components/b2b";
import {
  validarCharla,
  type DatosCharla,
  type PersonaExterna,
} from "@/lib/domain/obra/prevencion";
import { CAMPO_AREA, CAMPO_LINEA, SelectorPersonas, type DotacionObra } from "./SelectorPersonas";

export interface PartidaOpcion {
  id: string;
  nombre: string;
}

/** Selector de partida del presupuesto; conserva la elegida aunque ya no exista. */
export function opcionesPartida(partidas: PartidaOpcion[], id: string | null, nombre: string | null) {
  const faltante = id && !partidas.some((p) => p.id === id) ? [{ id, nombre: nombre ?? id }] : [];
  return [...faltante, ...partidas].map((p) => (
    <option key={p.id} value={p.id}>
      {p.nombre}
    </option>
  ));
}

interface CharlaFormProps {
  inicial: DatosCharla;
  esNueva: boolean;
  hoy: string;
  dotacion: DotacionObra;
  partidas: PartidaOpcion[];
  onCerrar: () => void;
  onGuardar: (datos: DatosCharla) => void;
}

export function CharlaForm({ inicial, esNueva, hoy, dotacion, partidas, onCerrar, onGuardar }: CharlaFormProps) {
  const [d, setD] = useState<DatosCharla>(inicial);
  const [duracion, setDuracion] = useState(inicial.duracionMin ? String(inicial.duracionMin) : "");
  const [error, setError] = useState<string | null>(null);
  const cambiar = (c: Partial<DatosCharla>) => setD((p) => ({ ...p, ...c }));

  // La dotación es la que había al registrar: al corregir se conserva la original.
  // Si ese día no se pudo leer (sin señal), solo se completa el mismo día.
  const dotacionActual = dotacion.estado === "ok" ? dotacion.lista.length : null;
  const dotacionTotal =
    inicial.dotacionTotal ?? (esNueva || inicial.fecha === hoy ? dotacionActual : null);
  const faltan = dotacionTotal ? Math.max(0, dotacionTotal - d.asistentes.length) : null;

  const guardar = () => {
    const datos: DatosCharla = { ...d, duracionMin: Number(duracion), dotacionTotal };
    const problema = validarCharla(datos, hoy);
    setError(problema);
    if (!problema) onGuardar(datos);
  };

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={esNueva ? "Registrar charla" : "Corregir charla"}
      descripcion="Registro de asistencia; no reemplaza la firma."
      icono={Megaphone}
      cerrarAlClicFuera={false}
      pie={
        <>
          {error && (
            <p role="alert" className="w-full text-xs text-[var(--status-error)]">{error}</p>
          )}
          <B2BButton type="button" variant="ghost" onClick={onCerrar}>Cancelar</B2BButton>
          <B2BButton type="button" disabled={dotacion.estado === "cargando"} onClick={guardar}>
            Guardar charla
          </B2BButton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <B2BField id="charla-tema" label="Tema" required className="sm:col-span-2">
          <B2BInput className={CAMPO_LINEA} maxLength={200} value={d.tema} onChange={(e) => cambiar({ tema: e.target.value })} />
        </B2BField>
        <B2BField id="charla-relator" label="Relator" required className="sm:col-span-2">
          <B2BInput className={CAMPO_LINEA} maxLength={120} value={d.relator} onChange={(e) => cambiar({ relator: e.target.value })} />
        </B2BField>
        <B2BField id="charla-fecha" label="Fecha" required>
          <B2BInput className={CAMPO_LINEA} type="date" max={hoy} value={d.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
        </B2BField>
        <B2BField id="charla-hora" label="Hora" required>
          <B2BInput className={CAMPO_LINEA} type="time" value={d.hora} onChange={(e) => cambiar({ hora: e.target.value })} />
        </B2BField>
        <B2BField id="charla-duracion" label="Duración (minutos)" required>
          <B2BInput className={CAMPO_LINEA} type="number" inputMode="numeric" min={1} step={1} value={duracion} onChange={(e) => setDuracion(e.target.value)} />
        </B2BField>
        <B2BField id="charla-partida" label="Partida (opcional)">
          <B2BSelect
            className={CAMPO_LINEA}
            value={d.partidaId ?? ""}
            onChange={(e) => {
              const id = e.target.value || null;
              cambiar({ partidaId: id, partidaNombre: partidas.find((p) => p.id === id)?.nombre ?? null });
            }}
          >
            <option value="">Sin partida</option>
            {opcionesPartida(partidas, inicial.partidaId, inicial.partidaNombre)}
          </B2BSelect>
        </B2BField>
        <B2BField id="charla-contenido" label="Contenido breve" className="sm:col-span-2">
          <textarea className={CAMPO_AREA} maxLength={2000} value={d.contenido} onChange={(e) => cambiar({ contenido: e.target.value })} />
        </B2BField>
        <div className="min-w-0 space-y-2 sm:col-span-2">
          <SelectorPersonas
            titulo="Asistentes"
            dotacion={dotacion}
            elegidos={d.asistentes}
            onElegidos={(asistentes) => cambiar({ asistentes })}
            externos={d.externos}
            onExternos={(externos: PersonaExterna[]) => cambiar({ externos })}
          />
          {faltan !== null && (
            <p aria-live="polite" className="text-xs font-semibold text-[var(--text-primary)]">
              {faltan === 0 ? "Asistió toda la dotación." : `Faltaron ${faltan} de ${dotacionTotal} de la dotación.`}
            </p>
          )}
        </div>
      </div>
    </B2BModal>
  );
}
