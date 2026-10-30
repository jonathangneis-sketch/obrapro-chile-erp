/**
 * Texto seguro para las fuentes estándar de jsPDF (Courier/Helvetica, WinAnsi).
 *
 * Esas fuentes no traen «≤», «≥», «→», «Ω», «√», «φ», «Δ»…: jsPDF los dibuja
 * como basura ilegible (caracteres sueltos con bytes nulos). Una memoria con
 * «Ib ≤ In ≤ Iz» ilegible no sirve ante la SEC. Esta función reemplaza cada
 * símbolo por su forma en ASCII y deja cualquier otro carácter fuera de
 * WinAnsi como «?» (visible, nunca basura). Los acentos, «°», «²», «×», «·»,
 * «—» y «•» sí existen en WinAnsi y se conservan. Módulo puro.
 */

const REEMPLAZOS: ReadonlyArray<readonly [string, string]> = [
  ["≤", "<="],
  ["≥", ">="],
  ["≠", "!="],
  ["≈", "~"],
  ["→", "->"],
  ["←", "<-"],
  ["⇒", "=>"],
  ["√", "raiz"],
  ["\u03a9", "ohm"], // omega griega
  ["\u2126", "ohm"], // signo ohm
  ["ρ", "rho"],
  ["φ", "fi"],
  ["Δ", "D"],
  ["λ", "lambda"],
  ["π", "pi"],
  ["−", "-"],
  ["✓", "OK"],
  ["✗", "X"],
];

const PERMITIDO = /[\n\x20-\x7e -ÿ–—‘’“”•…€™]/;

export function textoPdfSeguro(texto: string): string {
  let out = texto;
  for (const [de, a] of REEMPLAZOS) {
    if (out.includes(de)) out = out.split(de).join(a);
  }
  let res = "";
  for (const ch of out) res += PERMITIDO.test(ch) ? ch : "?";
  return res;
}

/** Aplica `textoPdfSeguro` a un texto o a una lista de líneas, sin tocar otros tipos. */
export function sanearParaPdf<T>(valor: T): T {
  if (typeof valor === "string") return textoPdfSeguro(valor) as unknown as T;
  if (Array.isArray(valor)) {
    return valor.map((v) => sanearParaPdf(v)) as unknown as T;
  }
  return valor;
}
