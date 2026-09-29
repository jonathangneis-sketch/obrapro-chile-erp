"use client";

/**
 * MemoriaElectrica — Herramienta real de cálculo eléctrico (RIC SEC).
 *
 * Consume el hook `useElectricalState`, que persiste el estado por proyecto
 * (useEstadoHerramienta) y corre el motor real `ElectricalEngine.auditTablero`
 * (electric.ts, testeado). No hay constantes normativas aquí: toda la
 * normativa (secciones mínimas, regla de oro Id≤In≤Iz, caída de tensión
 * 3%/5%, factores de demanda RIC N°03) vive en el motor.
 *
 * Antes la ruta /ingenieria/electrico era una maqueta estática con inputs sin
 * estado y una tabla de cargas hardcodeada. Este componente la reemplaza.
 */

import React from "react";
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
import { ElectricalMemoGenerator } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import { AlimentadorMemoGenerator } from "@/lib/services/pdf/generators/AlimentadorMemoGenerator";
import { GroundingMemoGenerator } from "@/lib/services/pdf/generators/GroundingMemoGenerator";
import { SecDeclaradorCompiler } from "@/lib/services/sec/SecDeclaradorCompiler";
import { importarBOMElectricoAPresupuesto } from "@/lib/services/presupuestoMaestroBridge";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { ElectricalEngine, AlimentadorInput } from "@/lib/engines/electric";
import { GroundingEngine, GroundingInput } from "@/lib/engines/grounding";
import SecImageUploader from "./SecImageUploader";
const STATUS_COLOR: Record<ComplianceStatus, string> = {
  [ComplianceStatus.OK]: "#10b981",
  [ComplianceStatus.WARNING]: "#f59e0b",
  [ComplianceStatus.CRITICAL]: "#ef4444",
  [ComplianceStatus.INCOMPLETE]: "#64748b",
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
    : "—";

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
    <div className="border border-gray-200 bg-white dark:bg-[#050505] p-5 flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <div className="flex items-center justify-center">
          <Icon size={16} className="text-[#F97316]" />
        </div>
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-gray-500">
          {label}
        </span>
      </div>
      <div className="flex items-baseline gap-1.5 mt-2">
        <span className="font-mono text-2xl font-bold text-gray-900 dark:text-white">
          {value}
        </span>
        {unit && (
          <span className="font-mono text-xs font-bold text-gray-400">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

const CELL: React.CSSProperties = {
  padding: "8px 10px",
  fontSize: "13px",
  color: "#111827",
  borderRight: "1px solid #e5e7eb",
};
const TH: React.CSSProperties = {
  padding: "10px",
  fontSize: "10px",
  textTransform: "uppercase",
  letterSpacing: "0.1em",
  color: "#111827", // text-gray-900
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
  color: "#111827",
  outline: "none",
  fontFamily: "monospace",
  fontWeight: "bold",
  transition: "all 0.2s",
};

export default function MemoriaElectrica({
  projectId,
  licencia = "D",
}: {
  projectId?: string;
  licencia?: "A" | "B" | "C" | "D";
}) {
  const { activeProject } = useProject();
  const {
    rows,
    calculatedCircuits,
    summary,
    rawAudit,
    handleAddRow,
    handleUpdateRow,
    handleRemoveRow,
  } = useElectricalState(projectId);

  const calcById = React.useMemo(() => {
    const m = new Map<string, CircuitCalculated>();
    for (const c of calculatedCircuits) m.set(c.id, c);
    return m;
  }, [calculatedCircuits]);

  const overall = summary.overallStatus;

  // Validación de Licencia según potencia (RIC SEC N°01)
  const totalPowerKW = summary.totalInstalledW / 1000;
  const maxKwPorLicencia = { D: 10, C: 100, B: 500, A: Infinity };
  const limiteKw = maxKwPorLicencia[licencia];
  const isOverLicense = totalPowerKW > limiteKw;

  // RIC 18 y RIC 06 Obligatorios
  const [lat, setLat] = React.useState<number>(0);
  const [lng, setLng] = React.useState<number>(0);
  const [puestaTierraOhms, setPuestaTierraOhms] = React.useState<number>(20);
  const [syncingBOM, setSyncingBOM] = React.useState(false);

  const handleSyncBOM = async () => {
    if (!activeProject || !rawAudit?.bom || rawAudit.bom.length === 0) return;
    setSyncingBOM(true);
    try {
      await importarBOMElectricoAPresupuesto(activeProject.id, rawAudit.bom);
      alert("¡Cubicación (BOM) enviada exitosamente al Presupuesto Maestro!");
    } catch (e) {
      console.error(e);
      alert("Error al sincronizar la cubicación con el Presupuesto.");
    } finally {
      setSyncingBOM(false);
    }
  };

  const handleExportJSON = () => {
    if (!activeProject) return;
    const json = SecDeclaradorCompiler.compile(activeProject, rawAudit, {
      coordenadasWgs84: { lat, lng },
      puestaTierraOhms,
      metodoPuestaTierra: "Schlumberger",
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

    try {
      const zip = new JSZip();

      // 1. Añadir JSON e-Declarador
      const json = SecDeclaradorCompiler.compile(activeProject, rawAudit, {
        coordenadasWgs84: { lat, lng },
        puestaTierraOhms,
        metodoPuestaTierra: "Schlumberger",
      });
      zip.file(
        `TE1_${activeProject.nombre.replace(/\s+/g, "_")}.json`,
        JSON.stringify(json, null, 2),
      );

      // 2. Añadir Memoria PDF (Cargas)
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate({
        projectId: activeProject.id,
        projectName: activeProject.nombre,
        clientName: activeProject.cliente || "Cliente sin registrar",
        location: {
          lat: String(lat),
          lng: String(lng),
          address: activeProject.direccion || "Dirección no especificada",
        },
        date: new Date().toLocaleDateString("es-CL"),
        auditResult: rawAudit,
        sptData: {
          tipo: "Malla o Electrodo (según terreno)",
          resistividad: 100, // Valor referencial, se debe medir con telurómetro
          resistenciaEsperada: puestaTierraOhms,
        },
        bomData: rawAudit.bom,
      });
      const pdfBlob = doc.output("blob");
      zip.file(
        `Memoria_TE1_Cargas_${activeProject.nombre.replace(/\s+/g, "_")}.pdf`,
        pdfBlob,
      );

      // 2.1 Añadir Memoria PDF (Alimentador)
      try {
        const { estado: alimEstado } =
          await estadoHerramientaService.cargar<AlimentadorInput>(
            activeProject.id,
            "alimentador" as any,
          );
        if (alimEstado?.data) {
          const alimResult = ElectricalEngine.auditAlimentador(alimEstado.data);
          const alimGen = new AlimentadorMemoGenerator();
          const alimDoc = alimGen.generate({
            projectName: activeProject.nombre,
            date: new Date().toLocaleDateString("es-CL"),
            input: alimEstado.data,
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

      // 2.2 Añadir Memoria PDF (Puesta a Tierra)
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
            date: new Date().toLocaleDateString("es-CL"),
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

      // 3. Añadir Imágenes en carpetas ordenadas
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

      alert("¡Expediente ZIP compilado exitosamente!");
    } catch (error) {
      console.error("Error compilando ZIP:", error);
      alert("Hubo un error al generar el archivo ZIP.");
    }
  };

  const handleExportPDF = () => {
    if (!activeProject) return;

    try {
      const generator = new ElectricalMemoGenerator();
      const doc = generator.generate({
        projectId: activeProject.id,
        projectName: activeProject.nombre,
        clientName: activeProject.cliente || "Cliente sin registrar",
        location: {
          lat: String(lat || "0"),
          lng: String(lng || "0"),
          address: activeProject.direccion || "Dirección no especificada",
        },
        date: new Date().toLocaleDateString("es-CL"),
        auditResult: rawAudit,
        sptData: {
          tipo: "Malla o Electrodo (según terreno)",
          resistividad: 100, // Valor referencial, se debe medir con telurómetro
          resistenciaEsperada: puestaTierraOhms,
        },
        bomData: rawAudit.bom,
      });
      doc.save(`Memoria_TE1_${activeProject.nombre.replace(/\s+/g, "_")}.pdf`);
    } catch (err) {
      console.error("Error generating PDF:", err);
      alert("Hubo un error al generar el PDF.");
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 md:px-10 py-8 space-y-8 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-8 border-b-2 border-gray-900 pb-8">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 bg-[#F97316]" />
            <span className="font-mono text-[10px] font-black uppercase tracking-widest text-gray-500">
              Ingeniería / Eléctrica
            </span>
          </div>
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-mono font-black tracking-tighter text-gray-900 uppercase mb-4 leading-none">
            Cuadro de Cargas y Empalme
          </h1>
          <p className="font-mono text-xs text-gray-600 leading-relaxed max-w-2xl font-bold">
            CÁLCULO DE CONDUCTORES, PROTECCIONES Y CAÍDA DE TENSIÓN SEGÚN
            PLIEGOS RIC SEC N°01 AL N°19.
          </p>
        </div>

        {/* Status Box */}
        <div className="border-2 border-gray-900 bg-white p-5 flex flex-col md:flex-row items-stretch md:items-center gap-6 shadow-[4px_4px_0_0_#111827] xl:w-auto w-full">
          <div className="flex items-center gap-4 md:border-r-2 md:border-gray-900 md:pr-6">
            {overall === ComplianceStatus.OK ? (
              <CheckCircle2 size={32} className="text-emerald-500 shrink-0" />
            ) : (
              <ShieldAlert size={32} className="text-amber-500 shrink-0" />
            )}
            <div className="flex-1">
              <div className="font-mono text-[10px] uppercase font-black tracking-wider text-gray-500">
                Sistema {summary.systemType} · {summary.systemVoltage}V
              </div>
              <div
                className={`font-mono text-sm font-black uppercase mt-1 ${overall === ComplianceStatus.OK ? "text-emerald-600" : "text-amber-600"}`}
              >
                {STATUS_LABEL[overall]}
                {summary.activeAlerts > 0 &&
                  ` · ${summary.activeAlerts} alerta(s)`}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 md:min-w-[200px]">
            <button
              onClick={handleExportPDF}
              disabled={
                overall === ComplianceStatus.CRITICAL ||
                overall === ComplianceStatus.INCOMPLETE
              }
              className="flex items-center justify-center gap-2 bg-[#F97316] text-white px-3 py-3 font-mono text-[10px] font-black uppercase tracking-widest hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-2 border-gray-900 shadow-[2px_2px_0_0_#111827] w-full"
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
              className="flex items-center justify-center gap-2 bg-gray-900 text-white px-3 py-3 font-mono text-[10px] font-black uppercase tracking-widest hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed border-2 border-gray-900 shadow-[2px_2px_0_0_#F97316] w-full"
            >
              {syncingBOM ? "Sincronizando..." : "Enviar BOM a APU"}
            </button>
            {isOverLicense && (
              <span className="text-[10px] font-mono font-black px-2 py-1.5 text-center bg-red-600 text-white w-full border-2 border-red-900">
                ¡EXCEDE LICENCIA {licencia} ({limiteKw}kW)!
              </span>
            )}
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Potencia Instalada"
          value={fmt(summary.totalInstalledW)}
          unit="W"
          icon={Zap}
          accent="#3b82f6"
        />
        <KpiCard
          label="Demanda Máxima"
          value={fmt(summary.maxDemandW)}
          unit="W"
          icon={Gauge}
          accent="#a855f7"
        />
        <KpiCard
          label="Corriente Total"
          value={fmt(summary.totalCurrentA, 1)}
          unit="A"
          icon={Zap}
          accent="#f59e0b"
        />
        <KpiCard
          label="Circuitos Conformes"
          value={`${rawAudit.complianceSummary.compliantCircuits}/${rawAudit.complianceSummary.totalCircuits}`}
          icon={CheckCircle2}
          accent="#10b981"
        />
      </div>

      {/* Evaluación Normativa RIC Global */}
      {rawAudit.complianceSummary.ricRules &&
        rawAudit.complianceSummary.ricRules.length > 0 && (
          <section className="border-2 border-gray-900 bg-white">
            <div className="flex items-center justify-between px-6 py-4 border-b-2 border-gray-900 bg-gray-900">
              <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-white">
                Evaluación Normativa (Auditoría RIC)
              </h2>
            </div>
            <div className="p-6 grid grid-cols-1 gap-4">
              {rawAudit.complianceSummary.ricRules.map((rule: any) => {
                if (rule.estado === "conforme") return null;

                const isError = rule.estado === "no_conforme";
                return (
                  <div
                    key={rule.id}
                    className={`flex items-start gap-4 p-4 border-2 border-gray-900 bg-white shadow-[4px_4px_0_0_#111827]`}
                  >
                    <div
                      className={`shrink-0 w-8 h-8 flex items-center justify-center font-bold text-lg border-2 border-gray-900 ${isError ? "bg-red-500 text-white" : "bg-[#F97316] text-white"}`}
                    >
                      {isError ? "✗" : "!"}
                    </div>
                    <div>
                      <div className="text-gray-900 font-medium mb-1">
                        {rule.res.msg}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="font-mono text-[10px] bg-gray-200 text-gray-700 px-2 py-1 rounded">
                          {rule.ref}
                        </span>
                        <span className="font-mono text-[9px] uppercase tracking-widest text-gray-500 border border-gray-300 px-2 py-1 rounded">
                          {rule.ambito}
                        </span>
                      </div>
                      {rule.res.det && (
                        <div className="mt-2 text-sm text-gray-500 font-mono">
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

      {/* Inputs Obligatorios RIC 18 y RIC 06 */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 border-2 border-gray-900 bg-white p-6 shadow-[4px_4px_0_0_#111827]">
        <div>
          <label className="block font-mono text-[11px] font-bold uppercase tracking-widest text-gray-900 mb-2">
            Latitud WGS84 (Art 6.3.5)
          </label>
          <input
            type="number"
            value={lat}
            onChange={(e) => setLat(parseFloat(e.target.value) || 0)}
            className="w-full p-2 border-2 border-gray-900 rounded-none font-mono text-sm focus:outline-none focus:ring-0 focus:border-[#F97316]"
            placeholder="-33.4489"
          />
        </div>
        <div>
          <label className="block font-mono text-[11px] font-bold uppercase tracking-widest text-gray-900 mb-2">
            Longitud WGS84 (Art 6.3.5)
          </label>
          <input
            type="number"
            value={lng}
            onChange={(e) => setLng(parseFloat(e.target.value) || 0)}
            className="w-full p-2 border-2 border-gray-900 rounded-none font-mono text-sm focus:outline-none focus:ring-0 focus:border-[#F97316]"
            placeholder="-70.6693"
          />
        </div>
        <div>
          <label className="block font-mono text-[11px] font-bold uppercase tracking-widest text-gray-900 mb-2">
            Medición Puesta Tierra (RIC 06)
          </label>
          <div className="flex items-center border-2 border-gray-900 focus-within:border-[#F97316]">
            <input
              type="number"
              value={puestaTierraOhms}
              onChange={(e) =>
                setPuestaTierraOhms(parseFloat(e.target.value) || 0)
              }
              className="w-full p-2 font-mono text-sm outline-none border-none rounded-none"
              placeholder="15.5"
            />
            <span className="px-3 py-2 font-mono font-bold text-white bg-gray-900 border-l-2 border-gray-900">
              Ω
            </span>
          </div>
        </div>
      </section>

      {/* Unified Excel-like Table */}
      <section className="border border-gray-200 bg-white">
        <div className="flex items-center justify-between px-6 py-4 border-b-2 border-gray-900 bg-[#F97316] text-white">
          <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-white">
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
                    borderBottom: "2px solid #111827",
                    background: "#f3f4f6",
                  }}
                >
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      borderRight: "2px solid #111827",
                    }}
                    colSpan={6}
                  >
                    DATOS DEL CIRCUITO (ENTRADA)
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      background: "#111827",
                      color: "#F97316",
                    }}
                    colSpan={6}
                  >
                    CÁLCULO AUTOMÁTICO (SALIDA)
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      borderLeft: "2px solid #111827",
                    }}
                  ></th>
                </tr>
                <tr style={{ borderBottom: "2px solid #111827" }}>
                  <th style={{ ...TH, verticalAlign: "middle" }} rowSpan={2}>
                    CTO N° / Tipo
                  </th>
                  <th style={{ ...TH, verticalAlign: "middle" }} rowSpan={2}>
                    Ubicación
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
                      borderRight: "2px solid #111827",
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
                      borderBottom: "2px solid #111827",
                      background: "#f3f4f6",
                    }}
                    colSpan={2}
                  >
                    PROTECCIONES
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      borderBottom: "2px solid #111827",
                      background: "#f3f4f6",
                    }}
                    colSpan={2}
                  >
                    CANALIZACIÓN
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "right",
                      verticalAlign: "middle",
                      background: "#f3f4f6",
                    }}
                    rowSpan={2}
                  >
                    ΔV (%)
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      verticalAlign: "middle",
                      background: "#f3f4f6",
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
                      borderLeft: "2px solid #111827",
                    }}
                    rowSpan={2}
                  ></th>
                </tr>
                <tr style={{ borderBottom: "2px solid #111827" }}>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      background: "#f3f4f6",
                    }}
                  >
                    DIF.
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      background: "#f3f4f6",
                    }}
                  >
                    DISY.
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      background: "#f3f4f6",
                    }}
                  >
                    COND. mm²
                  </th>
                  <th
                    style={{
                      ...TH,
                      textAlign: "center",
                      background: "#f3f4f6",
                    }}
                  >
                    DUCTO Ø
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
                      Sin circuitos. Agrega el primero para calcular el cuadro
                      de cargas.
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
                          <div className="text-xs font-mono font-bold text-gray-500 mb-1">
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
                              handleUpdateRow(r.id, "ubicacion", e.target.value)
                            }
                            style={{
                              ...inputStyle,
                              fontSize: "11px",
                              padding: "8px 10px",
                            }}
                            placeholder="Ubicación"
                            className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500"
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
                                title="Portalámparas"
                                className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500 border-b border-gray-200"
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
                                className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500 border-b border-gray-200"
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
                                className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500 border-b border-gray-200"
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
                              className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500"
                            />
                          )}
                        </td>
                        <td style={{ ...CELL, width: 100 }}>
                          <input
                            type="number"
                            value={r.powerW}
                            onChange={(e) =>
                              handleUpdateRow(r.id, "powerW", e.target.value)
                            }
                            style={{
                              ...inputStyle,
                              textAlign: "center",
                              fontWeight: "bold",
                            }}
                            placeholder="1200"
                            className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500"
                          />
                        </td>
                        <td style={{ ...CELL, width: 80 }}>
                          <input
                            type="number"
                            value={r.lengthM}
                            onChange={(e) =>
                              handleUpdateRow(r.id, "lengthM", e.target.value)
                            }
                            style={{ ...inputStyle, textAlign: "center" }}
                            placeholder="15"
                            className="hover:bg-gray-100 focus:bg-orange-50 focus:ring-1 focus:ring-orange-500"
                          />
                        </td>
                        <td
                          style={{
                            ...CELL,
                            width: 90,
                            borderRight: "2px solid #e5e7eb",
                          }}
                        >
                          <select
                            value={r.phases}
                            onChange={(e) =>
                              handleUpdateRow(r.id, "phases", e.target.value)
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
                                background: "#fff7ed",
                              }}
                            >
                              {c.spec.diferencialLabel || "N/A"}
                            </td>
                            <td
                              style={{
                                ...CELL,
                                textAlign: "center",
                                background: "#fff7ed",
                              }}
                            >
                              <span className="font-bold text-gray-900">
                                {c.spec.breakerLabel}
                              </span>
                            </td>
                            <td
                              style={{
                                ...CELL,
                                textAlign: "center",
                                background: "#fff7ed",
                              }}
                            >
                              <span style={{ fontWeight: 700 }}>
                                {fmt(c.spec.sectionMm2, 1)}
                              </span>
                              <span className="text-[10px] text-gray-500 ml-1">
                                mm² {c.spec.conductorTipo}
                              </span>
                            </td>
                            <td
                              style={{
                                ...CELL,
                                textAlign: "center",
                                background: "#fff7ed",
                              }}
                            >
                              {c.spec.canalizacionId?.toUpperCase() || "PVC"}
                            </td>
                            <td
                              style={{
                                ...CELL,
                                textAlign: "right",
                                background: "#fff7ed",
                                color: dvExceeds
                                  ? "#ef4444"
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
                                background: "#fff7ed",
                              }}
                            >
                              <span
                                className="inline-block text-[10px] font-bold px-2 py-1 rounded-md"
                                style={{
                                  background: `${STATUS_COLOR[st]}1a`,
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
                              background: "#fff7ed",
                              color: "#9ca3af",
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
                            borderLeft: "2px solid #e5e7eb",
                          }}
                        >
                          <button
                            onClick={() => handleRemoveRow(r.id)}
                            aria-label="Eliminar circuito"
                            style={{
                              color: "#ef4444",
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
                        <tr style={{ borderBottom: "2px solid #111827" }}>
                          <td
                            colSpan={6}
                            style={{ borderRight: "2px solid #111827" }}
                          ></td>
                          <td
                            colSpan={7}
                            style={{
                              padding: "8px 12px",
                              background: "#fef2f2",
                              borderLeft: "2px solid #111827",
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
                {/* Botón de agregar circuito al final de la tabla */}
                <tr>
                  <td colSpan={13} style={{ padding: "0" }}>
                    <button
                      onClick={handleAddRow}
                      className="w-full flex items-center justify-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest bg-gray-100 text-gray-700 py-4 hover:bg-[#F97316] hover:text-white transition-colors border-t-2 border-gray-900"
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

      {/* Resumen de cumplimiento normativo */}
      {rawAudit.complianceSummary.infractions.length > 0 && (
        <section className="border-2 border-gray-900 bg-red-50 p-6 shadow-[4px_4px_0_0_#ef4444]">
          <div className="flex items-center gap-3 mb-4">
            <ShieldAlert size={20} className="text-red-600" />
            <h2 className="font-mono text-[13px] font-black uppercase tracking-widest text-red-900">
              Infracciones normativas detectadas (
              {rawAudit.complianceSummary.infractions.length})
            </h2>
          </div>
          <ul className="space-y-3">
            {rawAudit.complianceSummary.infractions.map((inf, i) => (
              <li
                key={i}
                className="flex items-start gap-2 font-mono text-[12px] text-red-900 border-b border-red-200 pb-2"
              >
                <span className="font-bold">{inf.circuitName}:</span>
                <span>{inf.infraction}</span>
                <span className="ml-auto font-mono text-[10px] font-bold px-2 py-0.5 border-2 border-red-900 text-white bg-red-600">
                  {inf.ref}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p
        className="text-[11px] text-center"
        style={{ color: "var(--text-muted)", marginBottom: "2rem" }}
      >
        Cálculo automático según Pliegos RIC SEC vigentes. Los cambios se
        guardan en el proyecto a medida que editas.
      </p>

      {/* SEC IMAGE UPLOADER */}
      <SecImageUploader
        onCompile={handleCompileZIP}
        disabled={
          overall === ComplianceStatus.CRITICAL ||
          overall === ComplianceStatus.INCOMPLETE
        }
      />
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
    </div>
  );
}
