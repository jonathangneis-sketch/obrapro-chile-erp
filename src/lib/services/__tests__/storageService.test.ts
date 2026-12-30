import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const m = vi.hoisted(() => ({
  uploadBytes: vi.fn(),
  getDownloadURL: vi.fn(),
  comprimir: vi.fn(),
}));

vi.mock("firebase/storage", () => ({
  ref: (_s: unknown, path: string) => ({ _path: path }),
  uploadBytes: m.uploadBytes,
  getDownloadURL: m.getDownloadURL,
}));
vi.mock("../../firebaseStorage", () => ({ storage: {} }));
vi.mock("../../utils/imageCompression", () => ({ compressImageForUpload: m.comprimir }));

import {
  uploadParteDiarioFoto,
  resolverFotoParteDiario,
  uploadLegalDoc,
  uploadDocumentoEmpresa,
  uploadObservacionFoto,
  uploadOfertaDocumento,
  uploadGuiaRecepcionFoto,
  MAX_BYTES_DOCUMENTO_EMPRESA,
  MAX_BYTES_DOCUMENTO_OFERTA,
} from "../storageService";

const archivo = (name: string, type = "application/pdf", size = 1000, lastModified = Date.UTC(2026, 10, 2, 15, 0, 0)) =>
  ({ name, type, size, lastModified }) as unknown as File;

beforeEach(() => {
  vi.clearAllMocks();
  m.uploadBytes.mockImplementation(async (r: unknown) => ({ ref: r }));
  m.getDownloadURL.mockImplementation(async (r: { _path: string }) => `https://dl/${r._path}`);
  m.comprimir.mockResolvedValue({ type: "image/jpeg", size: 500 });
});
afterEach(() => vi.unstubAllGlobals());

describe("uploadParteDiarioFoto", () => {
  function stubImagen(ok = true) {
    class FakeImage {
      naturalWidth = 1280;
      naturalHeight = 720;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_v: string) {
        queueMicrotask(() => (ok ? this.onload?.() : this.onerror?.()));
      }
    }
    vi.stubGlobal("Image", FakeImage);
    vi.stubGlobal("URL", { createObjectURL: () => "blob:x", revokeObjectURL: vi.fn() });
  }

  it("falta algún parámetro → error antes de comprimir", async () => {
    await expect(uploadParteDiarioFoto("", "p1", "2026-11-02", "f1", archivo("a.jpg"))).rejects.toThrow(/Faltan parámetros/);
    expect(m.comprimir).not.toHaveBeenCalled();
  });

  it("sube la foto comprimida a la ruta multi-tenant y devuelve la RUTA (no la URL) con sus metadatos", async () => {
    stubImagen();
    const r = await uploadParteDiarioFoto("org1", "p1", "2026-11-02", "f1", archivo("obra.png", "image/png"));
    expect(r).toMatchObject({
      ruta: expect.stringMatching(/^obras\/org1\/p1\/parte-diario\/2026-11-02\/f1-[a-z0-9]+\.jpg$/),
      bytes: 500,
      ancho: 1280,
      alto: 720,
      leyenda: "obra.png",
      tomadaEn: "2026-11-02T15:00:00.000Z",
    });
    expect(m.uploadBytes).toHaveBeenCalledWith(
      { _path: r.ruta },
      expect.anything(),
      expect.objectContaining({ contentType: "image/jpeg", customMetadata: expect.objectContaining({ width: "1280", height: "720" }) }),
    );
  });

  it("dos subidas de la misma foto usan rutas DISTINTAS (storage.rules no permite sobrescribir)", async () => {
    stubImagen();
    const a = await uploadParteDiarioFoto("org1", "p1", "2026-11-02", "f1", archivo("obra.png", "image/png"));
    const b = await uploadParteDiarioFoto("org1", "p1", "2026-11-02", "f1", archivo("obra.png", "image/png"));
    expect(a.ruta).not.toBe(b.ruta);
    expect(m.uploadBytes.mock.calls[0][0]._path).toBe(a.ruta);
    expect(m.uploadBytes.mock.calls[1][0]._path).toBe(b.ruta);
    // sigue bajo la carpeta que valida el servidor al guardar el parte
    for (const r of [a.ruta, b.ruta]) expect(r.startsWith("obras/org1/p1/parte-diario/2026-11-02/")).toBe(true);
  });

  it("si la compresión no entrega JPEG, no sube nada", async () => {
    m.comprimir.mockResolvedValue({ type: "image/webp", size: 1 });
    await expect(uploadParteDiarioFoto("org1", "p1", "2026-11-02", "f1", archivo("a.jpg"))).rejects.toThrow(/comprimir la foto como JPEG/);
    expect(m.uploadBytes).not.toHaveBeenCalled();
  });

  it("si no se pueden leer las dimensiones, no sube nada", async () => {
    stubImagen(false);
    await expect(uploadParteDiarioFoto("org1", "p1", "2026-11-02", "f1", archivo("a.jpg"))).rejects.toThrow(/dimensiones/);
    expect(m.uploadBytes).not.toHaveBeenCalled();
  });

  it("el nombre original se recorta a 120 caracteres en los metadatos", async () => {
    stubImagen();
    await uploadParteDiarioFoto("org1", "p1", "2026-11-02", "f1", archivo(`${"x".repeat(300)}.jpg`));
    expect(m.uploadBytes.mock.calls[0][2].customMetadata.originalName).toHaveLength(120);
  });
});

