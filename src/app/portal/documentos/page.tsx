"use client";

/**
 * DOCUMENTOS — el centro de papeles del trabajador: lo que debe firmar, sus
 * contratos y anexos, finiquitos, certificados que puede sacar al momento,
 * documentos de seguridad y los de la empresa.
 *
 * Las fechas llegan como texto ISO y se muestran con `@/lib/portal/fechas`: una
 * fecha que no se pueda leer queda en blanco, nunca «Invalid Date».
 */

import React, { useMemo } from "react";
import { FileText, PenLine } from "lucide-react";
import { Aviso, Boton, BotonActualizar, BotonEnlace, CargandoPagina, ErrorCarga, Esqueleto, Lista, PortalPagina, Seccion, Tarjeta } from "@/components/portal/ui";
import { useCargaPortal } from "@/components/portal/perfil/useCargaPortal";
import { useDescargaPortal } from "@/components/portal/documentos/descarga";
import { useFirmaPortal } from "@/components/portal/documentos/useFirmaPortal";
import { FilaDocumento } from "@/components/portal/documentos/FilaDocumento";
import { SeccionCertificados, type CertificadosDTO } from "@/components/portal/documentos/SeccionCertificados";
import { SeccionEmpresa, type DocumentoEmpresaDTO } from "@/components/portal/documentos/SeccionEmpresa";
import { agruparDocumentos, detalleDocumento, metaDocumento, tituloDocumento, type DocumentoPortal } from "@/lib/portal/documentos/modelo";

const MENSAJE_ERROR = "No pudimos cargar tus documentos. Revisa tu conexión e inténtalo de nuevo.";

function nombreArchivo(d: DocumentoPortal): string {
  return tituloDocumento(d).replace(/[^\p{L}\p{N}]+/gu, "_").replace(/^_+|_+$/g, "") || "Documento";
}

