"use client";

/**
 * Paso «Documentos» del flujo guiado Sanitario.
 *
 * Genera la Memoria Sanitaria oficial (RIDAA DS MOP N°50 / NCh 2485)
 * usando SanitarioMemoGenerator y lista de materiales (BOM).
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

interface Props {
  projectId: string;
  datosProyecto: DatosProyectoIng;
  bloqueo?: string | null;
  artefactosAguaCount: number;
  tramosAlcantarilladoCount: number;
}

export default function PasoDocumentosSanitario({
  projectId,
  datosProyecto,
  bloqueo,
  artefactosAguaCount,
  tramosAlcantarilladoCount,
}: Props) {
  const [generandoPDF, setGenerandoPDF] = useState(false);
  const { exportPdf } = useMemoExport("sanitario");

  const handleDescargarPDF = async () => {
    if (bloqueo) {
      toast.error(bloqueo);
      return;
    }
    setGenerandoPDF(true);
    try {
      // El BOM del generador server-side requiere los resultados del motor
      // hidráulico (TramoAPResult), que no se persisten: la lista de
      // materiales completa se exporta desde la herramienta (Agua/AS).
      // Aquí va vacío en lugar de inventar materiales.
      const ok = await exportPdf(
        {
          projectId,
          projectName: datosProyecto.direccion || "Proyecto Sanitario",
          clientName: datosProyecto.propietario || "Propietario",
          location: {
            lat: "",
            lng: "",
            address: datosProyecto.direccion || "Chile",
          },
          date: formatFechaCL(new Date()),
          bomData: [],
        },
        `Memoria_Sanitaria_RIDAA_${projectId}.pdf`,
      );
      if (!ok) {
        // Sin plan Pro o sin sesión: generador local.
        const { SanitarioMemoGenerator } = await import(
          "@/lib/services/pdf/generators/SanitarioMemoGenerator"
        );
        const gen = new SanitarioMemoGenerator();
        const doc = gen.generate({
          projectId,
          projectName: datosProyecto.direccion || "Proyecto Sanitario",
          clientName: datosProyecto.propietario || "Propietario",
          location: {
            lat: "",
            lng: "",
            address: datosProyecto.direccion || "Chile",
          },
          date: formatFechaCL(new Date()),
          bomData: [],
        });
        await doc.save(`Memoria_Sanitaria_RIDAA_${projectId}.pdf`);
        toast.success("Memoria sanitaria generada localmente");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error al generar memoria técnica sanitaria");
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

      <div className="grid gap-4 @md:grid-cols-2">
        {/* Documento 1: Memoria Técnica RIDAA */}
        <B2BPanel relleno="normal" className="flex flex-col justify-between">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <FileText size={20} className="text-[var(--primary)]" />
              <B2BBadge tono="ok">Disponible</B2BBadge>
            </div>
            <h4 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Memoria Técnica Sanitaria (RIDAA)
            </h4>
            <p className="text-caption text-[var(--text-secondary)]">
              Memoria de cálculo de agua potable (QI/QMP), alcantarillado (UEH y pendientes),
              y verificación de los artículos del RIDAA DS MOP N°50.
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

        {/* Documento 2: Planilla de cotas y materiales */}
        <B2BPanel relleno="normal" className="flex flex-col justify-between">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Layers size={20} className="text-[var(--primary)]" />
              <B2BBadge tono="neutro">En herramienta</B2BBadge>
            </div>
            <h4 className="font-mono text-cuerpo font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Planilla de Cámaras y Materiales (BOM)
            </h4>
            <p className="text-caption text-[var(--text-secondary)]">
              Resumen de cotas de radier/terreno en cámaras CI, longitud de colectores
              y lista de tuberías y fittings.
            </p>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="font-mono text-caption text-[var(--text-muted)]">
              {artefactosAguaCount} art. AP · {tramosAlcantarilladoCount} tramos AS
            </span>
            <span className="font-mono text-caption text-[var(--text-secondary)]">
              Exportable desde el paso Agua/Alcantarillado
            </span>
          </div>
        </B2BPanel>
      </div>

      <B2BPanel relleno="normal" className="text-cuerpo text-[var(--text-secondary)]">
        <p className="font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Requisitos para presentación municipal (DOM / Empresa Sanitaria)
        </p>
        <p className="mt-2 text-caption">
          La aprobación del proyecto informativo o definitivo ante la empresa sanitaria
          (Aguas Andinas, Esval, Essbio, etc.) y la DOM requiere la firma de un Ingeniero
          Civil o Constructor Civil con patrocinio profesional vigente.
        </p>
      </B2BPanel>
    </div>
  );
}
