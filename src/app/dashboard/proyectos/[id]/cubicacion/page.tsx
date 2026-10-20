"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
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
  EspecificacionHormigon,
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
  Filter,
  Calculator,
  ChevronDown,
} from "lucide-react";
/**
 * `CubicacionGrid` se carga dinámicamente a propósito.
 *
 * Importado de forma estática arrastraba Handsontable + HyperFormula
 * (~2,2 MB) al grafo estático de la ruta, y con él el First Load JS subía a
 * ~4 MB. Medido: `.next/static` pesaba 16,21 MB en total y esta ruta era la
 * peor de todas con 3.971,6 KB.
 *
 * En una faena con 4G eso es medio minuto de pantalla en blanco antes de ver
 * algo. Los dosahara de exportación (exceljs, jspdf, dhtmlx-gantt) ya-usaban
 * `await import()`; este era el que quedaba.
 *
 * El placeholder mantiene el layout para que la pantalla no salte cuando entra
 * la rejilla.
 */
const CubicacionGrid = dynamic(
  () =>
    import("@/components/cubicacion/CubicacionGrid").then(
      (m) => m.CubicacionGrid,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 flex items-center justify-center text-[var(--text-muted)] text-xs">
        Cargando planilla de cubicación…
      </div>
    ),
  },
);
import { guardarCubicacion } from "@/lib/repositories/cubicacionRepo";
import { CivilCalculator } from "@/components/cubicacion/CivilCalculator";

