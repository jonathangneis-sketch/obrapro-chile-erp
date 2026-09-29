"use client";

import React, { useRef, useMemo, useEffect } from "react";
import { HotTable, HotTableClass } from "@handsontable/react";
import { registerAllModules } from "handsontable/registry";
import "handsontable/styles/handsontable.min.css";
import { HyperFormula } from "hyperformula";
import type { LineaCubicacion, ReferenciaPlanimetrica } from "@/types/cubicacion";

// Registrar todos los módulos de Handsontable
registerAllModules();

interface CubicacionGridProps {
  lineas: LineaCubicacion[];
  onLineaSelected: (linea: LineaCubicacion | null) => void;
  onDeleteLinea: (id: string) => void;
  refBorrador: Partial<ReferenciaPlanimetrica>;
  setRefBorrador: (val: Partial<ReferenciaPlanimetrica>) => void;
  camposBorrador: Record<string, number | string>;
  setCamposBorrador: (val: Record<string, number | string>) => void;
  plantillaActiva: any;
  onAddRow: () => void;
  onDataChange?: (newData: any[]) => void;
}

export function CubicacionGrid({
  lineas,
  onDataChange,
  onLineaSelected
}: CubicacionGridProps) {
  const hotRef = useRef<HotTableClass>(null);

  // Mapeamos los datos de las lineas al formato que usará Handsontable
  // Si las líneas cambian desde fuera, actualizamos el estado inicial, pero HT mantiene su propio estado interno
  const data = useMemo(() => {
    if (lineas.length === 0) {
      // Filas vacías por defecto si no hay data
      return Array(50).fill(0).map(() => ({
        plano: "",
        revision: "",
        nivel: "",
        ejes: "",
        tag: "",
        cantidad: 1,
        largo: null,
        ancho: null,
        alto: null,
        formula: "",
        neto: "=IF(ISBLANK(J$ROW),0,J$ROW)", // Placeholder o la fórmula misma
        unidad: "m3"
      }));
    }

    return lineas.map((l) => ({
      plano: l.referencia.codigoDocumentoSnapshot,
      revision: l.referencia.revisionSnapshot,
      nivel: l.referencia.nivelId || "",
      ejes: l.referencia.ejesSnapshot || "",
      tag: l.referencia.tagElemento || "",
      cantidad: l.cantidadElementos || 1,
      largo: l.camposGeometria.largo || null,
      ancho: l.camposGeometria.ancho || null,
      alto: l.camposGeometria.alto || l.camposGeometria.profundidad || null,
      formula: l.formulaSnapshot || "",
      neto: l.resultadoNeto.cantidadNeta,
      unidad: l.resultadoNeto.unidadNormativa
    }));
  }, [lineas]);

  // Configuración de columnas
  const columns = [
    { data: "plano", title: "Plano", type: "text" },
    { data: "revision", title: "Rev.", type: "text" },
    { data: "nivel", title: "Nivel", type: "text" },
    { data: "ejes", title: "Ejes", type: "text" },
    { data: "tag", title: "Tag", type: "text" },
    { data: "cantidad", title: "Cant.", type: "numeric" },
    { data: "largo", title: "L", type: "numeric", numericFormat: { pattern: "0,0.00" } },
    { data: "ancho", title: "A", type: "numeric", numericFormat: { pattern: "0,0.00" } },
    { data: "alto", title: "H", type: "numeric", numericFormat: { pattern: "0,0.00" } },
    { data: "formula", title: "Fórmula (ej: =F1*G1*H1)", type: "text" },
    { data: "neto", title: "Neto", type: "numeric", numericFormat: { pattern: "0,0.00" }, readOnly: true },
    { data: "unidad", title: "Un", type: "text", readOnly: true },
  ];

  useEffect(() => {
    if (hotRef.current?.hotInstance) {
      // Inicializar fórmulas si es necesario o manejar eventos complejos
    }
  }, []);

  return (
    <div className="flex-1 w-full h-full relative" style={{ overflow: "hidden" }}>
      <HotTable
        ref={hotRef}
        data={data}
        columns={columns}
        colHeaders={true}
        rowHeaders={true}
        contextMenu={true}
        autoWrapRow={true}
        autoWrapCol={true}
        formulas={{
          engine: HyperFormula,
        }}
        manualColumnResize={true}
        manualRowResize={true}
        licenseKey="non-commercial-and-evaluation"
        width="100%"
        height="100%"
        className="text-[11px] font-mono htRight"
        afterChange={(changes, source) => {
          if (source !== "loadData" && onDataChange && hotRef.current?.hotInstance) {
            const rawData = hotRef.current.hotInstance.getSourceData();
            onDataChange(rawData as any[]);
          }
        }}
        afterSelectionEnd={(r) => {
           // Notificamos si se selecciona una fila para ver el snapshot de fórmula
           if (onLineaSelected && lineas[r]) {
             onLineaSelected(lineas[r]);
           }
        }}
      />
    </div>
  );
}
