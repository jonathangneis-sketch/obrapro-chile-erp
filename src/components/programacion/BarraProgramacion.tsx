"use client";

import { Calendar, Download, FileDown, Flag, Play, Plus, Save, X } from "lucide-react";
import { B2BButton } from "@/components/b2b";

/** Título y acciones de la pantalla Programación. */
export function BarraProgramacion({
  simulando,
  sinTareas,
  hayCiclo,
  cargando,
  importando,
  puedeConfirmar,
  onImportar,
  onAgregar,
  onLineaBase,
  onExportar,
  onSimular,
  onDescartar,
  onConfirmar,
}: {
  simulando: boolean;
  sinTareas: boolean;
  /** Con dependencias circulares no hay fechas que fijar ni exportar. */
  hayCiclo: boolean;
  cargando: boolean;
  importando: boolean;
  puedeConfirmar: boolean;
  onImportar: () => void;
  onAgregar: () => void;
  onLineaBase: () => void;
  onExportar: () => void;
  onSimular: () => void;
  onDescartar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <div
      className="px-4 @xl:px-8 py-6 flex flex-col gap-4 @4xl:flex-row @4xl:items-center justify-between shrink-0 sticky top-0 z-10"
      style={{ background: "var(--bg-surface)", borderBottom: "1px solid var(--border-subtle)" }}
    >
      <div className="min-w-0">
        <h1
          className="text-titulo @xl:text-titulo font-bold tracking-tight flex items-center gap-4 break-words"
          style={{ color: "var(--text-primary)" }}
        >
          <Calendar className="w-8 h-8 shrink-0" style={{ color: "var(--accent)" }} />
          Programación de Obra
        </h1>
        <p className="text-cuerpo mt-2" style={{ color: "var(--text-muted)" }}>
          Fechas, dependencias y ruta crítica en días hábiles de Chile
        </p>
      </div>

      {simulando ? (
        <div className="flex flex-wrap items-center gap-4">
          <B2BButton variant="outline" icon={X} onClick={onDescartar}>
            Descartar simulación
          </B2BButton>
          <B2BButton icon={Save} onClick={onConfirmar} disabled={!puedeConfirmar}>
            Confirmar replanificación
          </B2BButton>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <B2BButton variant="outline" icon={Download} onClick={onImportar} disabled={cargando} cargando={importando}>
            Importar presupuesto
          </B2BButton>
          <B2BButton variant="outline" icon={Plus} onClick={onAgregar} disabled={cargando}>
            Agregar tarea
          </B2BButton>
          <B2BButton variant="outline" icon={Flag} onClick={onLineaBase} disabled={sinTareas || hayCiclo}>
            Fijar línea base
          </B2BButton>
          <B2BButton variant="outline" icon={FileDown} onClick={onExportar} disabled={sinTareas || hayCiclo}>
            Exportar a Project (XML)
          </B2BButton>
          <B2BButton icon={Play} onClick={onSimular} disabled={sinTareas || hayCiclo}>
            Simular un atraso
          </B2BButton>
        </div>
      )}
    </div>
  );
}
