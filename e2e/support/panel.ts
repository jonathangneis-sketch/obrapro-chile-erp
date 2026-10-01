import type { Page } from '@playwright/test';

/** Fuerza el tema claro oficial (obrapro-canvas) antes de que cargue cualquier página. */
export async function forzarTemaClaro(page: Page): Promise<void> {
  await page.addInitScript(() => {
    try {
      window.localStorage.setItem('obrapro:theme', 'obrapro-canvas');
    } catch {
      /* sin localStorage: se usa el tema por defecto, que también es el claro */
    }
  });
}

/** Textos que delatan una pantalla de error del producto (404 o error de módulo). */
export const PATRON_PANTALLA_ERROR =
  /Error 404|Esta página no existe|Error de Módulo|Algo salió mal|Error Fatal Inesperado|Application error|Internal Server Error/i;

/** Textos de pantallas inconclusas que no deben llegar al usuario. */
export const PATRON_INCONCLUSO = /pr[oó]ximamente|en construcci[oó]n/i;
