"use client";

import { useRef } from "react";
import { HotTable, HotTableClass } from "@handsontable/react";
import { registerAllModules } from "handsontable/registry";
import { textRenderer } from "handsontable/renderers";
import "handsontable/styles/handsontable.min.css";
import {
  calcularFila,
  filaTieneValorFijo,
  nuevoIdFila,
  UNIDADES_PLANILLA,
  type FilaPlanilla,
} from "@/lib/domain/cubicacion/planilla";
import { PLANTILLAS } from "@/lib/engines/cubicacionEngine";
import { claveLicenciaHandsontable } from "@/lib/config/licenciaHandsontable";

// Registrar todos los módulos de Handsontable
registerAllModules();

interface CubicacionGridProps {
  /** Filas con que arranca la planilla. Cambiar esta referencia recarga la rejilla. */
  datos: FilaPlanilla[];
  /** Se llama con una copia de las filas cada vez que el usuario edita. */
  onCambio: (filas: FilaPlanilla[]) => void;
  /** Índice de la fila seleccionada (o null). */
  onFilaSeleccionada?: (indice: number | null) => void;
}

const PARTIDAS = Object.keys(PLANTILLAS);
/** En una fila de la calculadora estas celdas no se editan: su neto sale de otras medidas. */
const CAMPOS_BLOQUEADOS = new Set<string>(["cantidad", "largo", "ancho", "alto", "unidad"]);
const FORMATO = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Las columnas de resultado se calculan al dibujar: nunca quedan desfasadas de lo escrito. */
function renderCalculado(campo: "neto" | "unidad" | "calculo") {
  return function renderer(
    instance: Parameters<typeof textRenderer>[0],
    td: HTMLTableCellElement,
    row: number,
    col: number,
    prop: string | number,
    _valor: unknown,
    props: Parameters<typeof textRenderer>[6],
  ) {
    const fila = instance.getSourceDataAtRow(row) as FilaPlanilla | null;
    const r = fila ? calcularFila(fila) : null;
    let texto = "";
    if (r?.error) texto = campo === "calculo" ? r.error : "";
    else if (r) texto = campo === "neto" ? FORMATO.format(r.neto) : campo === "unidad" ? r.unidad : r.formula;
    textRenderer(instance, td, row, col, prop, texto, props);
    td.style.color = r?.error ? "var(--status-danger)" : "";
    td.style.fontWeight = campo === "neto" ? "600" : "";
    if (campo === "neto") td.classList.add("htRight");
  };
}

const COLUMNAS = [
  { data: "plano", title: "Plano", type: "text" },
  { data: "revision", title: "Rev.", type: "text" },
  { data: "nivel", title: "Nivel", type: "text" },
  { data: "ejes", title: "Ejes", type: "text" },
  { data: "tag", title: "Tag", type: "text" },
  { data: "partida", title: "Partida", type: "dropdown", source: PARTIDAS, strict: false },
  // Texto, no numérico: así se acepta «0,5» y «0.5» (ver parsearNumero).
  { data: "cantidad", title: "Cant.", type: "text", className: "htRight" },
  { data: "largo", title: "L (m)", type: "text", className: "htRight" },
  { data: "ancho", title: "A (m)", type: "text", className: "htRight" },
  { data: "alto", title: "H (m)", type: "text", className: "htRight" },
  { data: "unidad", title: "Un (si no hay L/A/H)", type: "dropdown", source: ["", ...UNIDADES_PLANILLA], strict: true, allowInvalid: false },
  { data: "_calculo", title: "Cálculo", readOnly: true, renderer: renderCalculado("calculo") },
  { data: "_neto", title: "Neto", readOnly: true, renderer: renderCalculado("neto") },
  { data: "_un", title: "Un.", readOnly: true, renderer: renderCalculado("unidad") },
];

export function CubicacionGrid({ datos, onCambio, onFilaSeleccionada }: CubicacionGridProps) {
  const hotRef = useRef<HotTableClass>(null);


  return (
    <div className="relative h-full w-full flex-1 overflow-hidden">
      <HotTable
        ref={hotRef}
        data={datos}
        columns={COLUMNAS}
        colHeaders={true}
        rowHeaders={true}
        contextMenu={true}
        autoWrapRow={true}
        autoWrapCol={true}
        manualColumnResize={true}
        manualRowResize={true}
        minSpareRows={5}
        licenseKey={claveLicenciaHandsontable()}
        width="100%"
        height="100%"
        className="text-[11px] font-mono"
        cells={function (this: { instance: { getSourceDataAtRow: (r: number) => unknown } }, fila: number, _col: number, prop: string | number) {
          // Fila de la calculadora: sus medidas no se tocan (se borra y se recalcula).
          const origen = this.instance?.getSourceDataAtRow(fila) as FilaPlanilla | null | undefined;
          if (origen && filaTieneValorFijo(origen) && typeof prop === "string" && CAMPOS_BLOQUEADOS.has(prop)) {
            return { readOnly: true, className: "htDimmed" };
          }
          return {};
        }}
        afterChange={(cambios, source) => {
          // Cargar datos desde afuera no es una edición del usuario.
          const hot = hotRef.current?.hotInstance;
          if (source === "loadData" || !hot) return;
          for (const [fila] of cambios ?? []) {
            // Toda fila que recibe datos queda con un id propio y estable.
            const origen = hot.getSourceDataAtRow(hot.toPhysicalRow(fila)) as FilaPlanilla | null;
            if (origen && !origen.id) origen.id = nuevoIdFila();
          }
          hot.render();
          onCambio((hot.getSourceData() as FilaPlanilla[]).map((f) => ({ ...f })));
        }}
        afterRemoveRow={() => {
          if (!hotRef.current?.hotInstance) return;
          const filas = hotRef.current.hotInstance.getSourceData() as FilaPlanilla[];
          onCambio(filas.map((f) => ({ ...f })));
        }}
        afterSelectionEnd={(fila) => onFilaSeleccionada?.(fila >= 0 ? fila : null)}
      />
    </div>
  );
}
