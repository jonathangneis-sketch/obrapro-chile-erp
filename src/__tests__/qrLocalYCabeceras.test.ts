/**
 * El QR de asistencia se genera en el navegador y las cabeceras no autorizan
 * orígenes que no se usan (auditoría de seguridad, punto 11).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { urlImagenQR } from "@/lib/utils/qrImagen";
import { generarMatrizQR } from "@/lib/utils/qrMatrix";

afterEach(() => vi.unstubAllGlobals());

describe("QR de asistencia", () => {
  it("dibuja cada módulo de la matriz en un lienzo local", () => {
    const rectangulos: number[][] = [];
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: () => ({ fillRect: (...r: number[]) => rectangulos.push(r) }),
        toDataURL: () => "data:image/png;base64,AAA",
      }),
    });
    const url = "https://app.example.invalid/marca-asistencia/token-inventado";
    expect(urlImagenQR(url, { tamano: 280, margen: 16 })).toMatch(/^data:image\/png/);
    const oscuros = generarMatrizQR(url, { nivel: "M" }).flat().filter(Boolean).length;
    // Fondo + un rectángulo por módulo oscuro, todos dentro del lienzo.
    expect(rectangulos).toHaveLength(oscuros + 1);
    expect(rectangulos.every(([x, y, a, al]) => x >= 0 && y >= 0 && x + a <= 280 && y + al <= 280)).toBe(true);
  });

  it.each(["TabReporteGlobal", "TabCargaDiaria"])("%s no manda el token a un tercero", (archivo) => {
    expect(readFileSync(`src/components/rrhh/asistencia/${archivo}.tsx`, "utf8")).not.toContain("qrserver");
  });
});

describe("cabeceras", () => {
  const config = readFileSync("next.config.ts", "utf8");

  it("sin orígenes que no se usan, sin marcos y sin el filtro XSS antiguo", () => {
    expect(config).not.toContain("unpkg.com");
    expect(config).toContain("\"frame-ancestors 'none'\"");
    expect(config).toMatch(/key: "X-XSS-Protection", value: "0"/);
  });
});
