/**
 * ObraPro Chile — useElectricalPdf
 *
 * Hook que encapsula todas las operaciones de generación y exportación de PDF
 * para el módulo de instalaciones eléctricas SEC.
 *
 * Responsabilidades:
 *   - Exportar planilla de cargas (jsPDF + autoTable) — formato SEC
 *   - Previsualizar memoria explicativa en nueva pestaña
 *   - Exportar memoria explicativa como PDF descargable
 *
 * Fuera de este hook:
 *   - Gestión del estado de los circuitos (useElectricalState)
 *   - Renderizado de la UI
 */

"use client";
import { formatFechaConOpciones } from "@/lib/formato";

import { useCallback, useEffect, useState } from "react";
import {
  ElectricalMemoGenerator,
  ElectricalMemoPayload,
} from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import { BOMService } from "@/lib/services/bomService";
import type { TableroAuditResult } from "@/lib/engines/electric";
import type {
  ProjectInfo,
  CircuitCalculated,
  ProjectSummary,
} from "./useElectricalState";
import { ComplianceStatus } from "./useElectricalState";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import {
  construirEstadoInicial,
  normalizarEstado,
} from "@/lib/electrico/estadoVerificacionRIC";
import {
  verificarProyectoRIC,
  type HallazgoRIC,
} from "@/lib/electrico/pliegos/verificador";

// ─── Format helpers (local, no side effects) ─────────────────────────────────

function fmt(value: number, decimals = 2): string {
  return value.toFixed(decimals);
}

function fmtKW(watts: number): string {
  return watts >= 1000
    ? `${(watts / 1000).toFixed(2)} kW`
    : `${watts.toFixed(0)} W`;
}

const STATUS_LABEL: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "CUMPLE",
  [ComplianceStatus.WARNING]: "ADVERTENCIA",
  [ComplianceStatus.CRITICAL]: "INFRACCIÓN",
  [ComplianceStatus.INCOMPLETE]: "INCOMPLETO",
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

interface UseElectricalPdfOptions {
  projectInfo: ProjectInfo;
  calculatedCircuits: CircuitCalculated[];
  summary: ProjectSummary;
  rawAudit: TableroAuditResult;
  unilinealUri?: string;
  /**
   * Proyecto cuyas declaraciones de verificacion RIC se vuelcan en la
   * memoria (Parte D). Sin proyecto, el PDF declara que no hay verificacion.
   */
  projectId?: string;
}

