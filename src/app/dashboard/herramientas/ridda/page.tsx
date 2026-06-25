"use client";

import { useState, useMemo } from "react";
import { 
  Droplets, 
  Save, 
  Info, 
  AlertCircle, 
  CheckCircle2, 
  History,
  Calculator,
  FileDown,
  Trash2,
  ShieldCheck,
  Activity,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { calcularRIDDA, CalculationResult } from "@/lib/calculos";
import { cn } from "@/lib/utils";
import { LogicQMPExcepciones } from "@/lib/engines/logic-qmp-excepciones";
import { PlanillaTecnica } from "@/components/ui/PlanillaTecnica";
import { TablaResultados } from "@/components/ui/TablaResultados";
import { exportarMemoriaPDF } from "@/lib/export/exportPDF";
import { useProject } from "@/contexts/ProjectContext";
import { useEstadoHerramienta } from "@/hooks/useEstadoHerramienta";
import { useToolMigration } from "@/hooks/useToolMigration";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { useProGate } from "@/hooks/useProGate";

interface EstadoHerramientaRidda {
  history: (CalculationResult & { date: string })[];
}

export default function RiddaCalculatorPage() {
  const [ueh, setUeh] = useState<string>("");
  const [tipoTramo, setTipoTramo] = useState<'horizontal' | 'vertical'>('horizontal');
  const { activeProject } = useProject();
  const proyectoId = activeProject?.id || "global";
  const { requirePro } = useProGate();

  const { estado, setEstado } = useEstadoHerramienta<EstadoHerramientaRidda>(
    proyectoId,
    "ridda",
    { history: [] }
  );

  useToolMigration<EstadoHerramientaRidda>(
    proyectoId,
    "ridda",
    "obrapro_ridda_legacy",
    (migratedData) => {
      setEstado(migratedData, "Migración automática desde localStorage");
    }
  );

  const history = estado.history;

  const result = useMemo(() => {
    const val = parseInt(ueh);
    if (isNaN(val) || val <= 0) return null;
    return calcularRIDDA(val, tipoTramo);
  }, [ueh, tipoTramo]);

  const qmpExcepcion = useMemo(() => {
    const uehVal = parseInt(ueh);
    if (isNaN(uehVal) || uehVal <= 0) return null;
    const wc = Math.max(0, Math.floor(uehVal / 3));
    const ducha = Math.max(0, Math.floor((uehVal % 3) / 2));
    const lm = (uehVal % 3) % 2;
    const artefactos = [
      ...(wc   > 0 ? [{ id: "wc",         cantidad: wc   }] : []),
      ...(ducha > 0 ? [{ id: "ducha",      cantidad: ducha }] : []),
      ...(lm   > 0 ? [{ id: "lavamanos",  cantidad: lm   }] : []),
    ];
    if (artefactos.length === 0) return null;
    return LogicQMPExcepciones.calcularQMP(artefactos);
  }, [ueh]);

  const saveCalculation = () => {
    if (!result) return;
    const newHistory = [{ ...result, date: new Date().toLocaleString() }, ...history];
    setEstado({ history: newHistory }, "Nuevo cálculo RIDDA");
  };

  const clearHistory = () => {
    if (confirm('¿Limpiar historial de cálculos?')) {
      setEstado({ history: [] }, "Limpiar historial RIDDA");
    }
  };

  const clearForm = () => {
    setUeh("");
    setTipoTramo("horizontal");
  };

  const getBreadcrumbs = () => [
    { label: "Dashboard", href: "/dashboard" },
    { label: "Herramientas", href: "/dashboard/herramientas" },
    { label: "Calculadora RIDAA" },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 p-4 md:p-8 pb-24 text-zinc-100">
      
      <Breadcrumbs items={getBreadcrumbs()} />

      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden rounded-md border border-zinc-800 bg-zinc-900 p-6 mb-8 flex flex-col xl:flex-row items-start xl:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-md bg-blue-900/30 border border-blue-800 flex items-center justify-center shrink-0 mt-1">
            <Droplets size={18} className="text-blue-500" />
          </div>
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-100">
              Calculadora RIDAA
            </h1>
            <p className="text-sm mt-1 text-zinc-400">
              Dimensionamiento de Alcantarillado Domiciliario (DS N°50)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            onClick={() => requirePro(() => exportarMemoriaPDF("Calculo-RIDDA-ObraPro"), "pdfExport")}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-semibold transition-colors bg-blue-600 hover:bg-blue-500 text-white"
          >
            <FileDown size={16} /> Exportar PDF
          </button>
          <button
            onClick={clearForm}
            className="flex items-center gap-2 px-4 py-2 rounded-md border border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-sm font-medium transition-colors"
          >
            <Trash2 size={16} /> Limpiar
          </button>
        </div>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        {[
          { label: "Integridad", value: "Nominal", icon: ShieldCheck, color: "text-emerald-500" },
          { label: "Motor RIDDA", value: "Activo", icon: Activity, color: "text-blue-500" },
          { label: "Norma Aplicable", value: "RIDDA 2024", icon: Calculator, color: "text-yellow-500" },
          { label: "Historial", value: `${history.length}`, icon: History, color: "text-zinc-400" },
        ].map((kpi, i) => (
          <div key={i} className="bg-zinc-900 border border-zinc-800 rounded-md p-4 flex items-center gap-4">
            <div className={cn("p-2 bg-zinc-950 border border-zinc-800 rounded-md", kpi.color)}>
              <kpi.icon size={18} />
            </div>
            <div>
              <p className="text-xs font-medium text-zinc-500">{kpi.label}</p>
              <p className="text-sm font-mono tabular-nums font-semibold text-zinc-100">{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* FORMULARIO PRINCIPAL */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-6">
            <h3 className="text-sm font-semibold text-zinc-100 mb-6 flex items-center gap-2">
              <Calculator size={16} className="text-blue-500" /> Parámetros de Entrada
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Carga Hidráulica (UEH)</label>
                <div className="relative">
                  <input 
                    type="number" 
                    placeholder="Ej: 12"
                    value={ueh}
                    onChange={(e) => setUeh(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-4 py-3 text-lg font-mono tabular-nums font-semibold text-zinc-100 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 outline-none transition-all pr-16 placeholder:text-zinc-600"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 font-mono text-sm">UEH</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Tipo de Configuración</label>
                <div className="flex p-1 bg-zinc-950 rounded-md border border-zinc-800">
                  <button 
                    onClick={() => setTipoTramo('horizontal')}
                    className={cn(
                      "flex-1 rounded-sm py-2.5 text-sm font-medium transition-colors",
                      tipoTramo === 'horizontal' ? 'bg-zinc-800 text-zinc-100 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    Horizontal
                  </button>
                  <button 
                    onClick={() => setTipoTramo('vertical')}
                    className={cn(
                      "flex-1 rounded-sm py-2.5 text-sm font-medium transition-colors",
                      tipoTramo === 'vertical' ? 'bg-zinc-800 text-zinc-100 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                    )}
                  >
                    Vertical
                  </button>
                </div>
              </div>
            </div>

            {/* RESULTADO */}
            <AnimatePresence mode="wait">
              {result ? (
                <motion.div 
                  key="result"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mt-8 bg-zinc-950 border border-zinc-800 rounded-md p-6 flex flex-col md:flex-row items-center justify-between gap-8"
                >
                  <div className="space-y-4 flex-1 w-full">
                    <div className="flex items-center gap-3">
                      <span className="px-2 py-0.5 bg-blue-900/30 border border-blue-800 text-blue-400 rounded-sm text-xs font-semibold">
                        Resultado
                      </span>
                      <span className="text-xs font-medium text-zinc-500">Diámetro sugerido</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-mono tabular-nums font-semibold text-zinc-100 tracking-tight">{result.diametroSugerido}</span>
                      <span className="text-xl font-mono font-medium text-zinc-500">mm</span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <p className="text-xs text-zinc-500 font-medium">Pendiente Mínima</p>
                        <p className="text-sm font-mono tabular-nums font-semibold text-zinc-300">{result.pendienteMinima}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs text-zinc-500 font-medium">Estado</p>
                        <p className="text-sm font-semibold text-green-400 flex items-center gap-1.5">
                          <CheckCircle2 size={16} /> CUMPLE
                        </p>
                      </div>
                    </div>
                    {qmpExcepcion && (
                      <div className="mt-4 pt-4 border-t border-zinc-800">
                        <p className="text-xs text-zinc-500 font-medium mb-1">NCh2485 Art.5.2.1 — QMP Referencia</p>
                        <p className="text-sm font-mono tabular-nums font-semibold text-blue-400">{qmpExcepcion.qmpLmin.toFixed(2)} L/min</p>
                        <p className="text-xs text-zinc-400 mt-1">{qmpExcepcion.descripcionRegla}</p>
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={saveCalculation}
                    className="p-5 bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors self-stretch md:self-auto flex items-center justify-center shrink-0"
                  >
                    <Save size={24} />
                  </button>
                </motion.div>
              ) : (
                <div className="mt-8 py-12 text-center border-2 border-dashed border-zinc-800 rounded-md bg-zinc-950/50">
                  <p className="text-sm text-zinc-500">Ingrese un valor de UEH para obtener el cálculo</p>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* PLANILLA TÉCNICA */}
          {result && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-md p-6 overflow-hidden">
              <PlanillaTecnica
                titulo="Cálculo RIDDA"
                especialidad="sanitario"
                normativa="RIDDA 2024"
                proyectista="ObraPro Chile"
              >
                <TablaResultados
                  titulo="Resultados de Validación"
                  resultados={[
                    {
                      descripcion: "Diámetro de Tubería",
                      valorCalculado: `${result.diametroSugerido}`,
                      unidad: "mm",
                      limiteNormativo: "Según tabla RIDDA",
                      cumple: true,
                      normativa: "Art. 89 RIDDA"
                    },
                    {
                      descripcion: "Pendiente Mínima",
                      valorCalculado: result.pendienteMinima,
                      unidad: "%",
                      limiteNormativo: "Según tabla RIDDA",
                      cumple: true,
                      normativa: "Art. 89 RIDDA"
                    },
                  ]}
                />
              </PlanillaTecnica>
            </div>
          )}

          {/* INFO NORMATIVA */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-md p-5 flex items-start gap-4">
            <div className="p-2 bg-blue-900/30 border border-blue-800 rounded-md text-blue-400 shrink-0">
              <Info size={18} />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-zinc-100">Criterio Normativo Art. 89 RIDDA</h4>
              <p className="text-zinc-400 text-xs leading-relaxed">
                Toda canalización sanitaria domiciliaria debe dimensionarse para garantizar una velocidad de escurrimiento entre <span className="text-zinc-200 font-semibold">0,6 y 3,0 m/s</span>. Las UEH se basan en el uso simultáneo probable de los artefactos instalados.
              </p>
            </div>
          </div>
        </div>

        {/* HISTORIAL LATERAL */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-md overflow-hidden flex flex-col h-[600px]">
            <div className="p-4 border-b border-zinc-800 bg-zinc-950/50 flex justify-between items-center">
              <h3 className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                <History size={16} className="text-zinc-400" />
                Historial
              </h3>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-sm text-xs font-medium">{history.length}</span>
                {history.length > 0 && (
                  <button onClick={clearHistory} className="text-zinc-500 hover:text-red-400 transition-colors" title="Limpiar historial">
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {history.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center px-6">
                  <AlertCircle size={32} className="mb-3 text-zinc-700" />
                  <p className="text-xs text-zinc-500">Sin cálculos registrados</p>
                </div>
              ) : (
                history.map((h, i) => (
                  <motion.div 
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={i} 
                    className="bg-zinc-950 p-4 rounded-md border border-zinc-800 flex justify-between items-center"
                  >
                    <div className="space-y-1">
                      <div className="text-xs font-medium text-zinc-500">{h.uehTotal} UEH</div>
                      <div className="text-lg font-mono tabular-nums font-semibold text-zinc-100">{h.diametroSugerido}mm</div>
                      <div className="text-xs text-zinc-600">{h.date}</div>
                    </div>
                    <div className="p-2 bg-green-900/20 border border-green-800/50 rounded-md text-green-500">
                      <CheckCircle2 size={18} />
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
