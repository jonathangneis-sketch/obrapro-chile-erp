"use client";

/**
 * VISOR DE DOCUMENTOS — se monta una sola vez en el layout raíz y muestra,
 * encima de cualquier pantalla, el documento que se abrió con
 * `abrirDocumento()` (`@/lib/documentos/visorDocumento`).
 *
 * Por qué pdf.js y no un `<iframe>`: Chrome en Android no muestra PDF dentro de
 * la página (ofrece bajarlo) y Safari en iPhone muestra solo la primera hoja.
 * Para un trabajador con el celular en la obra, eso es lo mismo que no tener
 * vista previa. pdf.js dibuja cada hoja en un canvas y se carga recién al abrir
 * el primer documento, así no pesa en ninguna pantalla.
 *
 * Se usa la versión «legacy» de pdf.js porque funciona en teléfonos con
 * navegadores de hace algunos años, que son comunes en terreno.
 *
 * Va dentro de `B2BModal` (variante lateral: pantalla completa en el celular),
 * que ya da foco atrapado, Escape y bloqueo del scroll de atrás. Lo que se ve es
 * lo justo: el título, la hoja, «Descargar» y, si el documento espera firma,
 * «Firmar con mi PIN».
 */

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Download, Loader2, Minus, Plus } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  cerrarDocumento,
  descargarArchivo,
  documentoEnVisor,
  registrarVisorMontado,
  suscribirVisor,
  tipoVista,
  type DocumentoEnVisor,
} from "@/lib/documentos/visorDocumento";

/** Más hojas que esto no se dibujan: se invita a descargar el resto. */
const MAX_PAGINAS = 40;
/** Ancho máximo de la hoja en pantalla grande, en píxeles CSS (zoom 100 %). */
const ANCHO_MAXIMO = 880;
/** Safari en iPhone no dibuja canvas de más de ~16,7 millones de píxeles. */
const MAX_PIXELES_CANVAS = 16_000_000;
const ZOOMS = [1, 1.5, 2] as const;

type ModuloPdf = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
let cargaPdfjs: Promise<ModuloPdf> | null = null;

function cargarPdfjs(): Promise<ModuloPdf> {
  if (!cargaPdfjs) {
    cargaPdfjs = import("pdfjs-dist/legacy/build/pdf.mjs")
      .then((pdfjs) => {
        if (!pdfjs.GlobalWorkerOptions.workerPort) {
          pdfjs.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), {
            type: "module",
          });
        }
        return pdfjs;
      })
      .catch((e: unknown) => {
        cargaPdfjs = null;
        throw e;
      });
  }
  return cargaPdfjs;
}

/** El visor vive en el layout raíz; sin documento abierto no dibuja nada. */
export function VisorDocumentoGlobal() {
  const doc = useSyncExternalStore(suscribirVisor, documentoEnVisor, () => null);
  useEffect(() => registrarVisorMontado(), []);
  if (!doc) return null;
  // La `key` reinicia el visor por completo al abrir otro documento.
  return <Visor key={`${doc.nombreArchivo}-${doc.blob.size}-${doc.titulo}`} doc={doc} />;
}

function Visor({ doc }: { doc: DocumentoEnVisor }) {
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]>(1);
  const tipo = tipoVista(doc.blob.type, doc.nombreArchivo);
  const descargar = useCallback(() => descargarArchivo(doc.blob, doc.nombreArchivo), [doc]);
  const indiceZoom = ZOOMS.indexOf(zoom);

  return (
    <B2BModal
      abierto
      onCerrar={cerrarDocumento}
      titulo={doc.titulo}
      variante="lateral"
      tamano="lg"
      claseCuerpo="p-0 bg-[var(--bg-base)]"
      pie={
        <>
          <B2BButton variant={doc.accion ? "outline" : "primary"} icon={Download} onClick={descargar}>
            Descargar
          </B2BButton>
          {doc.accion && (
            <B2BButton
              variant="primary"
              onClick={() => {
                const accion = doc.accion;
                cerrarDocumento();
                accion?.alPulsar();
              }}
            >
              {doc.accion.texto}
            </B2BButton>
          )}
        </>
      }
    >
      {tipo !== "otro" && (
        <div className="sticky top-0 z-10 flex justify-end gap-2 bg-[var(--bg-base)] px-4 pt-2" role="group" aria-label="Tamaño">
          <B2BButton
            variant="ghost"
            tamano="icono"
            icon={Minus}
            onClick={() => setZoom(ZOOMS[Math.max(0, indiceZoom - 1)])}
            disabled={indiceZoom <= 0}
            aria-label="Achicar"
          />
          <B2BButton
            variant="ghost"
            tamano="icono"
            icon={Plus}
            onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, indiceZoom + 1)])}
            disabled={indiceZoom >= ZOOMS.length - 1}
            aria-label="Agrandar"
          />
        </div>
      )}
      {tipo === "pdf" && <PaginasPdf blob={doc.blob} zoom={zoom} />}
      {tipo === "imagen" && <VistaImagen blob={doc.blob} zoom={zoom} titulo={doc.titulo} />}
      {tipo === "otro" && <Mensaje texto="Este tipo de archivo no se puede ver aquí. Descárgalo para abrirlo en tu equipo." />}
    </B2BModal>
  );
}

