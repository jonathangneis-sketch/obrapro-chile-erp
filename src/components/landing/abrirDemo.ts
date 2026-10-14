import type { LeadOrigen } from "./leadSchema";

/** Evento global que abre el modal de demo (lo escucha `DemoHost`). */
export const EVENTO_DEMO = "openDemoModal";

/** Abre "Agenda una demo" indicando desde qué botón se pidió. */
export function abrirDemo(origen: LeadOrigen = "otro"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ origen: LeadOrigen }>(EVENTO_DEMO, { detail: { origen } }));
}
