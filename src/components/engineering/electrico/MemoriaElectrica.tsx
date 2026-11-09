"use client";
import type { DesignacionTableros } from "@/lib/electrico/cuadroAnexo184";
import { formatFechaConOpciones } from "@/lib/formato";

/**
 * MemoriaElectrica â€” Herramienta real de cÃ¡lculo elÃ©ctrico (RIC SEC).
 *
 * Consume el hook `useElectricalState`, que persiste el estado por proyecto
 * (useEstadoHerramienta) y corre el motor real `ElectricalEngine.auditTablero`
 * (electric.ts, testeado). No hay constantes normativas aquÃ­: toda la
 * normativa (secciones mÃ­nimas, regla de oro Idâ‰¤Inâ‰¤Iz, caÃ­da de tensiÃ³n
 * 3%/5%, factores de demanda RIC NÂ°03) vive en el motor.
 *
 * Antes la ruta /ingenieria/electrico era una maqueta estÃ¡tica con inputs sin
 * estado y una tabla de cargas hardcodeada. Este componente la reemplaza.
 */

import { toast } from "sonner";
import React from "react";
import { normalizarEstado } from "@/lib/electrico/estadoVerificacionRIC";
import {
  verificarProyectoRIC,
  type HallazgoRIC,
} from "@/lib/electrico/pliegos/verificador";
import JSZip from "jszip";
import { motion } from "framer-motion";
import {
  Zap,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Gauge,
  Download,
} from "lucide-react";
import {
  useElectricalState,
  CircuitType,
  ComplianceStatus,
  type CircuitCalculated,
} from "@/hooks/useElectricalState";
import { useProject } from "@/contexts/ProjectContext";
import type { EvaluacionLicenciaElectrica } from "@/lib/electrico/licenciaInstalador";
import {
  payloadMemoriaElectrica,
  type DatosProyectoIng,
} from "@/lib/ingenieria/datosProyecto";
import AvisoMotorObsoleto from "@/components/engineering/AvisoMotorObsoleto";
import { ElectricalMemoGenerator } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import { AlimentadorMemoGenerator } from "@/lib/services/pdf/generators/AlimentadorMemoGenerator";
import { GroundingMemoGenerator } from "@/lib/services/pdf/generators/GroundingMemoGenerator";
import { SecDeclaradorCompiler } from "@/lib/services/sec/SecDeclaradorCompiler";
import { importarBOMElectricoAPresupuesto } from "@/lib/services/presupuestoMaestroBridge";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { ElectricalEngine, AlimentadorInput } from "@/lib/engines/electric";
import { GroundingEngine, GroundingInput } from "@/lib/engines/grounding";
import SecImageUploader from "./SecImageUploader";
import {
  extrasMemoria,
  tipoEdificioDeProyecto,
} from "@/lib/electrico/memoriaExtras";
import { B2BPanel } from "@/components/b2b/B2BPanel";
const STATUS_COLOR: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "var(--status-success)",
  [ComplianceStatus.WARNING]: "var(--status-warning)",
  [ComplianceStatus.CRITICAL]: "var(--status-error)",
  [ComplianceStatus.INCOMPLETE]: "var(--text-muted)",
};

const STATUS_LABEL: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "Conforme",
  [ComplianceStatus.WARNING]: "Revisar",
  [ComplianceStatus.CRITICAL]: "No cumple",
  [ComplianceStatus.INCOMPLETE]: "Incompleto",
};

const fmt = (n: number, d = 0) =>
  Number.isFinite(n)
    ? n.toLocaleString("es-CL", {
        maximumFractionDigits: d,
        minimumFractionDigits: d,
      })
    : "â€”";

/**
 * NÃºmero declarado por el proyectista: texto vacÃ­o, no numÃ©rico o fuera de
 * rango = Â«sin declararÂ» (undefined). Nunca se sustituye por 0 ni por un valor
 * de ejemplo.
 */
function numeroEnRango(
  texto: string,
  min: number,
  max: number,
  exclusivoMin = false,
): number | undefined {
  const t = texto.trim().replace(",", ".");
  if (t === "") return undefined;
  const n = Number(t);
  if (!Number.isFinite(n)) return undefined;
  if (exclusivoMin ? n <= min : n < min) return undefined;
  if (n > max) return undefined;
  return n;
}

function KpiCard({
  label,
  value,
  unit,
  icon: Icon,
  accent,
}: {
  label: string;
  value: string;
  unit?: string;
  icon: React.ElementType;
  accent: string;
}) {
  return (
    <B2BPanel relleno="normal" className="min-w-0 flex flex-col gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center justify-center">
          <Icon size={16} className="text-[var(--primary)]" />
        </div>
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          {label}
        </span>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-1.5 mt-2 min-w-0">
        <span className="font-mono text-2xl font-bold text-[var(--text-primary)] break-all">
          {value}
        </span>
        {unit && (
          <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
            {unit}
          </span>
        )}
      </div>
    </B2BPanel>
  );
}

const CELL: React.CSSProperties = {
  padding: "8px 10px",
  fontSize: "13px",
  color: "var(--text-primary)",
  borderRight: "1px solid var(--border-subtle)",
};
const TH: React.CSSProperties = {
  padding: "10px",
  fontSize: "10px",
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  color: "var(--text-primary)", // tinta principal
  fontWeight: 900, // Black weight for brutalism
  whiteSpace: "nowrap",
  textAlign: "left",
  fontFamily: "monospace",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "transparent",
  border: "none",
  borderRadius: "0px",
  padding: "4px",
  fontSize: "12px",
  color: "var(--text-primary)",
  outline: "none",
  fontFamily: "monospace",
  fontWeight: "bold",
  transition: "all 0.2s",
};

type EstadoElectrico = ReturnType<typeof useElectricalState>;

/**
 * QuÃ© parte de la herramienta se muestra. `completo` es la vista histÃ³rica;
 * las demÃ¡s las usa el flujo guiado (`FlujoElectrico`), que reparte la misma
 * herramienta en pasos para no mostrar todo junto.
 */