function Mensaje({ texto }: { texto: string }) {
  return <p className="mx-auto max-w-sm px-6 py-16 text-center text-cuerpo leading-relaxed text-[var(--text-secondary)]">{texto}</p>;
}

/** Ancho útil del contenedor, para que la hoja calce con la pantalla. */
function useAnchoDisponible(ref: React.RefObject<HTMLElement | null>): number {
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => setAncho(Math.min(ANCHO_MAXIMO, Math.max(0, el.clientWidth - 24)));
    medir();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", medir);
      return () => window.removeEventListener("resize", medir);
    }
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return ancho;
}

function PaginasPdf({ blob, zoom }: { blob: Blob; zoom: number }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const ancho = useAnchoDisponible(contenedor);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let cancelado = false;
    // La tarea de carga es la que libera la memoria del documento al cerrar.
    let tarea: { destroy: () => Promise<void>; promise: Promise<PDFDocumentProxy> } | null = null;
    (async () => {
      const [pdfjs, datos] = await Promise.all([cargarPdfjs(), blob.arrayBuffer()]);
      if (cancelado) return;
      tarea = pdfjs.getDocument({ data: new Uint8Array(datos) });
      const documento = await tarea.promise;
      if (!cancelado) setPdf(documento);
    })().catch(() => {
      if (!cancelado) setFallo(true);
    });
    return () => {
      cancelado = true;
      void tarea?.destroy().catch(() => undefined);
    };
  }, [blob]);

  const alFallar = useCallback(() => setFallo(true), []);

  if (fallo) {
    return <Mensaje texto="No pudimos mostrar la vista previa en este equipo. Descarga el documento para abrirlo con otra aplicación." />;
  }

  const total = pdf?.numPages ?? 0;
  const visibles = Math.min(total, MAX_PAGINAS);

  return (
    <div ref={contenedor} className="flex flex-col items-center gap-4 overflow-x-auto px-4 pb-4 pt-2">
      {!pdf && (
        <p className="flex items-center gap-2 py-16 text-cuerpo text-[var(--text-secondary)]" role="status">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          Abriendo documento…
        </p>
      )}
      {pdf &&
        ancho > 0 &&
        Array.from({ length: visibles }, (_, i) => (
          <PaginaPdf key={i + 1} pdf={pdf} numero={i + 1} anchoCss={ancho * zoom} onError={alFallar} />
        ))}
      {pdf && total > MAX_PAGINAS && (
        <Mensaje texto={`Se muestran las primeras ${MAX_PAGINAS} de ${total} páginas. Descarga el documento para verlo completo.`} />
      )}
    </div>
  );
}

/** Ajusta el canvas a un ancho CSS sin pasar el tope de píxeles de Safari. */
function prepararCanvas(c: HTMLCanvasElement, anchoBase: number, altoBase: number, anchoCss: number): { escala: number; altoCss: number } {
  const escalaCss = anchoCss / anchoBase;
  const altoCss = altoBase * escalaCss;
  let dpr = Math.min(window.devicePixelRatio || 1, 3);
  const pixeles = anchoCss * dpr * altoCss * dpr;
  if (pixeles > MAX_PIXELES_CANVAS) dpr *= Math.sqrt(MAX_PIXELES_CANVAS / pixeles);
  c.width = Math.floor(anchoCss * dpr);
  c.height = Math.floor(altoCss * dpr);
  return { escala: escalaCss * dpr, altoCss: Math.round(altoCss) };
}

