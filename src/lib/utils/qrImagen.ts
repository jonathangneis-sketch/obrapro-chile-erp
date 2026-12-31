/**
 * PNG de un código QR dibujado en el propio navegador. El enlace de asistencia
 * lleva el token de la obra: no se le entrega a un servicio externo.
 */
import { generarMatrizQR } from "@/lib/utils/qrMatrix";

/** Los mismos colores que tenía la imagen: módulos claros sobre fondo oscuro. */
const FONDO = "#111827";
const COLOR = "#e2e8f0";

export interface OpcionesImagenQR {
  tamano: number;
  margen: number;
}

/** `data:image/png` del QR, o cadena vacía si no hay dónde dibujar (servidor). */
export function urlImagenQR(texto: string, { tamano, margen }: OpcionesImagenQR): string {
  if (typeof document === "undefined") return "";
  const lienzo = document.createElement("canvas");
  lienzo.width = tamano;
  lienzo.height = tamano;
  const ctx = lienzo.getContext("2d");
  if (!ctx) return "";
  const matriz = generarMatrizQR(texto, { nivel: "M" });
  const modulo = Math.max(1, Math.floor((tamano - 2 * margen) / matriz.length));
  const inicio = Math.floor((tamano - modulo * matriz.length) / 2);
  ctx.fillStyle = FONDO;
  ctx.fillRect(0, 0, tamano, tamano);
  ctx.fillStyle = COLOR;
  matriz.forEach((fila, y) =>
    fila.forEach((oscuro, x) => {
      if (oscuro) ctx.fillRect(inicio + x * modulo, inicio + y * modulo, modulo, modulo);
    }),
  );
  return lienzo.toDataURL("image/png");
}