export type VistaMemoriaElectrica =
  "completo" | "circuitos" | "auditoria" | "documentos";

export default function MemoriaElectrica({
  projectId,
}: {
  projectId?: string;
}) {
  const electrico = useElectricalState(projectId);
  return <MemoriaElectricaVista projectId={projectId} electrico={electrico} />;
}

export function MemoriaElectricaVista({
  projectId,
  evaluacionLicencia = null,
  electrico,
  vista = "completo",
  datosProyecto,
  bloqueoDocumentos = null,
  alimentadorLargoM = null,
  iccEmpalmeKA = null,
  condicionesAlimentador,
  tablerosAnexo184,
  tipoProyectoId = null,
}: {
  projectId?: string;
  /** Licencia del instalador evaluada en el flujo (DS 92); null = no aplica el aviso. */
  evaluacionLicencia?: EvaluacionLicenciaElectrica | null;
  electrico: EstadoElectrico;
  vista?: VistaMemoriaElectrica;
  /** Datos comunes del paso Â«DatosÂ»; si vienen, mandan sobre la ficha de la obra. */
  datosProyecto?: DatosProyectoIng;
  /** Motivo por el que no se pueden generar documentos todavÃ­a (p. ej. datos comunes incompletos). */
  bloqueoDocumentos?: string | null;
  /**
   * Largo del alimentador declarado en Â«DatosÂ». Es obligatorio: sin Ã©l no se
   * genera la memoria ni el expediente (antes se calculaba con un largo fijo).
   */
  alimentadorLargoM?: number | null;
  /** Icc del empalme que informa la distribuidora (kA); null = sin declarar. */
  iccEmpalmeKA?: number | null;
  /** Temperatura y conductores del alimentador (RIC NÂ°04), declarados o de partida. */
  condicionesAlimentador?: {
    temperaturaAmbC: number;
    numCondDucto: number;
    declaradas: boolean;
  };
  /** DesignaciÃ³n de los tableros para los cuadros del Anexo 18.4. */
  tablerosAnexo184?: DesignacionTableros;
  /** Tipo de proyecto elegido en el paso Â«TipoÂ»; fija el tipo de edificio del alimentador. */
  tipoProyectoId?: string | null;
}) {
  const { activeProject } = useProject();
  const {
    rows,
    calculatedCircuits,
    summary,
    rawAudit,
    metadata: metadataMotor,
    handleAddRow,
    handleUpdateRow,
    handleRemoveRow,
  } = electrico;

  /**
   * Hallazgos de la verificacion contra los pliegos RIC (Parte D).
   *
   * Se leen del estado guardado de la pestana de verificacion â€”el mismo que ve
   * el proyectista en pantallaâ€” y se recalculan con el verificador, para que el
   * PDF que se firma diga exactamente lo que dice la pantalla.
   */
  const [hallazgosRIC, setHallazgosRIC] = React.useState<
    HallazgoRIC[] | undefined
  >(undefined);

  React.useEffect(() => {
    let vigente = true;
    (async () => {
      if (!activeProject?.id) return;
      try {
        const { estado } = await estadoHerramientaService.cargar<unknown>(
          activeProject.id,
          "verificacion-ric",
        );
        if (!vigente) return;
        if (!estado) {
          setHallazgosRIC([]);
          return;
        }
        const proyecto = normalizarEstado(estado.data).proyecto;
        setHallazgosRIC(verificarProyectoRIC(proyecto));
      } catch {
        if (vigente) setHallazgosRIC(undefined);
      }
    })();
    return () => {
      vigente = false;
    };
  }, [activeProject?.id]);

  const calcById = React.useMemo(() => {
    const m = new Map<string, CircuitCalculated>();
    for (const c of calculatedCircuits) m.set(c.id, c);
    return m;
  }, [calculatedCircuits]);

  const overall = summary.overallStatus;

  // Licencia: una sola evaluaciÃ³n (lib/electrico/licenciaInstalador, DS 92).
  const isOverLicense = evaluacionLicencia?.estado === "excede";

  const ver = {
    cabecera: vista === "completo",
    compacto: vista === "circuitos" || vista === "documentos",
    acciones: vista === "documentos",
    kpis: vista === "completo" || vista === "circuitos",
    evaluacion: vista === "completo" || vista === "auditoria",
    datosRic: vista === "completo" || vista === "documentos",
    tabla: vista === "completo" || vista === "circuitos",
    infracciones: vista === "completo" || vista === "circuitos",
    expediente: vista === "completo" || vista === "documentos",
  };

  // RIC 18 y RIC 06 Obligatorios
  // Datos que declara el proyectista. VacÃ­o = Â«sin declararÂ»: nunca se
  // rellenan con 0 ni con 20 Î©, porque salen en el JSON del e-Declarador y en
  // la memoria como si fueran una mediciÃ³n real.
  const [latTxt, setLatTxt] = React.useState("");
  const [lngTxt, setLngTxt] = React.useState("");
  const [ohmsTxt, setOhmsTxt] = React.useState("");
  const lat = numeroEnRango(latTxt, -90, 90);
  const lng = numeroEnRango(lngTxt, -180, 180);
  const puestaTierraOhms = numeroEnRango(ohmsTxt, 0, Infinity, true);
  const coordenadasDeclaradas =
    lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
  const [syncingBOM, setSyncingBOM] = React.useState(false);

  const handleSyncBOM = async () => {
    if (!activeProject || !rawAudit?.bom || rawAudit.bom.length === 0) return;
    setSyncingBOM(true);
    try {
      await importarBOMElectricoAPresupuesto(activeProject.id, rawAudit.bom);
      toast.success(
        "Â¡CubicaciÃ³n (BOM) enviada exitosamente al Presupuesto Maestro!",
      );
    } catch (e) {
      console.error(e);
      toast.error("Error al sincronizar la cubicaciÃ³n con el Presupuesto.");
    } finally {
      setSyncingBOM(false);
    }
  };

  const faltaLargoAlimentador = !(alimentadorLargoM && alimentadorLargoM > 0);

  /** Extras de la memoria desde lo declarado; null si falta el largo del alimentador. */
  const extrasDeclarados = () =>
    extrasMemoria({
      audit: rawAudit,
      largoAlimentadorM: alimentadorLargoM,
      tipoEdificio: tipoEdificioDeProyecto(
        tipoProyectoId,
        datosProyecto?.destino,
      ),
      filas: rows.map((r) => ({
        id: r.id,
        esAlumbrado: r.type === CircuitType.Iluminacion,
        proteccion: {
          marca: r.protMarca,
          modelo: r.protModelo,
          icuKA: r.protIcuKA,
          curva: r.protCurva,
        },
      })),
      proteccionGeneral: electrico.proteccionGeneral,
      iccEmpalmeKA,
      condiciones: condicionesAlimentador,
    });

  const handleExportJSON = () => {
    if (!activeProject) return;
    const json = SecDeclaradorCompiler.compile(activeProject, rawAudit, {
      coordenadasWgs84: coordenadasDeclaradas,
      puestaTierraOhms,
    });

    const blob = new Blob([JSON.stringify(json, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `TE1_${activeProject.nombre.replace(/\s+/g, "_")}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCompileZIP = async (steps: any[]) => {
    if (!activeProject) return;
    const extras = extrasDeclarados();
    if (!extras) {
      toast.error(
        "Falta el largo del alimentador: declararlo en el paso Â«DatosÂ» antes de compilar el expediente.",
      );
      return;
    }

    try {
      const zip = new JSZip();

      // 1. AÃ±adir JSON e-Declarador
      const json = SecDeclaradorCompiler.compile(activeProject, rawAudit, {
        coordenadasWgs84: coordenadasDeclaradas,
        puestaTierraOhms,
      });
      zip.file(
        `TE1_${activeProject.nombre.replace(/\s+/g, "_")}.json`,
        JSON.stringify(json, null, 2),
      );

      // 2. AÃ±adir Memoria PDF (Cargas)
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate({
        projectId: activeProject.id,
        projectName: activeProject.nombre,
        clientName: activeProject.cliente || "Cliente sin registrar",
        location: {
          lat: lat === undefined ? "Sin registro" : String(lat),
          lng: lng === undefined ? "Sin registro" : String(lng),
          address:
            datosProyecto?.direccion ||
            activeProject.direccion ||
            "DirecciÃ³n no especificada",
        },
        ...(datosProyecto ? payloadMemoriaElectrica(datosProyecto) : {}),
        date: formatFechaConOpciones(new Date()),
        auditResult: rawAudit,
        tablerosAnexo184,
        // Solo si el proyectista declarÃ³ la resistencia; la resistividad del
        // terreno no se inventa (antes se imprimÃ­a 100 Î©Â·m Â«referencialÂ»).
        sptData:
          puestaTierraOhms === undefined
            ? undefined
            : {
                tipo: "Malla o Electrodo (segÃºn terreno)",
                resistenciaEsperada: puestaTierraOhms,
              },
        bomData: rawAudit.bom,
        hallazgosRIC,
        ...extras,
      });
      const pdfBlob = (await doc.output("blob")) as Blob;
      zip.file(
        `Memoria_TE1_Cargas_${activeProject.nombre.replace(/\s+/g, "_")}.pdf`,
        pdfBlob,
      );

      // 2.1 AÃ±adir Memoria PDF (Alimentador)
      try {
        const { estado: alimEstado } =
          await estadoHerramientaService.cargar<AlimentadorInput>(
            activeProject.id,
            "alimentador" as any,
          );
        if (alimEstado?.data) {
          // El largo, la potencia y las fases mandan desde lo declarado en el flujo.
          const alimInput: AlimentadorInput = {
            ...alimEstado.data,
            longitudM: extras.alimentadorLargoM ?? alimEstado.data.longitudM,
            potenciaTotalW:
              extras.alimentadorData?.potenciaTotalW ??
              alimEstado.data.potenciaTotalW,
            fases: extras.alimentadorData?.fases ?? alimEstado.data.fases,
          };
          const alimResult = ElectricalEngine.auditAlimentador(alimInput);
          const alimGen = new AlimentadorMemoGenerator();
          const alimDoc = alimGen.generate({
            projectName: activeProject.nombre,
            date: formatFechaConOpciones(new Date()),
            input: alimInput,
            result: alimResult,
          });
          zip.file(
            `Memoria_TE1_Alimentador_${activeProject.nombre.replace(/\s+/g, "_")}.pdf`,
            alimDoc.output("blob"),
          );
        }
      } catch (e) {
        console.warn("No se pudo agregar Memoria Alimentador", e);
      }

      // 2.2 AÃ±adir Memoria PDF (Puesta a Tierra)
      try {
        const { estado: tierraEstado } =
          await estadoHerramientaService.cargar<GroundingInput>(
            activeProject.id,
            "puesta_tierra" as any,
          );
        if (tierraEstado?.data) {
          const tierraResult = GroundingEngine.calcularMallaLaurent(
            tierraEstado.data,
          );
          const tierraGen = new GroundingMemoGenerator();
          const tierraDoc = tierraGen.generate({
            projectName: activeProject.nombre,
            clientName: activeProject.cliente || "Cliente sin registrar",
            date: formatFechaConOpciones(new Date()),
            input: tierraEstado.data,
            result: tierraResult,
          });
          zip.file(
            `Memoria_TE1_PuestaTierra_${activeProject.nombre.replace(/\s+/g, "_")}.pdf`,
            tierraDoc.output("blob"),
          );
        }
      } catch (e) {
        console.warn("No se pudo agregar Memoria Puesta a Tierra", e);
      }

      // 3. AÃ±adir ImÃ¡genes en carpetas ordenadas
      const imgFolder = zip.folder("Anexos_Fotograficos");
      if (imgFolder) {
        for (const step of steps) {
          const stepFolderName = `${step.order}_${step.id}`;
          const stepFolder = imgFolder.folder(stepFolderName);
          if (stepFolder) {
            step.files.forEach((file: File, index: number) => {
              stepFolder.file(
                `${step.id}_${index + 1}${file.name.substring(file.name.lastIndexOf("."))}`,
                file,
              );
            });
          }
        }
      }

      // 4. Generar el ZIP
      const zipBlob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Expediente_SEC_${activeProject.nombre.replace(/\s+/g, "_")}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success("Â¡Expediente ZIP compilado exitosamente!");
    } catch (error) {
      console.error("Error compilando ZIP:", error);
      toast.error("Hubo un error al generar el archivo ZIP.");
    }
  };

  const handleExportPDF = async () => {
    if (!activeProject) return;
    const extras = extrasDeclarados();
    if (!extras) {
      toast.error(
        "Falta el largo del alimentador: declararlo en el paso Â«DatosÂ» antes de generar la memoria.",
      );
      return;
    }

    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate({
        projectId: activeProject.id,
        projectName: activeProject.nombre,
        clientName: activeProject.cliente || "Cliente sin registrar",
        location: {
          lat: lat === undefined ? "Sin registro" : String(lat),
          lng: lng === undefined ? "Sin registro" : String(lng),
          address:
            datosProyecto?.direccion ||
            activeProject.direccion ||
            "DirecciÃ³n no especificada",
        },
        ...(datosProyecto ? payloadMemoriaElectrica(datosProyecto) : {}),
        date: formatFechaConOpciones(new Date()),
        auditResult: rawAudit,
        tablerosAnexo184,
        // Solo si el proyectista declarÃ³ la resistencia; la resistividad del
        // terreno no se inventa (antes se imprimÃ­a 100 Î©Â·m Â«referencialÂ»).
        sptData:
          puestaTierraOhms === undefined
            ? undefined
            : {
                tipo: "Malla o Electrodo (segÃºn terreno)",
                resistenciaEsperada: puestaTierraOhms,
              },
        bomData: rawAudit.bom,
        hallazgosRIC,
        ...extras,
      });
      await doc.save(`Memoria_TE1_${activeProject.nombre.replace(/\s+/g, "_")}.pdf`);
    } catch (err) {
      console.error("Error generating PDF:", err);
      toast.error("Hubo un error al generar el PDF.");
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-10 py-8 space-y-8 overflow-hidden">
      {rows.length > 0 && (
        <AvisoMotorObsoleto
          projectId={activeProject?.id ?? projectId ?? null}
          herramienta="electrico"
          metadata={metadataMotor}
          correccion="En 0.28.0 se corrigiÃ³ la tensiÃ³n usada para circuitos monofÃ¡sicos en tableros trifÃ¡sicos: los estados anteriores podÃ­an calcularlos a 380 V en vez de 220 V."
        />
      )}
      {ver.cabecera && (
        <>
          {/* Header */}
          <div className="flex flex-col @5xl:flex-row @5xl:items-start justify-between gap-8 border-b-2 border-[var(--text-primary)] pb-8">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-3 h-3 bg-[var(--primary)]" />
                <span className="font-mono text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                  IngenierÃ­a / ElÃ©ctrica
                </span>
              </div>
              <h1 className="text-3xl @md:text-4xl @3xl:text-5xl @6xl:text-6xl font-mono font-black tracking-tighter text-[var(--text-primary)] uppercase mb-4 leading-none break-words">
                Cuadro de Cargas y Empalme
              </h1>
              <p className="font-mono text-xs text-[var(--text-secondary)] leading-relaxed max-w-2xl font-bold">
                CÃLCULO DE CONDUCTORES, PROTECCIONES Y CAÃDA DE TENSIÃ“N SEGÃšN
                PLIEGOS RIC SEC NÂ°01 AL NÂ°19.
              </p>
            </div>

            {/* Status Box */}
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-5 flex flex-col md:flex-row items-stretch md:items-center gap-6 shadow-[4px_4px_0_0_var(--text-primary)] @5xl:w-auto w-full">
              <div className="flex items-center gap-4 md:border-r-2 md:border-[var(--text-primary)] md:pr-6">
                {overall === ComplianceStatus.OK ? (
                  <CheckCircle2
                    size={32}
                    className="text-[var(--status-success)] shrink-0"
                  />
                ) : (
                  <ShieldAlert
                    size={32}
                    className="text-[var(--status-warning)] shrink-0"
                  />
                )}
                <div className="flex-1">
                  <div className="font-mono text-[10px] uppercase font-black tracking-wider text-[var(--text-muted)]">
                    Sistema {summary.systemType} Â· {summary.systemVoltage}V
                  </div>
                  <div
                    className={`font-mono text-sm font-black uppercase mt-1 ${overall === ComplianceStatus.OK ? "text-[var(--status-success)]" : "text-[var(--status-warning)]"}`}
                  >
                    {STATUS_LABEL[overall]}
                    {summary.activeAlerts > 0 &&
                      ` Â· ${summary.activeAlerts} alerta(s)`}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 md:min-w-[200px]">
                <button
                  onClick={handleExportPDF}
                  disabled={
                    overall === ComplianceStatus.CRITICAL ||
                    overall === ComplianceStatus.INCOMPLETE ||
                    faltaLargoAlimentador
                  }
                  className="flex items-center justify-center gap-2 bg-[var(--primary)] text-[var(--bg-surface)] px-3 py-3 font-mono text-[10px] font-black uppercase tracking-widest hover:bg-[var(--status-warning)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-2 border-[var(--text-primary)] shadow-[2px_2px_0_0_var(--text-primary)] w-full"
                >
                  Generar Memoria (PDF)
                </button>
                <button
                  onClick={handleSyncBOM}
                  disabled={
                    syncingBOM ||
                    overall === ComplianceStatus.CRITICAL ||
                    overall === ComplianceStatus.INCOMPLETE
                  }
                  className="flex items-center justify-center gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] px-3 py-3 font-mono text-[10px] font-black uppercase tracking-widest hover:brightness-110 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-2 border-[var(--text-primary)] shadow-[2px_2px_0_0_var(--primary)] w-full"
                >
                  {syncingBOM ? "Sincronizando..." : "Enviar BOM a APU"}
                </button>
                {isOverLicense && (
                  <span className="text-[10px] font-mono font-black px-2 py-1.5 text-center bg-[var(--status-error)] text-[var(--bg-surface)] w-full border-2 border-[var(--status-error)]">
                    {evaluacionLicencia?.mensaje}
                  </span>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {ver.compacto && (
        <B2BPanel relleno="normal" className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-3">
            {overall === ComplianceStatus.OK ? (
              <CheckCircle2
                size={22}
                className="shrink-0 text-[var(--status-success)]"
              />
            ) : (
              <ShieldAlert
                size={22}
                className="shrink-0 text-[var(--status-warning)]"
              />
            )}
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Sistema {summary.systemType} Â· {summary.systemVoltage} V
              </div>
              <div className="font-mono text-xs font-bold uppercase text-[var(--text-primary)]">
                {STATUS_LABEL[overall]}
                {summary.activeAlerts > 0 &&
                  ` Â· ${summary.activeAlerts} alerta(s)`}
              </div>
            </div>
          </div>
          {ver.acciones && (
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                onClick={handleExportPDF}
                disabled={
                  overall === ComplianceStatus.CRITICAL ||
                  overall === ComplianceStatus.INCOMPLETE ||
                  !!bloqueoDocumentos ||
                  faltaLargoAlimentador
                }
                className="border border-[var(--text-primary)] bg-[var(--text-primary)] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--bg-surface)] disabled:opacity-40"
              >
                Generar memoria (PDF)
              </button>
              <button
                onClick={handleSyncBOM}
                disabled={
                  syncingBOM ||
                  overall === ComplianceStatus.CRITICAL ||
                  overall === ComplianceStatus.INCOMPLETE ||
                  !!bloqueoDocumentos
                }
                className="border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] disabled:opacity-40"
              >
                {syncingBOM ? "Sincronizandoâ€¦" : "Enviar BOM a APU"}
              </button>
            </div>
          )}
          {isOverLicense && (
            <p className="w-full text-xs text-[var(--status-warning)]">
              {evaluacionLicencia?.mensaje}
            </p>
          )}
          {bloqueoDocumentos && ver.acciones && (
            <p className="w-full text-xs text-[var(--status-warning)]">
              {bloqueoDocumentos}
            </p>
          )}
          {(overall === ComplianceStatus.CRITICAL ||
            overall === ComplianceStatus.INCOMPLETE) &&
            ver.acciones && (
              <p className="w-full text-xs text-[var(--text-secondary)]">
                Para generar la memoria, deja todos los circuitos completos y
                sin incumplimientos en el paso Â«CircuitosÂ».
              </p>
            )}
        </B2BPanel>
      )}

      {ver.kpis && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 @sm:grid-cols-2 @4xl:grid-cols-4 gap-4">
            <KpiCard
              label="Potencia Instalada"
              value={fmt(summary.totalInstalledW)}
              unit="W"
              icon={Zap}
              accent="var(--text-primary)"
            />
            <KpiCard
              label="Demanda MÃ¡xima"
              value={fmt(summary.maxDemandW)}
              unit="W"
              icon={Gauge}
              accent="var(--text-primary)"
            />
            <KpiCard
              label="Corriente Total"
              value={fmt(summary.totalCurrentA, 1)}
              unit="A"
              icon={Zap}
              accent="var(--status-warning)"
            />
            <KpiCard
              label="Circuitos Conformes"
              value={`${rawAudit.complianceSummary.compliantCircuits}/${rawAudit.complianceSummary.totalCircuits}`}
              icon={CheckCircle2}
              accent="var(--status-success)"
            />
          </div>
        </>
      )}

      {ver.evaluacion && (
        <>
          {/* EvaluaciÃ³n Normativa RIC Global */}
          {rawAudit.complianceSummary.ricRules &&
            rawAudit.complianceSummary.ricRules.length > 0 && (
              <section className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)]">
                <div className="flex items-center justify-between px-4 @xl:px-6 py-4 border-b-2 border-[var(--text-primary)] bg-[var(--text-primary)]">
                  <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-[var(--bg-surface)]">
                    EvaluaciÃ³n Normativa (AuditorÃ­a RIC)
                  </h2>
                </div>
                <div className="p-4 @xl:p-6 grid grid-cols-1 gap-4">
                  {rawAudit.complianceSummary.ricRules.map((rule: any) => {
                    if (rule.estado === "conforme") return null;

                    const isError = rule.estado === "no_conforme";
                    return (
                      <div
                        key={rule.id}
                        className={`flex items-start gap-4 p-4 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] shadow-[4px_4px_0_0_var(--text-primary)]`}
                      >
                        <div
                          className={`shrink-0 w-8 h-8 flex items-center justify-center font-bold text-lg border-2 border-[var(--text-primary)] ${isError ? "bg-[var(--status-error)] text-[var(--bg-surface)]" : "bg-[var(--primary)] text-[var(--bg-surface)]"}`}
                        >
                          {isError ? "âœ—" : "!"}
                        </div>
                        <div className="min-w-0 flex-1 break-words">
                          <div className="text-[var(--text-primary)] font-medium mb-1">
                            {rule.res.msg}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            <span className="font-mono text-[10px] bg-[var(--border-subtle)] text-[var(--text-secondary)] px-2 py-1 rounded">
                              {rule.ref}
                            </span>
                            <span className="font-mono text-[9.5px] uppercase tracking-widest text-[var(--text-muted)] border border-[var(--border-default)] px-2 py-1 rounded">
                              {rule.ambito}
                            </span>
                          </div>
                          {rule.res.det && (
                            <div className="mt-2 text-sm text-[var(--text-muted)] font-mono">
                              {rule.res.det}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
        </>
      )}

      {ver.datosRic && (
        <>
          {/* Inputs Obligatorios RIC 18 y RIC 06 */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] p-4 @xl:p-6 shadow-[4px_4px_0_0_var(--text-primary)]">
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] mb-2">
                Latitud WGS84 (Art 6.3.5)
              </label>
              <input
                type="number"
                value={latTxt}
                onChange={(e) => setLatTxt(e.target.value)}
                className="w-full p-2 border-2 border-[var(--text-primary)] rounded-none font-mono text-sm focus:outline-none focus:ring-0 focus:border-[var(--primary)]"
                placeholder="-33.4489"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] mb-2">
                Longitud WGS84 (Art 6.3.5)
              </label>
              <input
                type="number"
                value={lngTxt}
                onChange={(e) => setLngTxt(e.target.value)}
                className="w-full p-2 border-2 border-[var(--text-primary)] rounded-none font-mono text-sm focus:outline-none focus:ring-0 focus:border-[var(--primary)]"
                placeholder="-70.6693"
              />
            </div>
            <div>
              <label className="block font-mono text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] mb-2">
                MediciÃ³n Puesta Tierra (RIC 06)
              </label>
              <div className="flex items-center border-2 border-[var(--text-primary)] focus-within:border-[var(--primary)]">
                <input
                  type="number"
                  value={ohmsTxt}
                  onChange={(e) => setOhmsTxt(e.target.value)}
                  className="w-full p-2 font-mono text-sm outline-none border-none rounded-none"
                  placeholder="15.5"
                />
                <span className="px-3 py-2 font-mono font-bold text-[var(--bg-surface)] bg-[var(--text-primary)] border-l-2 border-[var(--text-primary)]">
                  Î©
                </span>
              </div>
            </div>
          </section>
        </>
      )}

      {ver.tabla && (
        <>
          {/* Unified Excel-like Table */}
          <section className="border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between px-4 @xl:px-6 py-4 border-b-2 border-[var(--text-primary)] bg-[var(--primary)] text-[var(--bg-surface)]">
              <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-[var(--bg-surface)]">
                Cuadro de Cargas Interactivo (RIC 04 / 18)
              </h2>
            </div>
            <div style={{ overflowX: "auto" }}>
              <div className="overflow-x-auto">
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "1200px",
                  }}
                >
                  <thead>
                    <tr
                      style={{
                        borderBottom: "2px solid var(--text-primary)",
                        background: "var(--bg-elevated)",
                      }}
                    >
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          borderRight: "2px solid var(--text-primary)",
                        }}
                        colSpan={6}
                      >
                        DATOS DEL CIRCUITO (ENTRADA)
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          background: "var(--text-primary)",
                          color: "var(--primary)",
                        }}
                        colSpan={6}
                      >
                        CÃLCULO AUTOMÃTICO (SALIDA)
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          borderLeft: "2px solid var(--text-primary)",
                        }}
                      ></th>
                    </tr>
                    <tr style={{ borderBottom: "2px solid var(--text-primary)" }}>
                      <th
                        style={{ ...TH, verticalAlign: "middle" }}
                        rowSpan={2}
                      >
                        CTO NÂ° / Tipo
                      </th>
                      <th
                        style={{ ...TH, verticalAlign: "middle" }}
                        rowSpan={2}
                      >
                        UbicaciÃ³n
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          verticalAlign: "middle",
                        }}
                        rowSpan={2}
                      >
                        DETALLE (PORT/ENCH/OTR)
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          verticalAlign: "middle",
                        }}
                        rowSpan={2}
                      >
                        POTENCIA W
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          verticalAlign: "middle",
                        }}
                        rowSpan={2}
                      >
                        LARGO (m)
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          verticalAlign: "middle",
                          borderRight: "2px solid var(--text-primary)",
                        }}
                        rowSpan={2}
                      >
                        FASE
                      </th>

                      {/* Salidas */}
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          borderBottom: "2px solid var(--text-primary)",
                          background: "var(--bg-elevated)",
                        }}
                        colSpan={2}
                      >
                        PROTECCIONES
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          borderBottom: "2px solid var(--text-primary)",
                          background: "var(--bg-elevated)",
                        }}
                        colSpan={2}
                      >
                        CANALIZACIÃ“N
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "right",
                          verticalAlign: "middle",
                          background: "var(--bg-elevated)",
                        }}
                        rowSpan={2}
                      >
                        Î”V (%)
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          verticalAlign: "middle",
                          background: "var(--bg-elevated)",
                        }}
                        rowSpan={2}
                      >
                        ESTADO
                      </th>

                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          verticalAlign: "middle",
                          borderLeft: "2px solid var(--text-primary)",
                        }}
                        rowSpan={2}
                      ></th>
                    </tr>
                    <tr style={{ borderBottom: "2px solid var(--text-primary)" }}>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          background: "var(--bg-elevated)",
                        }}
                      >
                        DIF.
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          background: "var(--bg-elevated)",
                        }}
                      >
                        DISY.
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          background: "var(--bg-elevated)",
                        }}
                      >
                        COND. mmÂ²
                      </th>
                      <th
                        style={{
                          ...TH,
                          textAlign: "center",
                          background: "var(--bg-elevated)",
                        }}
                      >
                        DUCTO Ã˜
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr>
                        <td
                          colSpan={13}
                          style={{
                            ...CELL,
                            textAlign: "center",
                            padding: "32px",
                            color: "var(--text-muted)",
                          }}
                        >
                          Sin circuitos. Agrega el primero para calcular el
                          cuadro de cargas.
                        </td>
                      </tr>
                    )}
                    {rows.map((r) => {
                      const c = calcById.get(r.id);
                      const st =
                        c?.validation.status ?? ComplianceStatus.INCOMPLETE;
                      const dv = c?.voltageDrop?.dropPct ?? 0;
                      const dvExceeds = c?.voltageDrop?.exceeds ?? false;

                      return (
                        <React.Fragment key={r.id}>
                          <tr
                            style={{
                              borderBottom: c?.validation.alerts.length
                                ? "none"
                                : "1px solid var(--border-subtle)",
                            }}
                          >
                            <td style={{ ...CELL, width: 140 }}>
                              <div className="text-xs font-mono font-bold text-[var(--text-muted)] mb-1">
                                CTO {r.id.slice(-4).toUpperCase()}
                              </div>
                              <select
                                value={r.type}
                                onChange={(e) =>
                                  handleUpdateRow(r.id, "type", e.target.value)
                                }
                                style={{
                                  ...inputStyle,
                                  marginBottom: 4,
                                  fontWeight: "bold",
                                }}
                              >
                                {Object.values(CircuitType).map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td style={{ ...CELL, width: 140, padding: 0 }}>
                              <input
                                type="text"
                                value={r.ubicacion || ""}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    r.id,
                                    "ubicacion",
                                    e.target.value,
                                  )
                                }
                                style={{
                                  ...inputStyle,
                                  fontSize: "11px",
                                  padding: "8px 10px",
                                }}
                                placeholder="UbicaciÃ³n"
                                className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)]"
                              />
                            </td>
                            <td style={{ ...CELL, width: 200 }}>
                              {r.type === CircuitType.Iluminacion ||
                              r.type === CircuitType.EnchufesNormales ? (
                                <div className="grid grid-cols-3 gap-1 px-1">
                                  <input
                                    type="number"
                                    value={r.centrosPort || ""}
                                    onChange={(e) =>
                                      handleUpdateRow(
                                        r.id,
                                        "centrosPort",
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      ...inputStyle,
                                      textAlign: "center",
                                      fontSize: "10px",
                                    }}
                                    placeholder="PORT"
                                    title="PortalÃ¡mparas"
                                    className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)] border-b border-[var(--border-subtle)]"
                                  />
                                  <input
                                    type="number"
                                    value={r.centrosEnch || ""}
                                    onChange={(e) =>
                                      handleUpdateRow(
                                        r.id,
                                        "centrosEnch",
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      ...inputStyle,
                                      textAlign: "center",
                                      fontSize: "10px",
                                    }}
                                    placeholder="ENCH"
                                    title="Enchufes"
                                    className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)] border-b border-[var(--border-subtle)]"
                                  />
                                  <input
                                    type="number"
                                    value={r.centrosOtros || ""}
                                    onChange={(e) =>
                                      handleUpdateRow(
                                        r.id,
                                        "centrosOtros",
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      ...inputStyle,
                                      textAlign: "center",
                                      fontSize: "10px",
                                    }}
                                    placeholder="OTR"
                                    title="Otros centros"
                                    className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)] border-b border-[var(--border-subtle)]"
                                  />
                                </div>
                              ) : r.type === CircuitType.Fuerza ? (
                                <div className="grid grid-cols-2 gap-1">
                                  <input
                                    type="number"
                                    value={r.motorHp || ""}
                                    onChange={(e) =>
                                      handleUpdateRow(
                                        r.id,
                                        "motorHp",
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      ...inputStyle,
                                      textAlign: "center",
                                      fontSize: "10px",
                                    }}
                                    placeholder="HP"
                                  />
                                  <select
                                    value={r.partida || "Directa"}
                                    onChange={(e) =>
                                      handleUpdateRow(
                                        r.id,
                                        "partida",
                                        e.target.value,
                                      )
                                    }
                                    style={{
                                      ...inputStyle,
                                      fontSize: "10px",
                                      padding: "0 4px",
                                    }}
                                  >
                                    <option value="Directa">Dir.</option>
                                    <option value="Indirecta">Indir.</option>
                                  </select>
                                </div>
                              ) : (
                                <input
                                  type="number"
                                  value={r.quantity}
                                  onChange={(e) =>
                                    handleUpdateRow(
                                      r.id,
                                      "quantity",
                                      e.target.value,
                                    )
                                  }
                                  style={{ ...inputStyle, textAlign: "center" }}
                                  placeholder="CANT."
                                  className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)]"
                                />
                              )}
                            </td>
                            <td style={{ ...CELL, width: 100 }}>
                              <input
                                type="number"
                                value={r.powerW}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    r.id,
                                    "powerW",
                                    e.target.value,
                                  )
                                }
                                style={{
                                  ...inputStyle,
                                  textAlign: "center",
                                  fontWeight: "bold",
                                }}
                                placeholder="1200"
                                className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)]"
                              />
                            </td>
                            <td style={{ ...CELL, width: 80 }}>
                              <input
                                type="number"
                                value={r.lengthM}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    r.id,
                                    "lengthM",
                                    e.target.value,
                                  )
                                }
                                style={{ ...inputStyle, textAlign: "center" }}
                                placeholder="15"
                                className="hover:bg-[var(--bg-base)] focus:bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] focus:ring-1 focus:ring-[var(--status-warning)]"
                              />
                            </td>
                            <td
                              style={{
                                ...CELL,
                                width: 90,
                                borderRight: "2px solid var(--border-subtle)",
                              }}
                            >
                              <select
                                value={r.phases}
                                onChange={(e) =>
                                  handleUpdateRow(
                                    r.id,
                                    "phases",
                                    e.target.value,
                                  )
                                }
                                style={inputStyle}
                              >
                                <option value={1}>1~ (220V)</option>
                                <option value={3}>3~ (380V)</option>
                              </select>
                            </td>

                            {/* OUTPUTS */}
                            {c ? (
                              <>
                                <td
                                  style={{
                                    ...CELL,
                                    textAlign: "center",
                                    background: "var(--primary-muted)",
                                  }}
                                >
                                  {c.spec.diferencialLabel || "N/A"}
                                </td>
                                <td
                                  style={{
                                    ...CELL,
                                    textAlign: "center",
                                    background: "var(--primary-muted)",
                                  }}
                                >
                                  <span className="font-bold text-[var(--text-primary)]">
                                    {c.spec.breakerLabel}
                                  </span>
                                </td>
                                <td
                                  style={{
                                    ...CELL,
                                    textAlign: "center",
                                    background: "var(--primary-muted)",
                                  }}
                                >
                                  <span style={{ fontWeight: 700 }}>
                                    {fmt(c.spec.sectionMm2, 1)}
                                  </span>
                                  <span className="text-[10px] text-[var(--text-muted)] ml-1">
                                    mmÂ² {c.spec.conductorTipo}
                                  </span>
                                </td>
                                <td
                                  style={{
                                    ...CELL,
                                    textAlign: "center",
                                    background: "var(--primary-muted)",
                                  }}
                                >
                                  {c.spec.canalizacionId?.toUpperCase() ||
                                    "PVC"}
                                </td>
                                <td
                                  style={{
                                    ...CELL,
                                    textAlign: "right",
                                    background: "var(--primary-muted)",
                                    color: dvExceeds
                                      ? "var(--status-error)"
                                      : "var(--text-secondary)",
                                    fontWeight: dvExceeds ? 700 : 400,
                                  }}
                                >
                                  {fmt(dv, 2)}
                                </td>
                                <td
                                  style={{
                                    ...CELL,
                                    textAlign: "center",
                                    background: "var(--primary-muted)",
                                  }}
                                >
                                  <span
                                    className="inline-block text-[10px] font-bold px-2 py-1 rounded-md"
                                    style={{
                                      background: `color-mix(in srgb, ${STATUS_COLOR[st]} 10%, transparent)`,
                                      color: STATUS_COLOR[st],
                                    }}
                                  >
                                    {STATUS_LABEL[st]}
                                  </span>
                                </td>
                              </>
                            ) : (
                              <td
                                colSpan={6}
                                style={{
                                  ...CELL,
                                  textAlign: "center",
                                  background: "var(--primary-muted)",
                                  color: "var(--text-muted)",
                                }}
                              >
                                Incompleto
                              </td>
                            )}

                            <td
                              style={{
                                ...CELL,
                                width: 44,
                                textAlign: "center",
                                borderLeft: "2px solid var(--border-subtle)",
                              }}
                            >
                              <button
                                onClick={() => handleRemoveRow(r.id)}
                                aria-label="Eliminar circuito"
                                style={{
                                  color: "var(--status-error)",
                                  background: "none",
                                  border: "none",
                                  cursor: "pointer",
                                }}
                              >
                                <Trash2 size={16} />
                              </button>
                            </td>
                          </tr>
                          {c && c.validation.alerts.length > 0 && (
                            <tr style={{ borderBottom: "2px solid var(--text-primary)" }}>
                              <td
                                colSpan={6}
                                style={{ borderRight: "2px solid var(--text-primary)" }}
                              ></td>
                              <td
                                colSpan={7}
                                style={{
                                  padding: "8px 12px",
                                  background: "color-mix(in srgb, var(--status-error) 8%, transparent)",
                                  borderLeft: "2px solid var(--text-primary)",
                                }}
                              >
                                {c.validation.alerts.map((a, i) => (
                                  <div
                                    key={i}
                                    className="flex items-start gap-1.5 text-[11px]"
                                    style={{ color: STATUS_COLOR[st] }}
                                  >
                                    <AlertTriangle
                                      size={12}
                                      style={{ marginTop: 2, flexShrink: 0 }}
                                    />
                                    <span className="font-mono">
                                      {typeof a === "string" ? a : a}
                                    </span>
                                  </div>
                                ))}
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                    {/* BotÃ³n de agregar circuito al final de la tabla */}
                    <tr>
                      <td colSpan={13} style={{ padding: "0" }}>
                        <button
                          onClick={handleAddRow}
                          className="w-full flex items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest bg-[var(--bg-base)] text-[var(--text-secondary)] py-4 hover:bg-[var(--primary)] hover:text-[var(--bg-surface)] transition-colors border-t-2 border-[var(--text-primary)]"
                        >
                          <Plus size={16} /> Agregar nuevo circuito
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}

      {ver.infracciones && (
        <>
          {/* Resumen de cumplimiento normativo */}
          {rawAudit.complianceSummary.infractions.length > 0 && (
            <section className="border-2 border-[var(--text-primary)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] p-4 @xl:p-6 shadow-[4px_4px_0_0_var(--status-error)]">
              <div className="flex items-center gap-3 mb-4">
                <ShieldAlert
                  size={20}
                  className="text-[var(--status-error)] shrink-0"
                />
                <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-[var(--status-error)]">
                  Infracciones normativas detectadas (
                  {rawAudit.complianceSummary.infractions.length})
                </h2>
              </div>
              <ul className="space-y-3">
                {rawAudit.complianceSummary.infractions.map((inf, i) => (
                  <li
                    key={i}
                    className="flex flex-wrap items-start gap-2 font-mono text-[12px] text-[var(--status-error)] border-b border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] pb-2"
                  >
                    <span className="font-bold">{inf.circuitName}:</span>
                    <span className="min-w-0 break-words">
                      {inf.infraction}
                    </span>
                    <span className="ml-auto font-mono text-[10px] font-bold px-2 py-0.5 border-2 border-[var(--status-error)] text-[var(--bg-surface)] bg-[var(--status-error)]">
                      {inf.ref}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {ver.expediente && (
        <>
          <p
            className="text-[11px] text-center"
            style={{ color: "var(--text-muted)", marginBottom: "2rem" }}
          >
            CÃ¡lculo automÃ¡tico segÃºn Pliegos RIC SEC vigentes. Los cambios se
            guardan en el proyecto a medida que editas.
          </p>

          {/* SEC IMAGE UPLOADER */}
          <SecImageUploader
            onCompile={handleCompileZIP}
            disabled={
              overall === ComplianceStatus.CRITICAL ||
              overall === ComplianceStatus.INCOMPLETE ||
              !!bloqueoDocumentos
            }
          />
        </>
      )}

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
    </div>
  );
}
