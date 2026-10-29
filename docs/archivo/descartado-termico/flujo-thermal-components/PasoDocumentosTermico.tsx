"use client";

/**
 * Paso «Documentos» del flujo guiado Térmico.
 *
 * Genera la Memoria Técnica de Acondicionamiento Térmico (NCh 853 / OGUC 4.1.10)
 * usando ThermalMemoGenerator, inyectando los datos reales del proyecto
 * (propietario, arquitecto/profesional, dirección) desde los datos comunes.
 */

import { useState } from "react";
import { toast } from "sonner";
import { FileText, Download, Loader2, AlertCircle, Layers } from "lucide-react";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import { B2BBadge } from "@/components/b2b/B2BBadge";
import type { DatosProyectoIng } from "@/lib/ingenieria/datosProyecto";
import { useThermalStore } from "@/hooks/useThermalStore";
import { ThermalMemoGenerator } from "@/lib/services/pdf/generators/ThermalMemoGenerator";

interface Props {
  projectId: string;
  datosProyecto: DatosProyectoIng;
  bloqueo?: string | null;
  elementosCount: number;
}

export default function PasoDocumentosTermico({
  projectId,
  datosProyecto,
  bloqueo,
  elementosCount,
}: Props) {
  const [generandoPDF, setGenerandoPDF] = useState(false);
  const resultado = useThermalStore((s) => s.resultado);

  const handleDescargarPDF = async () => {
    if (bloqueo) {
      toast.error(bloqueo);
      return;
    }
    setGenerandoPDF(true);
    try {
      const gen = new ThermalMemoGenerator();
      const doc = gen.generate({
        projectId,
        projectName: datosProyecto.direccion || "Proyecto de Aislación Térmica",
        clientName: datosProyecto.propietario || "Propietario Mandante",
        profesional:
          datosProyecto.profesionales[0]?.nombre || "Arquitecto Patrocinante",
        location: {
          address: datosProyecto.direccion || datosProyecto.comuna || "Chile",
        },
        date: new Date().toLocaleDateString("es-CL"),
        resultado,
      });
      doc.save(`Memoria_Termica_NCh853_${projectId}.pdf`);
      toast.success("Memoria técnica térmica generada correctamente");
    } catch (err) {
      console.error(err);
      toast.error("Error al generar memoria térmica");
    } finally {
      setGenerandoPDF(false);
    }
  };

  return (
    <div className="grid gap-6">
      {bloqueo && (
        <B2BPanel className="border-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] p-4 text-xs text-[var(--status-error)]">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{bloqueo}</span>
          </div>
        </B2BPanel>
      )}

      <div className="grid gap-4 @md:grid-cols-2">
        {/* Documento 1: Memoria oficial */}
        <B2BPanel className="flex flex-col justify-between p-5">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <FileText size={20} className="text-[var(--primary)]" />
              <B2BBadge tono="ok">Disponible</B2BBadge>
            </div>
            <h4 className="font-mono text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Memoria de Acondicionamiento Térmico (NCh 853)
            </h4>
            <p className="text-xs text-[var(--text-secondary)]">
              Cálculo de transmitancia térmica U por elemento de la envolvente,
              superficie de vidriado y verificación OGUC Art. 4.1.10.
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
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

        {/* Documento 2: Ficha técnica de elementos */}
        <B2BPanel className="flex flex-col justify-between p-5">
          <div className="grid gap-2">
            <div className="flex items-center justify-between">
              <Layers size={20} className="text-[var(--primary)]" />
              <B2BBadge tono="neutro">En memoria</B2BBadge>
            </div>
            <h4 className="font-mono text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Ficha de Capas y Soluciones Constructivas
            </h4>
            <p className="text-xs text-[var(--text-secondary)]">
              Detalle de espesores, conductividades térmicas $\lambda$ (W/mK) y
              resistencias térmicas $R_{100}$ por material.
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              {elementosCount} elementos en envolvente
            </span>
            <span className="font-mono text-[10px] text-[var(--text-secondary)]">
              Incluido en Memoria PDF
            </span>
          </div>
        </B2BPanel>
      </div>

      <B2BPanel className="p-4 text-sm text-[var(--text-secondary)]">
        <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
          Requisitos para presentación en expediente DOM
        </p>
        <p className="mt-2 text-xs">
          El informe de cumplimiento del Art. 4.1.10 de la OGUC debe ser suscrito por
          el arquitecto patrocinante del proyecto y adjuntarse a la solicitud de permiso
          de edificación ante la Dirección de Obras Municipales.
        </p>
      </B2BPanel>
    </div>
  );
}
