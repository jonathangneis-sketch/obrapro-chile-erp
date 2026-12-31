"use client";

import React from "react";
import { FileText } from "lucide-react";
import { Boton, ErrorCarga, Esqueleto, Lista, Seccion } from "@/components/portal/ui";
import { fechaLarga } from "@/lib/portal/fechas";
import { textoVigencia } from "@/lib/portal/documentos/empresa";
import { FilaDocumento } from "./FilaDocumento";

export interface DocumentoEmpresaDTO {
  tipo: string;
  titulo: string;
  descripcion: string;
  vencimiento: string | null;
  actualizadoEn: string | null;
  rutaArchivo: string;
}

export function SeccionEmpresa({
  documentos,
  cargando,
  error,
  onReintentar,
  descargando,
  onVer,
}: {
  documentos: DocumentoEmpresaDTO[] | null;
  cargando: boolean;
  error: string | null;
  onReintentar: () => void;
  descargando: string | null;
  /** Abre el documento en la vista previa; desde ahí se descarga. */
  onVer: (clave: string, ruta: string, nombreBase: string, titulo: string) => void;
}) {
  return (
    <Seccion titulo="De la empresa">
      {!documentos && (error ? <ErrorCarga mensaje={error} onReintentar={onReintentar} /> : cargando ? <Esqueleto filas={2} alto={110} /> : null)}

      {documentos && documentos.length === 0 && (
        <Lista>
          <p className="p-4 text-[14px] leading-relaxed text-[var(--pt-text-muted)]">
            Tu empresa aún no ha subido el reglamento interno ni la póliza de la mutual. Puedes pedirlos a Recursos Humanos.
          </p>
        </Lista>
      )}

      {documentos && documentos.length > 0 && (
        <Lista>
          {documentos.map((d) => {
            const vigencia = textoVigencia(d.vencimiento);
            const actualizado = fechaLarga(d.actualizadoEn, "");
            return (
              <FilaDocumento
                key={d.tipo}
                titulo={d.titulo}
                detalle={d.descripcion}
                meta={[...(vigencia ? [vigencia] : []), ...(actualizado ? [`Subido el ${actualizado}`] : [])]}
              >
                <Boton
                  variante="secundario"
                  icono={FileText}
                  className="w-full sm:w-auto"
                  cargando={descargando === `empresa-${d.tipo}`}
                  onClick={() => onVer(`empresa-${d.tipo}`, d.rutaArchivo, d.tipo === "mutual" ? "Poliza_mutual" : "Reglamento_interno", d.titulo)}
                >
                  Ver documento
                </Boton>
              </FilaDocumento>
            );
          })}
        </Lista>
      )}
    </Seccion>
  );
}
