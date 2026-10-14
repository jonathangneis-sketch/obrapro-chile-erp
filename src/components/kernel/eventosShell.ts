/**
 * Eventos de ventana con los que las piezas del shell se hablan entre sí sin
 * importarse: la barra inferior móvil vive en el Sidebar, pero el buscador y
 * el panel de avisos viven en la barra superior (CommandCenter).
 */

export const EVENTO_ABRIR_BUSQUEDA = "abrir-busqueda";
export const EVENTO_ABRIR_AVISOS = "abrir-avisos";
export const EVENTO_ABRIR_MENU = "open-mobile-menu";

export function emitirEventoShell(nombre: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(nombre));
}
