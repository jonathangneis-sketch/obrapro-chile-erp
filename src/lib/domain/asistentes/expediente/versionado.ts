/**
 * ObraPro Chile — Versionado de documentos del expediente (puro).
 *
 * Un «grupo» es el mismo documento a lo largo del tiempo (mismo tipo y mismo
 * título normalizado). Subir un archivo distinto bajo un grupo existente crea
 * una versión nueva; la más alta del grupo es la `vigente` y es la única que
 * se consulta por defecto (así una especificación Rev. B no convive en las
 * respuestas con su Rev. A). Las anteriores siguen en la biblioteca y se
 * pueden elegir explícitamente al comparar.
 *
 * El hash (SHA-256 del archivo, calculado por el servicio) identifica el
 * contenido: el mismo archivo subido dos veces es un duplicado, no una versión.
 */

import { normalizarTexto } from "@/lib/ai/asistentes/citas";
import type { DocumentoExpediente, TipoDocumento } from "./tipos";

/** Id determinístico por contenido. */
export function idDocumentoDesdeHash(hash: string): string {
  return `doc_${hash.slice(0, 20)}`;
}

/** `tipo:titulo-normalizado` — clave natural del grupo de versiones. */
export function grupoIdDe(tipo: TipoDocumento, titulo: string): string {
  const slug = normalizarTexto(titulo)
    .replace(/[^a-z0-9ñ]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return `${tipo}:${slug || "sin-titulo"}`;
}

/** Título legible: espacios colapsados, sin caracteres de control. */
export function limpiarTitulo(titulo: string, max: number): string {
  return titulo.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/** Título por defecto a partir del nombre del archivo ("ET_Obra_Gruesa.pdf" → "ET Obra Gruesa"). */
export function tituloDesdeArchivo(nombreArchivo: string, max: number): string {
  const sinExt = nombreArchivo.replace(/\.pdf$/i, "").replace(/[_]+/g, " ");
  return limpiarTitulo(sinExt, max) || "Documento";
}

type ClaveVersion = { numeros: number[] } | { letra: number } | null;

/** "2" → [2]; "v1.3" → [1,3]; "Rev. B" → letra 2; otra cosa → null (no comparable). */
function claveVersion(version: string): ClaveVersion {
  const v = version.trim().toLowerCase();
  const num = v.match(/\d+(?:\.\d+)*/);
  if (num) return { numeros: num[0].split(".").map(Number) };
  const letra = v.match(/(?:^|[\s.\-_])([a-z])$/);
  if (letra) return { letra: letra[1].charCodeAt(0) - 96 };
  return null;
}

/**
 * Compara dos etiquetas de versión. Devuelve <0, 0 o >0 como un comparador, y
 * `null` si no son comparables entre sí (en ese caso manda el orden de subida).
 */
export function compararVersiones(a: string, b: string): number | null {
  const ka = claveVersion(a);
  const kb = claveVersion(b);
  if (!ka || !kb) return null;
  if ("numeros" in ka && "numeros" in kb) {
    const n = Math.max(ka.numeros.length, kb.numeros.length);
    for (let i = 0; i < n; i++) {
      const d = (ka.numeros[i] ?? 0) - (kb.numeros[i] ?? 0);
      if (d !== 0) return d;
    }
    return 0;
  }
  if ("letra" in ka && "letra" in kb) return ka.letra - kb.letra;
  return null;
}

/** Siguiente etiqueta cuando el usuario no declara versión: 1, 2, 3… (o la letra siguiente). */
export function siguienteVersion(versionesExistentes: readonly string[]): string {
  if (versionesExistentes.length === 0) return "1";
  let mayor: { clave: NonNullable<ClaveVersion>; texto: string } | null = null;
  for (const t of versionesExistentes) {
    const clave = claveVersion(t);
    if (!clave) continue;
    if (!mayor) mayor = { clave, texto: t };
    else {
      const c = compararVersiones(t, mayor.texto);
      if (c !== null && c > 0) mayor = { clave, texto: t };
    }
  }
  if (mayor && "numeros" in mayor.clave) {
    const n = [...mayor.clave.numeros];
    n[n.length - 1] += 1;
    return n.join(".");
  }
  if (mayor && "letra" in mayor.clave && mayor.clave.letra < 26) {
    return String.fromCharCode(97 + mayor.clave.letra).toUpperCase();
  }
  return String(versionesExistentes.length + 1);
}

type DocVersionable = Pick<DocumentoExpediente, "id" | "hash" | "grupoId" | "version" | "creadoEn">;

export type DecisionVersionado =
  | { accion: "duplicado"; existenteId: string }
  | { accion: "conflicto_version"; version: string }
  | { accion: "crear"; version: string; nuevaVersionDeGrupo: boolean };

/**
 * Decide qué hacer con un archivo nuevo:
 *  - mismo hash que uno existente → `duplicado` (no se sube de nuevo);
 *  - la versión declarada ya existe en el grupo con otro contenido → conflicto;
 *  - si no, `crear` con la versión declarada o la siguiente.
 */
export function decidirVersionado(
  existentes: readonly DocVersionable[],
  nuevo: { hash: string; grupoId: string; versionDeclarada?: string | null },
): DecisionVersionado {
  const igual = existentes.find((d) => d.hash === nuevo.hash);
  if (igual) return { accion: "duplicado", existenteId: igual.id };

  const grupo = existentes.filter((d) => d.grupoId === nuevo.grupoId);
  const declarada = nuevo.versionDeclarada?.trim() || null;
  if (declarada) {
    const choca = grupo.find((d) => normalizarTexto(d.version) === normalizarTexto(declarada));
    if (choca) return { accion: "conflicto_version", version: declarada };
  }
  const version = declarada ?? siguienteVersion(grupo.map((d) => d.version));
  return { accion: "crear", version, nuevaVersionDeGrupo: grupo.length > 0 };
}

/**
 * Qué documentos deben ser `vigente`: en cada grupo, la versión más alta; si
 * no son comparables, la subida más reciente. Devuelve el conjunto de ids.
 */
export function calcularVigentes(docs: readonly DocVersionable[]): Set<string> {
  const porGrupo = new Map<string, DocVersionable[]>();
  for (const d of docs) {
    const g = porGrupo.get(d.grupoId) ?? [];
    g.push(d);
    porGrupo.set(d.grupoId, g);
  }
  const vigentes = new Set<string>();
  for (const grupo of porGrupo.values()) {
    const ganador = grupo.reduce((mejor, d) => {
      const c = compararVersiones(d.version, mejor.version);
      if (c === null) return d.creadoEn >= mejor.creadoEn ? d : mejor;
      if (c > 0) return d;
      if (c === 0 && d.creadoEn >= mejor.creadoEn) return d;
      return mejor;
    });
    vigentes.add(ganador.id);
  }
  return vigentes;
}
