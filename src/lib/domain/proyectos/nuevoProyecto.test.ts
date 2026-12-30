import { describe, expect, it } from "vitest";
import {
  armarDatosNuevaObra,
  hayUbicacion,
  validarNuevaObra,
  type FormularioNuevaObra,
} from "./nuevoProyecto";

const VACIO: FormularioNuevaObra = {
  nombre: "", codigo: "", cliente: "", tipoProyecto: "EDIFICACION", direccion: "",
  comuna: "", region: "", modalidadContrato: "SUMA_ALZADA", moneda: "CLP",
  presupuestoTotal: "", presupuestoMeta: "", fechaEntregaTerreno: "", plazoDias: "",
  rutObra: "", codigoActividadSII: "",
};
const OP = { esLicitacion: true, codigoPorDefecto: "P-2026-00001", formatearRut: (r: string) => r };

describe("validarNuevaObra", () => {
  it("con solo nombre y mandante se puede crear", () => {
    expect(validarNuevaObra({ ...VACIO, nombre: "Obra de prueba", cliente: "Cliente Falso SpA" })).toEqual({});
  });
  it("pide nombre y mandante", () => {
    const e = validarNuevaObra(VACIO);
    expect(Object.keys(e).sort()).toEqual(["cliente", "nombre"]);
  });
  it("un nombre de solo espacios no vale", () => {
    expect(validarNuevaObra({ ...VACIO, nombre: "   ", cliente: "X" }).nombre).toBeTruthy();
  });
  it("los números, si se escriben, deben ser válidos y no negativos", () => {
    const base = { ...VACIO, nombre: "A", cliente: "B" };
    expect(validarNuevaObra({ ...base, presupuestoTotal: "-5" }).presupuestoTotal).toBeTruthy();
    expect(validarNuevaObra({ ...base, presupuestoTotal: "abc" }).presupuestoTotal).toBeTruthy();
    expect(validarNuevaObra({ ...base, plazoDias: "-1" }).plazoDias).toBeTruthy();
    expect(validarNuevaObra({ ...base, presupuestoMeta: "x" }).presupuestoMeta).toBeTruthy();
    expect(validarNuevaObra({ ...base, presupuestoTotal: "0", plazoDias: "90" })).toEqual({});
    // Montos escritos como en Chile.
    expect(validarNuevaObra({ ...base, presupuestoTotal: "1.500.000", presupuestoMeta: "2.345,75" })).toEqual({});
  });
});

describe("armarDatosNuevaObra", () => {
  const f = { ...VACIO, nombre: " Obra de prueba ", cliente: " Cliente Falso SpA " };

  it("lo que falta queda vacío o en 0, nunca inventado", () => {
    const d = armarDatosNuevaObra(f, OP);
    expect(d.nombre).toBe("Obra de prueba");
    expect(d.mandante).toBe("Cliente Falso SpA");
    expect(d.presupuestoVenta).toBe(0);
    expect(d.plazoDias).toBe(0);
    expect(d.costoDirectoEstimado).toBe(0);
    expect(d.presupuestoMeta).toBeUndefined();
    expect(d.ubicacion).toEqual({ region: "", comuna: "", direccion: "" });
    expect(d.fechaEntregaEstimada).toBeUndefined();
    expect(d.rutObra).toBeUndefined();
    expect(d.estado).toBe("EN_ESTUDIO");
    expect(d.codigo).toBe("P-2026-00001");
  });

  it("no escribe la dirección falsa «No especificada»", () => {
    expect(JSON.stringify(armarDatosNuevaObra(f, OP))).not.toMatch(/No especificada/i);
  });

  it("una obra activa sin fecha de terreno se crea sin fechas", () => {
    const d = armarDatosNuevaObra(f, { ...OP, esLicitacion: false });
    expect(d.estado).toBe("ACTIVO");
    expect(d.fechaInicio).toBeUndefined();
    expect(d.fechaEntregaEstimada).toBeUndefined();
  });

  it("con datos completos conserva todo y calcula el término", () => {
    const d = armarDatosNuevaObra(
      { ...f, presupuestoTotal: "1500000", presupuestoMeta: "1000000", plazoDias: "30", fechaEntregaTerreno: "2027-01-01", comuna: "Santiago", region: "Metropolitana", direccion: "Calle Falsa 123" },
      { ...OP, esLicitacion: false, coordenadas: { lat: -33.4, lng: -70.6 } },
    );
    expect(d.presupuestoVenta).toBe(1500000);
    expect(d.costoDirectoEstimado).toBe(1000000);
    expect(d.plazoDias).toBe(30);
    expect(d.fechaInicio).toBe("2027-01-01");
    expect(d.fechaEntregaEstimada).toBe("2027-01-31");
    expect(d.ubicacion?.coordenadas).toEqual({ lat: -33.4, lng: -70.6 });
  });

  it("todos los campos numéricos que envía son números finitos (lo exige el servidor)", () => {
    const d = armarDatosNuevaObra(f, OP);
    for (const v of [d.presupuestoVenta, d.costoDirectoEstimado, d.plazoDias]) {
      expect(Number.isFinite(v)).toBe(true);
    }
  });
});

describe("hayUbicacion", () => {
  it("sin dirección, comuna ni región no se pide geocodificar (evita ubicar la obra en «Chile»)", () => {
    expect(hayUbicacion(VACIO)).toBe(false);
    expect(hayUbicacion({ ...VACIO, comuna: "Temuco" })).toBe(true);
  });
});
