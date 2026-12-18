// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import JSZip from "jszip";

const h = vi.hoisted(() => ({ authFetch: vi.fn() }));
vi.mock("@/lib/utils/authFetch", () => ({ authFetch: h.authFetch }));

import {
  comprimirArchivos,
  descargarPaqueteContador,
  obtenerLreDelMes,
} from "../paqueteContadorClient";
import type { LibroResumen } from "@/types/finanzas";

function libro(tipo: "compras" | "ventas", periodo: string, docs: number): LibroResumen {
  return {
    tipo,
    periodo,
    lineas: [],
    totalExento: 0,
    totalNeto: 0,
    totalIva: 0,
    totalGeneral: 0,
    cantidadDocumentos: docs,
  };
}

function respuesta(status: number, cuerpo: BodyInit | null, headers: Record<string, string> = {}) {
  return new Response(cuerpo, { status, headers });
}

/** jsdom no trae Blob.arrayBuffer: se lee con FileReader. */
function bytesDe(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result as ArrayBuffer);
    lector.onerror = () => mal(lector.error);
    lector.readAsArrayBuffer(blob);
  });
}

let clics: string[] = [];
let blobsCreados: Blob[] = [];

beforeEach(() => {
  h.authFetch.mockReset();
  clics = [];
  blobsCreados = [];
  URL.createObjectURL = vi.fn((b: Blob) => {
    blobsCreados.push(b);
    return "blob:fake";
  });
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clics.push(this.download);
  });
});

describe("obtenerLreDelMes", () => {
  it("devuelve los bytes y el nombre que manda el servidor", async () => {
    h.authFetch.mockResolvedValue(
      respuesta(200, new Uint8Array([0x4c, 0xf1]), { "Content-Disposition": 'attachment; filename="LRE_1_202611.csv"' }),
    );
    const r = await obtenerLreDelMes("2026-11");
    expect("lre" in r && r.lre.nombre).toBe("LRE_1_202611.csv");
    expect("lre" in r && Array.from(r.lre.contenido)).toEqual([0x4c, 0xf1]);
    expect(h.authFetch).toHaveBeenCalledWith(
      "/api/integraciones/lre/generate",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ periodo: "2026-11" }) }),
    );
  });

  it("sin permiso (403) o con error del servidor, devuelve el motivo en vez de fallar", async () => {
    h.authFetch.mockResolvedValueOnce(respuesta(403, JSON.stringify({ error: "x" })));
    expect(await obtenerLreDelMes("2026-11")).toEqual({
      motivo: expect.stringContaining("no tienen acceso"),
    });
    h.authFetch.mockResolvedValueOnce(
      respuesta(422, JSON.stringify({ error: "No hay liquidaciones emitidas en 2026-11." })),
    );
    expect(await obtenerLreDelMes("2026-11")).toEqual({ motivo: "No hay liquidaciones emitidas en 2026-11." });
    h.authFetch.mockRejectedValueOnce(new Error("red"));
    expect("motivo" in (await obtenerLreDelMes("2026-11"))).toBe(true);
  });
});

describe("comprimirArchivos", () => {
  it("el zip contiene cada archivo con su contenido", async () => {
    const blob = await comprimirArchivos([
      { nombre: "a.csv", contenido: "hola;mundo" },
      { nombre: "b.csv", contenido: new Uint8Array([0x50, 0xf1]) },
    ]);
    const zip = await JSZip.loadAsync(await bytesDe(blob));
    expect(Object.keys(zip.files).sort()).toEqual(["a.csv", "b.csv"]);
    expect(await zip.file("a.csv")!.async("string")).toBe("hola;mundo");
    expect(Array.from(await zip.file("b.csv")!.async("uint8array"))).toEqual([0x50, 0xf1]);
  });
});

describe("descargarPaqueteContador", () => {
  it("un mes sin documentos y sin LRE no descarga nada", async () => {
    h.authFetch.mockResolvedValue(respuesta(422, JSON.stringify({ error: "Sin liquidaciones." })));
    const r = await descargarPaqueteContador({
      periodo: "2026-11",
      libroCompras: libro("compras", "2026-11", 0),
      libroVentas: libro("ventas", "2026-11", 0),
    });
    expect(r.descargado).toBe(false);
    expect(clics).toEqual([]);
    expect(blobsCreados).toEqual([]);
  });

  it("con documentos y sin LRE descarga el zip con LEEME que explica la omisión", async () => {
    h.authFetch.mockResolvedValue(respuesta(403, "{}"));
    const r = await descargarPaqueteContador({
      periodo: "2026-11",
      libroCompras: libro("compras", "2026-11", 2),
      libroVentas: libro("ventas", "2026-11", 0),
    });
    expect(r).toMatchObject({ descargado: true, incluyeLre: false });
    expect(clics).toEqual(["paquete-contador-2026-11.zip"]);
    const zip = await JSZip.loadAsync(await bytesDe(blobsCreados[0]));
    expect(Object.keys(zip.files).sort()).toEqual([
      "LEEME.txt",
      "libro-compras-2026-11.csv",
      "libro-ventas-2026-11.csv",
    ]);
    expect(await zip.file("LEEME.txt")!.async("string")).toContain("NO incluido");
  });

  it("con LRE disponible lo incluye aunque no haya documentos tributarios", async () => {
    h.authFetch.mockResolvedValue(
      respuesta(200, new Uint8Array([1, 2, 3]), { "Content-Disposition": 'attachment; filename="LRE.csv"' }),
    );
    const r = await descargarPaqueteContador({
      periodo: "2026-11",
      libroCompras: libro("compras", "2026-11", 0),
      libroVentas: libro("ventas", "2026-11", 0),
    });
    expect(r).toMatchObject({ descargado: true, incluyeLre: true });
    const zip = await JSZip.loadAsync(await bytesDe(blobsCreados[0]));
    expect(zip.file("LRE.csv")).toBeTruthy();
  });
});
