/**
 * Tablas del panel en pantallas angostas.
 *
 * En un celular una tabla de 8 columnas no cabe: antes se resolvía con scroll
 * horizontal y el usuario no veía todos los datos. Ahora, cuando el contenido
 * del panel mide menos de 768 px, la CSS (globals.css → "Tablas adaptables")
 * dibuja cada fila como una tarjeta: "ETIQUETA ........ valor".
 *
 * La CSS necesita saber el nombre de cada columna en cada celda. Esta función
 * lo copia del encabezado a un atributo `data-label`, una sola vez por celda.
 * No toca el contenido ni los eventos de React: solo agrega atributos.
 *
 * Una tabla se excluye con `data-tabla="matriz"` (planillas tipo flujo de caja
 * o Gantt, donde el scroll horizontal es lo correcto).
 */

function textoEncabezado(celda: Element): string {
  return (celda.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Nombres de columna, repetidos según el colSpan de cada encabezado. */
export function etiquetasDeTabla(tabla: HTMLTableElement): string[] {
  const filas = tabla.tHead?.rows;
  if (!filas || filas.length === 0) return [];
  // Con encabezados de dos niveles la fila más baja es la que nombra columnas.
  const ultima = filas[filas.length - 1];
  const etiquetas: string[] = [];
  Array.from(ultima.cells).forEach((th) => {
    const texto = textoEncabezado(th);
    const span = Math.max(1, th.colSpan || 1);
    for (let i = 0; i < span; i++) etiquetas.push(texto);
  });
  return etiquetas;
}

export function etiquetarTabla(tabla: HTMLTableElement): void {
  if (tabla.dataset.tabla === "matriz" || tabla.classList.contains("htCore")) return;
  const etiquetas = etiquetasDeTabla(tabla);
  if (etiquetas.length === 0) return;

  Array.from(tabla.tBodies).forEach((cuerpo) => {
    Array.from(cuerpo.rows).forEach((fila) => {
      // Fila de relleno ("Sin resultados", colSpan = todas): no lleva etiqueta.
      let columna = 0;
      Array.from(fila.cells).forEach((celda) => {
        const span = Math.max(1, celda.colSpan || 1);
        if (span > 1 && span >= etiquetas.length) {
          celda.setAttribute("data-fila-completa", "");
        } else if (celda.getAttribute("data-label") === null) {
          celda.setAttribute("data-label", etiquetas[columna] ?? "");
        }
        columna += span;
      });
      marcarExtras(fila);
    });
  });
}

/** Datos que se ven en la tarjeta antes de «Ver más» (1-ene-2027). */
export const DATOS_VISIBLES_EN_TARJETA = 5;

/**
 * Tablas anchas en el celular: una fila de 8 a 18 columnas era una tarjeta de
 * 8 a 18 renglones. Desde la sexta columna las celdas llevan `data-extra` y la
 * CSS las oculta hasta que se toca «Ver N datos más» (la fila recibe
 * `data-abierta`). La última celda sin nombre (acciones) se queda a la vista.
 * Solo agrega o quita atributos: no toca el contenido ni los eventos de React.
 */
export function marcarExtras(fila: HTMLTableRowElement): void {
  const celdas = Array.from(fila.cells);
  const completa = celdas.some((c) => c.hasAttribute("data-fila-completa"));
  let extras = 0;
  celdas.forEach((celda, i) => {
    const esAccion = i === celdas.length - 1 && (celda.getAttribute("data-label") ?? "") === "";
    const esExtra = !completa && celdas.length > DATOS_VISIBLES_EN_TARJETA + 1 && i >= DATOS_VISIBLES_EN_TARJETA && !esAccion;
    if (esExtra) {
      extras++;
      if (!celda.hasAttribute("data-extra")) celda.setAttribute("data-extra", "");
    } else if (celda.hasAttribute("data-extra")) {
      celda.removeAttribute("data-extra");
    }
  });
  if (extras > 0) {
    if (fila.getAttribute("data-extras") !== String(extras)) fila.setAttribute("data-extras", String(extras));
  } else if (fila.hasAttribute("data-extras")) {
    fila.removeAttribute("data-extras");
    fila.removeAttribute("data-abierta");
  }
}

/**
 * Toque en «Ver N datos más» (el pie de la tarjeta es la fila misma, no una
 * celda). Devuelve true si abrió o cerró la fila.
 */
export function alternarFilaTarjeta(objetivo: EventTarget | null): boolean {
  if (!(objetivo instanceof HTMLTableRowElement) || !objetivo.hasAttribute("data-extras")) return false;
  if (objetivo.hasAttribute("data-abierta")) objetivo.removeAttribute("data-abierta");
  else objetivo.setAttribute("data-abierta", "");
  return true;
}

export function etiquetarTablas(raiz: ParentNode): void {
  raiz.querySelectorAll("table").forEach((t) => etiquetarTabla(t as HTMLTableElement));
}
