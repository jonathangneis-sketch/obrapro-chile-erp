import { describe, it, expect, vi, beforeEach } from "vitest";

const save = vi.fn();
const exists = vi.fn();
const download = vi.fn();
const file = vi.fn(() => ({ save, exists, download }));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminStorage: () => ({ file }),
}));

import { guardarPdfTolerante, leerPdfTolerante } from "../storageTolerante";

describe("storageTolerante", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("guarda el PDF con caché privado y devuelve true", async () => {
    save.mockResolvedValue(undefined);
    const ok = await guardarPdfTolerante("a/b.pdf", Buffer.from("x"), { pdfSha256: "h" });
    expect(ok).toBe(true);
    expect(file).toHaveBeenCalledWith("a/b.pdf");
    const opciones = save.mock.calls[0][1];
    expect(opciones.contentType).toBe("application/pdf");
    expect(opciones.metadata.cacheControl).toContain("no-store");
    expect(opciones.metadata.metadata).toEqual({ pdfSha256: "h" });
  });

  it("si el bucket no existe NO lanza y devuelve false", async () => {
    save.mockRejectedValue(new Error("The specified bucket does not exist."));
    await expect(guardarPdfTolerante("a/b.pdf", Buffer.from("x"), {})).resolves.toBe(false);
  });

  it("lee el PDF almacenado", async () => {
    exists.mockResolvedValue([true]);
    download.mockResolvedValue([Buffer.from("pdf")]);
    const buf = await leerPdfTolerante("a/b.pdf");
    expect(buf?.toString()).toBe("pdf");
  });

  it("devuelve null si el archivo no existe", async () => {
    exists.mockResolvedValue([false]);
    await expect(leerPdfTolerante("a/b.pdf")).resolves.toBeNull();
    expect(download).not.toHaveBeenCalled();
  });

  it("devuelve null (sin lanzar) si Storage falla al leer", async () => {
    exists.mockRejectedValue(new Error("bucket does not exist"));
    await expect(leerPdfTolerante("a/b.pdf")).resolves.toBeNull();
  });
});
