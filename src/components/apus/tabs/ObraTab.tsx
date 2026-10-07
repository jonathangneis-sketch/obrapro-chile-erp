import React from "react";
import { useApuPptoStore } from "@/hooks/useApuPptoStore";

export function ObraTab() {
  const { 
    obra, dir, comuna, mandante, empresa, fecha, cod, 
    empresaDir, empresaFono, empresaEmail, respNombre, 
    setField 
  } = useApuPptoStore();

  return (
    <section className="bg-[#f4ecda] border-2 border-[#2b2318] mb-4 shadow-[5px_6px_0_rgba(0,0,0,0.18)] relative">
      <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[#f4ecda] text-[10px] font-bold px-2 py-1 uppercase font-oswald border-2 border-[#2b2318]">
        Obra
      </div>
      
      <div className="p-4 pt-6">
        <div className="mb-4">
          <label className="block font-oswald text-[10px] font-bold text-[#5c5138] uppercase tracking-wider mb-1">
            Proyecto
          </label>
          <input 
            type="text" 
            value={obra}
            onChange={(e) => setField("obra", e.target.value)}
            placeholder="Nombre del proyecto"
            className="w-full bg-transparent border-b-2 border-[#2b2318] py-1 px-1 font-mono text-base text-[#2b2318] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-all"
          />
        </div>

        <div className="grid grid-cols-1 @xl:grid-cols-2 @4xl:grid-cols-3 gap-x-4 gap-y-4">
          <Field label="Dirección" value={dir} onChange={(v) => setField("dir", v)} placeholder="Dirección de la obra" />
          <Field label="Comuna" value={comuna} onChange={(v) => setField("comuna", v)} placeholder="Comuna — Región" />
          <Field label="Mandante" value={mandante} onChange={(v) => setField("mandante", v)} placeholder="Mandante / cliente" />
          <Field label="Empresa" value={empresa} onChange={(v) => setField("empresa", v)} placeholder="Nombre de tu empresa" />
          <Field label="Fecha" value={fecha} onChange={(v) => setField("fecha", v)} type="date" />
          <Field label="Código" value={cod} onChange={(v) => setField("cod", v)} placeholder="Código interno" />
          
          <Field label="Dirección empresa" value={empresaDir} onChange={(v) => setField("empresaDir", v)} />
          <Field label="Teléfono empresa" value={empresaFono} onChange={(v) => setField("empresaFono", v)} />
          <Field label="Email empresa" value={empresaEmail} onChange={(v) => setField("empresaEmail", v)} />
          <Field label="Responsable técnico (firma)" value={respNombre} onChange={(v) => setField("respNombre", v)} />
        </div>

        <p className="mt-6 text-xs text-[#5c5138] bg-[#eee2c6] p-3 border-l-4 border-[var(--primary)] leading-relaxed">
          <strong className="font-oswald uppercase tracking-wider text-[#2b2318]">Fuente oficial:</strong> 
          Informe Análisis Técnico-Económico CSIA ULAGOS (11-09-2025) · 5.399,12 m² · CD $8.919.354.795 · GG 12,2% · Utilidad 12% · Total c/IVA $13.182.628.000 · $2.441.625/m². Biblioteca APU reconciliada a PU oficiales.
        </p>
      </div>
    </section>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }: { label: string, value: string, onChange: (v: string) => void, placeholder?: string, type?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="font-oswald text-[10px] font-bold text-[#5c5138] uppercase tracking-wider">
        {label}
      </label>
      <input 
        type={type} 
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent border-b-2 border-[#2b2318] py-1 px-1 font-mono text-[15px] text-[#2b2318] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-all"
      />
    </div>
  );
}
