import { describe, expect, it } from "vitest";
import {
  PASOS_ESTRUCTURAL,
  PLANTILLAS_ESTRUCTURALES,
  entradaSismicaCompleta,
  estadoEstructuralInicial,
  importanciaDeCategoria,
  normalizarEstadoEstructural,
  pendientesEstructural,
  type EstadoFlujoEstructural,
} from "@/lib/estructural/flujo";
import {
  CASO_EJEMPLO_ESTRUCTURAL,
  cargarCasoEjemploEstructural,
  completarFaltantesEstructural,
  confirmarPropuestaEstructural,
  editarCampoSismico,
} from "@/lib/estructural/propuesta";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";
import { MotorNCh433_2026 } from "@/lib/engines/motor-nch433-2026";
import { estadoDePasos } from "@/lib/ingenieria/flujo/flujo";

const DATOS = {
  ...DATOS_PROYECTO_VACIOS,
  propietario: "Inmobiliaria Costa Central",
  direccion: "Av. España 450",
  comuna: "Valparaíso",
  profesionales: [
    {
      nombre: "María Soto",
      rut: "12.345.678-5",
      titulo: "Ingeniera Civil",
      licenciaClase: null,
      registro: "IC-9876",
    },
  ],
};

const aplicar = (
  e: EstadoFlujoEstructural,
  c: Partial<EstadoFlujoEstructural>,
): EstadoFlujoEstructural => ({ ...e, ...c });

