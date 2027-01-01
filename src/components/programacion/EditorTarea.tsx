"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { B2BButton, B2BField, B2BInput, B2BModal, B2BSelect } from "@/components/b2b";
import type { NodoGantt, TipoVinculo, VinculoPredecesora } from "@/lib/domain/programacion/timelineEngine";
import { inicioFijado as fechaFijada, isoAFecha, vinculoCon } from "@/lib/domain/programacion/planificador";
import { creaCiclo } from "@/lib/domain/programacion/edicion";

const TIPOS: Record<TipoVinculo, string> = {
  FC: "Fin a comienzo (FC)",
  CC: "Comienzo a comienzo (CC)",
  FF: "Fin a fin (FF)",
  CF: "Comienzo a fin (CF)",
};

interface FilaVinculo {
  clave: number;
  predecesora: string;
  tipo: TipoVinculo;
  desfase: string;
  original?: VinculoPredecesora;
}

const ENTERO = /^-?\d{1,4}$/;

/** Panel para editar una tarea con las mismas reglas que calcula el planificador. */
export function EditorTarea({
  tarea,
  tareas,
  nombreDe,
  partidas,
  esNueva,
  onCerrar,
  onGuardar,
  onEliminar,
}: {
  tarea: NodoGantt;
  tareas: readonly NodoGantt[];
  nombreDe: (t: NodoGantt) => string;
  /** Partidas del presupuesto. Si la elegida ya tiene avance, este viene de los partes y no se edita a mano. */
  partidas: readonly { id: string; codigo?: string; descripcion?: string; avancePct?: number }[];
  esNueva: boolean;
  onCerrar: () => void;
  onGuardar: (t: NodoGantt) => void;
  onEliminar: (tareaId: string) => void;
}) {
  const nombreInicial = nombreDe(tarea);
  const inicioFijado = fechaFijada(tarea) ?? "";
  const [nombre, setNombre] = useState(nombreInicial);
  const [dias, setDias] = useState(String(tarea.duracionDias));
  const [inicio, setInicio] = useState(inicioFijado);
  const [avance, setAvance] = useState(String(tarea.avanceReal || 0));
  const [filas, setFilas] = useState<FilaVinculo[]>(() =>
    (tarea.predecesoras ?? []).map((p, clave) => {
      const v = vinculoCon(tarea, p);
      return { clave, predecesora: p, tipo: v.tipo, desfase: String(v.desfase), original: v };
    }),
  );
  const [partidaId, setPartidaId] = useState(tarea.partidaId ?? "");
  const [error, setError] = useState<string | null>(null);

  const avanceDesdePartes = (partidas.find((p) => p.id === partidaId)?.avancePct ?? 0) > 0;
  const partidaDesconocida = !!partidaId && !partidas.some((p) => p.id === partidaId);
  const otras = tareas.filter((t) => t.tareaId !== tarea.tareaId);
  const cambiar = (clave: number, cambio: Partial<FilaVinculo>) =>
    setFilas((prev) => prev.map((f) => (f.clave === clave ? { ...f, ...cambio } : f)));

  const guardar = () => {
    const vigentes = filas.filter((f) => f.predecesora);
    const ids = vigentes.map((f) => f.predecesora);
    const conocidas = new Set(otras.map((t) => t.tareaId));
    if (!nombre.trim()) return setError("Escribe el nombre de la tarea.");
    if (!/^\d{1,4}$/.test(dias.trim())) return setError("La duración son días hábiles enteros. Usa 0 para un hito.");
    if (!/^\d{1,3}$/.test(avance.trim()) || Number(avance) > 100) return setError("El avance va de 0 a 100.");
    if (new Set(ids).size !== ids.length) return setError("Una predecesora está repetida.");
    if (vigentes.some((f) => !ENTERO.test(f.desfase.trim()))) {
      return setError("El desfase son días hábiles enteros; puede ser negativo.");
    }
    if (!inicio && !ids.some((id) => conocidas.has(id))) {
      return setError("Sin predecesoras, indica la fecha de inicio.");
    }
    if (ids.some((id) => creaCiclo(tareas, id, tarea.tareaId))) {
      return setError("Esas predecesoras dependen de esta misma tarea: se cerraría un círculo.");
    }
    const duracionDias = Number(dias);
    onGuardar({
      ...tarea,
      // Al cambiar de partida, el nombre a la vista queda guardado: sin eso pasaría a ser el de la partida nueva.
      ...(nombre.trim() !== nombreInicial || tarea.nombre || esNueva || partidaId !== (tarea.partidaId ?? "")
        ? { nombre: nombre.trim() }
        : {}),
      ...(partidaId !== (tarea.partidaId ?? "") ? { partidaId } : {}),
      duracionDias,
      // Guardar una duración distinta la convierte en dato de la obra.
      duracionEstimada: duracionDias === tarea.duracionDias && !esNueva ? tarea.duracionEstimada : false,
      avanceReal: Number(avance),
      inicioEstimado: inicio ? isoAFecha(inicio) : tarea.inicioEstimado,
      noAntesDe: inicio || undefined,
      inicioManual: !!inicio,
      predecesoras: ids,
      vinculos: vigentes.map((f) => {
        const desfase = Number(f.desfase);
        const o = f.original;
        const igual = o && o.predecesora === f.predecesora && o.tipo === f.tipo && o.desfase === desfase;
        return igual ? o : { predecesora: f.predecesora, tipo: f.tipo, desfase };
      }),
    });
  };

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={esNueva ? "Agregar tarea" : "Editar tarea"}
      descripcion="Las fechas y la ruta crítica se recalculan al guardar."
      variante="lateral"
      cerrarAlClicFuera={false}
      pie={
        <>
          {!esNueva && (
            <B2BButton type="button" variant="peligro" icon={Trash2} onClick={() => onEliminar(tarea.tareaId)}>
              Eliminar
            </B2BButton>
          )}
          <B2BButton type="button" variant="outline" onClick={onCerrar}>
            Cancelar
          </B2BButton>
          <B2BButton type="button" onClick={guardar}>
            Guardar
          </B2BButton>
        </>
      }
    >
      <div className="space-y-4">
        {error && (
          <p role="alert" className="text-cuerpo text-[var(--status-error)]">
            {error}
          </p>
        )}
        <B2BField label="Nombre" required>
          <B2BInput value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </B2BField>
        <B2BField
          label="Duración (días hábiles)"
          help={tarea.duracionEstimada ? "Es un supuesto del sistema: escribe los días reales. 0 = hito." : "0 = hito."}
          required
        >
          <B2BInput inputMode="numeric" value={dias} onChange={(e) => setDias(e.target.value)} />
        </B2BField>
        <B2BField
          label="No comenzar antes del"
          help="Déjalo vacío para que parta apenas lo permitan sus predecesoras."
        >
          <B2BInput type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
        </B2BField>
        <B2BField
          label="Partida del presupuesto"
          help="Enlázala para que el avance de los partes y el índice de plazo (SPI) consideren esta tarea."
        >
          <B2BSelect value={partidaId} onChange={(e) => setPartidaId(e.target.value)}>
            <option value="">Sin partida</option>
            {partidaDesconocida && <option value={partidaId}>Partida que ya no está en el presupuesto</option>}
            {partidas.map((p) => (
              <option key={p.id} value={p.id}>
                {[p.codigo, p.descripcion].filter(Boolean).join(" ")}
              </option>
            ))}
          </B2BSelect>
        </B2BField>
        <B2BField
          label="Avance (%)"
          help={avanceDesdePartes ? "Viene de los partes diarios de su partida." : undefined}
        >
          <B2BInput
            inputMode="numeric"
            value={avance}
            disabled={avanceDesdePartes}
            onChange={(e) => setAvance(e.target.value)}
          />
        </B2BField>

        <fieldset className="space-y-4">
          <legend className="text-caption font-semibold text-[var(--text-primary)]">Predecesoras</legend>
          {filas.map((f, i) => (
            <div key={f.clave} className="grid gap-2 border border-[var(--border-default)] p-4">
              <B2BSelect
                aria-label={`Predecesora ${i + 1}`}
                value={f.predecesora}
                onChange={(e) => cambiar(f.clave, { predecesora: e.target.value })}
              >
                <option value="">Elige una tarea</option>
                {f.predecesora && !otras.some((t) => t.tareaId === f.predecesora) && (
                  <option value={f.predecesora}>{f.predecesora} (no existe)</option>
                )}
                {otras.map((t) => (
                  <option key={t.tareaId} value={t.tareaId}>
                    {nombreDe(t)}
                  </option>
                ))}
              </B2BSelect>
              <div className="flex gap-2">
                <B2BSelect
                  aria-label={`Tipo de la predecesora ${i + 1}`}
                  value={f.tipo}
                  onChange={(e) => cambiar(f.clave, { tipo: e.target.value as TipoVinculo })}
                >
                  {Object.entries(TIPOS).map(([v, etiqueta]) => (
                    <option key={v} value={v}>
                      {etiqueta}
                    </option>
                  ))}
                </B2BSelect>
                <div className="w-24 shrink-0">
                  <B2BInput
                    aria-label={`Desfase en días de la predecesora ${i + 1}`}
                    title="Desfase en días hábiles (negativo adelanta)"
                    value={f.desfase}
                    onChange={(e) => cambiar(f.clave, { desfase: e.target.value })}
                  />
                </div>
                <B2BButton
                  type="button"
                  variant="ghost"
                  tamano="icono"
                  icon={Trash2}
                  aria-label={`Quitar predecesora ${i + 1}`}
                  onClick={() => setFilas((prev) => prev.filter((x) => x.clave !== f.clave))}
                />
              </div>
            </div>
          ))}
          {filas.length > 0 && (
            <p className="text-caption text-[var(--text-muted)]">
              El número es el desfase en días hábiles: 2 espera dos días, -2 adelanta dos.
            </p>
          )}
          <B2BButton
            type="button"
            variant="outline"
            tamano="sm"
            icon={Plus}
            disabled={otras.length === 0}
            onClick={() =>
              setFilas((prev) => [
                ...prev,
                { clave: Math.max(-1, ...prev.map((x) => x.clave)) + 1, predecesora: "", tipo: "FC", desfase: "0" },
              ])
            }
          >
            Agregar predecesora
          </B2BButton>
        </fieldset>
      </div>
    </B2BModal>
  );
}