export default function DocumentosPage() {
  const docs = useCargaPortal<{ documentos: DocumentoPortal[] }>("/api/portal/documentos", MENSAJE_ERROR);
  const empresa = useCargaPortal<{ documentos: DocumentoEmpresaDTO[] }>("/api/portal/empresa/documentos", "No pudimos cargar los documentos de tu empresa.");
  const certificados = useCargaPortal<CertificadosDTO>("/api/portal/certificados", "No pudimos cargar tus certificados.");

  const { descargando, ver } = useDescargaPortal(docs.authFetch);
  const { pedirFirma, modal } = useFirmaPortal(docs.authFetch, docs.recargar);

  const secciones = useMemo(() => agruparDocumentos(docs.datos?.documentos ?? []), [docs.datos]);

  if (docs.cargandoSesion) return <CargandoPagina />;

  const recargarTodo = () => {
    void docs.recargar();
    void empresa.recargar();
    void certificados.recargar();
  };

  /** Botones de un documento: leerlo primero y, si espera firma, firmarlo. */
  const acciones = (d: DocumentoPortal) => (
    <>
      {d.rutaArchivo && (
        <Boton
          variante="secundario"
          icono={FileText}
          className="w-full sm:w-auto"
          cargando={descargando === d.clave}
          onClick={() =>
            void ver(
              d.clave,
              d.rutaArchivo as string,
              nombreArchivo(d),
              tituloDocumento(d),
              // Leer y firmar en el mismo lugar: el botón de firma va al pie de la vista previa.
              d.estado === "por_firmar" && d.rutaFirma
                ? { texto: "Firmar con mi PIN", alPulsar: () => pedirFirma({ titulo: tituloDocumento(d), ruta: d.rutaFirma as string }) }
                : undefined,
            )
          }
        >
          {d.estado === "por_firmar" ? "Leer antes de firmar" : "Ver documento"}
        </Boton>
      )}
      {d.estado === "por_firmar" && d.rutaFirma && (
        <Boton
          icono={PenLine}
          className="w-full sm:w-auto"
          onClick={() => pedirFirma({ titulo: tituloDocumento(d), ruta: d.rutaFirma as string })}
        >
          Firmar con mi PIN
        </Boton>
      )}
      {d.estado === "por_firmar" && d.enlace && (
        <BotonEnlace href={d.enlace} icono={PenLine} className="w-full sm:w-auto">
          Revisar y firmar
        </BotonEnlace>
      )}
    </>
  );

  const fila = (d: DocumentoPortal) => (
    <FilaDocumento
      key={d.clave}
      titulo={tituloDocumento(d)}
      detalle={detalleDocumento(d)}
      meta={metaDocumento(d)}
      estado={
        d.estado === "por_firmar" ? { tono: "pendiente", texto: "Por firmar" } : d.estado === "firmado" ? { tono: "ok", texto: "Firmado" } : null
      }
      nota={d.nota}
    >
      {acciones(d)}
    </FilaDocumento>
  );

  const vacia = (texto: string) => (
    <Lista>
      <p className="p-4 text-[14px] leading-relaxed text-[var(--pt-text-muted)]">{texto}</p>
    </Lista>
  );

  const cargado = docs.datos !== null;

  return (
    <PortalPagina
      titulo="Documentos"
      descripcion="Tus contratos, certificados y documentos de seguridad, en un solo lugar."
      acciones={<BotonActualizar onClick={recargarTodo} cargando={docs.cargando || empresa.cargando || certificados.cargando} />}
    >
      {modal}

      {!cargado && (docs.error ? <ErrorCarga mensaje={docs.error} onReintentar={() => void docs.recargar()} /> : <Esqueleto filas={3} alto={110} />)}

      {cargado && docs.error && <ErrorCarga mensaje={docs.error} onReintentar={() => void docs.recargar()} />}

      {cargado && (
        <>
          <Seccion titulo="Por firmar">
            {secciones.porFirmar.length === 0 ? (
              <Aviso tono="ok" titulo="No tienes documentos por firmar" />
            ) : (
              <Tarjeta destacada relleno={false} className="divide-y divide-[var(--pt-border-subtle)]">
                {secciones.porFirmar.map(fila)}
              </Tarjeta>
            )}
          </Seccion>

          <Seccion titulo="Contratos y anexos">
            {secciones.contratos.length === 0
              ? vacia("Cuando tu empresa registre tu contrato, lo verás aquí. Si ya firmaste uno, pide a Recursos Humanos que lo suba.")
              : <Lista>{secciones.contratos.map(fila)}</Lista>}
          </Seccion>

          {secciones.finiquitos.length > 0 && (
            <Seccion titulo="Finiquitos">
              <Lista>{secciones.finiquitos.map(fila)}</Lista>
            </Seccion>
          )}
        </>
      )}

      <SeccionCertificados
        datos={certificados.datos}
        cargando={certificados.cargando}
        error={certificados.error}
        onReintentar={() => void certificados.recargar()}
        descargando={descargando}
        onVer={(clave, ruta, nombre, titulo) => void ver(clave, ruta, nombre, titulo)}
      />

      {cargado && (
        <Seccion titulo="Seguridad">
          {secciones.seguridad.length === 0
            ? vacia("Aquí aparecen el ODI (la obligación de informarte los riesgos de tu trabajo) y la entrega de tus elementos de protección. Aún no hay ninguno registrado: pídelos a tu jefatura o a Recursos Humanos.")
            : <Lista>{secciones.seguridad.map(fila)}</Lista>}
        </Seccion>
      )}

      <SeccionEmpresa
        documentos={empresa.datos?.documentos ?? null}
        cargando={empresa.cargando}
        error={empresa.error}
        onReintentar={() => void empresa.recargar()}
        descargando={descargando}
        onVer={(clave, ruta, nombre, titulo) => void ver(clave, ruta, nombre, titulo)}
      />

      {cargado && secciones.feriado.length > 0 && (
        <Seccion titulo="Comprobantes de feriado">
          <Lista>{secciones.feriado.map(fila)}</Lista>
        </Seccion>
      )}
    </PortalPagina>
  );
}
