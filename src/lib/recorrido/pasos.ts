/**
 * Recorrido de introducción: pasos y contrato con el shell.
 *
 * Cada paso señala un elemento del shell por `data-recorrido="…"`. Ese
 * atributo es un contrato: si alguien lo quita de `Sidebar.tsx` o
 * `CommandCenter.tsx`, el test `recorridoIntro.test.ts` falla. Se usan
 * atributos propios en vez de clases o textos porque esos cambian con el
 * diseño y el recorrido quedaría apuntando a la nada.
 *
 * Textos: sobrios, en segunda persona y cortos (menos es más). Nada de
 * prometer lo que el ERP no hace.
 */

/** Sube este número cuando el recorrido cambie lo suficiente como para volver a mostrarlo a todos. */
export const VERSION_RECORRIDO = 1;

export type SiNoEsta = "centrar" | "omitir";

export interface PasoRecorrido {
  id: string;
  titulo: string;
  texto: string;
  /** Selectores en orden de preferencia (escritorio primero, luego móvil). Sin selectores: tarjeta centrada. */
  objetivo?: readonly string[];
  /** Qué hacer si ningún selector está visible (por ejemplo, en el celular). */
  siNoEsta: SiNoEsta;
}

export const ATRIBUTO_RECORRIDO = "data-recorrido";

/** Valores de `data-recorrido` que el shell debe exponer. */
export const ANCLAS_RECORRIDO = [
  "menu",
  "menu-movil",
  "buscador",
  "avisos",
  "cuenta",
] as const;
export type AnclaRecorrido = (typeof ANCLAS_RECORRIDO)[number];

const sel = (ancla: AnclaRecorrido, sufijo = "") =>
  `[${ATRIBUTO_RECORRIDO}="${ancla}"]${sufijo}`;

export const PASOS_RECORRIDO: readonly PasoRecorrido[] = [
  {
    id: "bienvenida",
    titulo: "Bienvenido a ObraPro",
    texto:
      "Aquí gestionas tus obras de principio a fin: presupuesto, ejecución, ingeniería, personal y finanzas. Te mostramos lo esencial en un minuto.",
    siNoEsta: "centrar",
  },
  {
    id: "menu",
    titulo: "El menú",
    texto:
      "Desde aquí entras a cada área de la empresa. Solo ves lo que tu rol y tu plan permiten.",
    objetivo: [sel("menu"), sel("menu-movil")],
    siNoEsta: "omitir",
  },
  {
    id: "proyectos",
    titulo: "Todo vive en un proyecto",
    texto:
      "Cada obra es un proyecto. Adentro están su presupuesto, programación, parte diario, ingeniería y documentos. Es el mejor lugar para empezar.",
    objetivo: [
      sel("menu", ' a[href="/dashboard/proyectos"]'),
      sel("menu-movil", ' a[href="/dashboard/proyectos"]'),
    ],
    siNoEsta: "centrar",
  },
  {
    id: "buscador",
    titulo: "Buscador",
    texto:
      "Escribe el nombre de un módulo o de un proyecto para ir directo. Atajo: Ctrl + K (⌘ + K en Mac).",
    objetivo: [sel("buscador")],
    siNoEsta: "omitir",
  },
  {
    id: "avisos",
    titulo: "Avisos",
    texto:
      "Vencimientos, aprobaciones pendientes y alertas de tus obras llegan aquí.",
    objetivo: [sel("avisos")],
    siNoEsta: "omitir",
  },
  {
    id: "cuenta",
    titulo: "Tu cuenta",
    texto:
      "Tu perfil, los datos de la organización y el cambio de espacio de trabajo.",
    objetivo: [sel("cuenta")],
    siNoEsta: "omitir",
  },
  {
    id: "final",
    titulo: "Listo para empezar",
    texto:
      "Abre o crea un proyecto para comenzar. Puedes repetir este recorrido cuando quieras desde el menú de tu cuenta, en «Recorrido de introducción».",
    siNoEsta: "centrar",
  },
];
