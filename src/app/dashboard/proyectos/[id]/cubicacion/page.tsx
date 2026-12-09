"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { Database } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  calcularTotalCubicacion,
  type EspecialidadId,
  type TotalCubicacion,
} from "@/lib/engines/cubicacionEngine";
import type {
  LineaCubicacion,
  EspecificacionHormigon,
} from "@/types/cubicacion";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { guardarCubicacion } from "@/lib/repositories/cubicacionRepo";
import { CivilCalculator } from "@/components/cubicacion/CivilCalculator";
import {
  BarraEstadoCubicacion,
  BarraFormulaCubicacion,
} from "./components/BarraEstadoCubicacion";
import {
  RibbonCubicacion,
  type CubicacionTab,
} from "./components/RibbonCubicacion";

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
      <div className="flex flex-1 items-center justify-center text-xs text-[var(--text-muted)]">
        Cargando planilla de cubicación…
      </div>
    ),
  },
);

export default function CubicacionExcelPage() {
  const params = useParams();
  const proyectoId = params.id as string;
  const { sesion } = useAuth();

  const [lineas, setLineas] = useState<LineaCubicacion[]>([]);
  const [rawData, setRawData] = useState<Record<string, unknown>[]>([]);
  const [nombrePresupuesto, setNombrePresupuesto] = useState("Estudio_01_Base");
  const [isSaving, setIsSaving] = useState(false);
  const [lineaSeleccionada, setLineaSeleccionada] =
    useState<LineaCubicacion | null>(null);

  const [activeTab, setActiveTab] = useState<CubicacionTab>("Inicio");
  const [especialidadGral, setEspecialidadGral] = useState("Hormigón Armado");
  const [partidaId, setPartidaId] =
    useState<EspecialidadId>("hormigon_pilares");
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

  const handleDataChange = (newData: Record<string, unknown>[]) => {
    setRawData(newData);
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
    // El motor de cálculo emite "m²", "m³" y "ml"; el modelo de cubicación usa
    // "m2", "m3" y "m". Se traduce sin asumir una unidad que no corresponde.
    const MAPA_UNIDADES: Record<string, "m" | "m2" | "m3" | "kg" | "un" | "gl"> = {
      m: "m", ml: "m", m2: "m2", "m²": "m2", m3: "m3", "m³": "m3",
      kg: "kg", un: "un", gl: "gl",
    };
    const unidadNormalizada = MAPA_UNIDADES[resultado.unidad.trim().toLowerCase()] ?? "un";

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
  const registros =
    rawData.length > 0
      ? rawData.filter((row) => Boolean(row.plano || row.tag)).length
      : lineas.length;
  const formulaSeleccionada = lineaSeleccionada?.formulaSnapshot ?? "";

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] w-full flex-col bg-[var(--bg-base)] text-sm">
      <div className="px-4 pt-4 @xl:px-6">
        <EncabezadoPagina
          seccion="Estudio y Presupuesto"
          icono={Database}
          titulo="Cubicación de Obra"
          descripcion="Planilla paramétrica de cubicación NCh 353 con asistente de cálculo."
          className="mb-3 pb-3"
        />
      </div>

      <div className="flex min-h-[520px] flex-1 flex-col overflow-hidden">
        <RibbonCubicacion
          activeTab={activeTab}
          onTabChange={setActiveTab}
          nombrePresupuesto={nombrePresupuesto}
          onNombrePresupuestoChange={setNombrePresupuesto}
          especialidadGral={especialidadGral}
          onEspecialidadChange={setEspecialidadGral}
          partidaId={partidaId}
          onPartidaChange={setPartidaId}
          specBorrador={specBorrador}
          onSpecChange={(patch) =>
            setSpecBorrador((prev) => ({ ...prev, ...patch }))
          }
          isHormigon={isHormigon}
          isSaving={isSaving}
          canSave={rawData.length > 0}
          onSave={handleSave}
        />

        <BarraFormulaCubicacion formulaSeleccionada={formulaSeleccionada} />

        {/* En pantallas angostas la calculadora va arriba de la planilla; desde @3xl, al costado. */}
        <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-surface)] @3xl:flex-row">
          {activeTab === "Calculadora NCh 353" && (
            <div className="z-10 flex max-h-[50dvh] w-full shrink-0 flex-col overflow-y-auto border-b border-[var(--border-default)] @3xl:h-full @3xl:max-h-none @3xl:w-[400px] @3xl:border-b-0 @3xl:border-r">
              <CivilCalculator
                onInsert={(res, inputs) =>
                  handleInsertFromCalculator(res, inputs)
                }
              />
            </div>
          )}

          <div className="relative z-0 flex flex-1 flex-col overflow-hidden">
            <CubicacionGrid
              lineas={lineas}
              onLineaSelected={setLineaSeleccionada}
              onDataChange={handleDataChange}
            />
          </div>
        </div>

        <BarraEstadoCubicacion registros={registros} total={total} />
      </div>
    </div>
  );
}
