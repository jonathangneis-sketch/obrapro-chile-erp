/**
 * Descubre las pantallas a revisar leyendo `src/app` (App Router), para que
 * una página nueva entre sola a la auditoría sin que nadie tenga que acordarse
 * de agregarla.
 *
 * - `(grupo)` no forma parte de la URL y se quita; `@slot` y `_privado` no son
 *   páginas navegables y se omiten.
 * - Los segmentos dinámicos (`[id]`, `[...slug]`) se completan con
 *   `RESP_PARAMS` (JSON, p. ej. `{"id":"obra-demo"}`). Si falta el valor, la
 *   ruta se informa como omitida, no se inventa un id.
 * - `RESP_RUTAS="/,/login"` reemplaza el descubrimiento por una lista fija.
 * - `RESP_SOLO="/portal"` revisa solo las rutas que empiezan así.
 */
import fs from "node:fs";
import path from "node:path";

export type Sesion = "publica" | "staff" | "portal";

export interface Ruta {
  url: string;
  /** Ruta tal como está en el código, para el reporte. */
  plantilla: string;
  sesion: Sesion;
  /** Motivo por el que no se puede revisar (falta un parámetro dinámico). */
  omitida?: string;
}

const ARCHIVOS_PAGINA = new Set(["page.tsx", "page.ts", "page.jsx", "page.js", "page.mdx"]);

/** Pantallas del portal que se abren sin sesión. */
const PORTAL_PUBLICO = [/^\/portal\/login(\/|$)/, /^\/portal\/verificar(\/|$)/];

export function sesionDe(url: string): Sesion {
  if (url === "/dashboard" || url.startsWith("/dashboard/")) return "staff";
  if (url === "/portal" || url.startsWith("/portal/")) {
    return PORTAL_PUBLICO.some((re) => re.test(url)) ? "publica" : "portal";
  }
  return "publica";
}

function leerParams(): Record<string, string> {
  const crudo = process.env.RESP_PARAMS;
  if (!crudo) return {};
  try {
    const valor = JSON.parse(crudo) as unknown;
    if (valor && typeof valor === "object") return valor as Record<string, string>;
  } catch {
    throw new Error("RESP_PARAMS no es JSON válido. Ejemplo: {\"id\":\"obra-demo\"}");
  }
  return {};
}

function aRuta(segmentos: string[], params: Record<string, string>): Ruta {
  const plantilla = "/" + segmentos.join("/");
  const partes: string[] = [];
  for (const seg of segmentos) {
    const dinamico = /^\[\[?(?:\.\.\.)?([^\]]+)\]?\]$/.exec(seg);
    if (!dinamico) {
      partes.push(seg);
      continue;
    }
    const nombre = dinamico[1];
    const valor = params[nombre];
    if (valor === undefined || valor === "") {
      return { url: plantilla, plantilla, sesion: sesionDe(plantilla), omitida: `falta el valor de [${nombre}] en RESP_PARAMS` };
    }
    partes.push(encodeURIComponent(valor));
  }
  const url = "/" + partes.join("/");
  return { url: url === "/" ? "/" : url.replace(/\/$/, ""), plantilla, sesion: sesionDe(url) };
}

function recorrer(dir: string, segmentos: string[], params: Record<string, string>, salida: Ruta[]) {
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const nombre = entrada.name;
    if (entrada.isFile() && ARCHIVOS_PAGINA.has(nombre)) {
      salida.push(aRuta(segmentos, params));
      continue;
    }
    if (!entrada.isDirectory()) continue;
    if (nombre === "api" && segmentos.length === 0) continue;
    if (nombre.startsWith("@") || nombre.startsWith("_") || nombre === "node_modules") continue;
    const esGrupo = /^\(.*\)$/.test(nombre);
    recorrer(path.join(dir, nombre), esGrupo ? segmentos : [...segmentos, nombre], params, salida);
  }
}

export function descubrirRutas(): Ruta[] {
  const params = leerParams();
  const fija = process.env.RESP_RUTAS;
  let rutas: Ruta[];
  if (fija) {
    rutas = fija
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean)
      .map((url) => ({ url, plantilla: url, sesion: sesionDe(url) }));
  } else {
    const appDir = path.resolve(process.env.RESP_APP_DIR ?? "src/app");
    if (!fs.existsSync(appDir)) throw new Error(`No existe ${appDir}. Corre la auditoría desde la raíz del repo o define RESP_APP_DIR.`);
    rutas = [];
    recorrer(appDir, [], params, rutas);
  }
  const solo = process.env.RESP_SOLO;
  const filtradas = solo ? rutas.filter((r) => r.url.startsWith(solo)) : rutas;
  const vistas = new Set<string>();
  return filtradas
    .filter((r) => (vistas.has(r.url) ? false : (vistas.add(r.url), true)))
    .sort((a, b) => a.url.localeCompare(b.url));
}
