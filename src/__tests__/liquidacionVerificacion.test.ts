/**
 * Verificación de integridad de liquidaciones — pruebas del núcleo determinístico.
 *
 * Lo que se prueba aquí NO es "que la función corra", sino la propiedad de la
 * que depende todo el sello del documento: que el mismo contenido produzca
 * siempre el mismo código y que cualquier cambio en un monto lo altere. Si esa
 * propiedad se rompe, el código impreso en miles de liquidaciones deja de
 * significar algo — y sería un fallo silencioso, porque el PDF se seguiría
 * generando igual de bonito.
 */
import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import {
  construirPayloadCanonico,
  formatearCodigoVerificacion,
  hashesCoinciden,
} from "@/lib/domain/hr/liquidacionVerificacion";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const BASE: LiquidacionSueldo = {
  id: "12345678-9_2026-08",
  trabajadorId: "12345678-9",
  trabajadorNombre: "Juan Pablo Ramírez González",
  trabajadorRut: "12.345.678-9",
  tipoContrato: "indefinido",
  periodo: "2026-08",
  sueldoBase: 1_200_000,
  horasExtrasMonto: 0,
  gratificacionLegal: 300_000,
  totalImponible: 1_500_000,
  asignacionMovilizacion: 100_000,
  asignacionColacion: 150_000,
  viaticos: 0,
  totalNoImponible: 250_000,
  totalHaberes: 1_750_000,
  descuentoAFP: { porcentaje: 11.44, monto: 171_600, institucion: "PlanVital" },
  descuentoSalud: { porcentaje: 7, monto: 105_000, institucion: "Fonasa" },
  descuentoSeguroCesantia: 9_000,
  otrosDescuentos: 0,
  impuestoUnico: 0,
  totalDescuentos: 285_600,
  alcanceLiquido: 1_464_400,
  estado: "emitida",
  organizationId: "org_demo",
  generadaEn: "2026-09-01T12:00:00.000Z",
};

const hash = (liq: LiquidacionSueldo) =>
  createHash("sha256").update(construirPayloadCanonico(liq)).digest("hex");

describe("construirPayloadCanonico", () => {
  it("produce el mismo resultado en llamadas sucesivas", () => {
    expect(construirPayloadCanonico(BASE)).toBe(construirPayloadCanonico(BASE));
  });

  it("no depende del orden en que se construyó el objeto", () => {
    // Firestore no garantiza el orden de las claves al releer un documento. Si
    // el payload se armara con Object.keys(), el hash de una liquidación
    // cambiaría según cómo volvió de la base y la verificación fallaría al azar.
    // Se reconstruye el objeto con las claves en orden inverso. No se usa un
    // literal con claves repetidas porque TypeScript lo rechaza (TS2783) y
    // porque, en un literal, la clave duplicada gana igual: no cambiaría nada.
    const reordenada = Object.fromEntries(
      Object.entries(BASE).reverse(),
    ) as unknown as LiquidacionSueldo;

    expect(Object.keys(reordenada)).not.toEqual(Object.keys(BASE)); // el orden sí cambió
    expect(hash(reordenada)).toBe(hash(BASE)); // el hash no
  });

  it("ignora diferencias de coma flotante bajo el peso", () => {
    // La liquidación se paga en pesos enteros; un residuo de punto flotante
    // arrastrado por un cálculo no debe invalidar un documento correcto.
    const conResiduo = { ...BASE, alcanceLiquido: 1_464_400.0000001 };
    expect(hash(conResiduo)).toBe(hash(BASE));
  });

  it("cambia si se altera un monto — que es el punto de todo el sello", () => {
    const alterada = { ...BASE, alcanceLiquido: BASE.alcanceLiquido + 1 };
    expect(hash(alterada)).not.toBe(hash(BASE));
  });

  it("cambia si se altera un descuento previsional anidado", () => {
    const alterada: LiquidacionSueldo = {
      ...BASE,
      descuentoAFP: { ...BASE.descuentoAFP, monto: BASE.descuentoAFP.monto - 10_000 },
    };
    expect(hash(alterada)).not.toBe(hash(BASE));
  });

  it("cambia si se cambia el titular del documento", () => {
    const otroTitular = { ...BASE, trabajadorRut: "11.111.111-1" };
    expect(hash(otroTitular)).not.toBe(hash(BASE));
  });

  it("NO cambia al firmar ni al marcar como notificada", () => {
    // La firma del trabajador y el aviso por correo son eventos posteriores
    // sobre el mismo documento. Si alteraran el hash, firmar invalidaría el
    // código impreso en el papel que el trabajador acaba de firmar.
    const firmada: LiquidacionSueldo = {
      ...BASE,
      firmadaEn: "2026-09-05T10:00:00.000Z",
      firmaIp: "190.10.10.10",
      notificadaEn: "2026-09-01T12:05:00.000Z",
      estado: "pagada",
    };
    expect(hash(firmada)).toBe(hash(BASE));
  });

  it("trata los opcionales ausentes igual que los cero", () => {
    const sinOpcionales: LiquidacionSueldo = { ...BASE };
    delete (sinOpcionales as Partial<LiquidacionSueldo>).viaticos;
    delete (sinOpcionales as Partial<LiquidacionSueldo>).impuestoUnico;
    delete (sinOpcionales as Partial<LiquidacionSueldo>).otrosDescuentos;
    expect(hash(sinOpcionales)).toBe(hash(BASE));
  });

  it("incluye la versión del formato para poder migrar sin romper hashes viejos", () => {
    expect(construirPayloadCanonico(BASE).startsWith("v=1|")).toBe(true);
  });
});

describe("formatearCodigoVerificacion", () => {
  it("entrega 4 grupos de 4 caracteres en mayúsculas", () => {
    const codigo = formatearCodigoVerificacion("a1b2c3d4e5f60789ffffffff");
    expect(codigo).toBe("A1B2-C3D4-E5F6-0789");
  });

  it("es estable para el mismo hash", () => {
    const h = hash(BASE);
    expect(formatearCodigoVerificacion(h)).toBe(formatearCodigoVerificacion(h));
  });
});

describe("hashesCoinciden", () => {
  it("acepta dos valores idénticos", () => {
    expect(hashesCoinciden("abc123", "abc123")).toBe(true);
  });

  it("rechaza valores distintos de igual largo", () => {
    expect(hashesCoinciden("abc123", "abc124")).toBe(false);
  });

  it("rechaza valores de distinto largo sin lanzar", () => {
    expect(hashesCoinciden("abc", "abc123")).toBe(false);
  });
});
