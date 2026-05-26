import React from "react";
import { DS } from "@/lib/design-system";

interface PlanillaProps {
  titulo: string;
  especialidad: "electrico" | "sanitario" | "gas" | "termico";
  normativa: string;
  proyectista?: string;
  fecha?: string;
  children: React.ReactNode;
}

export const PlanillaTecnica: React.FC<PlanillaProps> = ({
  titulo,
  especialidad,
  normativa,
  proyectista = "Estudios MVP",
  fecha = new Date().toLocaleDateString("es-CL"),
  children,
}) => {
  return (
    <div className="planilla-container w-full max-w-6xl mx-auto bg-white border print:border-none border-slate-200 shadow-sm print:shadow-none" style={{ fontFamily: DS.fonts.heading, borderRadius: DS.radius }}>
      
      {/* Cabecera / Membrete Técnico */}
      <div 
        className="px-8 py-6 text-white print:break-after-avoid" 
        style={{ backgroundColor: DS.colors.primary, borderTopLeftRadius: "8px", borderTopRightRadius: "8px" }}
      >
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-wide">{titulo}</h1>
            <p className="text-sm opacity-80 uppercase tracking-widest mt-1">Especialidad: {especialidad}</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold">Normativa: {normativa}</p>
            <p className="text-xs opacity-80 mt-1">Proyectista: {proyectista}</p>
            <p className="text-xs opacity-80">Fecha: {fecha}</p>
          </div>
        </div>
      </div>

      {/* Cuerpo */}
      <div className="p-8 bg-white text-[#1A1A2E]">
        {children}
      </div>

      {/* Pie / Footer de Impresión */}
      <div className="px-8 py-4 bg-[#f8fafc] border-t border-slate-200 text-xs text-[#6B7280] flex justify-between print:break-before-avoid">
        <span>Rev A - Documento generado por Estudios MVP</span>
        <span>Sistema de Auditoría Normativa V6.0</span>
      </div>

      {/* Media query de impresión inyectada */}
      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          .no-print { display: none !important; }
          .planilla-container {
            box-shadow: none !important;
            border: none !important;
            max-width: 100% !important;
          }
        }
      `}} />
    </div>
  );
};