describe("Estructural — flujo guiado", () => {
  it("tiene los pasos en el orden del patrón y «Elementos» es opcional", () => {
    expect(PASOS_ESTRUCTURAL.map((p) => p.id)).toEqual([
      "tipo",
      "datos",
      "sismico",
      "elementos",
      "revision",
    ]);
    expect(PASOS_ESTRUCTURAL.find((p) => p.id === "elementos")?.opcional).toBe(true);
  });

  it("un estado vacío tiene pendientes en tipo, datos y sismico, y ninguno en elementos", () => {
    const p = pendientesEstructural({
      estado: estadoEstructuralInicial(),
      datos: DATOS_PROYECTO_VACIOS,
    });
    const pasos = new Set(p.map((x) => x.pasoId));
    expect(pasos.has("tipo")).toBe(true);
    expect(pasos.has("datos")).toBe(true);
    expect(pasos.has("sismico")).toBe(true);
    expect(pasos.has("elementos")).toBe(false);
  });

  it("la zona sin confirmar es pendiente aunque esté elegida", () => {
    const e = aplicar(estadoEstructuralInicial(), {
      zona: "Z2",
      zonaConfirmada: false,
    });
    const p = pendientesEstructural({ estado: e, datos: DATOS });
    expect(p.some((x) => x.texto.includes("zona sísmica"))).toBe(true);
  });

  it("normalizar descarta basura y no confirma una zona vacía", () => {
    const e = normalizarEstadoEstructural({
      zona: "Z9",
      zonaConfirmada: true,
      sistema: "nave-espacial",
      categoria: "V",
      vs30: 400,
      advertencias: -3,
      elementos: ["losa", 7, "losa"],
      propuestos: ["vs30", "otro", "vs30"],
    });
    expect(e.zona).toBe("");
    expect(e.zonaConfirmada).toBe(false);
    expect(e.sistema).toBe("");
    expect(e.categoria).toBe("");
    expect(e.vs30).toBe("");
    expect(e.advertencias).toBe(0);
    expect(e.elementos).toEqual(["losa"]);
    expect(e.propuestos).toEqual(["vs30"]);
    expect(normalizarEstadoEstructural(null)).toEqual(estadoEstructuralInicial());
  });

  it("cada plantilla trae un sistema que el motor reconoce y categoría con importancia definida", () => {
    for (const p of PLANTILLAS_ESTRUCTURALES) {
      const r = MotorNCh433_2026.calcular({
        vs30_ms: 400,
        zona: "Z2",
        sistema: p.sistema,
        pisos: 2,
        peso_W_kN: 1000,
        importancia_I: importanciaDeCategoria(p.categoria),
      });
      expect(r.factor_R).toBeGreaterThan(0);
      expect(Number.isFinite(r.cortante_base_V_kN)).toBe(true);
    }
  });

  it("las categorías III y IV usan I = 1,2 y las demás 1,0 (Tabla 6.1)", () => {
    expect(importanciaDeCategoria("I")).toBe(1);
    expect(importanciaDeCategoria("II")).toBe(1);
    expect(importanciaDeCategoria("III")).toBe(1.2);
    expect(importanciaDeCategoria("IV")).toBe(1.2);
    expect(importanciaDeCategoria("")).toBe(1);
  });

  it("completar faltantes toma sistema/categoría de la plantilla y pisos de la ficha, sin pisar lo escrito", () => {
    const base = aplicar(estadoEstructuralInicial(), {
      flujo: { ...estadoEstructuralInicial().flujo, plantilla: "edificio-muros-hormigon" },
    });
    const r = completarFaltantesEstructural(base, { pisos: 6 });
    expect(r.cambios).toMatchObject({
      sistema: "hormigon_muros",
      categoria: "II",
      pisos: "6",
    });
    // nada propuesto: son elecciones/datos del usuario, no estimaciones
    expect(r.cambios.propuestos).toBeUndefined();

    const escrito = aplicar(base, { sistema: "acero", pisos: "3" });
    const r2 = completarFaltantesEstructural(escrito, { pisos: 6 });
    expect(r2.cambios.sistema).toBeUndefined();
    expect(r2.cambios.pisos).toBeUndefined();
  });

  it("completar faltantes sin plantilla ni ficha no inventa nada", () => {
    const r = completarFaltantesEstructural(estadoEstructuralInicial(), { pisos: null });
    expect(r.cambios).toEqual({});
    expect(r.rellenados).toEqual([]);
  });

  it("el caso de ejemplo llena solo lo vacío, queda propuesto y NO confirma la zona", () => {
    const r = cargarCasoEjemploEstructural(estadoEstructuralInicial());
    expect(r.cambios).toMatchObject({
      zona: "Z2",
      zonaConfirmada: false,
      vs30: "400",
      pisos: "5",
      pesoW: "3500",
    });
    expect(r.cambios.propuestos).toEqual(["zona", "vs30", "pisos", "pesoW"]);

    const e = aplicar(estadoEstructuralInicial(), r.cambios);
    const p = pendientesEstructural({ estado: e, datos: DATOS });
    expect(p.some((x) => x.texto.includes("caso de ejemplo"))).toBe(true);
    expect(p.some((x) => x.texto.includes("zona sísmica"))).toBe(true);
    expect(entradaSismicaCompleta({ ...e, sistema: "hormigon_muros" })).toBe(false);
  });

  it("el caso de ejemplo no pisa datos del usuario", () => {
    const e = aplicar(estadoEstructuralInicial(), {
      zona: "Z3",
      zonaConfirmada: true,
      vs30: "250",
      pisos: "2",
      pesoW: "900",
    });
    const r = cargarCasoEjemploEstructural(e);
    expect(r.cambios).toEqual({});
    expect(r.rellenados).toEqual([]);
  });

  it("el caso de ejemplo coincide con el edificio de la prueba del motor (V ≈ 606,4 kN)", () => {
    const r = MotorNCh433_2026.calcular({
      vs30_ms: Number(CASO_EJEMPLO_ESTRUCTURAL.vs30),
      zona: CASO_EJEMPLO_ESTRUCTURAL.zona,
      sistema: "hormigon_muros",
      pisos: Number(CASO_EJEMPLO_ESTRUCTURAL.pisos),
      peso_W_kN: Number(CASO_EJEMPLO_ESTRUCTURAL.pesoW),
      importancia_I: 1.0,
    });
    expect(r.cortante_base_V_kN).toBeCloseTo(606.375, 2);
  });

  it("editar un campo propuesto le quita la marca e invalida cálculo y revisión", () => {
    const e = aplicar(estadoEstructuralInicial(), {
      ...cargarCasoEjemploEstructural(estadoEstructuralInicial()).cambios,
      calculado: true,
      revisado: true,
    });
    const c = editarCampoSismico(e, { vs30: "300" });
    expect(c.propuestos).toEqual(["zona", "pisos", "pesoW"]);
    expect(c.calculado).toBe(false);
    expect(c.revisado).toBe(false);
  });

  it("confirmar la zona quita la marca de zona propuesta; escribir lo mismo no cambia nada", () => {
    const e = aplicar(estadoEstructuralInicial(), {
      ...cargarCasoEjemploEstructural(estadoEstructuralInicial()).cambios,
      calculado: true,
    });
    expect(editarCampoSismico(e, { vs30: "400" })).toEqual({});
    const c = editarCampoSismico(e, { zonaConfirmada: true });
    expect(c.propuestos).toEqual(["vs30", "pisos", "pesoW"]);
  });

  it("confirmar la propuesta vacía la lista pero no confirma la zona ni calcula", () => {
    const e = aplicar(estadoEstructuralInicial(), {
      ...cargarCasoEjemploEstructural(estadoEstructuralInicial()).cambios,
    });
    const c = confirmarPropuestaEstructural();
    const despues = aplicar(e, c);
    expect(despues.propuestos).toEqual([]);
    expect(despues.zonaConfirmada).toBe(false);
    expect(despues.calculado).toBe(false);
  });

  it("flujo completo: sin pendientes cuando todo está confirmado, calculado y revisado", () => {
    const e: EstadoFlujoEstructural = {
      ...estadoEstructuralInicial(),
      sistema: "hormigon_muros",
      categoria: "II",
      zona: "Z2",
      zonaConfirmada: true,
      vs30: "400",
      pisos: "5",
      pesoW: "3500",
      calculado: true,
      advertencias: 2,
      revisado: true,
    };
    expect(pendientesEstructural({ estado: e, datos: DATOS })).toEqual([]);
    const estados = estadoDePasos(
      PASOS_ESTRUCTURAL,
      pendientesEstructural({ estado: e, datos: DATOS }),
      PASOS_ESTRUCTURAL.map((p) => p.id),
    );
    expect(Object.values(estados).every((s) => s === "completo")).toBe(true);
  });

  it("advertencias sin revisar generan pendiente en «revision»", () => {
    const e: EstadoFlujoEstructural = {
      ...estadoEstructuralInicial(),
      sistema: "hormigon_muros",
      categoria: "II",
      zona: "Z2",
      zonaConfirmada: true,
      vs30: "400",
      pisos: "5",
      pesoW: "3500",
      calculado: true,
      advertencias: 2,
    };
    const p = pendientesEstructural({ estado: e, datos: DATOS });
    expect(p).toHaveLength(1);
    expect(p[0].pasoId).toBe("revision");
  });

  it("entradaSismicaCompleta rechaza ceros, negativos y texto", () => {
    const base: EstadoFlujoEstructural = {
      ...estadoEstructuralInicial(),
      sistema: "acero",
      zona: "Z1",
      zonaConfirmada: true,
      vs30: "400",
      pisos: "3",
      pesoW: "1000",
    };
    expect(entradaSismicaCompleta(base)).toBe(true);
    expect(entradaSismicaCompleta({ ...base, vs30: "0" })).toBe(false);
    expect(entradaSismicaCompleta({ ...base, pisos: "-1" })).toBe(false);
    expect(entradaSismicaCompleta({ ...base, pesoW: "abc" })).toBe(false);
    expect(entradaSismicaCompleta({ ...base, pesoW: "1.200,5" })).toBe(false);
  });
});
