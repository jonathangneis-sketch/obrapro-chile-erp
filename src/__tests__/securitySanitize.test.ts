import { describe, it, expect } from "vitest";
import {
  sanitizeString,
  sanitizeFirestoreValue,
  sanitizeOrgId,
  isValidDocId,
  sanitizeRUT,
  sanitizeObject,
} from "@/lib/security/sanitize";

describe("Input Sanitization (sanitize.ts)", () => {
  it("elimina scripts, tags HTML y manejadores inline", () => {
    const malicious =
      "<script>alert('pwned')</script>Hola <b>Mundo</b><img src=x onerror=alert(1)>";
    const clean = sanitizeString(malicious);
    expect(clean).toBe("Hola Mundo");
    expect(clean).not.toContain("<script>");
    expect(clean).not.toContain("onerror");
  });

  it("elimina protocolos javascript: y null bytes", () => {
    const malicious = "javascript:void(0)\x00admin";
    const clean = sanitizeString(malicious);
    expect(clean).toBe("void(0)admin");
    expect(clean).not.toContain("javascript:");
    expect(clean).not.toContain("\x00");
  });

  it("sanitiza valores para consultas Firestore", () => {
    const malicious = "org123'; DROP TABLE users; --";
    const clean = sanitizeFirestoreValue(malicious);
    expect(clean).not.toContain("DROP");
    expect(clean).not.toContain("--");
    expect(clean).not.toContain(";");
  });

  it("sanitiza y valida IDs de organización", () => {
    expect(sanitizeOrgId("constructora-sur-2026")).toBe(
      "constructora-sur-2026",
    );
    expect(sanitizeOrgId("org123!@#$%^&*()")).toBe("org123");
  });

  it("valida IDs seguros para documentos de Firestore", () => {
    expect(isValidDocId("valido_123-abc")).toBe(true);
    expect(isValidDocId("")).toBe(false);
    expect(isValidDocId(".")).toBe(false);
    expect(isValidDocId("..")).toBe(false);
    expect(isValidDocId("carpeta/subdoc")).toBe(false);
    expect(isValidDocId("doc\x00nulo")).toBe(false);
  });

  it("sanitiza formatos de RUT", () => {
    expect(sanitizeRUT(" 12.345.678-k ")).toBe("12.345.678-k");
    expect(sanitizeRUT("12345678-9<script>")).toBe("12345678-9");
  });

  it("sanitiza objetos recursivamente", () => {
    const payload = {
      nombre: "Juan <script>alert(1)</script>",
      edad: 35,
      meta: {
        nota: "Texto <b>seguro</b>",
      },
    };
    const sanitized = sanitizeObject<typeof payload>(payload);
    expect(sanitized.nombre).toBe("Juan");
    expect(sanitized.edad).toBe(35);
    expect(sanitized.meta?.nota).toBe("Texto seguro");
  });
});
