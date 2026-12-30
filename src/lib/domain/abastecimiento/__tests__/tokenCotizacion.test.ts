import { describe, it, expect } from "vitest";
import {
  generarTokenSeguro,
  calcularFechaExpiracion,
  validarTokenActivo,
  construirVistaPublicaCotizacion,
  type TokenCotizacionProveedor,
} from "../tokenCotizacion";

describe("tokenCotizacion", () => {
  it("generarTokenSeguro produce un string hexadecimal de 64 caracteres", () => {
    const t = generarTokenSeguro();
    expect(typeof t).toBe("string");
    expect(t).toHaveLength(64);
    expect(t).toMatch(/^[0-9a-f]{64}$/);
  });

  it("calcularFechaExpiracion suma correctamente los días solicitados", () => {
    const exp = calcularFechaExpiracion(3);
    const ahora = new Date();
    const diffDias = (new Date(exp).getTime() - ahora.getTime()) / (1000 * 60 * 60 * 24);
    expect(diffDias).toBeGreaterThan(2.9);
    expect(diffDias).toBeLessThan(3.1);
  });

  it("validarTokenActivo aprueba un token vigente con intentos disponibles", () => {
    const token: TokenCotizacionProveedor = {
      id: "tok-1",
      token: "abc123",
      organizationId: "org-1",
      cotizacionId: "cot-1",
      proveedorId: "prov-1",
      proveedorNombre: "Acme SPA",
      fechaCreacion: new Date().toISOString(),
      fechaExpiracion: new Date(Date.now() + 86400000).toISOString(),
      intentos: 0,
      maxIntentos: 5,
      respondida: false,
    };
    expect(validarTokenActivo(token)).toEqual({ valido: true });
  });

  it("validarTokenActivo rechaza un token con intentos agotados", () => {
    const token: TokenCotizacionProveedor = {
      id: "tok-1",
      token: "abc123",
      organizationId: "org-1",
      cotizacionId: "cot-1",
      proveedorId: "prov-1",
      proveedorNombre: "Acme SPA",
      fechaCreacion: new Date().toISOString(),
      fechaExpiracion: new Date(Date.now() + 86400000).toISOString(),
      intentos: 5,
      maxIntentos: 5,
      respondida: false,
    };
    const res = validarTokenActivo(token);
    expect(res.valido).toBe(false);
    expect(res.motivo).toMatch(/máximo de intentos/i);
  });

  it("validarTokenActivo rechaza un token expirado", () => {
    const token: TokenCotizacionProveedor = {
      id: "tok-1",
      token: "abc123",
      organizationId: "org-1",
      cotizacionId: "cot-1",
      proveedorId: "prov-1",
      proveedorNombre: "Acme SPA",
      fechaCreacion: new Date(Date.now() - 172800000).toISOString(),
      fechaExpiracion: new Date(Date.now() - 86400000).toISOString(),
      intentos: 1,
      maxIntentos: 5,
      respondida: false,
    };
    const res = validarTokenActivo(token);
    expect(res.valido).toBe(false);
    expect(res.motivo).toMatch(/expirado/i);
  });

  it.each([
    ["ausente", undefined],
    ["vacía", ""],
    ["inválida", "no-es-una-fecha"],
  ])("validarTokenActivo trata como expirado un token con fecha de expiración %s", (_caso, fecha) => {
    const token = {
      id: "tok-1",
      token: "abc123",
      organizationId: "org-1",
      cotizacionId: "cot-1",
      proveedorId: "prov-1",
      proveedorNombre: "Acme SPA",
      fechaCreacion: new Date().toISOString(),
      fechaExpiracion: fecha,
      intentos: 0,
      maxIntentos: 5,
      respondida: false,
    } as unknown as TokenCotizacionProveedor;
    const res = validarTokenActivo(token);
    expect(res.valido).toBe(false);
    expect(res.motivo).toMatch(/expirado/i);
  });

  it("validarTokenActivo acepta un Timestamp de Firestore vigente", () => {
    const token = {
      id: "tok-1",
      token: "abc123",
      organizationId: "org-1",
      cotizacionId: "cot-1",
      proveedorId: "prov-1",
      proveedorNombre: "Acme SPA",
      fechaCreacion: new Date().toISOString(),
      fechaExpiracion: { toMillis: () => Date.now() + 86400000 },
      intentos: 0,
      maxIntentos: 5,
      respondida: false,
    } as unknown as TokenCotizacionProveedor;
    expect(validarTokenActivo(token)).toEqual({ valido: true });
  });

  it("construirVistaPublicaCotizacion no expone datos sensibles ni costos internos", () => {
    const cotizacionInterna = {
      titulo: "Materiales Obra Edificio Central",
      descripcion: "Envío a faena Las Condes",
      moneda: "CLP" as const,
      fechaLimite: "2026-11-15",
      presupuestoMaximoInterno: 50000000,
      margenEstimado: 0.15,
      items: [
        {
          id: "item-1",
          descripcion: "Cemento Especial 25kg",
          unidad: "saco",
          cantidad: 200,
          costoPresupuestado: 4200,
        },
      ],
    };

    const vista = construirVistaPublicaCotizacion(cotizacionInterna, "Cementos Biobío");
    expect(vista.titulo).toBe("Materiales Obra Edificio Central");
    expect(vista.proveedorNombre).toBe("Cementos Biobío");
    expect(vista.items).toHaveLength(1);
    expect(vista.items[0]).toEqual({
      itemSolicitudId: "item-1",
      descripcion: "Cemento Especial 25kg",
      unidad: "saco",
      cantidad: 200,
    });
    // @ts-expect-error No debe tener campos internos
    expect(vista.presupuestoMaximoInterno).toBeUndefined();
    // @ts-expect-error No debe tener costo presupuestado
    expect(vista.items[0].costoPresupuestado).toBeUndefined();
  });
});
