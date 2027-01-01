"use client";

/**
 * Paso «Documentos» del flujo guiado de Gas.
 *
 * Genera la Memoria Técnica de Gas (DS N°66/2007 SEC) usando GasMemoGenerator,
 * lista de materiales (BOM) y el Isométrico.
 * Cumple la regla de oro: sólo ofrece documentos reales que tienen generador activo.
 */

import { formatFechaCL } from "@/lib/formato";
import { useState } from "react";
import { toast } from "sonner";
import { FileText, Download, Loader2, AlertCircle, Layers } from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";
import { useMemoExport } from "@/hooks/useMemoExport";
import { estadoHerramientaService } from "@/lib/services/estadoHerramientaService";
import { BOMService } from "@/lib/services/bomService";
import type { GasTramoDomainInput } from "@/lib/domain/gas/types";
import type { GasType } from "@/lib/engines/gas";

/** Red de gas guardada con el proyecto (herramienta «gas-proyecto»). */
interface RedGasGuardada {
  tramos?: GasTramoDomainInput[];
  gasType?: string;
}

interface Props {
  projectId: string;
  datosProyecto: DatosProyectoIng;
  bloqueo?: string | null;
  artefactosCount: number;
  tramosCount: number;
}

export default function PasoDocumentosGas({
  projectId,
  datosProyecto,
  bloqueo,
  artefactosCount,
  tramosCount,
}: Props) {
  const [generandoPDF, setGenerandoPDF] = useState(false);
  const { exportPdf } = useMemoExport("gas");

  const handleDescargarPDF = async () => {
    if (bloqueo) {
      toast.error(bloqueo);
      return;
    }
    setGenerandoPDF(true);
    // BOM real de la red guardada en el proyecto; sin tramos declarados va
    // sin materiales (no se inventan). El equipo GLP dimensionado no se
    // persiste: ese export completo sigue vivo en el paso Red.
    let bomData: ReturnType<typeof BOMService.extractFromGasDDD> = [];
    try {
      const { estado } = await estadoHerramientaService.cargar<RedGasGuardada>(
        projectId,
        "gas-proyecto",
      );
      const red = estado?.data;
      if (red && Array.isArray(red.tramos) && red.tramos.length > 0) {
        const gasType: GasType =
          red.gasType === "GN" || red.gasType === "GC" ? red.gasType : "GLP";
        bomData = BOMService.extractFromGasDDD(red.tramos, gasType);
      }
    } catch (err) {
      console.error("No se pudo leer la red guardada para el BOM:", err);
    }
    try {
      const ok = await exportPdf(
        {
          projectId,
          projectName: datosProyecto.direccion || "Proyecto de Gas",
          clientName: datosProyecto.propietario || "Propietario",
          location: {
            lat: "",
            lng: "",
            address: datosProyecto.direccion || "Chile",
          },
          date: formatFechaCL(new Date()),
          profesional: datosProyecto.profesionales[0]?.nombre || undefined,
          bomData,
        },
        `Memoria_Gas_DS66_${projectId}.pdf`,
      );
      if (!ok) {
        // Sin plan Pro o sin sesión: generador local con el mismo BOM.
        const { GasMemoGenerator } = await import(
          "@/lib/services/pdf/generators/GasMemoGenerator"
        );
        const gen = new GasMemoGenerator();
        const doc = gen.generate({
          projectId,
          projectName: datosProyecto.direccion || "Proyecto de Gas",
          clientName: datosProyecto.propietario || "Propietario",
          location: {
            lat: "",
            lng: "",
            address: datosProyecto.direccion || "Chile",
          },
          date: formatFechaCL(new Date()),
          profesional: datosProyecto.profesionales[0]?.nombre || "Proyectista",
          bomData,
        });
        await doc.save(`Memoria_Gas_DS66_${projectId}.pdf`);
        toast.success("Memoria técnica generada localmente");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error al generar memoria técnica de gas");
    } finally {
      setGenerandoPDF(false);
    }
  };

  return (
    <div className="grid gap-6">
      {bloqueo && (
        <B2BPanel relleno="normal" className="border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-caption text-[var(--status-error)]">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{bloqueo}</span>
          </div>
        </B2BPanel>
      )}

      {/* Grid de documentos disponibles */}
      <div className="grid gap-4 @md:grid-cols-2">
        {/* Documento 1: Memoria técnica oficial */}
        <B2BPanel relleno="normal" className="flex flex-col justify-between">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <FileText size={20} className="text-[var(--primary)]" />
              <B2BBadge tono="ok">Disponible</B2BBadge>
            </div>
            <h4 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Memoria Técnica de Gas (DS N°66)
            </h4>
            <p className="text-caption text-[var(--text-secondary)]">
              Cálculo de red interior, caída de presión Renouard, diámetros y accesorios
              según DS N°66/2007 SEC.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="font-mono text-caption text-[var(--text-muted)]">
              Formato: PDF oficial
            </span>
            <B2BButton
              variant="primary"
              disabled={generandoPDF || !!bloqueo}
              onClick={handleDescargarPDF}
              className="gap-2"
            >
              {generandoPDF ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              Generar Memoria
            </B2BButton>
          </div>
        </B2BPanel>

        {/* Documento 2: BOM e Isométrico */}
        <B2BPanel relleno="normal" className="flex flex-col justify-between">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Layers size={20} className="text-[var(--primary)]" />
              <B2BBadge tono="neutro">En herramienta</B2BBadge>
            </div>
            <h4 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Isométrico y Lista de Materiales (BOM)
            </h4>
            <p className="text-caption text-[var(--text-secondary)]">
              La memoria incluye la lista de materiales de la red declarada:
              cañerías por diámetro (Cobre/PE), llaves de paso, codos y tees.
              El isométrico se exporta desde el paso Red.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="font-mono text-caption text-[var(--text-muted)]">
              {tramosCount} tramos · {artefactosCount} artefactos
            </span>
            <span className="font-mono text-caption text-[var(--text-secondary)]">
              Incluida en la memoria
            </span>
          </div>
        </B2BPanel>
      </div>

      {/* Nota de presentación oficial ante SEC */}
      <B2BPanel relleno="normal" className="text-cuerpo text-[var(--text-secondary)]">
        <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Requisitos para presentación en la SEC
        </p>
        <p className="mt-2 text-caption">
          La inscripción de instalaciones de gas ante la Superintendencia de Electricidad y
          Combustibles (SEC) requiere formulario oficial TC6 / TE2 y la firma y número de
          licencia del instalador de gas clase A, B o C según corresponda a la potencia y etapa.
        </p>
      </B2BPanel>
    </div>
  );
}
