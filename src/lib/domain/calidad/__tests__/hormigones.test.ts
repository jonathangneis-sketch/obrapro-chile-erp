import { describe, expect, it } from "vitest";
import { leerMedida } from "../comun";
import {
  bajoLoEspecificado,
  contarProbetas,
  datosHormigonado,
  estadoProbeta,
  fechaEnsayo,
  formHormigonado,
  formProbeta,
  m3Aceptados,
  ncDesdeProbeta,
  repetirDatosCamion,
  validarHormigonado,
  validarProbeta,
  volumenPorPartida,
  type Hormigonado,
  type Probeta,
} from "../hormigones";
import { validarNuevaNC } from "../noConformidades";

const HOY = "2026-12-29";
const probeta = (p: Partial<Probeta> = {}): Probeta => ({ id: "a", codigo: "P-1", edadDias: 10, ...p });
const camion = (h: Partial<Hormigonado> = {}): Hormigonado => ({
  id: "h1", proyectoId: "p1", organizationId: "o1", creadoPor: "u1", creadoEn: "x", actualizadoEn: "x",
  partidaId: "pa1", partidaCodigo: "1.3", partidaNombre: "Losa",
  fecha: "2026-12-20", hora: "09:30", ubicacion: "Losa piso 2", proveedor: "Proveedor Uno", guia: "123",
  tipoHormigon: "Según guía", volumenM3: 7.5, recepcion: "aceptado", responsable: "Jefe de obra", ...h,
});

describe("medidas escritas en terreno", () => {
  it("acepta coma y punto como decimal, y nunca los lee como miles", () => {
    expect(leerMedida("7,5")).toBe(7.5);
    expect(leerMedida(" 7.500 ")).toBe(7.5);
  });
  it("no adivina con texto suelto", () => {
    for (const t of ["", "7,5 aprox", "-3", "1.234,5", undefined]) expect(leerMedida(t)).toBeNull();
  });
});

describe("validarHormigonado", () => {
  const ok = formHormigonado(camion());
  const opciones = { hoy: HOY, exigePartida: true };
  it("un registro completo no tiene errores; los opcionales vacíos quedan sin valor", () => {
    expect(validarHormigonado(ok, opciones)).toEqual({});
    expect(datosHormigonado(ok)).toMatchObject({ volumenM3: 7.5, conoMedido: undefined, mixer: undefined, motivoRechazo: undefined });
  });
  it("rechazado exige motivo, y no se elige recepción por el usuario", () => {
    expect(validarHormigonado({ ...ok, recepcion: "rechazado" }, opciones)).toHaveProperty("motivoRechazo");
    expect(validarHormigonado({ ...ok, recepcion: "" }, opciones)).toHaveProperty("recepcion");
  });
  it("exige partida solo si la obra tiene partidas", () => {
    const sin = { ...ok, partidaId: undefined };
    expect(validarHormigonado(sin, opciones)).toHaveProperty("partidaId");
    expect(validarHormigonado(sin, { ...opciones, exigePartida: false })).toEqual({});
  });
  it("rechaza fecha futura, volumen cero y cono que no es número", () => {
    const e = validarHormigonado({ ...ok, fecha: "2026-12-30", volumenM3: "0", conoMedido: "alto" }, opciones);
    expect(Object.keys(e).sort()).toEqual(["conoMedido", "fecha", "volumenM3"]);
  });
  it("si se corrige de rechazado a aceptado, el motivo antiguo no queda guardado", () => {
    expect(datosHormigonado({ ...ok, motivoRechazo: "Tarde" }).motivoRechazo).toBeUndefined();
  });
  it("repetir datos del último camión no copia lo propio de cada camión", () => {
    const f = repetirDatosCamion(formHormigonado({ fecha: HOY, hora: "10:00" }), camion({ mixer: "M-9", conoMedido: 9, conoEspecificado: 8 }));
    expect(f).toMatchObject({ proveedor: "Proveedor Uno", partidaId: "pa1", conoEspecificado: "8", fecha: HOY, hora: "10:00" });
    expect(f).toMatchObject({ guia: "", mixer: "", volumenM3: "", conoMedido: "", recepcion: "" });
  });
});

