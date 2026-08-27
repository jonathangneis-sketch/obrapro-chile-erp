/**
 * Tests — Ficha de anticipos a trabajadores (Art. 58 CT). Cubre el cálculo
 * de saldo, el descuento del periodo y la ÚNICA transición de estado
 * permitida (`aplicarAbono`).
 */
import { describe, it, expect } from "vitest";
import {
  saldoPendiente,
  calcularDescuentoDelPeriodo,
  aplicarAbono,
  itemDescuentoAnticipo,
  type AnticipoTrabajador,
} from "../anticipos";

function crearAnticipo(overrides: Partial<AnticipoTrabajador> = {}): AnticipoTrabajador {
  return {
    id: "a1",
    trabajadorId: "t1",
    organizationId: "org1",
    monto: 100_000,
    fecha: "2026-08-01",
    montoDescontado: 0,
    estado: "pendiente",
    ...overrides,
  };
}

describe("saldoPendiente", () => {
  it("es el monto original menos lo ya descontado", () => {
    expect(saldoPendiente({ monto: 100_000, montoDescontado: 30_000 })).toBe(70_000);
  });

  it("nunca es negativo, aunque montoDescontado exceda el monto", () => {
    expect(saldoPendiente({ monto: 50_000, montoDescontado: 80_000 })).toBe(0);
  });
});

describe("calcularDescuentoDelPeriodo", () => {
  it("sin monto solicitado, descuenta todo el saldo pendiente", () => {
    const anticipo = crearAnticipo({ montoDescontado: 20_000 });
    expect(calcularDescuentoDelPeriodo(anticipo)).toBe(80_000);
  });

  it("respeta una cuota pactada menor al saldo", () => {
    const anticipo = crearAnticipo();
    expect(calcularDescuentoDelPeriodo(anticipo, 25_000)).toBe(25_000);
  });

  it("nunca descuenta más que el saldo pendiente, aunque se solicite más", () => {
    const anticipo = crearAnticipo({ montoDescontado: 90_000 });
    expect(calcularDescuentoDelPeriodo(anticipo, 50_000)).toBe(10_000);
  });

  it("retorna 0 si el anticipo ya está saldado", () => {
    const anticipo = crearAnticipo({ montoDescontado: 100_000 });
    expect(calcularDescuentoDelPeriodo(anticipo)).toBe(0);
  });
});

describe("aplicarAbono (única transición de estado)", () => {
  it("incrementa montoDescontado y mantiene 'pendiente' si no salda todo", () => {
    const anticipo = crearAnticipo();
    const actualizado = aplicarAbono(anticipo, 40_000);
    expect(actualizado.montoDescontado).toBe(40_000);
    expect(actualizado.estado).toBe("pendiente");
  });

  it("pasa a 'saldado' cuando el abono cubre el saldo completo", () => {
    const anticipo = crearAnticipo();
    const actualizado = aplicarAbono(anticipo, 100_000);
    expect(actualizado.estado).toBe("saldado");
    expect(saldoPendiente(actualizado)).toBe(0);
  });

  it("nunca abona más que el saldo pendiente (protege contra sobregiro)", () => {
    const anticipo = crearAnticipo();
    const actualizado = aplicarAbono(anticipo, 500_000);
    expect(actualizado.montoDescontado).toBe(100_000);
    expect(actualizado.estado).toBe("saldado");
  });

  it("no muta el anticipo original (retorna uno nuevo)", () => {
    const anticipo = crearAnticipo();
    const actualizado = aplicarAbono(anticipo, 40_000);
    expect(anticipo.montoDescontado).toBe(0);
    expect(actualizado).not.toBe(anticipo);
  });
});

describe("itemDescuentoAnticipo", () => {
  it("genera un item de tipo descuento con el concepto trazable a la fecha del anticipo", () => {
    const item = itemDescuentoAnticipo({ id: "a1", fecha: "2026-08-01T00:00:00.000Z" }, 40_000);
    expect(item.tipo).toBe("descuento");
    expect(item.concepto).toBe("Anticipo del 2026-08-01");
    expect(item.monto).toBe(40_000);
    expect(item.id).toBe("anticipo-a1");
  });
});
