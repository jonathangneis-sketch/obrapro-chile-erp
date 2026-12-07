import React, { useId } from "react";
import { useApuPptoStore } from "@/hooks/useApuPptoStore";

export function ObraTab() {
  const { 
    obra, dir, comuna, mandante, empresa, fecha, cod, 
    empresaDir, empresaFono, empresaEmail, respNombre, 
    setField 
  } = useApuPptoStore();

  return (
    <section style={{ background: "var(--bg-surface)" }} className="border border-[var(--border-default)] shadow-sm mb-4 relative">
      <div className="absolute -top-3 left-3 bg-[var(--primary)] text-[var(--text-inverse)] text-[10px] font-bold px-2 py-1 uppercase font-oswald border border-[var(--border-default)]">
        Obra
      </div>
      
      <div className="p-4 pt-6">
        <div className="mb-4">
          <label htmlFor="obra-proyecto" className="block font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">
            Proyecto
          </label>
          <input 
            id="obra-proyecto"
            type="text" 
            value={obra}
            onChange={(e) => setField("obra", e.target.value)}
            placeholder="Nombre del proyecto"
            className="w-full bg-transparent border-b border-[var(--border-default)] py-1 px-1 font-mono text-base text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-colors"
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

        <p className="mt-6 text-xs text-[var(--text-muted)] bg-[var(--bg-base)] p-3 border-l-4 border-[var(--primary)] leading-relaxed">
          <strong className="font-oswald uppercase tracking-wider text-[var(--text-primary)]">Fuente oficial:</strong> 
          Informe Análisis Técnico-Económico CSIA ULAGOS (11-09-2025) · 5.399,12 m² · CD $8.919.354.795 · GG 12,2% · Utilidad 12% · Total c/IVA $13.182.628.000 · $2.441.625/m². Biblioteca APU reconciliada a PU oficiales.
        </p>
      </div>
    </section>
  );
}

function Field({ label, value, onChange, placeholder, type = "text" }: { label: string, value: string, onChange: (v: string) => void, placeholder?: string, type?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-oswald text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
        {label}
      </label>
      <input 
        id={id}
        type={type} 
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent border-b border-[var(--border-default)] py-1 px-1 font-mono text-[15px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--primary)] focus:border-b-4 transition-colors"
      />
    </div>
  );
}
