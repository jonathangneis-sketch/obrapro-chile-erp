/**
 * SEC-03 — El webhook de integración ERP no debe permitir SSRF.
 *
 * `webhookUrl` lo configura el tenant. Sin validación, el servidor podía ser
 * usado para leer la red interna: metadata de la instancia
 * (`169.254.169.254`), servicios locales, o rangos privados — y la respuesta
 * volvía al atacante en el body.
 *
 * Estos tests fijan el comportamiento del validador.
 */

import { describe, it, expect } from "vitest";
import { validarUrlSaliente } from "@/lib/security/urlSaliente";

const resolverPublico = async () => ["93.184.216.34"];

describe("SEC-03 · validarUrlSaliente", () => {
  it("permite una URL pública https normal", async () => {
    const r = await validarUrlSaliente("https://erp.proveedor.cl/api/hook", {
      resolver: resolverPublico,
    });
    expect(r.ok).toBe(true);
  });

  it("BLOQUEA la metadata de la instancia (SSRF clásico)", async () => {
    const r = await validarUrlSaliente(
      "http://169.254.169.254/latest/meta-data/",
      {
        resolver: resolverPublico,
      },
    );
    expect(r.ok).toBe(false);
  });

  it("BLOQUEA loopback, localhost y 0.0.0.0", async () => {
    for (const u of [
      "http://127.0.0.1:8080/x",
      "http://localhost:3000/",
      "http://0.0.0.0/",
      "http://[::1]/x",
    ]) {
      const r = await validarUrlSaliente(u, { resolver: resolverPublico });
      expect(r.ok, `debía rechazar ${u}`).toBe(false);
    }
  });

  it("BLOQUEA toda la red privada RFC1918", async () => {
    for (const u of [
      "http://10.0.0.5/internal",
      "http://192.168.1.1/router",
      "http://172.16.9.9/db",
      "http://100.64.0.1/",
    ]) {
      const r = await validarUrlSaliente(u, { resolver: resolverPublico });
      expect(r.ok, `debía rechazar ${u}`).toBe(false);
    }
  });

  it("BLOQUEA esquemas no-HTTP (file://, gopher://)", async () => {
    for (const u of ["file:///etc/passwd", "gopher://127.0.0.1:11211/"]) {
      const r = await validarUrlSaliente(u, { resolver: resolverPublico });
      expect(r.ok, `debía rechazar ${u}`).toBe(false);
    }
  });

  it("BLOQUEA un host público que resuelve a IP interna (DNS rebinding)", async () => {
    const r = await validarUrlSaliente("https://atacante.example/hook", {
      resolver: async () => ["169.254.169.254"],
    });
    expect(r.ok).toBe(false);
  });

  it("BLOQUEA si UNA SOLA de varias IP resueltas es interna", async () => {
    // La primera es pública "limpia"; la segunda es la interna. Aceptar por la
    // primera sería el agujero.
    const r = await validarUrlSaliente("https://atacante.example/hook", {
      resolver: async () => ["93.184.216.34", "10.1.2.3"],
    });
    expect(r.ok).toBe(false);
  });

  it("BLOQUEA metadata.google.internal", async () => {
    const r = await validarUrlSaliente(
      "http://metadata.google.internal/computeMetadata/v1/",
      {
        resolver: resolverPublico,
      },
    );
    expect(r.ok).toBe(false);
  });

  it("rechaza entradas no string o vacías", async () => {
    for (const v of [undefined, null, "", 42, {}]) {
      const r = await validarUrlSaliente(v, { resolver: resolverPublico });
      expect(r.ok).toBe(false);
    }
  });
});
