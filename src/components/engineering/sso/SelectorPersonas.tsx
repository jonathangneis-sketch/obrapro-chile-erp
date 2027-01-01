"use client";

/**
 * Elige personas para una charla o un AST: dotación activa de la obra (se marca
 * con un toque) y externos o de subcontrato escritos a mano. Es registro de
 * asistencia, no una firma.
 */
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { B2BButton, B2BInput } from "@/components/b2b";
import { AVISO_DOTACION_SIN_PLAN } from "@/lib/domain/billing/moduloAcceso";
import type { PersonaDotacion, PersonaExterna } from "@/lib/domain/obra/prevencion";

export const CAMPO_AREA =
  "min-h-20 w-full border border-[var(--text-primary)] bg-transparent px-4 py-2 text-cuerpo text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--text-primary)]";
/** Texto que se guarda tal como se escribe: no se muestra en mayúsculas. */
export const CAMPO_LINEA = "min-h-11 px-4 text-cuerpo normal-case";

export interface DotacionObra {
  /** «sin_plan»: el plan no incluye la dotación; no es una falla. */
  estado: "cargando" | "ok" | "error" | "sin_plan";
  lista: PersonaDotacion[];
}

interface SelectorPersonasProps {
  titulo: string;
  dotacion: DotacionObra;
  elegidos: PersonaDotacion[];
  onElegidos: (v: PersonaDotacion[]) => void;
  externos: PersonaExterna[];
  onExternos: (v: PersonaExterna[]) => void;
}

const MOSTRAR_BUSCADOR_DESDE = 9;
const normalizar = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function SelectorPersonas({
  titulo,
  dotacion,
  elegidos,
  onElegidos,
  externos,
  onExternos,
}: SelectorPersonasProps) {
  const [busca, setBusca] = useState("");
  const marcados = new Set(elegidos.map((p) => p.id));
  const enLista = new Set(dotacion.lista.map((p) => p.id));
  // Quien ya estaba marcado sigue visible aunque hoy no esté en la dotación.
  const todos = [...dotacion.lista, ...elegidos.filter((p) => !enLista.has(p.id))];
  const visibles = busca.trim()
    ? todos.filter((p) => normalizar(p.nombre).includes(normalizar(busca.trim())))
    : todos;
  const alternar = (p: PersonaDotacion) =>
    onElegidos(marcados.has(p.id) ? elegidos.filter((e) => e.id !== p.id) : [...elegidos, p]);
  const editarExterno = (i: number, cambio: Partial<PersonaExterna>) =>
    onExternos(externos.map((e, j) => (j === i ? { ...e, ...cambio } : e)));

  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="text-caption font-semibold text-[var(--text-primary)]">{titulo}</legend>

      {dotacion.estado === "cargando" && (
        <p role="status" className="text-caption text-[var(--text-secondary)]">Cargando dotación…</p>
      )}
      {(dotacion.estado === "error" || dotacion.estado === "sin_plan") && (
        <p
          className={
            dotacion.estado === "error"
              ? "text-caption text-[var(--status-error)]"
              : "text-caption text-[var(--text-secondary)]"
          }
        >
          {dotacion.estado === "error"
            ? "No se pudo leer la dotación de la obra."
            : AVISO_DOTACION_SIN_PLAN}{" "}
          {todos.length > 0
            ? "Se muestran las personas de registros anteriores; las demás escríbelas a mano."
            : "Escribe los nombres a mano."}
        </p>
      )}
      {dotacion.estado === "ok" && dotacion.lista.length === 0 && (
        <p className="text-caption text-[var(--text-secondary)]">
          Esta obra no tiene trabajadores activos asignados. Escribe los nombres a mano.
        </p>
      )}

      {todos.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p aria-live="polite" className="text-caption text-[var(--text-secondary)]">
              {elegidos.length} de {todos.length} marcados
            </p>
            <B2BButton
              type="button"
              variant="outline"
              onClick={() => onElegidos(elegidos.length === todos.length ? [] : todos)}
            >
              {elegidos.length === todos.length ? "Quitar todos" : "Marcar todos"}
            </B2BButton>
          </div>
          {todos.length >= MOSTRAR_BUSCADOR_DESDE && (
            <B2BInput
              type="search"
              aria-label="Buscar por nombre"
              placeholder="Buscar por nombre"
              className={CAMPO_LINEA}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          )}
          <ul className="max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto border border-[var(--border-default)]">
            {visibles.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-4 px-4 py-1 text-cuerpo text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[var(--ink)]"
                    checked={marcados.has(p.id)}
                    onChange={() => alternar(p)}
                  />
                  <span className="min-w-0 break-words">{p.nombre}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      {externos.map((e, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
            <B2BInput
              aria-label={`Nombre del externo ${i + 1}`}
              placeholder="Nombre"
              maxLength={120}
              className={CAMPO_LINEA}
              value={e.nombre}
              onChange={(ev) => editarExterno(i, { nombre: ev.target.value })}
            />
            <B2BInput
              aria-label={`Empresa del externo ${i + 1}`}
              placeholder="Empresa"
              maxLength={120}
              className={CAMPO_LINEA}
              value={e.empresa}
              onChange={(ev) => editarExterno(i, { empresa: ev.target.value })}
            />
          </div>
          <B2BButton
            type="button"
            tamano="icono"
            variant="ghost"
            icon={X}
            aria-label={`Quitar externo ${i + 1}`}
            onClick={() => onExternos(externos.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <B2BButton
        type="button"
        variant="outline"
        icon={Plus}
        onClick={() => onExternos([...externos, { nombre: "", empresa: "" }])}
      >
        Externo o subcontrato
      </B2BButton>
    </fieldset>
  );
}
