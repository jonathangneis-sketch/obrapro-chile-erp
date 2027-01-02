"use client";

import { AvisoPlanillaCelular } from "@/components/ui/AvisoPlanillaCelular";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { Database } from "lucide-react";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  calcularTotalCubicacion,
  type EspecialidadId,
  type TotalCubicacion,
} from "@/lib/engines/cubicacionEngine";
import type { EspecificacionHormigon, LineaCubicacion } from "@/types/cubicacion";
import {
  calcularFila,
  filaDesdeLinea,
  filaTieneDatos,
  filaVacia,
  lineaDesdeFila,
  nuevoIdFila,
  parsearNumero,
  UNIDADES_PLANILLA,
  type FilaPlanilla,
  type UnidadPlanilla,
} from "@/lib/domain/cubicacion/planilla";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  guardarCubicacion,
  obtenerCubicacionesProyecto,
} from "@/lib/repositories/cubicacionRepo";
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
      <div className="flex flex-1 items-center justify-center text-caption text-[var(--text-muted)]">
        Cargando planilla de cubicación…
      </div>
    ),
  },
);

export default function CubicacionExcelPage() {
  const params = useParams();
  const proyectoId = params.id as string;
  const { sesion } = useAuth();

  const FILAS_VACIAS_INICIALES = 20;
  const crearFilasVacias = useCallback(
    (partida: string) => Array.from({ length: FILAS_VACIAS_INICIALES }, () => filaVacia(partida)),
    [],
  );

  // La planilla es la única fuente: el total y lo que se guarda salen de `filas`.
  const [datosGrid, setDatosGrid] = useState<FilaPlanilla[]>(() => crearFilasVacias(""));
  const [filas, setFilas] = useState<FilaPlanilla[]>(datosGrid);
  const [cubicacionId, setCubicacionId] = useState<string | undefined>(undefined);
  const [nombrePresupuesto, setNombrePresupuesto] = useState("Estudio_01_Base");
  const [isSaving, setIsSaving] = useState(false);
  const [cargandoGuardada, setCargandoGuardada] = useState(true);
  const [filaSeleccionada, setFilaSeleccionada] = useState<number | null>(null);
  const hayEdicionRef = useRef(false);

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

  const { lineasPlanilla, filasConError } = useMemo(() => {
    const ahora = new Date().toISOString();
    const ctx = {
      organizationId: sesion?.organizationId || "",
      proyectoId,
      calculistaId: sesion?.uid || "user",
      partidaPorDefecto: partidaId,
      ahora,
    };
    const lineas: LineaCubicacion[] = [];
    const vistos = new Set<string>();
    let errores = 0;
    for (const fila of filas) {
      if (!filaTieneDatos(fila)) continue;
      const l = lineaDesdeFila(fila, ctx);
      if (!l) {
        errores += 1;
        continue;
      }
      // Dos filas nunca comparten id (p. ej. una fila copiada con su id).
      if (vistos.has(l.id)) l.id = nuevoIdFila();
      vistos.add(l.id);
      lineas.push(l);
    }
    return { lineasPlanilla: lineas, filasConError: errores };
  }, [filas, partidaId, proyectoId, sesion?.organizationId, sesion?.uid]);

  const total: TotalCubicacion = useMemo(
    () => calcularTotalCubicacion(lineasPlanilla),
    [lineasPlanilla],
  );

  // Reabre la última cubicación guardada del proyecto (antes la pantalla
  // siempre arrancaba vacía y cada «Guardar» creaba otro documento).
  useEffect(() => {
    let vigente = true;
    obtenerCubicacionesProyecto(proyectoId)
      .then((lista) => {
        if (!vigente || hayEdicionRef.current || lista.length === 0) return;
        const g = lista[0] as { id?: string; nombre?: string; lineas?: Parameters<typeof filaDesdeLinea>[0][] };
        const cargadas = (g.lineas ?? []).filter((l) => !l.eliminadoEn).map(filaDesdeLinea);
        if (cargadas.length === 0) return;
        const todas = [...cargadas, ...crearFilasVacias("")];
        setDatosGrid(todas);
        setFilas(todas);
        setCubicacionId(g.id);
        if (g.nombre) setNombrePresupuesto(g.nombre);
      })
      .catch((err) => {
        // Sin aviso, la planilla vacía parecía "no hay nada guardado" y al
        // guardar se creaba otra cubicación.
        console.error("No se pudo cargar la cubicación guardada", err);
        if (vigente) toast.error("No se pudo cargar la cubicación guardada. Recarga la página antes de guardar.");
      })
      .finally(() => {
        if (vigente) setCargandoGuardada(false);
      });
    return () => {
      vigente = false;
    };
  }, [proyectoId, crearFilasVacias]);

  const handleCambioPlanilla = useCallback((nuevas: FilaPlanilla[]) => {
    hayEdicionRef.current = true;
    setFilas(nuevas);
  }, []);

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
    const MAPA_UNIDADES: Record<string, UnidadPlanilla> = {
      m: "m", ml: "m", m2: "m2", "m²": "m2", m3: "m3", "m³": "m3",
      kg: "kg", un: "un", gl: "gl",
    };
    const unidad = MAPA_UNIDADES[resultado.unidad.trim().toLowerCase()] ?? "un";
    if (!UNIDADES_PLANILLA.includes(unidad)) return;

    const numero = (v: unknown) => {
      const n = parsearNumero(v);
      return n !== null && !Number.isNaN(n) ? n : null;
    };
    const extras = Object.fromEntries(
      Object.entries(inputs).filter(
        ([k, v]) =>
          !["largo", "ancho", "alto"].includes(k) &&
          (typeof v === "number" || typeof v === "string" || typeof v === "boolean"),
      ),
    ) as Record<string, number | string | boolean>;

    const nueva: FilaPlanilla = {
      ...filaVacia(partidaId),
      id: nuevoIdFila(),
      plano: "CALC-PARAM",
      revision: "0",
      ejes: "A-B / 1-2",
      tag:
        typeof inputs.tag === "string"
          ? inputs.tag
          : typeof inputs.tipo === "string"
            ? inputs.tipo
            : "ELEMENTO",
      cantidad: 1,
      largo: numero(inputs.largo),
      ancho: numero(inputs.ancho),
      alto: numero(inputs.alto) ?? numero(inputs.profundidad),
      unidad,
      netoFijo: resultado.neto,
      unidadFija: unidad,
      brutoFijo: resultado.bruto || resultado.neto,
      mermaPct: resultado.mermaPct || 0,
      estado: "EN_REVISION",
      camposCalculadora: extras,
    };

    // La fila nueva va arriba; lo que ya estaba escrito en la planilla se conserva.
    const conDatos = filas.filter(filaTieneDatos);
    const todas = [nueva, ...conDatos, ...crearFilasVacias(partidaId)];
    hayEdicionRef.current = true;
    setDatosGrid(todas);
    setFilas(todas);
    toast.success("Partida agregada desde Asistente NCh 353");
  };

  const handleSave = async () => {
    if (!sesion?.organizationId) {
      toast.error(
        "No se pudo identificar tu organización. Vuelve a iniciar sesión.",
      );
      return;
    }
    if (lineasPlanilla.length === 0) {
      toast.error("No hay partidas para guardar. Escribe al menos una fila con sus medidas.");
      return;
    }
    if (filasConError > 0) {
      toast.error(
        `Hay ${filasConError} fila(s) con error. Corrígelas o bórralas antes de guardar; no se guarda una cubicación incompleta.`,
      );
      return;
    }
    setIsSaving(true);
    try {
      const id = await guardarCubicacion({
        organizationId: sesion.organizationId,
        proyectoId,
        cubicacionId,
        nombre: nombrePresupuesto,
        total,
      });
      setCubicacionId(id);
      toast.success(
        `Cubicación guardada: ${lineasPlanilla.length} partida(s).`,
      );
    } catch (err) {
      console.error("Error guardando cubicación", err);
      toast.error("No se pudo guardar la cubicación. Inténtalo nuevamente.");
    } finally {
      setIsSaving(false);
    }
  };

  const isHormigon = partidaId.includes("hormigon");
  const registros = lineasPlanilla.length;
  const formulaSeleccionada =
    filaSeleccionada !== null && filas[filaSeleccionada]
      ? (calcularFila(filas[filaSeleccionada])?.formula ?? "")
      : "";

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] w-full flex-col bg-[var(--bg-base)] text-cuerpo">
      <div className="px-4 pt-4 @xl:px-6">
        <EncabezadoPagina
          seccion="Estudio y Presupuesto"
          icono={Database}
          titulo="Cubicación de Obra"
          descripcion="Planilla paramétrica de cubicación NCh 353 con asistente de cálculo."
          className="mb-4 pb-4"
        />
        <AvisoPlanillaCelular que="La planilla de cubicación" />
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
          canSave={lineasPlanilla.length > 0 && filasConError === 0 && !cargandoGuardada}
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
              datos={datosGrid}
              onCambio={handleCambioPlanilla}
              onFilaSeleccionada={setFilaSeleccionada}
            />
          </div>
        </div>

        <BarraEstadoCubicacion registros={registros} total={total} />
      </div>
    </div>
  );
}
