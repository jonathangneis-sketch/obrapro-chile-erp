"use client";

/** Formulario de un AST (análisis seguro de trabajo) en borrador. */
import { useState } from "react";
import { ClipboardList, Plus, X } from "lucide-react";
import { B2BButton, B2BField, B2BInput, B2BModal, B2BPanel, B2BSelect } from "@/components/b2b";
import type { IPERItem } from "@/lib/engines/sso";
import {
  agregarPaso,
  pasoDesdeIper,
  validarAst,
  type DatosAst,
  type PasoAst,
} from "@/lib/domain/obra/prevencion";
import { opcionesPartida, type PartidaOpcion } from "./CharlaForm";
import { CAMPO_AREA, CAMPO_LINEA, SelectorPersonas, type DotacionObra } from "./SelectorPersonas";

interface AstFormProps {
  inicial: DatosAst;
  esNuevo: boolean;
  dotacion: DotacionObra;
  partidas: PartidaOpcion[];
  iperItems: IPERItem[];
  onCerrar: () => void;
  onGuardar: (datos: DatosAst, cerrar: boolean) => void;
}

const CAMPOS_PASO: { campo: keyof PasoAst; etiqueta: string }[] = [
  { campo: "paso", etiqueta: "Paso de la tarea" },
  { campo: "peligro", etiqueta: "Peligro o riesgo" },
  { campo: "control", etiqueta: "Control" },
];

export function AstForm({ inicial, esNuevo, dotacion, partidas, iperItems, onCerrar, onGuardar }: AstFormProps) {
  const [d, setD] = useState<DatosAst>(inicial);
  const [error, setError] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const cambiar = (c: Partial<DatosAst>) => {
    setConfirmando(false);
    setD((p) => ({ ...p, ...c }));
  };
  const editarPaso = (i: number, campo: keyof PasoAst, valor: string) =>
    cambiar({ pasos: d.pasos.map((p, j) => (j === i ? { ...p, [campo]: valor } : p)) });

  const guardar = (cerrar: boolean) => {
    const problema = validarAst(d, cerrar);
    setError(problema);
    if (problema) return;
    // Cerrar no tiene vuelta atrás desde la pantalla: se pide un segundo toque.
    if (cerrar && !confirmando) {
      setConfirmando(true);
      return;
    }
    onGuardar(d, cerrar);
  };

  return (
    <B2BModal
      abierto
      onCerrar={onCerrar}
      titulo={esNuevo ? "Nuevo AST" : "Editar AST"}
      descripcion="Análisis seguro de trabajo: pasos, peligros y controles."
      icono={ClipboardList}
      cerrarAlClicFuera={false}
      pie={
        <>
          {error && (
            <p role="alert" className="w-full text-caption text-[var(--status-error)]">{error}</p>
          )}
          {confirmando && (
            <p role="status" className="w-full text-caption text-[var(--text-primary)]">
              Una vez cerrado no se puede editar. Toca otra vez para confirmar.
            </p>
          )}
          <B2BButton type="button" variant="outline" onClick={() => guardar(false)}>Guardar borrador</B2BButton>
          <B2BButton type="button" onClick={() => guardar(true)}>
            {confirmando ? "Confirmar cierre" : "Cerrar AST"}
          </B2BButton>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <B2BField id="ast-tarea" label="Tarea a realizar" required className="sm:col-span-2">
          <B2BInput className={CAMPO_LINEA} maxLength={300} value={d.tarea} onChange={(e) => cambiar({ tarea: e.target.value })} />
        </B2BField>
        <B2BField id="ast-fecha" label="Fecha" required>
          <B2BInput className={CAMPO_LINEA} type="date" value={d.fecha} onChange={(e) => cambiar({ fecha: e.target.value })} />
        </B2BField>
        <B2BField id="ast-partida" label="Partida">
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
        <B2BField id="ast-responsable" label="Responsable" help="Obligatorio para cerrar." className="sm:col-span-2">
          <B2BInput className={CAMPO_LINEA} maxLength={120} value={d.responsable} onChange={(e) => cambiar({ responsable: e.target.value })} />
        </B2BField>

        <section aria-label="Pasos" className="min-w-0 space-y-4 sm:col-span-2">
          {iperItems.length > 0 && (
            <B2BField id="ast-iper" label="Traer desde la matriz IPER" help="Agrega un riesgo que ya escribiste en esta obra.">
              <B2BSelect
                className={CAMPO_LINEA}
                value=""
                onChange={(e) => {
                  const item = iperItems.find((i) => i.id === e.target.value);
                  if (item) cambiar({ pasos: agregarPaso(d.pasos, pasoDesdeIper(item)) });
                }}
              >
                <option value="">Elegir riesgo…</option>
                {iperItems.map((i) => (
                  <option key={i.id} value={i.id}>
                    {[i.tarea, i.peligro].filter(Boolean).join(" · ")}
                  </option>
                ))}
              </B2BSelect>
            </B2BField>
          )}
          {d.pasos.map((p, i) => (
            <B2BPanel key={i} relleno="compacto" className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-caption font-semibold text-[var(--text-primary)]">Paso {i + 1}</p>
                {d.pasos.length > 1 && (
                  <B2BButton
                    type="button"
                    tamano="icono"
                    variant="ghost"
                    icon={X}
                    aria-label={`Quitar paso ${i + 1}`}
                    onClick={() => cambiar({ pasos: d.pasos.filter((_, j) => j !== i) })}
                  />
                )}
              </div>
              {CAMPOS_PASO.map(({ campo, etiqueta }) => (
                <B2BField key={campo} id={`ast-${campo}-${i}`} label={etiqueta}>
                  <textarea
                    className={CAMPO_AREA}
                    maxLength={campo === "control" ? 1000 : 500}
                    value={p[campo]}
                    onChange={(e) => editarPaso(i, campo, e.target.value)}
                  />
                </B2BField>
              ))}
            </B2BPanel>
          ))}
          <B2BButton
            type="button"
            variant="outline"
            icon={Plus}
            onClick={() => cambiar({ pasos: [...d.pasos, { paso: "", peligro: "", control: "" }] })}
          >
            Agregar paso
          </B2BButton>
        </section>

        <div className="min-w-0 sm:col-span-2">
          <SelectorPersonas
            titulo="Participantes"
            dotacion={dotacion}
            elegidos={d.participantes}
            onElegidos={(participantes) => cambiar({ participantes })}
            externos={d.externos}
            onExternos={(externos) => cambiar({ externos })}
          />
        </div>
      </div>
    </B2BModal>
  );
}
