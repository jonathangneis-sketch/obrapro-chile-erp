import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebaseAdmin", () => ({ adminStorage: vi.fn() }));

import { rutaDeLaEmpresa, rutaStorageDesdeUrl } from "../archivos";
import { nombreArchivoSeguro } from "../respuesta";

const BUCKET = "obrapro.appspot.com";

describe("rutaStorageDesdeUrl", () => {
  it("saca la ruta de una URL de descarga de Firebase Storage", () => {
    const url = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/legal_docs%2ForgA%2Fodi%2Fdoc.pdf?alt=media&token=abc`;
    expect(rutaStorageDesdeUrl(url, BUCKET)).toBe("legal_docs/orgA/odi/doc.pdf");
  });

  it("entiende las URL firmadas de Google Cloud Storage", () => {
    expect(rutaStorageDesdeUrl(`https://storage.googleapis.com/${BUCKET}/organizaciones/orgA/finiquitos/f1.pdf?X-Goog-Signature=1`, BUCKET)).toBe(
      "organizaciones/orgA/finiquitos/f1.pdf",
    );
    expect(rutaStorageDesdeUrl(`https://${BUCKET}.storage.googleapis.com/organizaciones/orgA/x.pdf`, BUCKET)).toBe("organizaciones/orgA/x.pdf");
  });

  it("acepta una ruta pelada, pero no una que se salga de su carpeta", () => {
    expect(rutaStorageDesdeUrl("organizaciones/orgA/contratos/c1.pdf", BUCKET)).toBe("organizaciones/orgA/contratos/c1.pdf");
    expect(rutaStorageDesdeUrl("organizaciones/orgA/../orgB/x.pdf", BUCKET)).toBeNull();
    expect(rutaStorageDesdeUrl("/etc/passwd", BUCKET)).toBeNull();
    expect(rutaStorageDesdeUrl("a\\b", BUCKET)).toBeNull();
  });

  it("rechaza otro bucket, otro host, http y valores que no son texto (no se descarga de cualquier lado)", () => {
    expect(rutaStorageDesdeUrl(`https://firebasestorage.googleapis.com/v0/b/otro-bucket/o/legal_docs%2ForgA%2Fx.pdf`, BUCKET)).toBeNull();
    expect(rutaStorageDesdeUrl("https://evil.example.com/organizaciones/orgA/x.pdf", BUCKET)).toBeNull();
    expect(rutaStorageDesdeUrl(`http://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/x.pdf`, BUCKET)).toBeNull();
    expect(rutaStorageDesdeUrl(`https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/a%2F..%2Fb.pdf`, BUCKET)).toBeNull();
    for (const v of [null, undefined, 4, {}, "", "  "]) expect(rutaStorageDesdeUrl(v, BUCKET)).toBeNull();
  });
});

describe("rutaDeLaEmpresa", () => {
  it("exige la carpeta de la empresa de la sesión", () => {
    expect(rutaDeLaEmpresa("organizaciones/orgA/contratos/c1.pdf", "orgA")).toBe(true);
    expect(rutaDeLaEmpresa("legal_docs/orgA/odi/d.pdf", "orgA")).toBe(true);
    expect(rutaDeLaEmpresa("organizaciones/orgB/contratos/c1.pdf", "orgA")).toBe(false);
    expect(rutaDeLaEmpresa("orgA/x.pdf", "orgA")).toBe(false);
    expect(rutaDeLaEmpresa("organizaciones/orgA", "orgA")).toBe(false);
    expect(rutaDeLaEmpresa("organizaciones/orgA/../x.pdf", "orgA")).toBe(false);
  });
});

describe("nombreArchivoSeguro", () => {
  it("deja un nombre sin tildes, espacios ni comillas", () => {
    expect(nombreArchivoSeguro('Póliza "mutual" 2026', "pdf")).toBe("Poliza_mutual_2026.pdf");
    expect(nombreArchivoSeguro("", "png")).toBe("documento.png");
  });
});
