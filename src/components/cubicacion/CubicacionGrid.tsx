"use client";

import { useMemo, useRef } from "react";
import {
  useTable as useReactTable,
  createCoreRowModel as getCoreRowModel,
  flexRender,
  ColumnDef,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import type { LineaCubicacion, ReferenciaPlanimetrica } from "@/types/cubicacion";
import { Check, X } from "lucide-react";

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
}

export function CubicacionGrid({
  lineas,
  onLineaSelected,
  onDeleteLinea,
  refBorrador,
  setRefBorrador,
  camposBorrador,
  setCamposBorrador,
  plantillaActiva,
  onAddRow
}: CubicacionGridProps) {
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const columns = useMemo<any[]>(() => {
    const baseCols: any[] = [
      {
        accessorKey: "index",
        header: "Nº",
        cell: (info: any) => (
          <span className="text-[10px] font-mono text-[#a19f9d]">
            {String(info.row.index + 1).padStart(3, "0")}
          </span>
        ),
        size: 40,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.referencia.codigoDocumentoSnapshot,
        id: "plano",
        header: "Plano",
        size: 70,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.referencia.revisionSnapshot,
        id: "revision",
        header: "Rev.",
        size: 50,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.referencia.nivelId || "-",
        id: "nivel",
        header: "Nivel",
        size: 60,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.referencia.ejesSnapshot,
        id: "ejes",
        header: "Ejes",
        size: 60,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.referencia.tagElemento,
        id: "elemento",
        header: "Tag",
        size: 60,
      },
      {
        accessorKey: "cantidadElementos",
        header: "Cant.",
        size: 50,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.camposGeometria.largo ?? "-",
        id: "largo",
        header: "L",
        size: 50,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.camposGeometria.ancho ?? "-",
        id: "ancho",
        header: "A",
        size: 50,
      },
      {
        accessorFn: (row: LineaCubicacion) => row.camposGeometria.alto ?? row.camposGeometria.profundidad ?? "-",
        id: "alto",
        header: "H",
        size: 50,
      },
      {
        accessorKey: "formulaSnapshot",
        header: "Fórmula",
        size: 150,
        cell: (info: any) => (
          <div className="font-mono text-[10px] text-[#107c41] truncate px-1">
            {info.getValue() as string}
          </div>
        ),
      },
      {
        accessorFn: (row: LineaCubicacion) => row.resultadoNeto.cantidadNeta,
        id: "neto",
        header: "Neto",
        size: 70,
        cell: (info: any) => (
          <div className="font-mono font-bold text-[11px] text-right">
            {Number(info.getValue()).toLocaleString("es-CL")}
          </div>
        ),
      },
      {
        accessorFn: (row: LineaCubicacion) => row.resultadoNeto.unidadNormativa,
        id: "unidad",
        header: "Un",
        size: 40,
        cell: (info: any) => (
          <div className="text-[10px] text-center text-[#605e5c]">
            {info.getValue() as string}
          </div>
        ),
      },
    ];

    return baseCols;
  }, []);

  const table = useReactTable({
    data: lineas,
    columns: columns as any,
    getCoreRowModel: getCoreRowModel(),
  } as any);

  const { rows } = table.getRowModel();

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 24, // High density row height
    overscan: 15,
  });

  return (
    <div
      ref={tableContainerRef}
      className="flex-1 overflow-auto border-t border-[#c8c6c4]"
    >
      <table className="w-full text-left border-collapse table-fixed bg-white">
        <thead className="sticky top-0 z-20 bg-[#f3f2f1] shadow-sm">
          {table.getHeaderGroups().map((headerGroup: any) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header: any) => (
                <th
                  key={header.id}
                  className="px-2 py-1 text-[10px] font-bold text-[#605e5c] uppercase border-r border-b border-[#c8c6c4] truncate"
                >
                  {flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
          {/* THE MASTER ROW FOR DATA ENTRY */}
          <tr className="bg-[#e1dfdd] border-b border-[#c8c6c4] h-[26px]">
            <td className="border-r border-[#c8c6c4] text-center bg-[#d2d0ce]">
              <button onClick={onAddRow} className="text-[#107c41] hover:text-[#0b5c30]" title="Agregar Fila (Enter)">
                <Check size={14} />
              </button>
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="text" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 font-mono uppercase focus:ring-1 focus:ring-[#107c41] inset-0" placeholder="Plano" value={refBorrador.documentoId || ''} onChange={e => setRefBorrador({...refBorrador, documentoId: e.target.value})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="text" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0" placeholder="Rev." value={refBorrador.revisionId || ''} onChange={e => setRefBorrador({...refBorrador, revisionId: e.target.value})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="text" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0" placeholder="Niv." value={refBorrador.nivelId || ''} onChange={e => setRefBorrador({...refBorrador, nivelId: e.target.value})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="text" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0" placeholder="Ejes" value={refBorrador.ejeDesde || ''} onChange={e => setRefBorrador({...refBorrador, ejeDesde: e.target.value})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="text" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 font-mono font-bold uppercase focus:ring-1 focus:ring-[#107c41] inset-0" placeholder="Tag" value={refBorrador.tagElemento || ''} onChange={e => setRefBorrador({...refBorrador, tagElemento: e.target.value})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="number" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0 text-right" placeholder="1" value={camposBorrador.cantidad ?? 1} onChange={e => setCamposBorrador({...camposBorrador, cantidad: Number(e.target.value)})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="number" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0 text-right" placeholder="L" value={camposBorrador.largo ?? ''} onChange={e => setCamposBorrador({...camposBorrador, largo: Number(e.target.value)})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="number" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0 text-right" placeholder="A" value={camposBorrador.ancho ?? ''} onChange={e => setCamposBorrador({...camposBorrador, ancho: Number(e.target.value)})} />
            </td>
            <td className="border-r border-[#c8c6c4]">
              <input type="number" className="w-full h-full bg-white border-none outline-none text-[11px] px-1 focus:ring-1 focus:ring-[#107c41] inset-0 text-right" placeholder="H" value={camposBorrador.alto ?? ''} onChange={e => setCamposBorrador({...camposBorrador, alto: Number(e.target.value)})} />
            </td>
            <td className="border-r border-[#c8c6c4] bg-[#d2d0ce] text-[#605e5c] text-[9px] px-1 flex items-center h-[26px]">
              Calculado auto.
            </td>
            <td className="border-r border-[#c8c6c4] bg-[#d2d0ce] text-[#605e5c]"></td>
            <td className="border-r border-[#c8c6c4] bg-[#d2d0ce] text-[#605e5c]"></td>
          </tr>
        </thead>
        <tbody style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: "relative" }}>
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const row = rows[virtualRow.index];
            return (
              <tr
                key={row.id}
                onClick={() => onLineaSelected(row.original as any)}
                className="absolute w-full flex hover:bg-[#e1dfdd] cursor-pointer transition-colors border-b border-[#edebe9]"
                style={{
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                {row.getVisibleCells().map((cell: any) => (
                  <td
                    key={cell.id}
                    className="px-2 border-r border-[#edebe9] truncate flex items-center text-[11px] text-[#323130]"
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