export function useElectricalPdf({
  projectInfo,
  calculatedCircuits,
  summary,
  rawAudit,
  unilinealUri,
  projectId,
}: UseElectricalPdfOptions) {
  /**
   * Hallazgos de la verificacion contra los pliegos RIC (Parte D).
   *
   * Se leen del estado guardado de la pestaña de verificacion —el mismo que
   * ve el proyectista en pantalla— y se recalculan con el verificador, para
   * que el PDF diga exactamente lo que dice la pantalla. `undefined` = no se
   * pudo cargar (el PDF lo declara); `[]` = se cargo y no hay hallazgos.
   */
  const [hallazgosRIC, setHallazgosRIC] = useState<HallazgoRIC[] | undefined>(
    undefined,
  );

  useEffect(() => {
    let vigente = true;
    (async () => {
      if (!projectId) {
        setHallazgosRIC(undefined);
        return;
      }
      try {
        const { estado } = await estadoHerramientaService.cargar<unknown>(
          projectId,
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
  }, [projectId]);
  /**
   * Construye el payload completo para el generador de memorias.
   * Incluye la extracción del BOM desde el motor eléctrico.
   */
  const buildMemoPayload = useCallback((): ElectricalMemoPayload => {
    const bomData = BOMService.extractFromElectrical(rawAudit);
    return {
      projectName: projectInfo.nombre,
      clientName: projectInfo.propietario,
      location: {
        lat: "-33.45",
        lng: "-70.66",
        address: projectInfo.ubicacion,
      },
      auditResult: rawAudit,
      bomData,
      date: formatFechaConOpciones(new Date()),
      dom: {
        rolAvaluo: projectInfo.rolAvaluo,
        arquitecto: projectInfo.arquitecto,
        comuna: projectInfo.comuna,
        destinoEdificacion: projectInfo.destinoEdificacion,
        superficieM2: projectInfo.superficieM2,
        permisoEdificacion: projectInfo.permisoEdificacion,
        profesionalResponsable: projectInfo.profesionalResponsable,
      },
      unilinealDataUri: unilinealUri,
      hallazgosRIC,
    };
  }, [projectInfo, rawAudit, unilinealUri, hallazgosRIC]);

  /**
   * Exporta la planilla de cargas SEC en formato PDF (jsPDF + autoTable).
   * Carga jsPDF de forma diferida (lazy import) para no penalizar el bundle inicial.
   */
  const handleExportPlanillaPDF = useCallback(async () => {
    try {
      // Con moduleResolution: "bundler", el named export { jsPDF } puede no
      // resolverse bien desde dynamic import — usar default es más robusto.
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");
      const doc = new jsPDF();

      // ── Membrete ObraPro con el logo de la empresa (0.20.0) ─────────────
      const {
        dibujarMembreteJsPdf,
        estamparIdentidadJsPdf,
        ESTILO_TABLA_OBRAPRO,
      } = await import("@/lib/pdf/marca/jspdfMarca");
      const { empresaDocumentosActual } =
        await import("@/lib/pdf/marca/empresaActual");
      const empresa = empresaDocumentosActual();
      let y = dibujarMembreteJsPdf(doc, {
        empresa,
        tipo: "SEC · Pliegos técnicos RIC",
        titulo: "Planilla de instalaciones eléctricas",
        subtitulo: `Monofásico 220 V · ${formatFechaConOpciones(new Date())}`,
      });

      // ── Datos de la instalación ─────────────────────────────────────────
      const dato = (etiqueta: string, valor: string, x: number, yy: number) => {
        doc.setFont("courier", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(85, 85, 79);
        doc.text(etiqueta.toUpperCase(), x, yy);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(10, 10, 10);
        doc.text(valor || "—", x, yy + 4);
      };
      dato("Proyecto", projectInfo.nombre, 14, y);
      dato("Profesional a cargo", projectInfo.profesional, 110, y);
      y += 10;
      dato("Propietario / mandante", projectInfo.propietario, 14, y);
      dato("Dirección", projectInfo.ubicacion, 110, y);
      y += 10;
      dato("Potencia instalada", fmtKW(summary.totalInstalledW), 14, y);
      dato("Demanda máxima (RIC 03)", fmtKW(summary.maxDemandW), 62, y);
      dato("Corriente total", `${fmt(summary.totalCurrentA)} A`, 110, y);
      dato("Cumplimiento", STATUS_LABEL[summary.overallStatus], 150, y);
      y += 10;
      doc.setDrawColor(10, 10, 10);
      doc.setLineWidth(0.4);
      doc.line(14, y, 196, y);

      // ── Table body ───────────────────────────────────────────────────────
      const tableRows = calculatedCircuits.map((c, idx) => [
        (idx + 1).toString(),
        c.type.toUpperCase(),
        c.quantity.toString(),
        `${c.powerW} W`,
        `${c.lengthM} m`,
        fmtKW(c.totalPowerW),
        `${fmt(c.currentA)} A`,
        `${c.spec.sectionMm2} mm²`,
        c.spec.breakerLabel,
        c.voltageDrop ? `${fmt(c.voltageDrop.dropPct)}%` : "—",
        STATUS_LABEL[c.validation.status],
      ]);

      const headers = [
        [
          "#",
          "Uso Circuito",
          "Cant",
          "P. Unit",
          "Longitud",
          "P. Inst",
          "Corr",
          "Secc",
          "Disyuntor",
          "ΔV%",
          "Cumple",
        ],
      ];

      autoTable(doc, {
        ...ESTILO_TABLA_OBRAPRO,
        head: headers,
        body: tableRows,
        startY: y + 5,
        margin: { left: 14, right: 14, bottom: 24 },
      });
      estamparIdentidadJsPdf(doc, { empresa, omitirLogoEnPrimera: true });

      const filename = `Planilla_Cargas_Electricas_${
        projectInfo.nombre.replace(/\s+/g, "_") || "SEC"
      }.pdf`;
      doc.save(filename);
    } catch (err) {
      console.error("[useElectricalPdf] Error generando planilla PDF:", err);
    }
  }, [projectInfo, calculatedCircuits, summary]);

  /**
   * Abre la memoria explicativa en una pestaña nueva (previsualización).
   */
  const handlePreviewMemoria = useCallback(async () => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(buildMemoPayload());
      const blob = (await doc.output("blob")) as Blob;
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (err) {
      console.error("[useElectricalPdf] Error en preview de memoria:", err);
    }
  }, [buildMemoPayload]);

  /**
   * Descarga la memoria explicativa como PDF.
   */
  const handleExportMemoria = useCallback(async () => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(buildMemoPayload());
      const filename = `Memoria_Explicativa_SEC_${
        projectInfo.nombre.replace(/\s+/g, "_") || "PROY"
      }.pdf`;
      await doc.save(filename);
    } catch (err) {
      console.error("[useElectricalPdf] Error exportando memoria PDF:", err);
    }
  }, [buildMemoPayload, projectInfo.nombre]);

  return {
    handleExportPlanillaPDF,
    handlePreviewMemoria,
    handleExportMemoria,
  };
}