describe("estado derivado de la probeta", () => {
  it("la fecha de ensayo es toma + edad, también al cruzar de año", () => {
    expect(fechaEnsayo("2026-12-20", 28)).toBe("2027-01-17");
  });
  it("el mismo día del ensayo aún está por ensayar; al día siguiente, vencida", () => {
    expect(estadoProbeta(probeta({ edadDias: 9 }), "2026-12-20", HOY)).toBe("Por ensayar");
    expect(estadoProbeta(probeta({ edadDias: 8 }), "2026-12-20", HOY)).toBe("Vencida sin resultado");
  });
  it("con resultado deja de estar vencida", () => {
    expect(estadoProbeta(probeta({ edadDias: 1, resistenciaObtenida: 20 }), "2026-12-20", HOY)).toBe("Con resultado");
  });
  it("bajo lo especificado: estrictamente menor y solo con los dos datos", () => {
    expect(bajoLoEspecificado(probeta({ resistenciaEspecificada: 25, resistenciaObtenida: 24.9 }))).toBe(true);
    expect(bajoLoEspecificado(probeta({ resistenciaEspecificada: 25, resistenciaObtenida: 25 }))).toBe(false);
    expect(bajoLoEspecificado(probeta({ resistenciaObtenida: 1 }))).toBe(false);
  });
  it("cuenta por ensayar solo hasta 7 días desde hoy", () => {
    const h = camion({ probetas: {
      hoy: probeta({ id: "hoy", edadDias: 9 }), limite: probeta({ id: "limite", edadDias: 16 }),
      lejos: probeta({ id: "lejos", edadDias: 17 }), vencida: probeta({ id: "vencida", edadDias: 1 }),
      bajo: probeta({ id: "bajo", resistenciaEspecificada: 25, resistenciaObtenida: 20 }),
    } });
    expect(contarProbetas([h], HOY)).toEqual({ porEnsayar: 2, vencidas: 1, bajo: 1 });
  });
});

describe("validarProbeta", () => {
  const op = { hoy: HOY, fechaToma: "2026-12-20", codigosUsados: ["P-1"] };
  const f = formProbeta(probeta({ codigo: "P-2" }));
  it("la edad la escribe el usuario: vacía o con decimales no pasa", () => {
    expect(validarProbeta(f, op)).toEqual({});
    expect(validarProbeta({ ...f, edadDias: "" }, op)).toHaveProperty("edadDias");
    expect(validarProbeta({ ...f, edadDias: "7,5" }, op)).toHaveProperty("edadDias");
  });
  it("no repite código en el mismo camión", () => {
    expect(validarProbeta({ ...f, codigo: " p-1 " }, op)).toHaveProperty("codigo");
  });
  it("el resultado va con su fecha, ni futura ni anterior a la toma", () => {
    expect(validarProbeta({ ...f, resistenciaObtenida: "20" }, op)).toHaveProperty("fechaResultado");
    expect(validarProbeta({ ...f, resistenciaObtenida: "20", fechaResultado: "2026-12-19" }, op)).toHaveProperty("fechaResultado");
    expect(validarProbeta({ ...f, resistenciaObtenida: "20", fechaResultado: "2026-12-30" }, op)).toHaveProperty("fechaResultado");
    expect(validarProbeta({ ...f, fechaResultado: HOY }, op)).toHaveProperty("resistenciaObtenida");
  });
});

describe("m³ aceptados", () => {
  const lista = [camion(), camion({ id: "h2", volumenM3: 7 }), camion({ id: "h3", volumenM3: 8, recepcion: "rechazado" })];
  it("no suma lo rechazado", () => expect(m3Aceptados(lista)).toBe(14.5));
  it("compara con lo cubicado solo si la partida se mide en m³", () => {
    const p = (unidad: string, cantidad = 80) => [{ id: "pa1", unidad, cantidad }];
    expect(volumenPorPartida(lista, p("M³"))).toEqual([{ clave: "pa1", etiqueta: "1.3 · Losa", aceptados: 14.5, total: 80 }]);
    expect(volumenPorPartida(lista, p("m2"))[0].total).toBeNull();
    expect(volumenPorPartida(lista, p("m3", 0))[0].total).toBeNull();
    expect(volumenPorPartida(lista, [])[0].total).toBeNull();
  });
});

describe("no conformidad precargada", () => {
  it("lleva el dato y deja al usuario gravedad, responsable y plazo", () => {
    const nc = ncDesdeProbeta(camion(), probeta({ resistenciaEspecificada: 25, resistenciaObtenida: 21.5, fechaResultado: HOY }));
    expect(nc.descripcion).toContain("21,5 MPa a 10 días, menor que los 25 MPa");
    expect(nc.ubicacion).toBe("1.3 · Losa · Losa piso 2");
    expect(Object.keys(validarNuevaNC(nc)).sort()).toEqual(["fechaCompromiso", "gravedad", "responsable"]);
  });
});
