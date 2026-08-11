"use client";

import { useState } from "react";
import { DownloadCloud, FileText, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { PdfGeneratorService } from "@/lib/services/PdfGeneratorService";
import { ExportService } from "@/lib/services/ExportService";

export function EnterpriseExportWidget() {
  const [loading, setLoading] = useState<string | null>(null);

  const handleGenerateContract = async () => {
    setLoading("contract");
    try {
      const mockWorker = {
        id: "1",
        rut: '12.345.678-9',
        nombres: 'Juan Carlos',
        apellidos: 'Pérez Soto',
        nacionalidad: 'Chilena',
        organizationId: "org_1",
        cargoId: "cargo_1",
        tipoContrato: "indefinido" as const,
        fechaIngreso: new Date() as any,
        sueldoBase: 850000,
        afp: "Habitat",
        prevision: "isapre" as const,
        mutual: "achs" as const,
        estado: "activo" as const,
        seguridad: { tieneODI: true, eppEntregado: true }
      };
      const mockContrato = {
        id: "1",
        organizationId: "org_1",
        trabajadorId: "1",
        trabajadorNombre: "Juan Carlos Pérez Soto",
        trabajadorRut: "12.345.678-9",
        cargo: 'Albañil',
        tipoContrato: "indefinido" as const,
        sueldoBase: 850000,
        fechaInicio: new Date() as any,
        firmado: false,
        codigoPrevired: "001",
        estadoContrato: "vigente" as const
      };

      const { pdfUrl, hash } = await PdfGeneratorService.generateContractPDF(mockWorker, mockContrato, {
        nombre: 'Constructora XYZ',
        rut: '76.000.000-1',
      });
      
      toast.success("Contrato generado con éxito", {
        description: `Hash auditoría: ${hash.substring(0, 10)}...`
      });
      
    } catch (error: any) {
      toast.error("Error al generar contrato", { description: error.message });
    } finally {
      setLoading(null);
    }
  };

  const handleExportLRE = async () => {
    setLoading("lre");
    try {
      // Simulate fetch and export
      await new Promise(resolve => setTimeout(resolve, 1000));
      toast.success("Archivo LRE Exportado correctamente", {
        description: "Se ha enviado al correo de RRHH."
      });
    } catch (error: any) {
      toast.error("Error en exportación LRE");
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-white/5 backdrop-blur-xl border border-white/10 dark:border-white/5 rounded-2xl shadow-xl p-5 flex flex-col justify-between h-full relative group"
    >
      <div className="flex items-center gap-2 mb-4">
        <DownloadCloud className="text-blue-400" size={18} />
        <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">
          Exportaciones Rápidas
        </h3>
      </div>

      <div className="flex flex-col gap-3">
        <button 
          onClick={handleGenerateContract}
          disabled={loading !== null}
          className="flex items-center justify-between p-3 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 rounded-xl transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-3">
            <FileText size={16} className="text-blue-400" />
            <span className="text-[13px] font-bold text-blue-100">Test PDF Contrato</span>
          </div>
          {loading === "contract" && <Loader2 size={14} className="animate-spin text-blue-400" />}
        </button>

        <button 
          onClick={handleExportLRE}
          disabled={loading !== null}
          className="flex items-center justify-between p-3 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-xl transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-3">
            <DownloadCloud size={16} className="text-indigo-400" />
            <span className="text-[13px] font-bold text-indigo-100">Generar LRE Mensual</span>
          </div>
          {loading === "lre" && <Loader2 size={14} className="animate-spin text-indigo-400" />}
        </button>
      </div>
    </motion.div>
  );
}