describe("resolverFotoParteDiario", () => {
  it("solo resuelve rutas bajo obras/ y sin recorridos hacia arriba", async () => {
    expect(await resolverFotoParteDiario("obras/org1/p1/a.jpg")).toBe("https://dl/obras/org1/p1/a.jpg");
    await expect(resolverFotoParteDiario("legal_docs/org1/x.pdf")).rejects.toThrow(/inválida/);
    await expect(resolverFotoParteDiario("obras/../legal_docs/x.pdf")).rejects.toThrow(/inválida/);
    await expect(resolverFotoParteDiario("/obras/a.jpg")).rejects.toThrow(/inválida/);
  });
});

describe("uploadLegalDoc", () => {
  it("ruta determinística por documento, con la extensión original en minúscula, sin comprimir", async () => {
    const url = await uploadLegalDoc("org1", "garantias", "g1", archivo("Boleta.PDF"));
    expect(url).toBe("https://dl/legal_docs/org1/garantias/g1.pdf");
    expect(m.comprimir).not.toHaveBeenCalled();
  });

  it("faltan datos → error", async () => {
    await expect(uploadLegalDoc("", "garantias", "g1", archivo("a.pdf"))).rejects.toThrow(/Faltan parámetros/);
    await expect(uploadLegalDoc("org1", "garantias", "g1", null as never)).rejects.toThrow(/Faltan parámetros/);
  });
});

describe("uploadDocumentoEmpresa", () => {
  it("acepta PDF/JPG/PNG y usa el tipo como nombre (la versión nueva reemplaza a la anterior)", async () => {
    expect(await uploadDocumentoEmpresa("org1", "riohs", archivo("RIOHS 2026.pdf"))).toBe("https://dl/documentos_empresa/org1/riohs.pdf");
    expect(await uploadDocumentoEmpresa("org1", "f30", archivo("f30.jpg", "image/jpeg"))).toBe("https://dl/documentos_empresa/org1/f30.jpg");
  });

  it("rechaza otros tipos y archivos de más de 15 MB", async () => {
    await expect(uploadDocumentoEmpresa("org1", "riohs", archivo("a.docx", "application/msword"))).rejects.toThrow(/PDF, JPG o PNG/);
    await expect(uploadDocumentoEmpresa("org1", "riohs", archivo("a.pdf", "application/pdf", MAX_BYTES_DOCUMENTO_EMPRESA + 1))).rejects.toThrow(/15 MB/);
    await expect(uploadDocumentoEmpresa("org1", "riohs", archivo("a.pdf", "application/pdf", MAX_BYTES_DOCUMENTO_EMPRESA))).resolves.toBeTruthy();
    await expect(uploadDocumentoEmpresa("", "riohs", archivo("a.pdf"))).rejects.toThrow(/Faltan parámetros/);
    expect(m.uploadBytes).toHaveBeenCalledTimes(1);
  });
});

describe("uploadOfertaDocumento", () => {
  it("ruta por cotización y proveedor; rechaza tipos no permitidos y más de 10 MB", async () => {
    expect(await uploadOfertaDocumento("org1", "cot1", "prov1", archivo("oferta.pdf"))).toBe("https://dl/cotizaciones/org1/cot1/prov1.pdf");
    await expect(uploadOfertaDocumento("org1", "cot1", "prov1", archivo("a.exe", "application/x-msdownload"))).rejects.toThrow(/PDF, JPG o PNG/);
    await expect(uploadOfertaDocumento("org1", "cot1", "prov1", archivo("a.pdf", "application/pdf", MAX_BYTES_DOCUMENTO_OFERTA + 1))).rejects.toThrow(/10 MB/);
    await expect(uploadOfertaDocumento("org1", "", "prov1", archivo("a.pdf"))).rejects.toThrow(/Faltan parámetros/);
  });
});

describe("uploadObservacionFoto", () => {
  it("comprime y sube a la carpeta de observaciones de la obra", async () => {
    expect(await uploadObservacionFoto("org1", "p1", "obs1", archivo("foto.JPG", "image/jpeg"))).toBe("https://dl/obras/org1/p1/observaciones/obs1.jpg");
    expect(m.comprimir).toHaveBeenCalledTimes(1);
    await expect(uploadObservacionFoto("org1", "p1", "", archivo("a.jpg"))).rejects.toThrow(/Faltan parámetros/);
  });
});

describe("uploadGuiaRecepcionFoto", () => {
  it("devuelve la ruta (la URL se resuelve al mostrarla) y fuerza JPEG", async () => {
    expect(await uploadGuiaRecepcionFoto("org1", "p1", "2026-11-02", "f1", archivo("guia.png", "image/png"))).toBe(
      "obras/org1/p1/recepciones/2026-11-02/f1.jpg",
    );
    expect(m.comprimir).toHaveBeenCalledWith(expect.anything(), "image/jpeg");
    expect(m.uploadBytes.mock.calls[0][2]).toEqual({ contentType: "image/jpeg" });
    await expect(uploadGuiaRecepcionFoto("org1", "p1", "", "f1", archivo("a.jpg"))).rejects.toThrow(/Faltan datos/);
  });
});

describe("extensionDeArchivo", () => {
  it("toma la extensión real en minúsculas", async () => {
    const { extensionDeArchivo } = await import("../storageService");
    expect(extensionDeArchivo("Contrato.PDF", "pdf")).toBe("pdf");
    expect(extensionDeArchivo("plano.v2.dwg", "pdf")).toBe("dwg");
  });
  it("sin punto, terminado en punto o con una «extensión» rara usa el valor por defecto", async () => {
    const { extensionDeArchivo } = await import("../storageService");
    expect(extensionDeArchivo("contrato", "pdf")).toBe("pdf");
    expect(extensionDeArchivo("foto.", "jpg")).toBe("jpg");
    expect(extensionDeArchivo("acta.final de obra", "pdf")).toBe("pdf");
  });
});
