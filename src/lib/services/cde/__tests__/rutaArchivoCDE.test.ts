import { describe, expect, it, vi } from "vitest";

// rutaStorageDesdeUrl vive junto a las descargas del portal, que cargan el
// Admin SDK al importarse; esta prueba no lo usa.
vi.mock("@/lib/firebaseAdmin", () => ({ adminStorage: vi.fn() }));

import { rutaArchivoCDE } from "../rutaArchivoCDE";

const B = "bucket-obrapro";

describe("rutaArchivoCDE", () => {
  it("usa storagePath cuando está dentro del CDE de la obra", () => {
    expect(
      rutaArchivoCDE("p1", "d1", { storagePath: "proyectos/p1/cde/planos/d1_a.pdf" }, B),
    ).toBe("proyectos/p1/cde/planos/d1_a.pdf");
  });

  it("convierte la URL antigua del propio bucket sin pedirla", () => {
    const url =
      "https://firebasestorage.googleapis.com/v0/b/bucket-obrapro/o/proyectos%2Fp1%2Fcde%2Fplanos%2Fd1_a%20b.pdf?alt=media&token=t";
    expect(rutaArchivoCDE("p1", "d1", { storageUrl: url }, B)).toBe(
      "proyectos/p1/cde/planos/d1_a b.pdf",
    );
  });

  it("rechaza una URL de otro bucket y una ruta de otra obra", () => {
    expect(
      rutaArchivoCDE(
        "p1",
        "d1",
        {
          storagePath: "proyectos/p2/cde/planos/d1_a.pdf",
          storageUrl: "https://firebasestorage.googleapis.com/v0/b/otro/o/proyectos%2Fp1%2Fcde%2Fx?alt=media",
        },
        B,
      ),
    ).toBeNull();
  });

  it("arma la ruta con el patrón de subida si no hay otra", () => {
    expect(rutaArchivoCDE("p1", "d1", { folderId: "planos", nombre: "a.pdf" }, B)).toBe(
      "proyectos/p1/cde/planos/d1_a.pdf",
    );
  });

  it("no deja escapar con .. ni barras en carpeta o nombre", () => {
    expect(rutaArchivoCDE("p1", "d1", { storagePath: "proyectos/p1/cde/../../x" }, B)).toBeNull();
    expect(rutaArchivoCDE("p1", "d1", { folderId: "..", nombre: "a.pdf" }, B)).toBeNull();
    expect(rutaArchivoCDE("p1", "d1", { folderId: "planos", nombre: "../x" }, B)).toBeNull();
    expect(rutaArchivoCDE("p1", "../d", { folderId: "planos", nombre: "a" }, B)).toBeNull();
  });
});
