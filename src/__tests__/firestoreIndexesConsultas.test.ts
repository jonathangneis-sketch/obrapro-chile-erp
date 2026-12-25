/**
 * EST-06 — Cada consulta compuesta del código tiene su índice en
 * `firestore.indexes.json`.
 *
 * Firestore rechaza con `failed-precondition` ("The query requires an index")
 * toda consulta que combine igualdades con un `orderBy` en otro campo, o una
 * desigualdad con otro campo. Eso solo se descubre en producción. Esta prueba
 * lee el código fuente (análisis estático, sin Firestore) y cruza cada consulta
 * con los índices declarados.
 *
 * Limitaciones (a propósito, para no dar falsa seguridad):
 *  - Solo ve consultas armadas con literales de texto en el mismo enunciado
 *    (`.where("a","==",x).orderBy("b")` o `query(ref, where(...), orderBy(...))`).
 *    Las que se arman por partes están en `CONSULTAS_DINAMICAS` (lista a mano).
 *  - Si una consulta nueva falla aquí: agrega el índice a firestore.indexes.json
 *    (y despliégalo, ver docs/OPERACION.md) o, si de verdad no lo necesita,
 *    anótala en `SIN_INDICE_POR_DISENO` con el motivo.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface CampoIndice {
  fieldPath: string;
  order?: "ASCENDING" | "DESCENDING";
  arrayConfig?: string;
}
interface Indice {
  collectionGroup: string;
  queryScope: string;
  fields: CampoIndice[];
}

const RAIZ = process.cwd();
const indices: Indice[] = JSON.parse(
  readFileSync(resolve(RAIZ, "firestore.indexes.json"), "utf-8"),
).indexes;

/** Requisito de una consulta: igualdades (cualquier orden) + cola ordenada. */
interface Requisito {
  igualdades: string[];
  cola: { campo: string; dir: "ASCENDING" | "DESCENDING" }[];
}

/** ¿Hay un índice (de `coleccion`, o de cualquiera si es null) que sirva? */
function hayIndice(req: Requisito, coleccion: string | null): boolean {
  const n = req.igualdades.length + req.cola.length;
  return indices.some((idx) => {
    if (coleccion && idx.collectionGroup !== coleccion) return false;
    if (idx.fields.length !== n) return false;
    const prefijo = idx.fields.slice(0, req.igualdades.length).map((f) => f.fieldPath);
    if ([...prefijo].sort().join("|") !== [...req.igualdades].sort().join("|")) return false;
    const resto = idx.fields.slice(req.igualdades.length);
    return resto.every(
      (f, i) =>
        f.fieldPath === req.cola[i].campo && (f.order ?? "ASCENDING") === req.cola[i].dir,
    );
  });
}

function archivosFuente(dir: string, salida: string[] = []): string[] {
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre === "__tests__" || nombre === ".next") continue;
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) archivosFuente(ruta, salida);
    else if (/\.(ts|tsx)$/.test(nombre) && !/\.(test|spec)\./.test(nombre)) salida.push(ruta);
  }
  return salida;
}

interface Consulta {
  archivo: string;
  linea: number;
  coleccion: string | null;
  req: Requisito;
}

