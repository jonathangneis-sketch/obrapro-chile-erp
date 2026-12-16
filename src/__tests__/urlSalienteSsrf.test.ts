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

describe("SEC-06 · IPv6 mapeada/embebida en hexadecimal", () => {
  it("BLOQUEA IPv4 mapeada a IPv6 en forma hexadecimal (loopback, metadata, privadas)", async () => {
    for (const u of [
      "http://[::ffff:127.0.0.1]/",
      "http://[::ffff:7f00:1]/",
      "http://[::ffff:a9fe:a9fe]/latest/meta-data/",
      "http://[::ffff:169.254.169.254]/",
      "http://[::ffff:a00:1]/",
      "http://[::ffff:c0a8:101]/",
      "http://[0:0:0:0:0:ffff:7f00:1]/",
      "http://[::127.0.0.1]/",
    ]) {
      const r = await validarUrlSaliente(u, { resolver: resolverPublico });
      expect(r.ok, `debía rechazar ${u}`).toBe(false);
    }
  });

  it("BLOQUEA NAT64, 6to4 hacia IPv4 interna, sitio local, ULA, multicast y documentación", async () => {
    for (const u of [
      "http://[64:ff9b::7f00:1]/",
      "http://[64:ff9b::a9fe:a9fe]/",
      "http://[2002:7f00:1::]/",
      "http://[2002:a9fe:a9fe::1]/",
      "http://[fec0::1]/",
      "http://[fd12:3456::1]/",
      "http://[fe80::1]/",
      "http://[ff02::1]/",
      "http://[2001:db8::1]/",
    ]) {
      const r = await validarUrlSaliente(u, { resolver: resolverPublico });
      expect(r.ok, `debía rechazar ${u}`).toBe(false);
    }
  });

  it("BLOQUEA un dominio que resuelve a IPv6 mapeada interna (forma hex y con puntos)", async () => {
    for (const ip of ["::ffff:7f00:1", "::ffff:169.254.169.254", "64:ff9b::a00:1"]) {
      const r = await validarUrlSaliente("https://atacante.example/hook", {
        resolver: async () => [ip],
      });
      expect(r.ok, `debía rechazar la resolución ${ip}`).toBe(false);
    }
  });

  it("rechaza una IPv6 mal formada devuelta por el resolvedor (falla cerrada)", async () => {
    const r = await validarUrlSaliente("https://atacante.example/hook", {
      resolver: async () => ["::gggg"],
    });
    expect(r.ok).toBe(false);
  });

  it("sigue permitiendo IPv6 pública global y IPv4 mapeada a una IPv4 pública", async () => {
    for (const u of ["http://[2606:4700:4700::1111]/", "http://[::ffff:5db8:d822]/"]) {
      const r = await validarUrlSaliente(u, { resolver: resolverPublico });
      expect(r.ok, `debía permitir ${u}`).toBe(true);
    }
  });
});
