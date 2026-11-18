/**
 * ObraPro Chile — Escape de texto para interpolarlo dentro de HTML.
 *
 * Fuente única del proyecto: los correos (`services/email/*`), el aviso de
 * acceso al panel y el HTML de impresión de la orden de compra lo usan en vez de
 * mantener una copia cada uno.
 *
 * Se escapan los cinco caracteres que pueden abrir marcado o cerrar un
 * atributo: `& < > " '`. Todo lo demás (acentos, ñ, guiones largos, emojis) pasa
 * igual, así que el texto que ve el lector no cambia: `Pérez & Hijos` viaja como
 * `Pérez &amp; Hijos` y se lee `Pérez & Hijos`.
 *
 * Uso: SOLO sobre texto que se interpola en el cuerpo o en un atributo entre
 * comillas. No se aplica al HTML estático de la plantilla (se rompería) ni a un
 * texto que ya salió de aquí (se escaparía dos veces: `&amp;amp;`). Una línea de
 * asunto o un texto plano NO son HTML y no se escapan.
 *
 * `null` y `undefined` dan cadena vacía; cualquier otro valor se convierte con
 * `String()` antes de escapar.
 */
const ENTIDADES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(valor: unknown): string {
  // Un solo recorrido: cada carácter se reemplaza una vez, así el `&` de una
  // entidad recién insertada no se vuelve a escapar.
  return String(valor ?? "").replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}
