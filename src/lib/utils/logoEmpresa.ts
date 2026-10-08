/**
 * Prepara el logo que sube la empresa para que aparezca en TODOS sus
 * documentos exportables (liquidaciones, contratos, finiquitos, certificados,
 * reportes, memorias, presupuestos).
 *
 * Los motores de PDF solo dibujan PNG y JPEG, y una imagen de varios MB haría
 * pesar cada documento. Por eso, al subirlo:
 *   1. Se dibuja en un canvas (acepta PNG, JPG, WEBP y SVG).
 *   2. Se recortan los bordes transparentes o blancos sobrantes.
 *   3. Se escala para que quepa en 900 × 300 px sin deformarse.
 *   4. Se guarda como PNG (con transparencia) en base64.
 *
 * El resultado se guarda en `organizaciones/{id}.logoDocumento` y lo leen
 * los generadores vía `empresaDocumentoDesdeOrganizacion`. Solo navegador.
 */
import { LOGO_DOCUMENTO_MAX_CARACTERES } from "@/lib/pdf/marca/empresaDocumento";

const TIPOS_ACEPTADOS = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
const MAX_ARCHIVO_BYTES = 5 * 1024 * 1024;
const ANCHO_MAX = 900;
const ALTO_MAX = 300;

export class ErrorLogo extends Error {}

function cargarImagen(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new ErrorLogo("No se pudo leer la imagen. Prueba con un PNG o JPG."));
    img.src = url;
  });
}

/** Caja con contenido real (sin bordes transparentes ni casi blancos). */
function cajaContenido(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const { data } = ctx.getImageData(0, 0, w, h);
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = data[i + 3];
      const casiBlanco = data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245;
      if (a > 12 && !casiBlanco) {
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return { x: 0, y: 0, w, h };
  const margen = 4;
  const x = Math.max(0, x0 - margen);
  const y = Math.max(0, y0 - margen);
  return { x, y, w: Math.min(w, x1 + margen + 1) - x, h: Math.min(h, y1 + margen + 1) - y };
}

/** Convierte el archivo subido en un PNG listo para los documentos (data URL). */
export async function prepararLogoParaDocumentos(archivo: File): Promise<string> {
  if (!TIPOS_ACEPTADOS.includes(archivo.type)) {
    throw new ErrorLogo("Formato no admitido. Sube un PNG, JPG, WEBP o SVG.");
  }
  if (archivo.size > MAX_ARCHIVO_BYTES) {
    throw new ErrorLogo("El archivo pesa más de 5 MB. Sube una versión más liviana.");
  }
  const url = URL.createObjectURL(archivo);
  try {
    const img = await cargarImagen(url);
    // Los SVG sin tamaño declarado llegan con 0×0 o 150×150: se dibujan grandes.
    const baseW = img.naturalWidth || 1200;
    const baseH = img.naturalHeight || 400;
    const escalaInicial = Math.min(1, 2400 / Math.max(baseW, baseH));
    const w = Math.max(1, Math.round(baseW * escalaInicial));
    const h = Math.max(1, Math.round(baseH * escalaInicial));

    const tmp = document.createElement("canvas");
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext("2d", { willReadFrequently: true });
    if (!tctx) throw new ErrorLogo("Tu navegador no permite procesar imágenes.");
    tctx.drawImage(img, 0, 0, w, h);
    const caja = cajaContenido(tctx, w, h);

    const escala = Math.min(1, ANCHO_MAX / caja.w, ALTO_MAX / caja.h);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(caja.w * escala));
    out.height = Math.max(1, Math.round(caja.h * escala));
    const octx = out.getContext("2d");
    if (!octx) throw new ErrorLogo("Tu navegador no permite procesar imágenes.");
    octx.imageSmoothingQuality = "high";
    octx.drawImage(tmp, caja.x, caja.y, caja.w, caja.h, 0, 0, out.width, out.height);

    let dataUrl = out.toDataURL("image/png");
    if (dataUrl.length > LOGO_DOCUMENTO_MAX_CARACTERES) {
      // Logo fotográfico: un JPEG pesa mucho menos (se pierde la transparencia).
      const fondo = document.createElement("canvas");
      fondo.width = out.width;
      fondo.height = out.height;
      const fctx = fondo.getContext("2d");
      if (fctx) {
        fctx.fillStyle = "#FFFFFF";
        fctx.fillRect(0, 0, fondo.width, fondo.height);
        fctx.drawImage(out, 0, 0);
        dataUrl = fondo.toDataURL("image/jpeg", 0.88);
      }
    }
    if (dataUrl.length > LOGO_DOCUMENTO_MAX_CARACTERES) {
      throw new ErrorLogo("El logo sigue siendo muy pesado. Sube una versión más simple o con menos detalle.");
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(url);
  }
}