function PaginaPdf({ pdf, numero, anchoCss, onError }: { pdf: PDFDocumentProxy; numero: number; anchoCss: number; onError: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Mientras se dibuja, una hoja en blanco tamaño carta evita saltos al hacer scroll.
  const [altoCss, setAltoCss] = useState(Math.round(anchoCss * 1.294));

  useEffect(() => {
    let cancelado = false;
    let tarea: { cancel: () => void; promise: Promise<void> } | null = null;
    (async () => {
      const pagina = await pdf.getPage(numero);
      if (cancelado || !canvas.current) return;
      const base = pagina.getViewport({ scale: 1 });
      const { escala, altoCss: alto } = prepararCanvas(canvas.current, base.width, base.height, anchoCss);
      setAltoCss(alto);
      tarea = pagina.render({ canvas: canvas.current, viewport: pagina.getViewport({ scale: escala }) });
      await tarea.promise;
    })().catch((e: unknown) => {
      const nombre = e instanceof Error ? e.name : "";
      if (!cancelado && nombre !== "RenderingCancelledException") onError();
    });
    return () => {
      cancelado = true;
      tarea?.cancel();
    };
  }, [pdf, numero, anchoCss, onError]);

  return <Hoja ref={canvas} etiqueta={`Página ${numero}`} anchoCss={anchoCss} altoCss={altoCss} />;
}

/** La hoja: el PDF se dibuja con su propio fondo blanco, como impreso. */
const Hoja = React.forwardRef<HTMLCanvasElement, { etiqueta: string; anchoCss: number; altoCss: number }>(function Hoja(
  { etiqueta, anchoCss, altoCss },
  ref,
) {
  return (
    <canvas
      ref={ref}
      aria-label={etiqueta}
      role="img"
      className="block max-w-none shrink-0 bg-[var(--bg-surface)]"
      style={{ width: anchoCss, height: altoCss }}
    />
  );
});

function VistaImagen({ blob, zoom, titulo }: { blob: Blob; zoom: number; titulo: string }) {
  const contenedor = useRef<HTMLDivElement>(null);
  const ancho = useAnchoDisponible(contenedor);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [imagen, setImagen] = useState<ImageBitmap | null>(null);
  const [fallo, setFallo] = useState(false);

  // La imagen se decodifica una vez y se dibuja en la hoja al ancho que toca.
  useEffect(() => {
    let cancelado = false;
    let bmp: ImageBitmap | null = null;
    // Navegadores muy antiguos no lo tienen: se ofrece descargar.
    const decodificar = typeof createImageBitmap === "function" ? createImageBitmap(blob) : Promise.reject(new Error("sin soporte"));
    decodificar
      .then((b) => {
        bmp = b;
        if (cancelado) b.close();
        else setImagen(b);
      })
      .catch(() => {
        if (!cancelado) setFallo(true);
      });
    return () => {
      cancelado = true;
      bmp?.close();
    };
  }, [blob]);

  const anchoCss = imagen && ancho ? Math.min(ancho, imagen.width) * zoom : 0;
  const altoCss = imagen && anchoCss ? Math.round((imagen.height / imagen.width) * anchoCss) : 0;

  useEffect(() => {
    const c = canvas.current;
    if (!imagen || !anchoCss || !c) return;
    prepararCanvas(c, imagen.width, imagen.height, anchoCss);
    c.getContext("2d")?.drawImage(imagen, 0, 0, c.width, c.height);
  }, [imagen, anchoCss]);

  if (fallo) return <Mensaje texto="No pudimos mostrar esta imagen. Descárgala para abrirla en tu equipo." />;
  return (
    <div ref={contenedor} className="flex justify-center overflow-x-auto px-4 pb-4 pt-2">
      {anchoCss > 0 && <Hoja ref={canvas} etiqueta={titulo} anchoCss={anchoCss} altoCss={altoCss} />}
    </div>
  );
}
