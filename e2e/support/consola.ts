import type { Page } from '@playwright/test';

/** Errores de permisos o índices de Firestore: indican reglas o índices desplegados incorrectamente. */
export const PATRON_FIRESTORE =
  /permission-denied|Missing or insufficient permissions|requires an index/i;

/** Errores de hidratación de React/Next (servidor y cliente renderizan distinto). */
export const PATRON_HIDRATACION =
  /hydration failed|tree hydrated but some attributes|didn't match the client|there was an error while hydrating/i;

export interface Vigilante {
  /** Todo lo que salió por console.error (texto). */
  readonly errores: string[];
  /** Excepciones no capturadas en la página. */
  readonly excepciones: string[];
  /** Respuestas HTTP >= 500 del propio sitio. */
  readonly http5xx: string[];
  /** Descarta lo acumulado (útil entre navegaciones). */
  limpiar(): void;
  /** Mensajes que coinciden con un patrón, de consola y excepciones. */
  coinciden(patron: RegExp): string[];
  /** Errores "graves": excepciones, hidratación, Firestore y 5xx. Excluye ruido típico (recursos 404, extensiones). */
  graves(): string[];
}

/**
 * Engancha oyentes a la página para registrar consola, excepciones y 5xx.
 * Se debe llamar ANTES de navegar.
 */
export function vigilarPagina(page: Page): Vigilante {
  const errores: string[] = [];
  const excepciones: string[] = [];
  const http5xx: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') errores.push(msg.text());
  });
  page.on('pageerror', (err) => {
    excepciones.push(`[excepcion] ${err.message}`);
  });
  page.on('response', (resp) => {
    if (resp.status() < 500) return;
    try {
      const url = new URL(resp.url());
      const base = new URL(page.url() === 'about:blank' ? resp.url() : page.url());
      if (url.origin === base.origin) {
        http5xx.push(`${resp.status()} ${resp.request().method()} ${url.pathname}`);
      }
    } catch {
      /* URL no analizable: se ignora */
    }
  });

  const todos = () => [...errores, ...excepciones];

  return {
    errores,
    excepciones,
    http5xx,
    limpiar() {
      errores.length = 0;
      excepciones.length = 0;
      http5xx.length = 0;
    },
    coinciden: (patron) => todos().filter((m) => patron.test(m)),
    graves: () => [
      ...excepciones,
      ...errores.filter((m) => PATRON_HIDRATACION.test(m) || PATRON_FIRESTORE.test(m)),
      ...http5xx.map((m) => `[http] ${m}`),
    ],
  };
}

/** Formatea una lista de mensajes para el texto de un fallo. */
export function formatearLista(titulo: string, items: string[]): string {
  if (items.length === 0) return '';
  const unicos = [...new Set(items)].map((m) => `  - ${m.length > 400 ? `${m.slice(0, 400)}…` : m}`);
  return `${titulo}:\n${unicos.join('\n')}`;
}
