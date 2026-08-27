"use client";

import { useState, useMemo } from "react";
import { useParams } from "next/navigation";
import {
  PLANTILLAS,
  calcularLineaEspecializada,
  calcularTotalCubicacion,
  type EspecialidadId,
  type TotalCubicacion,
} from "@/lib/engines/cubicacionEngine";
import type { 
  LineaCubicacion, 
  ReferenciaPlanimetrica, 
  EspecificacionHormigon 
} from "@/types/cubicacion";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  Save,
  Trash2,
  Database,
  PlusSquare,
  Copy,
  RefreshCw,
  Search,
  Settings,
  Filter,
  Calculator,
  ChevronDown
} from "lucide-react";
import { CubicacionGrid } from "@/components/cubicacion/CubicacionGrid";
import { guardarCubicacion } from "@/lib/repositories/cubicacionRepo";

export default function CubicacionExcelPage() {
  const params = useParams();
  const proyectoId = params.id as string;
  const { sesion } = useAuth();

  const [lineas, setLineas] = useState<LineaCubicacion[]>([]);
  const [nombrePresupuesto, setNombrePresupuesto] = useState("Estudio_01_Base");
  const [isSaving, setIsSaving] = useState(false);
  const [lineaSeleccionada, setLineaSeleccionada] = useState<LineaCubicacion | null>(null);

  // Ribbon state
  const [activeTab, setActiveTab] = useState("Inicio");
  const [especialidadGral, setEspecialidadGral] = useState("Hormigón Armado");
  const [partidaId, setPartidaId] = useState<EspecialidadId>("hormigon_pilares");
  const [metodo, setMetodo] = useState<"PARAMETRICO" | "DESPIECE">("PARAMETRICO");

  // New Row state (Fila Maestra)
  const [refBorrador, setRefBorrador] = useState<Partial<ReferenciaPlanimetrica>>({});
  const [specBorrador, setSpecBorrador] = useState<Partial<EspecificacionHormigon>>({
    tipo: "HORMIGON",
    gradoResistencia: "G30",
    docilidad: "S3",
    tamanoMaximoAridoMm: 20
  });
  const [camposBorrador, setCamposBorrador] = useState<Record<string, number | string>>({});

  const total: TotalCubicacion = useMemo(() => calcularTotalCubicacion(lineas), [lineas]);

  const handlePartidaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const esp = e.target.value as EspecialidadId;
    setPartidaId(esp);
    setCamposBorrador({});
  };

  const agregarLinea = () => {
    if (!refBorrador.documentoId || !refBorrador.revisionId || !refBorrador.tagElemento) {
      toast.error("Plano, Revisión y Tag son obligatorios.");
      return;
    }

    const referencia: ReferenciaPlanimetrica = {
      documentoId: refBorrador.documentoId,
      revisionId: refBorrador.revisionId,
      ubicacionId: refBorrador.ubicacionId,
      nivelId: refBorrador.nivelId,
      ejeDesde: refBorrador.ejeDesde,
      tagElemento: refBorrador.tagElemento,
      codigoDocumentoSnapshot: refBorrador.documentoId,
      revisionSnapshot: refBorrador.revisionId,
      ubicacionSnapshot: refBorrador.ubicacionId || "S/N",
      ejesSnapshot: refBorrador.ejeDesde || "S/N",
    };

    const isHormigon = partidaId.includes("hormigon");
    const spec = isHormigon ? (specBorrador as EspecificacionHormigon) : undefined;

    try {
      const newLinea = calcularLineaEspecializada(
        crypto.randomUUID(),
        proyectoId,
        "Borrador",
        especialidadGral,
        partidaId,
        referencia,
        camposBorrador,
        spec
      );

      const lineaFinal: LineaCubicacion = {
        ...newLinea,
        estado: "BORRADOR",
        calculistaId: sesion?.uid || "unknown",
        cantidadElementos: 1,
        descuentos: [],
        intersecciones: []
      };

      setLineas((prev) => [...prev, lineaFinal]);
      toast.success("Línea añadida con éxito");
      
      // Limpiar geometría para la siguiente línea pero mantener ref documental
      setCamposBorrador({});
    } catch (err: any) {
      toast.error("Error al calcular línea: " + err.message);
    }
  };

  const eliminarLinea = (id: string) => {
    setLineas(prev => prev.filter(l => l.id !== id));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await guardarCubicacion({ organizationId: "default", proyectoId, nombre: nombrePresupuesto, lineas, total } as any);
      toast.success("ERP actualizado correctamente");
    } catch (err) {
      toast.error("Error guardando en la base de datos");
    } finally {
      setIsSaving(false);
    }
  };

  const isHormigon = partidaId.includes("hormigon");

  return (
    <div className="flex flex-col h-screen w-full bg-[#f3f2f1] overflow-hidden text-sm">
      {/* 1. RIBBON TABS */}
      <div className="bg-[#107c41] text-white flex items-center px-2 py-1 shrink-0">
        <div className="flex items-center gap-2 mr-6">
          <Database size={16} />
          <span className="font-semibold text-xs tracking-wide">Cubicación ERP</span>
        </div>
        <div className="flex gap-1">
          {["Inicio", "Insertar", "Datos", "Revisar", "Vista"].map(tab => (
            <button 
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 text-xs transition-colors rounded-sm ${activeTab === tab ? 'bg-[#f3f2f1] text-[#107c41] font-semibold' : 'hover:bg-[#185c37]'}`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-4">
          <input 
            type="text" 
            value={nombrePresupuesto}
            onChange={e => setNombrePresupuesto(e.target.value)}
            className="bg-[#0b5c30] text-white border-none rounded px-2 py-0.5 text-xs w-48 focus:outline-none placeholder:text-green-300"
          />
          <button className="text-white hover:bg-[#185c37] p-1 rounded"><Settings size={14} /></button>
        </div>
      </div>

      {/* 2. RIBBON TOOLBAR (INICIO) */}
      {activeTab === "Inicio" && (
        <div className="bg-[#f3f2f1] border-b border-[#c8c6c4] flex items-stretch px-2 py-2 gap-4 shrink-0 shadow-sm h-[80px]">
          
          {/* Group 1: Partida */}
          <div className="flex flex-col border-r border-[#c8c6c4] pr-4 gap-1">
            <span className="text-[10px] text-[#605e5c] font-semibold mb-1 uppercase tracking-wider">Especialidad & Partida</span>
            <div className="flex gap-2">
              <select className="border border-[#c8c6c4] bg-white rounded px-2 py-1 text-xs w-36 shadow-sm" value={especialidadGral} onChange={e => setEspecialidadGral(e.target.value)}>
                <option>Hormigón Armado</option>
                <option>Movimientos Tierra</option>
                <option>Albañilería</option>
              </select>
              <select className="border border-[#c8c6c4] bg-white rounded px-2 py-1 text-xs font-semibold w-48 shadow-sm text-[#107c41]" value={partidaId} onChange={handlePartidaChange}>
                {Object.keys(PLANTILLAS).map((key) => (
                  <option key={key} value={key}>{PLANTILLAS[key as EspecialidadId].nombre}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Group 2: Spec Técnica (Conditional) */}
          <div className="flex flex-col border-r border-[#c8c6c4] pr-4 gap-1">
            <span className="text-[10px] text-[#605e5c] font-semibold mb-1 uppercase tracking-wider">EETT. (Especificaciones)</span>
            {isHormigon ? (
              <div className="flex gap-2">
                <select className="border border-[#c8c6c4] bg-white rounded px-2 py-1 text-xs shadow-sm w-20 font-mono" value={specBorrador.gradoResistencia} onChange={e => setSpecBorrador({...specBorrador, gradoResistencia: e.target.value as any})}>
                  <option value="G20">G20</option>
                  <option value="G25">G25</option>
                  <option value="G30">G30</option>
                  <option value="G35">G35</option>
                </select>
                <select className="border border-[#c8c6c4] bg-white rounded px-2 py-1 text-xs shadow-sm w-20 font-mono" value={specBorrador.docilidad} onChange={e => setSpecBorrador({...specBorrador, docilidad: e.target.value as any})}>
                  <option value="S2">S2</option>
                  <option value="S3">S3</option>
                  <option value="S4">S4</option>
                </select>
                <select className="border border-[#c8c6c4] bg-white rounded px-2 py-1 text-xs shadow-sm w-20 font-mono" value={specBorrador.tamanoMaximoAridoMm} onChange={e => setSpecBorrador({...specBorrador, tamanoMaximoAridoMm: Number(e.target.value)})}>
                  <option value="20">20mm</option>
                  <option value="40">40mm</option>
                </select>
              </div>
            ) : (
              <div className="text-xs text-zinc-400 italic py-1">No aplica</div>
            )}
          </div>

          {/* Group 3: Acciones */}
          <div className="flex gap-1 items-center">
            <button onClick={handleSave} disabled={isSaving || lineas.length === 0} className="flex flex-col items-center justify-center gap-1 hover:bg-[#e1dfdd] p-2 rounded disabled:opacity-50 min-w-[60px]">
              <Save size={20} className="text-[#107c41]" />
              <span className="text-[10px]">Guardar</span>
            </button>
            <button className="flex flex-col items-center justify-center gap-1 hover:bg-[#e1dfdd] p-2 rounded min-w-[60px]">
              <RefreshCw size={20} className="text-[#0078d4]" />
              <span className="text-[10px]">Actualizar</span>
            </button>
            <div className="w-[1px] h-10 bg-[#c8c6c4] mx-2"></div>
            <button className="flex flex-col items-center justify-center gap-1 hover:bg-[#e1dfdd] p-2 rounded min-w-[60px]">
              <Filter size={20} className="text-[#605e5c]" />
              <span className="text-[10px]">Filtros</span>
            </button>
            <button className="flex flex-col items-center justify-center gap-1 hover:bg-[#e1dfdd] p-2 rounded min-w-[60px]">
              <Calculator size={20} className="text-[#605e5c]" />
              <span className="text-[10px]">Fórmulas</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. FORMULA BAR */}
      <div className="flex items-center gap-2 px-2 py-1 bg-white border-b border-[#c8c6c4] shrink-0 shadow-sm h-[28px]">
        <div className="w-8 flex items-center justify-center font-serif italic text-zinc-400 font-bold border-r border-[#c8c6c4] shrink-0">
          fx
        </div>
        <div className="flex-1 font-mono text-xs text-zinc-700 truncate px-2">
          {lineaSeleccionada ? lineaSeleccionada.formulaSnapshot : "Seleccione una fila para ver su fórmula de cálculo..."}
        </div>
      </div>

      {/* 4. MAIN GRID AREA (The Spreadsheet) */}
      <div className="flex-1 overflow-hidden flex flex-col bg-white">
        <CubicacionGrid 
          lineas={lineas} 
          onLineaSelected={setLineaSeleccionada}
          onDeleteLinea={eliminarLinea}
          // The "Top Row" injection logic
          refBorrador={refBorrador}
          setRefBorrador={setRefBorrador}
          camposBorrador={camposBorrador}
          setCamposBorrador={setCamposBorrador}
          plantillaActiva={PLANTILLAS[partidaId]}
          onAddRow={agregarLinea}
        />
      </div>

      {/* 5. STATUS BAR */}
      <div className="bg-[#f3f2f1] border-t border-[#c8c6c4] flex items-center px-3 py-1 text-[11px] text-[#605e5c] shrink-0 justify-between h-[24px]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-green-500"></div> Listo</span>
          <span>Registros: {lineas.length}</span>
        </div>
        <div className="flex items-center gap-4 font-mono font-bold">
          <span>{total.unidad}: {total.subtotalNeto.toLocaleString("es-CL")}</span>
          <span className="text-xs">{(total.mermaPromedio * 100).toFixed(0)}% Merma</span>
          <span className="text-[#107c41]">Total C/M: {total.totalConMerma.toLocaleString("es-CL")}</span>
        </div>
      </div>
    </div>
  );
}
