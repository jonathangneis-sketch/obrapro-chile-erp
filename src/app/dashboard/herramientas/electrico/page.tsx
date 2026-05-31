"use client";
import React, { useState, useCallback } from "react";
import { Zap, Plus, Trash2, Download, Eye, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { jsPDF } from "jspdf";
import MemoriaPreview from "@/components/ui/MemoriaPreview";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AutoTableDoc = jsPDF & { autoTable: (opts: any) => void };

// ── Normativa RIC N°4 — Conductores y canalizaciones ──────────────────────────
const CONDUCTORES = [
  { cal: "1.5mm²", amp: 16, descripcion: "Alumbrado" },
  { cal: "2.5mm²", amp: 25, descripcion: "Enchufes" },
  { cal: "4mm²",   amp: 32, descripcion: "Enchufes/Fuerza" },
  { cal: "6mm²",   amp: 40, descripcion: "Fuerza" },
  { cal: "10mm²",  amp: 54, descripcion: "Fuerza" },
  { cal: "16mm²",  amp: 73, descripcion: "Alimentadores" },
  { cal: "25mm²",  amp: 98, descripcion: "Alimentadores" },
  { cal: "35mm²",  amp: 119, descripcion: "Alimentadores" },
];
const DISYUNTORES = [6,10,13,16,20,25,32,40,50,63,80,100];
const VOLTAJE = 220; // V monofásico Chile

interface Circuito {
  id: string; nombre: string; tipo: "alumbrado"|"enchufes"|"fuerza"|"calefaccion"|"climatizacion";
  potencia: number; cantidad: number; longitud: number; fp: number;
}

interface CircuitoCalc extends Circuito {
  corriente: number; seccion: string; disyuntor: number; caida: number; cumple: boolean;
}

function calcCircuito(c: Circuito): CircuitoCalc {
  const potenciaTotal = c.potencia * c.cantidad;
  const corriente = potenciaTotal / (VOLTAJE * c.fp);
  // Sección mínima por corriente
  const cond = CONDUCTORES.find(co => co.amp >= corriente * 1.25) || CONDUCTORES[CONDUCTORES.length-1];
  // Caída de tensión: ΔV = 2 * ρ * L * I / S  (ρ cobre = 0.0172 Ω·mm²/m)
  const rho = 0.0172;
  const seccionNum = parseFloat(cond.cal);
  const caida = (2 * rho * c.longitud * corriente) / seccionNum;
  const caídaPct = (caida / VOLTAJE) * 100;
  const disyuntor = DISYUNTORES.find(d => d >= corriente * 1.25) || 100;
  return { ...c, corriente, seccion: cond.cal, disyuntor, caida: caídaPct, cumple: caídaPct <= 3 };
}

const TIPOS_CIRCUITO = [
  { value: "alumbrado", label: "Alumbrado", color: "text-yellow-400", defaultW: 60, defaultFP: 0.95 },
  { value: "enchufes", label: "Enchufes", color: "text-blue-400", defaultW: 200, defaultFP: 0.95 },
  { value: "fuerza", label: "Fuerza", color: "text-orange-400", defaultW: 1500, defaultFP: 0.85 },
  { value: "calefaccion", label: "Calefacción", color: "text-red-400", defaultW: 2000, defaultFP: 1.0 },
  { value: "climatizacion", label: "Climatización", color: "text-cyan-400", defaultW: 3000, defaultFP: 0.85 },
] as const;

let nextId = 1;
function genId() { return `c${nextId++}`; }

export default function ElectricoPage() {
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [nombre, setNombre] = useState("Tablero Principal");
  const [circuitos, setCircuitos] = useState<Circuito[]>([
    { id: genId(), nombre: "Alumbrado Estar-Comedor", tipo: "alumbrado", potencia: 60, cantidad: 8, longitud: 18, fp: 0.95 },
    { id: genId(), nombre: "Enchufes Dormitorios", tipo: "enchufes", potencia: 200, cantidad: 6, longitud: 22, fp: 0.95 },
    { id: genId(), nombre: "Cocina Eléctrica", tipo: "fuerza", potencia: 4000, cantidad: 1, longitud: 12, fp: 0.95 },
  ]);
  const [editId, setEditId] = useState<string|null>(null);

  const calcs: CircuitoCalc[] = circuitos.map(calcCircuito);
  const totalW = calcs.reduce((s, c) => s + c.potencia * c.cantidad, 0);
  const totalI = calcs.reduce((s, c) => s + c.corriente, 0);
  const alimentadorSection = CONDUCTORES.find(co => co.amp >= totalI * 1.25) || CONDUCTORES[CONDUCTORES.length-1];
  const disyuntorGeneral = DISYUNTORES.find(d => d >= totalI * 1.25) || 100;
  const errores = calcs.filter(c => !c.cumple).length;

  const addCircuito = useCallback((tipo: Circuito["tipo"]) => {
    const t = TIPOS_CIRCUITO.find(t => t.value === tipo)!;
    setCircuitos(prev => [...prev, {
      id: genId(), nombre: `${t.label} ${prev.length + 1}`, tipo,
      potencia: t.defaultW, cantidad: 1, longitud: 20, fp: t.defaultFP,
    }]);
  }, []);

  const updateCircuito = useCallback((id: string, field: keyof Circuito, value: string|number) => {
    setCircuitos(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  }, []);

  const removeCircuito = useCallback((id: string) => {
    setCircuitos(prev => prev.filter(c => c.id !== id));
  }, []);

  const exportarPDF = useCallback(() => {
    const doc = new jsPDF({ orientation: "landscape", format: "letter" }) as AutoTableDoc;
    const fecha = new Date().toLocaleDateString("es-CL");

    // Título
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`CUADRO DE CARGAS ELÉCTRICAS — ${nombre.toUpperCase()}`, 14, 18);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`Norma: RIC N°4 SEC Chile | Sistema: Monofásico 220V 50Hz | Fecha: ${fecha}`, 14, 25);

    // Tabla de circuitos
    doc.autoTable({
      startY: 30,
      head: [["#", "Circuito", "Tipo", "P. Unit (W)", "Cant.", "Long. (m)", "FP", "P. Total (W)", "I (A)", "Sección", "Disyuntor", "ΔV%", "✓"]],
      body: calcs.map((c, i) => [
        i + 1, c.nombre, c.tipo, c.potencia, c.cantidad, c.longitud, c.fp,
        c.potencia * c.cantidad, c.corriente.toFixed(2), c.seccion,
        `${c.disyuntor}A`, c.caida.toFixed(2) + "%", c.cumple ? "✓" : "✗",
      ]),
      foot: [["", "TOTALES", "", "", "", "", "", totalW, totalI.toFixed(2), alimentadorSection.cal, `${disyuntorGeneral}A`, "", ""]],
      theme: "striped",
      headStyles: { fillColor: [27, 54, 93], textColor: 255, fontStyle: "bold", fontSize: 8 },
      footStyles: { fillColor: [226, 6, 19], textColor: 255, fontStyle: "bold", fontSize: 8 },
      bodyStyles: { fontSize: 7 },
      didDrawCell: (data: { section: string; column: { index: number }; row: { raw: (string|number)[] }; cell: { styles: { textColor: number[] } } }) => {
        if (data.section === "body" && data.column.index === 12) {
          const val = data.row.raw[12];
          if (val === "✗") data.cell.styles.textColor = [220, 38, 38];
          else data.cell.styles.textColor = [34, 197, 94];
        }
      },
    });

    // Resumen
    const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 140) + 8;
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.text(`Potencia instalada: ${(totalW/1000).toFixed(2)} kW  |  Corriente total: ${totalI.toFixed(1)} A  |  Alimentador: ${alimentadorSection.cal}  |  Disyuntor general: ${disyuntorGeneral}A`, 14, finalY);
    doc.setFont("helvetica", "italic");
    doc.setTextColor(150);
    doc.text("Caída de tensión máxima permitida: 3% en circuitos terminales (RIC N°4 Art. 4.2.1)", 14, finalY + 5);

    doc.save(`CuadroCargas_${nombre.replace(/\s+/g,"_")}_${fecha.replace(/\//g,"-")}.pdf`);
  }, [calcs, nombre, totalW, totalI, alimentadorSection, disyuntorGeneral]);

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 bg-yellow-500/10 rounded-lg flex items-center justify-center">
              <Zap size={16} className="text-yellow-400" />
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">RIC N°4 — Instalaciones Eléctricas en BT</span>
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Cuadro de Cargas Eléctrico</h1>
          <p className="text-xs text-slate-400 mt-1">Verificación automática de secciones, disyuntores y caída de tensión según RIC SEC</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white/5 border border-white/10 text-slate-300 rounded-xl text-xs font-bold hover:bg-white/10 transition-colors" onClick={() => setPreviewOpen(true)}>
            <Eye size={14} /> Preview Memoria
          </button>
          <button onClick={exportarPDF} className="flex items-center gap-2 px-4 py-2.5 bg-yellow-500 text-black rounded-xl text-xs font-black hover:bg-yellow-400 transition-colors">
            <Download size={14} /> Exportar PDF
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: "Potencia Total", value: `${(totalW/1000).toFixed(2)} kW`, sub: `${totalW} W instalados`, ok: true },
          { label: "Corriente Total", value: `${totalI.toFixed(1)} A`, sub: "Demanda simultanea", ok: true },
          { label: "Alimentador", value: alimentadorSection.cal, sub: `Disyuntor ${disyuntorGeneral}A`, ok: true },
          { label: "Cumplimiento ΔV", value: `${calcs.length - errores}/${calcs.length}`, sub: errores > 0 ? `${errores} circuitos exceden 3%` : "Todos dentro de norma", ok: errores === 0 },
        ].map(k => (
          <div key={k.label} className={cn("rounded-2xl p-4 border", k.ok ? "bg-white/5 border-white/10" : "bg-red-500/10 border-red-500/30")}>
            <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k.label}</p>
            <p className={cn("text-2xl font-black mt-1", k.ok ? "text-white" : "text-red-400")}>{k.value}</p>
            <p className="text-[9px] text-slate-500 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Nombre tablero */}
      <div className="flex items-center gap-3">
        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest w-32">Nombre Tablero</label>
        <input value={nombre} onChange={e => setNombre(e.target.value)}
          className="bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white font-bold outline-none focus:border-yellow-500/50 w-64" />
      </div>

      {/* Tabla de circuitos */}
      <div className="bg-white/3 border border-white/10 rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">Circuitos</h2>
          <div className="flex gap-2 flex-wrap">
            {TIPOS_CIRCUITO.map(t => (
              <button key={t.value} onClick={() => addCircuito(t.value as Circuito["tipo"])}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-black uppercase tracking-wider text-slate-300 hover:bg-white/10 transition-colors">
                <Plus size={10} />{t.label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-black/20">
                {["#","Circuito","Tipo","P. Unit (W)","Cant.","Long. (m)","FP","P. Total (W)","I (A)","Sección","Disyuntor","ΔV%","Cumple",""].map(h => (
                  <th key={h} className="px-3 py-3 text-left text-[9px] font-black text-slate-500 uppercase tracking-widest whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {calcs.map((c, i) => (
                <tr key={c.id} className={cn("border-b border-white/5 hover:bg-white/3 transition-colors", !c.cumple && "bg-red-500/5")}>
                  <td className="px-3 py-3 text-slate-500 font-bold">{i+1}</td>
                  <td className="px-3 py-3">
                    {editId === c.id ? (
                      <input value={c.nombre} onChange={e => updateCircuito(c.id, "nombre", e.target.value)}
                        onBlur={() => setEditId(null)}
                        className="bg-white/10 border border-white/20 rounded px-2 py-1 text-white text-xs outline-none focus:border-yellow-400/50 w-40" autoFocus />
                    ) : (
                      <span className="text-white font-bold cursor-pointer hover:text-yellow-300 transition-colors" onClick={() => setEditId(c.id)}>{c.nombre}</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <span className={cn("text-[9px] font-black uppercase", TIPOS_CIRCUITO.find(t=>t.value===c.tipo)?.color)}>
                      {TIPOS_CIRCUITO.find(t=>t.value===c.tipo)?.label}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <input type="number" value={c.potencia} onChange={e => updateCircuito(c.id,"potencia",+e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-yellow-400/50 w-20 text-right" />
                  </td>
                  <td className="px-3 py-3">
                    <input type="number" value={c.cantidad} min={1} onChange={e => updateCircuito(c.id,"cantidad",+e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-yellow-400/50 w-14 text-right" />
                  </td>
                  <td className="px-3 py-3">
                    <input type="number" value={c.longitud} onChange={e => updateCircuito(c.id,"longitud",+e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-yellow-400/50 w-16 text-right" />
                  </td>
                  <td className="px-3 py-3">
                    <input type="number" value={c.fp} step={0.01} min={0.5} max={1} onChange={e => updateCircuito(c.id,"fp",+e.target.value)}
                      className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white text-xs outline-none focus:border-yellow-400/50 w-14 text-right" />
                  </td>
                  <td className="px-3 py-3 text-slate-300 font-bold text-right">{(c.potencia*c.cantidad).toLocaleString()}</td>
                  <td className="px-3 py-3 text-yellow-300 font-bold text-right">{c.corriente.toFixed(2)}</td>
                  <td className="px-3 py-3 text-blue-300 font-bold">{c.seccion}</td>
                  <td className="px-3 py-3 text-slate-300 font-bold">{c.disyuntor}A</td>
                  <td className={cn("px-3 py-3 font-bold text-right", c.caida > 3 ? "text-red-400" : "text-green-400")}>{c.caida.toFixed(2)}%</td>
                  <td className="px-3 py-3">
                    {c.cumple ? <CheckCircle2 size={14} className="text-green-400" /> : <AlertTriangle size={14} className="text-red-400" />}
                  </td>
                  <td className="px-3 py-3">
                    <button onClick={() => removeCircuito(c.id)} className="text-slate-600 hover:text-red-400 transition-colors">
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
              {/* Totales */}
              <tr className="bg-yellow-500/5 border-t border-yellow-500/20">
                <td colSpan={7} className="px-3 py-3 text-[10px] font-black text-yellow-400 uppercase tracking-widest">TOTALES</td>
                <td className="px-3 py-3 text-yellow-300 font-black text-right">{totalW.toLocaleString()} W</td>
                <td className="px-3 py-3 text-yellow-300 font-black text-right">{totalI.toFixed(2)} A</td>
                <td className="px-3 py-3 text-yellow-300 font-black">{alimentadorSection.cal}</td>
                <td className="px-3 py-3 text-yellow-300 font-black">{disyuntorGeneral}A</td>
                <td colSpan={3} />
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Info normativa */}
      <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Info size={16} className="text-blue-400 mt-0.5 flex-shrink-0" />
          <div className="text-xs text-blue-200/80 space-y-1">
            <p className="font-bold text-blue-300">RIC N°4 — Criterios aplicados:</p>
            <p>• Caída de tensión máxima: 3% en circuitos terminales (RIC N°4 Art. 4.2.1)</p>
            <p>• Factor de seguridad conductor: 125% de la corriente de diseño (RIC N°4 Art. 3.1)</p>
            <p>• Conductores Cu XLPE 70°C, instalación en tubería conduit (Factor agrupamiento = 1.0)</p>
            <p>• Sistema: Monofásico 220V 50Hz, tensión nominal SEC Chile</p>
          </div>
        </div>
      </div>
      {/* ── Memoria Preview Modal ──────────────────────────── */}
      <MemoriaPreview
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        especialidad="Electrica"
        normativa="RIC N°4 SEC Chile"
        proyecto={{
          nombre: "Proyecto",
          mandante: "Propietario",
          direccion: "Sin especificar",
          region: "Metropolitana",
          tipo: "Edificacion",
          superficie: 0,
        }}
        secciones={[
        { titulo: "1. Objetivo y Alcance", contenido: "Calculo del cuadro de cargas electricas para el tablero: " + nombre + ". Verificacion de secciones de conductores, disyuntores y caida de tension segun RIC N°4 SEC Chile." },
        { titulo: "2. Normativa Aplicada", contenido: "RIC N°4 — Instalaciones de Consumo en BT. Sistema: Monofasico 220V 50Hz. Caida de tension maxima: 3% en circuitos terminales (Art. 4.2.1). Factor de seguridad conductor: 125% de la corriente de diseno (Art. 3.1)." },
        { titulo: "3. Resumen de Cargas", contenido: "Potencia total instalada: " + (totalW/1000).toFixed(2) + " kW | Corriente total: " + totalI.toFixed(2) + " A | Alimentador seleccionado: " + alimentadorSection.cal + " | Disyuntor general: " + disyuntorGeneral + "A | Circuitos: " + calcs.length + " | Cumplimiento Delta V: " + (calcs.length - errores) + "/" + calcs.length },
        { titulo: "4. Tabla de Circuitos", contenido: calcs.map(c => c.nombre + " | " + c.seccion + " | " + c.disyuntor + "A | DV=" + c.caida.toFixed(2) + "% | " + (c.cumple ? "OK" : "EXCEDE LIMITE")).join("\n") },
        { titulo: "5. Observaciones", contenido: errores > 0 ? errores + " circuito(s) superan el 3% de caida de tension. Se recomienda aumentar la seccion del conductor o reducir la longitud del tramo." : "Todos los circuitos cumplen los limites normativos de caida de tension." },
      ]}
      />
    </div>
  );
}
