import { describe, it, expect } from "vitest";
import {
  costoUnitarioNeto,
  imputacionSalida,
  pendienteDeItem,
  planificarRecepcion,
  type ItemOCRecepcionable,
} from "../recepcionOC";

const items: ItemOCRecepcionable[] = [
  { id: "a", descripcion: "Cemento", cantidad: 100, precioUnitario: 5_000, descuento: 10 },
  { id: "b", descripcion: "Fierro", cantidad: 10, precioUnitario: 1_000, cantidadRecibidaAcumulada: 4 },
];

describe("costoUnitarioNeto", () => {
  it("aplica el descuento", () => {
    expect(costoUnitarioNeto({ precioUnitario: 5_000, descuento: 10 })).toBe(4_500);
  });
  it("devuelve 0 sin precio y acota el descuento a 0-100", () => {
    expect(costoUnitarioNeto({})).toBe(0);
    expect(costoUnitarioNeto({ precioUnitario: 100, descuento: 250 })).toBe(0);
    expect(costoUnitarioNeto({ precioUnitario: 100, descuento: -5 })).toBe(100);
  });
});

describe("pendienteDeItem", () => {
  it("nunca es negativo", () => {
    expect(pendienteDeItem({ cantidad: 10, cantidadRecibidaAcumulada: 12 })).toBe(0);
    expect(pendienteDeItem({ cantidad: 10, cantidadRecibidaAcumulada: 4 })).toBe(6);
    expect(pendienteDeItem({ cantidad: 10 })).toBe(10);
  });
});

describe("planificarRecepcion", () => {
  it("calcula monto neto con descuento y marca la OC como parcial", () => {
    const plan = planificarRecepcion(items, [{ itemOCId: "a", cantidadRecibida: 40 }]);
    expect(plan.lineas[0].montoNeto).toBe(180_000);
    expect(plan.montoNetoTotal).toBe(180_000);
    expect(plan.completa).toBe(false);
    expect(plan.itemsActualizados[0].cantidadRecibidaAcumulada).toBe(40);
  });

  it("cierra la OC cuando todo queda recibido", () => {
    const plan = planificarRecepcion(items, [
      { itemOCId: "a", cantidadRecibida: 100 },
      { itemOCId: "b", cantidadRecibida: 6 },
    ]);
    expect(plan.completa).toBe(true);
  });

  it("rechaza recibir más de lo pendiente", () => {
    expect(() => planificarRecepcion(items, [{ itemOCId: "b", cantidadRecibida: 7 }])).toThrow(/pendientes/);
  });

  it("suma líneas duplicadas antes de validar", () => {
    expect(() =>
      planificarRecepcion(items, [
        { itemOCId: "b", cantidadRecibida: 4 },
        { itemOCId: "b", cantidadRecibida: 4 },
      ]),
    ).toThrow(/pendientes/);
  });

  it("rechaza cantidades inválidas, negativas, ítems ajenos y lotes vacíos", () => {
    expect(() => planificarRecepcion(items, [{ itemOCId: "a", cantidadRecibida: NaN }])).toThrow();
    expect(() => planificarRecepcion(items, [{ itemOCId: "a", cantidadRecibida: -1 }])).toThrow(/negativa/);
    expect(() => planificarRecepcion(items, [{ itemOCId: "zzz", cantidadRecibida: 1 }], "OC-1")).toThrow(/OC-1/);
    expect(() => planificarRecepcion(items, [{ itemOCId: "a", cantidadRecibida: 0 }])).toThrow(/al menos/);
  });

  it("tolera decimales sin falsos excesos", () => {
    const dec: ItemOCRecepcionable[] = [
      { id: "m", descripcion: "Hormigón", cantidad: 0.3, cantidadRecibidaAcumulada: 0.1 + 0.1 },
    ];
    const plan = planificarRecepcion(dec, [{ itemOCId: "m", cantidadRecibida: 0.1 }]);
    expect(plan.completa).toBe(true);
  });
});

describe("imputacionSalida", () => {
  it("no vuelve a imputar stock ya costeado en la recepción", () => {
    const r = imputacionSalida({ cantidad: 5, stockImputado: 10, costoUnitario: 1_000 });
    expect(r).toEqual({ cantidadAImputar: 0, monto: 0, stockImputadoResultante: 5 });
  });
  it("imputa solo el exceso sobre el stock ya imputado", () => {
    const r = imputacionSalida({ cantidad: 8, stockImputado: 3, costoUnitario: 1_000 });
    expect(r).toEqual({ cantidadAImputar: 5, monto: 5_000, stockImputadoResultante: 0 });
  });
  it("sin campo stockImputado (fichas antiguas) imputa todo", () => {
    const r = imputacionSalida({ cantidad: 2, stockImputado: Number.NaN, costoUnitario: 1_500 });
    expect(r.monto).toBe(3_000);
  });
});
