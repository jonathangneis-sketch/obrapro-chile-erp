/**
 * Subida con el SDK de Storage que usa firebase-admin, contra un servidor local:
 * cubre `teeny-request`/`gaxios` con `uuid` forzado desde `package.json`.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import type * as ModuloStorage from "@google-cloud/storage";

// La copia que resuelve firebase-admin, no otra del árbol.
const requireAdmin = createRequire(createRequire(import.meta.url).resolve("firebase-admin/storage"));
const { Storage } = requireAdmin("@google-cloud/storage") as typeof ModuloStorage;

describe("Storage de firebase-admin", () => {
  it("sube en una sola petición multipart (frontera generada con uuid)", async () => {
    let tipo = "";
    let cuerpo = "";
    const servidor = createServer((req, res) => {
      tipo = req.headers["content-type"] ?? "";
      req.on("data", (c) => (cuerpo += c));
      req.on("end", () => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ name: "a.txt", bucket: "b" }));
      });
    });
    await new Promise<void>((ok) => servidor.listen(0, "127.0.0.1", ok));
    const { port } = servidor.address() as AddressInfo;

    try {
      const almacen = new Storage({ projectId: "p", apiEndpoint: `http://127.0.0.1:${port}` });
      await almacen
        .bucket("b")
        .file("a.txt")
        .save("contenido de prueba", { resumable: false, validation: false });
    } finally {
      servidor.close();
    }

    expect(tipo).toMatch(/multipart\/related; boundary=[0-9a-f-]{36}/);
    expect(cuerpo).toContain("contenido de prueba");
  });
});
