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

import { useCallback } from "react";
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
}

export function useElectricalPdf({
  projectInfo,
  calculatedCircuits,
  summary,
  rawAudit,
  unilinealUri,
}: UseElectricalPdfOptions) {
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
      date: new Date().toLocaleDateString("es-CL"),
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
    };
  }, [projectInfo, rawAudit, unilinealUri]);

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

      // ── Header ───────────────────────────────────────────────────────────
      doc.setFont("Helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(27, 54, 93);
      doc.text("PLANILLA DE INSTALACIONES ELÉCTRICAS — SEC CHILE", 14, 20);

      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("REGULACIÓN: REGLAMENTO DE SEGURIDAD SEC (PLIEGOS RIC)", 14, 26);
      doc.text(
        `TIPO DE INSTALACIÓN: MONOFÁSICO 220V // FECHA: ${new Date().toLocaleDateString("es-CL")}`,
        14,
        31,
      );

      doc.setDrawColor(226, 6, 19);
      doc.setLineWidth(0.5);
      doc.line(14, 35, 196, 35);

      // ── Project metadata ─────────────────────────────────────────────────
      doc.setFontSize(9);
      doc.setFont("Helvetica", "bold");
      doc.setTextColor(50, 60, 80);
      doc.text("DATOS DE LA INSTALACIÓN:", 14, 43);

      doc.setFont("Helvetica", "normal");
      doc.text(`Nombre Proyecto: ${projectInfo.nombre.toUpperCase()}`, 14, 48);
      doc.text(
        `Propietario / Mandante: ${projectInfo.propietario.toUpperCase()}`,
        14,
        53,
      );
      doc.text(
        `Profesional a Cargo: ${projectInfo.profesional.toUpperCase()}`,
        110,
        48,
      );
      doc.text(
        `Dirección / Ubicación: ${projectInfo.ubicacion.toUpperCase()}`,
        110,
        53,
      );

      doc.setDrawColor(220, 220, 220);
      doc.line(14, 57, 196, 57);

      // ── Summary row ──────────────────────────────────────────────────────
      doc.setFont("Helvetica", "bold");
      doc.text(`Potencia Instalada: ${fmtKW(summary.totalInstalledW)}`, 14, 64);
      doc.text(`Demanda Máxima (RIC 03): ${fmtKW(summary.maxDemandW)}`, 14, 69);
      doc.text(`Corriente Total: ${fmt(summary.totalCurrentA)} A`, 110, 64);
      doc.text(
        `Estado Cumplimiento: ${STATUS_LABEL[summary.overallStatus]}`,
        110,
        69,
      );

      doc.setDrawColor(226, 6, 19);
      doc.line(14, 73, 196, 73);

      // ── Table body ───────────────────────────────────────────────────────
      const tableRows = calculatedCircuits.map((c, idx) => [
        (idx + 1).toString(),
        c.type.toUpperCase(),
        c.quantity.toString(),
        `${c.powerW} W`,
        `${c.lengthCm} cm`,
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
        head: headers,
        body: tableRows,
        startY: 78,
        theme: "grid",
        headStyles: {
          fillColor: [27, 54, 93],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
        styles: { fontSize: 8, font: "Helvetica" },
      });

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
  const handlePreviewMemoria = useCallback(() => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(buildMemoPayload());
      const blob = doc.output("blob");
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
    } catch (err) {
      console.error("[useElectricalPdf] Error en preview de memoria:", err);
    }
  }, [buildMemoPayload]);

  /**
   * Descarga la memoria explicativa como PDF.
   */
  const handleExportMemoria = useCallback(() => {
    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate(buildMemoPayload());
      const filename = `Memoria_Explicativa_SEC_${
        projectInfo.nombre.replace(/\s+/g, "_") || "PROY"
      }.pdf`;
      doc.save(filename);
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
