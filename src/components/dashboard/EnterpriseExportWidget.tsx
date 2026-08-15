"use client";

import { useState } from "react";
import { DownloadCloud, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ExportService } from "@/lib/services/ExportService";
import { HRRepository } from "@/lib/repositories/HRRepository";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { useAuth } from "@/contexts/AuthContext";

export function EnterpriseExportWidget() {
  const { sesion } = useAuth();
  const [loading, setLoading] = useState<string | null>(null);

  /*
   * RETIRADO 2026-08-13 — botón "Test PDF Contrato".
   *
   * Generaba un PDF de contrato laboral con datos ficticios HARDCODEADOS
   * ("Juan Carlos Pérez Soto", RUT 12.345.678-9, sueldo 850.000, empresa
   * "Constructora XYZ" RUT 76.000.000-1), ignorando por completo los datos
   * reales de la organización. Estaba montado en el dashboard PRINCIPAL, es
   * decir, en la primera pantalla que ve cualquier usuario en producción.
   *
   * Era una herramienta de desarrollo dejada en la aplicación. Un contrato de
   * trabajo con datos inventados es un documento peligroso de tener a un clic:
   * la emisión real vive en `/dashboard/rrhh/contratos`, con el trabajador y
   * la empresa verdaderos. Se elimina en vez de "arreglarse" porque este widget
   * es de exportaciones rápidas, no el lugar donde se emiten contratos.
   */

  /**
   * Genera el Libro de Remuneraciones Electrónico del mes en curso.
   *
   * ⚠️ CORREGIDO 2026-08-13 (P1-1) — ANTES ESTO ERA UNA MENTIRA.
   *
   * El cuerpo completo de esta función era:
   *
   *     await new Promise(resolve => setTimeout(resolve, 1000));
   *     toast.success("Archivo LRE Exportado correctamente",
   *                   { description: "Se ha enviado al correo de RRHH." });
   *
   * No generaba archivo ni enviaba correo alguno. El LRE es una obligación
   * mensual e ineludible ante la Dirección del Trabajo, así que el riesgo no
   * era la ausencia de la función: era la CONFIRMACIÓN FALSA. Un usuario que
   * ve "Exportado correctamente" deja de presentarlo, creyendo que ya cumplió.
   *
   * `ExportService.generateLREFile()` ya existía, completo y con validación de
   * RUT, sin ningún consumidor. Aquí simplemente se enchufa.
   */
  const handleExportLRE = async () => {
    if (!sesion?.organizationId) {
      toast.error("No hay una organización activa en la sesión.");
      return;
    }
    setLoading("lre");
    try {
      const periodo = new Date().toISOString().slice(0, 7); // YYYY-MM

      const [liquidaciones, perfil] = await Promise.all([
        new HRRepository().listLiquidacionesPorPeriodo(sesion.organizationId, periodo),
        organizacionRepository.getPerfil(sesion.organizationId),
      ]);

      if (liquidaciones.length === 0) {
        // Se informa y se detiene: generar un LRE vacío y llamarlo éxito sería
        // repetir el problema que esta corrección viene a eliminar.
        toast.error(`Sin liquidaciones emitidas para el período ${periodo}`, {
          description: "Cierra la nómina del mes antes de generar el LRE.",
        });
        return;
      }

      const empresaRut = (perfil as { rut?: string } | null)?.rut;
      if (!empresaRut) {
        toast.error("Falta el RUT de la empresa", {
          description: "Complétalo en Mi Empresa → Perfil antes de generar el LRE.",
        });
        return;
      }

      const csv = ExportService.generateLREFile(liquidaciones, empresaRut);

      // Descarga real en el navegador. No hay envío por correo — decirlo sería
      // volver a prometer algo que el sistema no hace.
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `LRE_${periodo}.csv`;
      a.click();
      URL.revokeObjectURL(url);

      toast.success(`LRE ${periodo} generado`, {
        description: `${liquidaciones.length} liquidaciones. Revísalo antes de presentarlo a la DT.`,
      });
    } catch (error) {
      toast.error("Error generando el LRE", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setLoading(null);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl p-5 flex flex-col justify-between h-full relative group"
    >
      <div className="flex items-center gap-2 mb-4">
        <DownloadCloud className="text-blue-500" size={18} />
        <h3 className="text-[11px] font-bold text-[var(--text-muted)] uppercase tracking-[0.14em]">
          Exportaciones Rápidas
        </h3>
      </div>

      <div className="flex flex-col gap-3">
        <button
          onClick={handleExportLRE}
          disabled={loading !== null}
          className="flex items-center justify-between p-3 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 rounded-xl transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-3">
            <DownloadCloud size={16} className="text-indigo-500" />
            <span className="text-[13px] font-bold text-indigo-800 dark:text-indigo-100">Generar LRE Mensual</span>
          </div>
          {loading === "lre" && <Loader2 size={14} className="animate-spin text-indigo-400" />}
        </button>
      </div>
    </motion.div>
  );
}