/** Extrae las consultas que necesitan índice compuesto. */
export function extraerConsultas(texto: string, archivo: string): Consulta[] {
  const salida: Consulta[] = [];
  // Un "enunciado" va de un `;` al siguiente. Se ignoran comentarios de línea.
  const sinComentarios = texto
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\/[^\n]*/g, (m) => " ".repeat(m.length));
  let inicio = 0;
  while (inicio < sinComentarios.length) {
    let fin = sinComentarios.indexOf(";", inicio);
    if (fin < 0) fin = sinComentarios.length;
    const enunciado = sinComentarios.slice(inicio, fin);
    if (/\bwhere\(/.test(enunciado) && /\b(?:orderBy|where)\(/.test(enunciado)) {
      const wheres = [
        ...enunciado.matchAll(/\bwhere\(\s*(["'`])([^"'`]+)\1\s*,\s*(["'`])([^"'`]+)\3/g),
      ].map((m) => ({ campo: m[2], op: m[4] }));
      const orders = [
        ...enunciado.matchAll(/\borderBy\(\s*(["'`])([^"'`]+)\1(?:\s*,\s*(["'`])(\w+)\3)?/g),
      ].map((m) => ({
        campo: m[2],
        dir: (m[4] === "desc" ? "DESCENDING" : "ASCENDING") as "ASCENDING" | "DESCENDING",
      }));
      const igualdades = [
        ...new Set(wheres.filter((w) => w.op === "==" || w.op === "in").map((w) => w.campo)),
      ];
      const desigualdades = [
        ...new Set(wheres.filter((w) => /^(<|<=|>|>=|!=|not-in)$/.test(w.op)).map((w) => w.campo)),
      ];
      const hayArray = wheres.some((w) => w.op.startsWith("array-contains"));
      // Cola: primero los campos con desigualdad, luego los del orderBy.
      const cola: Requisito["cola"] = [];
      for (const o of orders) if (!cola.some((c) => c.campo === o.campo)) cola.push(o);
      for (const d of desigualdades)
        if (!cola.some((c) => c.campo === d)) cola.unshift({ campo: d, dir: "ASCENDING" });
      const sinIgualdadDuplicada = cola.filter((c) => !igualdades.includes(c.campo));
      const necesitaCompuesto = igualdades.length + sinIgualdadDuplicada.length >= 2 &&
        sinIgualdadDuplicada.length >= 1;
      if (necesitaCompuesto && !hayArray) {
        const colecciones = [
          ...enunciado.matchAll(/(?:collection|collectionGroup)\(\s*([^)]*?)\)/g),
        ]
          .map((m) => {
            const ultimo = [...m[1].matchAll(/(["'`])([^"'`]+)\1/g)].pop();
            return ultimo ? ultimo[2].split("/").pop()! : null;
          })
          .filter((c): c is string => !!c && !c.includes("$"));
        const lineaBase = texto.slice(0, inicio).split("\n").length;
        salida.push({
          archivo,
          linea: lineaBase + (enunciado.match(/^\s*/)?.[0].split("\n").length ?? 1) - 1,
          coleccion: colecciones.length ? colecciones[colecciones.length - 1] : null,
          req: { igualdades, cola: sinIgualdadDuplicada },
        });
      }
    }
    inicio = fin + 1;
  }
  return salida;
}

/**
 * Consultas que se arman por partes (`let q = ...; q = q.where(...)`) y que el
 * extractor no ve. Se declaran a mano. Cada una debe tener índice.
 */
const CONSULTAS_DINAMICAS: { donde: string; coleccion: string; req: Requisito }[] = [
  {
    donde: "TrazabilidadPreciosRepository.getHistorial (orderBy fecha + where partidaId)",
    coleccion: "historialPrecios",
    req: { igualdades: ["partidaId"], cola: [{ campo: "fecha", dir: "ASCENDING" }] },
  },
  {
    donde: "api/portal/observaciones y ObservacionTerrenoRepository (estado + creadoEn desc)",
    coleccion: "observaciones_terreno",
    req: { igualdades: ["estado"], cola: [{ campo: "creadoEn", dir: "DESCENDING" }] },
  },
  {
    donde: "bodegaRepository.getMovimientos (itemId + fecha desc)",
    coleccion: "movimientosBodega",
    req: { igualdades: ["itemId"], cola: [{ campo: "fecha", dir: "DESCENDING" }] },
  },
];

/** Consultas que el extractor marca pero que no necesitan índice compuesto. */
const SIN_INDICE_POR_DISENO: { archivo: RegExp; motivo: string }[] = [
  {
    archivo: /rrhh[\\/]trabajadores[\\/]\[id\][\\/]documentos[\\/]route\.ts$/,
    motivo:
      "Varias consultas en un mismo enunciado (contratos, finiquitos, vacaciones): solo liquidaciones usa orderBy y su índice existe.",
  },
  {
    archivo: /asistentes[\\/]ReporteSemanalAdminRepository\.ts$/,
    motivo: "Varias consultas por rango en un mismo enunciado; cada una ordena por el mismo campo del rango.",
  },
];

describe("EST-06 — consultas compuestas del código vs firestore.indexes.json", () => {
  const consultas = archivosFuente(resolve(RAIZ, "src")).flatMap((f) =>
    extraerConsultas(readFileSync(f, "utf-8"), f.replace(RAIZ, "").replace(/\\/g, "/")),
  );

  it("el extractor encuentra consultas (no está ciego)", () => {
    expect(consultas.length).toBeGreaterThanOrEqual(10);
  });

  it("toda consulta compuesta del código tiene índice declarado", () => {
    const sinIndice = consultas
      .filter((c) => !SIN_INDICE_POR_DISENO.some((s) => s.archivo.test(c.archivo)))
      .filter((c) => !hayIndice(c.req, c.coleccion))
      .map(
        (c) =>
          `${c.archivo}:${c.linea} (${c.coleccion ?? "?"}) igualdades=[${c.req.igualdades}] orden=[${c.req.cola
            .map((x) => x.campo + " " + x.dir)
            .join(", ")}]`,
      );
    expect(sinIndice, `Consultas sin índice:\n${sinIndice.join("\n")}`).toEqual([]);
  });

  it("las consultas armadas por partes también tienen índice", () => {
    const faltan = CONSULTAS_DINAMICAS.filter((c) => !hayIndice(c.req, c.coleccion)).map(
      (c) => c.donde,
    );
    expect(faltan).toEqual([]);
  });

  it("el extractor detecta una consulta sin índice (control negativo)", () => {
    const falsa = extraerConsultas(
      `const q = db.collection("coleccion_inventada").where("a", "==", 1).orderBy("b", "desc");`,
      "x.ts",
    );
    expect(falsa).toHaveLength(1);
    expect(hayIndice(falsa[0].req, falsa[0].coleccion)).toBe(false);
  });

  it("el extractor entiende la forma query(ref, where(), orderBy())", () => {
    const q = extraerConsultas(
      `const q = query(collection(db, "crm_clientes"), where("organizationId", "==", o), where("archivado", "==", false), orderBy("creadoEn", "desc"));`,
      "x.ts",
    );
    expect(q).toHaveLength(1);
    expect(hayIndice(q[0].req, q[0].coleccion)).toBe(true);
  });
});
