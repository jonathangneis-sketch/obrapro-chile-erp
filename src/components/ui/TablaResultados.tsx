import React from "react";
import { DS } from "@/lib/design-system";
import { CheckCircle2, XCircle } from "lucide-react";

export interface FilaResultado {
  descripcion: string;
  valorCalculado: number | string;
  unidad: string;
  limiteNormativo: string;
  cumple: boolean;
  normativa: string; // ej: "RIC N°4 Art. 3.2"
}

interface TablaResultadosProps {
  titulo?: string;
  resultados: FilaResultado[];
}

export const TablaResultados: React.FC<TablaResultadosProps> = ({ titulo, resultados }) => {
  return (
    <div className="w-full mb-8 overflow-hidden border border-slate-200" style={{ borderRadius: DS.radius }}>
      {titulo && (
        <div className="bg-[#f8fafc] px-4 py-3 border-b border-slate-200">
          <h3 className="font-semibold text-[#1A1A2E] text-sm uppercase tracking-wide">{titulo}</h3>
        </div>
      )}
      <table className="w-full text-left border-collapse">
        <thead>
          <tr style={{ backgroundColor: DS.colors.primary, color: "#ffffff" }}>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b border-[#1B365D]">Parámetro / Descripción</th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b border-[#1B365D]">Cálculo</th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b border-[#1B365D]">Límite / Exigencia</th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b border-[#1B365D]">Referencia</th>
            <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider border-b border-[#1B365D] text-center">Estado</th>
          </tr>
        </thead>
        <tbody className="bg-white text-sm">
          {resultados.map((res, idx) => (
            <tr key={idx} className={idx % 2 === 0 ? "bg-[#ffffff]" : "bg-[#f8fafc]"}>
              <td className="px-4 py-3 border-b border-slate-100 font-medium text-[#1A1A2E]">{res.descripcion}</td>
              <td className="px-4 py-3 border-b border-slate-100" style={{ fontFamily: DS.fonts.mono }}>
                <span className="font-bold">{res.valorCalculado}</span> <span className="text-[#6B7280] text-xs">{res.unidad}</span>
              </td>
              <td className="px-4 py-3 border-b border-slate-100" style={{ fontFamily: DS.fonts.mono }}>
                {res.limiteNormativo}
              </td>
              <td className="px-4 py-3 border-b border-slate-100 text-xs text-[#6B7280]">
                {res.normativa}
              </td>
              <td className="px-4 py-3 border-b border-slate-100 text-center">
                {res.cumple ? (
                  <div className="flex items-center justify-center gap-1 text-[#2E7D52] font-bold text-xs uppercase">
                    <CheckCircle2 size={16} /> <span className="print:inline">CUMPLE</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-1 text-[#9B2335] font-bold text-xs uppercase">
                    <XCircle size={16} /> <span className="print:inline">NO CUMPLE</span>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
