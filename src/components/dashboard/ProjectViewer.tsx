// Centro de Operaciones — card "Vista General del Proyecto"

import { Layers, LayoutGrid, Box, Ruler, Maximize2 } from "lucide-react";

const TOOLBAR = [
  { icon: Layers, title: "Capas" },
  { icon: LayoutGrid, title: "Pisos" },
  { icon: Box, title: "Estructura" },
  { icon: Ruler, title: "Medidas" },
];

export function ProjectViewer() {
  return (
    <div className="flex flex-col h-full gap-3">
      {/* Two side-by-side placeholders */}
      <div className="grid grid-cols-2 gap-3 flex-1">
        {/* 3D model placeholder */}
        <div
          className="rounded-xl flex flex-col items-center justify-center gap-2 relative overflow-hidden"
          style={{ background: "#E8EDF5", minHeight: "140px" }}
        >
          <div
            className="absolute inset-0 opacity-10"
            style={{
              backgroundImage:
                "linear-gradient(rgba(45,107,228,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(45,107,228,0.5) 1px, transparent 1px)",
              backgroundSize: "12px 12px",
            }}
          />
          <span className="text-3xl relative">🏠</span>
          <div className="text-center relative">
            <p
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: "#64748B" }}
            >
              Modelo 3D
            </p>
            <p className="text-[8px] mt-0.5" style={{ color: "#94A3B8" }}>
              Vista isométrica
            </p>
          </div>
          <div
            className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[8px] font-bold"
            style={{ background: "rgba(45,107,228,0.1)", color: "#2D6BE4" }}
          >
            LOD 200
          </div>
        </div>

        {/* 2D plan placeholder */}
        <div
          className="rounded-xl flex flex-col items-center justify-center gap-2 relative overflow-hidden"
          style={{ background: "#F0F4FF", minHeight: "140px" }}
        >
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(45,107,228,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(45,107,228,0.6) 1px, transparent 1px)",
              backgroundSize: "8px 8px",
            }}
          />
          <span className="text-3xl relative">📐</span>
          <div className="text-center relative">
            <p
              className="text-[9px] font-bold uppercase tracking-wider"
              style={{ color: "#64748B" }}
            >
              Plano 2D
            </p>
            <p className="text-[8px] mt-0.5" style={{ color: "#94A3B8" }}>
              Planta nivel 0
            </p>
          </div>
          <div
            className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[8px] font-bold"
            style={{ background: "rgba(45,107,228,0.1)", color: "#2D6BE4" }}
          >
            E — 1:50
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div
        className="flex items-center justify-between px-3 py-2 rounded-lg"
        style={{ background: "#F8FAFC", border: "1px solid #E2E8F0" }}
      >
        <div className="flex items-center gap-1">
          {TOOLBAR.map(({ icon: Icon, title }) => (
            <button
              key={title}
              title={title}
              className="w-7 h-7 flex items-center justify-center rounded-md transition-colors hover:bg-[var(--bg-elevated)]"
              style={{ color: "#94A3B8" }}
            >
              <Icon size={14} />
            </button>
          ))}
        </div>
        <button
          className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold border transition-colors hover:bg-[var(--bg-elevated)]"
          style={{ color: "#64748B", borderColor: "#E2E8F0" }}
        >
          <Maximize2 size={10} />
          2D
        </button>
      </div>
    </div>
  );
}