export default function CubicacionExcelPage() {
  const params = useParams();
  const proyectoId = params.id as string;
  const { sesion } = useAuth();

  const [lineas, setLineas] = useState<LineaCubicacion[]>([]);
  const [rawData, setRawData] = useState<Record<string, unknown>[]>([]); // Data cruda de Handsontable
  const [nombrePresupuesto, setNombrePresupuesto] = useState("Estudio_01_Base");
  const [isSaving, setIsSaving] = useState(false);
  const [lineaSeleccionada, setLineaSeleccionada] =
    useState<LineaCubicacion | null>(null);

  // Ribbon state
  const [activeTab, setActiveTab] = useState("Inicio");
  const [especialidadGral, setEspecialidadGral] = useState("Hormigón Armado");
  const [partidaId, setPartidaId] =
    useState<EspecialidadId>("hormigon_pilares");
  const [metodo, setMetodo] = useState<"PARAMETRICO" | "DESPIECE">(
    "PARAMETRICO",
  );

  // Spec Técnica
  const [specBorrador, setSpecBorrador] = useState<
    Partial<EspecificacionHormigon>
  >({
    tipo: "HORMIGON",
    gradoResistencia: "G30",
    docilidad: "S3",
    tamanoMaximoAridoMm: 20,
  });

  const total: TotalCubicacion = useMemo(
    () => calcularTotalCubicacion(lineas),
    [lineas],
  );

  const handlePartidaChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const esp = e.target.value as EspecialidadId;
    setPartidaId(esp);
  };

  const handleDataChange = (newData: Record<string, unknown>[]) => {
    setRawData(newData);
    // Podríamos recalcular el 'total' basado en newData aquí
  };

  const handleInsertFromCalculator = (
    resultado: {
      neto: number;
      bruto: number;
      unidad: string;
      mermaPct?: number;
      extras?: unknown[];
      pasos?: string[];
    },
    inputs: Record<string, unknown>,
  ) => {
    const unidadNormalizada = (
      ["m", "m2", "m3", "kg", "un", "gl"].includes(resultado.unidad)
        ? resultado.unidad
        : "m3"
    ) as "m" | "m2" | "m3" | "kg" | "un" | "gl";

    const newLinea: LineaCubicacion = {
      id: `calc-${Date.now()}`,
      organizationId: sesion?.organizationId || "org",
      proyectoId,
      capituloId: "ESTRUCTURAS",
      especialidadId: especialidadGral,
      partidaId,
      reglaCubicacionId: "NCh353-PARAMETRICA",
      versionRegla: "NCh353:2018",
      metodoIngreso: "PARAMETRICO",
      cantidadElementos: 1,
      referencia: {
        documentoId: "DOC-CALC",
        revisionId: "REV-0",
        codigoDocumentoSnapshot: "CALC-PARAM",
        revisionSnapshot: "0",
        tagElemento:
          typeof inputs.tag === "string"
            ? inputs.tag
            : typeof inputs.tipo === "string"
              ? inputs.tipo
              : "ELEMENTO",
        ubicacionSnapshot: "Auto",
        ejesSnapshot: "A-B / 1-2",
      },
      camposGeometria: inputs as Record<string, number | string | boolean>,
      descuentos: [],
      intersecciones: [],
      formulaSnapshot:
        resultado.pasos?.[0] || `${resultado.neto} ${resultado.unidad}`,
      variablesFormulaSnapshot: inputs as Record<string, number | string>,
      resultadoNeto: {
        cantidadNeta: resultado.neto,
        unidadNormativa: unidadNormalizada,
        precision: 2,
        mermaCompraPct: resultado.mermaPct || 0,
        cantidadCompra: resultado.bruto || resultado.neto,
      },
      estado: "EN_REVISION",
      calculistaId: sesion?.uid || "user",
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
      version: 1,
    };

    setLineas((prev) => [newLinea, ...prev]);
    toast.success("Partida agregada desde Asistente NCh 353");
  };

  const handleSave = async () => {
    if (!sesion?.organizationId) {
      toast.error(
        "No se pudo identificar tu organización. Vuelve a iniciar sesión.",
      );
      return;
    }
    setIsSaving(true);
    try {
      await guardarCubicacion({
        organizationId: sesion.organizationId,
        proyectoId,
        nombre: nombrePresupuesto,
        total,
      });
      toast.success("Cubicación guardada.");
    } catch (err) {
      console.error("Error guardando cubicación", err);
      toast.error("No se pudo guardar la cubicación. Inténtalo nuevamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const isHormigon = partidaId.includes("hormigon");

  return (
    <div className="flex flex-col h-[calc(100dvh-8rem)] min-h-[520px] w-full bg-[var(--bg-base)] overflow-hidden text-sm">
      {/* 1. RIBBON TABS */}
      <div className="bg-[var(--status-success)] text-[var(--bg-surface)] flex flex-wrap items-center gap-y-1 px-2 py-1 shrink-0">
        <div className="flex items-center gap-2 mr-6 shrink-0">
          <Database size={16} />
          <span className="font-semibold text-xs tracking-wide">
            Cubicación ERP
          </span>
        </div>
        <div className="flex gap-1 min-w-0 overflow-x-auto">
          {[
            "Inicio",
            "Calculadora NCh 353",
            "Insertar",
            "Datos",
            "Revisar",
            "Vista",
          ].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 text-xs shrink-0 whitespace-nowrap transition-colors rounded-sm ${activeTab === tab ? "bg-[var(--bg-base)] text-[var(--status-success)] font-semibold" : "hover:bg-[var(--status-success)]"}`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-4 min-w-0">
          <input
            type="text"
            value={nombrePresupuesto}
            onChange={(e) => setNombrePresupuesto(e.target.value)}
            className="bg-[var(--status-success)] text-[var(--bg-surface)] border-none rounded px-2 py-0.5 text-xs w-48 max-w-full min-w-0 focus:outline-none placeholder:text-[var(--status-success)]"
          />
        </div>
      </div>

      {/* 2. RIBBON TOOLBAR (INICIO) */}
      {activeTab === "Inicio" && (
        <div className="bg-[var(--bg-base)] border-b border-[var(--border-default)] flex items-stretch px-2 py-2 gap-4 shrink-0 shadow-sm h-[80px] overflow-x-auto overflow-y-hidden [&>div]:shrink-0">
          {/* Group 1: Partida */}
          <div className="flex flex-col border-r border-[var(--border-default)] pr-4 gap-1">
            <span className="text-[10px] text-[var(--text-muted)] font-semibold mb-1 uppercase tracking-wider">
              Especialidad & Partida
            </span>
            <div className="flex gap-2">
              <select
                className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded px-2 py-1 text-xs w-36 shadow-sm"
                value={especialidadGral}
                onChange={(e) => setEspecialidadGral(e.target.value)}
              >
                <option>Hormigón Armado</option>
                <option>Movimientos Tierra</option>
                <option>Albañilería</option>
              </select>
              <select
                className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded px-2 py-1 text-xs font-semibold w-48 shadow-sm text-[var(--status-success)]"
                value={partidaId}
                onChange={handlePartidaChange}
              >
                {Object.keys(PLANTILLAS).map((key) => (
                  <option key={key} value={key}>
                    {PLANTILLAS[key as EspecialidadId].nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Group 2: Spec Técnica (Conditional) */}
          <div className="flex flex-col border-r border-[var(--border-default)] pr-4 gap-1">
            <span className="text-[10px] text-[var(--text-muted)] font-semibold mb-1 uppercase tracking-wider">
              EETT. (Especificaciones)
            </span>
            {isHormigon ? (
              <div className="flex gap-2">
                <select
                  className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded px-2 py-1 text-xs shadow-sm w-20 font-mono"
                  value={specBorrador.gradoResistencia}
                  onChange={(e) =>
                    setSpecBorrador({
                      ...specBorrador,
                      gradoResistencia: e.target.value as any,
                    })
                  }
                >
                  <option value="G20">G20</option>
                  <option value="G25">G25</option>
                  <option value="G30">G30</option>
                  <option value="G35">G35</option>
                </select>
                <select
                  className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded px-2 py-1 text-xs shadow-sm w-20 font-mono"
                  value={specBorrador.docilidad}
                  onChange={(e) =>
                    setSpecBorrador({
                      ...specBorrador,
                      docilidad: e.target.value as any,
                    })
                  }
                >
                  <option value="S2">S2</option>
                  <option value="S3">S3</option>
                  <option value="S4">S4</option>
                </select>
                <select
                  className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded px-2 py-1 text-xs shadow-sm w-20 font-mono"
                  value={specBorrador.tamanoMaximoAridoMm}
                  onChange={(e) =>
                    setSpecBorrador({
                      ...specBorrador,
                      tamanoMaximoAridoMm: Number(e.target.value),
                    })
                  }
                >
                  <option value="20">20mm</option>
                  <option value="40">40mm</option>
                </select>
              </div>
            ) : (
              <div className="text-xs text-[var(--text-muted)] italic py-1">
                No aplica
              </div>
            )}
          </div>

          {/* Group 3: Acciones */}
          <div className="flex gap-1 items-center">
            <button
              onClick={handleSave}
              disabled={isSaving || rawData.length === 0}
              className="flex flex-col items-center justify-center gap-1 hover:bg-[var(--border-subtle)] p-2 rounded disabled:opacity-50 min-w-[60px]"
            >
              <Save size={20} className="text-[var(--status-success)]" />
              <span className="text-[10px]">Guardar</span>
            </button>
            <button
              disabled
              title="Próximamente"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded min-w-[60px] opacity-50 cursor-not-allowed"
            >
              <RefreshCw size={20} className="text-[var(--status-info)]" />
              <span className="text-[10px]">Actualizar</span>
            </button>
            <div className="w-[1px] h-10 bg-[var(--border-default)] mx-2"></div>
            <button
              disabled
              title="Próximamente"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded min-w-[60px] opacity-50 cursor-not-allowed"
            >
              <Filter size={20} className="text-[var(--text-muted)]" />
              <span className="text-[10px]">Filtros</span>
            </button>
            <button
              disabled
              title="Próximamente"
              className="flex flex-col items-center justify-center gap-1 p-2 rounded min-w-[60px] opacity-50 cursor-not-allowed"
            >
              <Calculator size={20} className="text-[var(--text-muted)]" />
              <span className="text-[10px]">Fórmulas</span>
            </button>
          </div>
        </div>
      )}

      {/* 3. FORMULA BAR */}
      <div className="flex items-center gap-2 px-2 py-1 bg-[var(--bg-surface)] border-b border-[var(--border-default)] shrink-0 shadow-sm h-[28px]">
        <div className="w-8 flex items-center justify-center font-serif italic text-[var(--text-muted)] font-bold border-r border-[var(--border-default)] shrink-0">
          fx
        </div>
        <div className="flex-1 font-mono text-xs text-[var(--text-secondary)] truncate px-2">
          {lineaSeleccionada
            ? lineaSeleccionada.formulaSnapshot
            : "Seleccione una fila para ver su fórmula de cálculo..."}
        </div>
      </div>

      {/* 4. MAIN GRID AREA (The Spreadsheet) */}
      {/* En pantallas angostas la calculadora va arriba de la planilla; desde @3xl, al costado. */}
      <div className="flex-1 overflow-hidden flex flex-col @3xl:flex-row bg-[var(--bg-surface)]">
        {/* Asistente Paramétrico Sidebar (if activeTab is 'Calculadora NCh 353') */}
        {activeTab === "Calculadora NCh 353" && (
          <div className="w-full max-h-[50dvh] overflow-y-auto border-b @3xl:w-[400px] @3xl:max-h-none @3xl:h-full @3xl:border-b-0 @3xl:border-r border-[var(--border-default)] shrink-0 flex flex-col z-10">
            <CivilCalculator
              onInsert={(res, inputs) =>
                handleInsertFromCalculator(res, inputs)
              }
            />
          </div>
        )}

        <div className="flex-1 overflow-hidden flex flex-col relative z-0">
          <CubicacionGrid
            lineas={lineas}
            onLineaSelected={setLineaSeleccionada}
            onDeleteLinea={() => {}}
            refBorrador={{}}
            setRefBorrador={() => {}}
            camposBorrador={{}}
            setCamposBorrador={() => {}}
            plantillaActiva={PLANTILLAS[partidaId]}
            onAddRow={() => {}}
            onDataChange={handleDataChange}
          />
        </div>
      </div>

      {/* 5. STATUS BAR */}
      <div className="bg-[var(--bg-base)] border-t border-[var(--border-default)] flex items-center gap-4 px-3 py-1 text-[11px] text-[var(--text-muted)] shrink-0 justify-between h-[24px] overflow-x-auto overflow-y-hidden whitespace-nowrap [&>div]:shrink-0">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full bg-[var(--status-success)]"></div>{" "}
            Listo
          </span>
          <span>
            Registros:{" "}
            {rawData.length > 0
              ? (rawData as Record<string, unknown>[]).filter((r) =>
                  Boolean(r.plano || r.tag),
                ).length
              : lineas.length}
          </span>
        </div>
        <div className="flex items-center gap-4 font-mono font-bold">
          <span>
            {total.unidad}: {total.subtotalNeto.toLocaleString("es-CL")}
          </span>
          <span className="text-xs">
            {(total.mermaPromedio * 100).toFixed(0)}% Merma
          </span>
          <span className="text-[var(--status-success)]">
            Total C/M: {total.totalConMerma.toLocaleString("es-CL")}
          </span>
        </div>
      </div>
    </div>
  );
}
