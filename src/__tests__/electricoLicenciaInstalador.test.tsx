import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AlcanceLicencia from "@/components/engineering/electrico/flujo/AlcanceLicencia";
import {
  CLASES_INSTALADOR,
  TIPOS_INSTALACION,
  evaluarLicenciaElectrica,
  matrizAlcance,
  normalizarClaseInstalador,
  puedeActuar,
  tiposPermitidos,
  type ClaseInstalador,
  type EntradaLicencia,
} from "@/lib/electrico/licenciaInstalador";
import {
  estadoElectricoInicial,
  evaluarLicenciaDelProyecto,
  normalizarEstadoElectrico,
  pendientesElectrico,
} from "@/lib/electrico/flujo";
import {
  RIESGO_DS92,
  TIPOS_PROYECTO_ELECTRICO,
  riesgoDS92DeTipo,
} from "@/lib/electrico/tipoProyecto";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";

const base: EntradaLicencia = {
  clase: "D",
  potenciaKw: 8,
  alumbradoKw: 6,
  fuerzaKw: 2,
  mediaTension: false,
  riesgo: "no",
  alimentadores: false,
};
const evaluar = (cambios: Partial<EntradaLicencia>) =>
  evaluarLicenciaElectrica({ ...base, ...cambios });

describe("DS 92 art. 7° — qué clase puede cada tipo", () => {
  it("clase A: todos los tipos", () => {
    expect(tiposPermitidos("A", "proyectar")).toEqual([
      "A",
      "B",
      "C1",
      "C2",
      "D",
      "E",
      "F",
      "G",
    ]);
  });
  it("clase B: B, C2, D, E, F y G (no A ni C1)", () => {
    expect(tiposPermitidos("B", "proyectar")).toEqual([
      "B",
      "C2",
      "D",
      "E",
      "F",
      "G",
    ]);
    expect(puedeActuar("B", "C1", "proyectar")).toBe(false);
    expect(puedeActuar("B", "A", "dirigir")).toBe(false);
  });
  it("clase C: D, E, F y G; no puede B ni C2", () => {
    expect(tiposPermitidos("C", "proyectar")).toEqual(["D", "E", "F", "G"]);
    expect(puedeActuar("C", "C2", "proyectar")).toBe(false);
  });
  it("clase D: solo F y G, es decir sin alimentadores", () => {
    expect(tiposPermitidos("D", "proyectar")).toEqual(["F", "G"]);
    expect(puedeActuar("D", "D", "ejecutar")).toBe(false);
    expect(puedeActuar("D", "E", "proyectar")).toBe(false);
  });
  it("no existe la clase E en Chile: normalizarClaseInstalador('E') devuelve ''", () => {
    expect(normalizarClaseInstalador("E")).toBe("");
  });
  it("las clases A a D están anidadas: cada una incluye a la siguiente", () => {
    const orden: ClaseInstalador[] = ["A", "B", "C", "D"];
    for (let i = 0; i < orden.length - 1; i++) {
      const mayor = tiposPermitidos(orden[i], "proyectar");
      for (const t of tiposPermitidos(orden[i + 1], "proyectar"))
        expect(mayor).toContain(t);
    }
  });
  it("la matriz cubre las 4 clases reglamentarias A, B, C y D", () => {
    const m = matrizAlcance();
    expect(m).toHaveLength(4);
    expect(m.map((f) => f.clase)).toEqual(["A", "B", "C", "D"]);
    expect(CLASES_INSTALADOR).toHaveLength(4);
    expect(CLASES_INSTALADOR).toEqual(["D", "C", "B", "A"]);
    expect(TIPOS_INSTALACION).toHaveLength(8);
  });
});

describe("evaluación del proyecto — art. 6° (ejemplos manuales)", () => {
  it("vivienda de 8 kW sin alimentadores: tipos F y G, alcanza con clase D", () => {
    const r = evaluar({});
    expect(r.tipos).toEqual(["F", "G"]);
    expect(r.claseMinima).toBe("D");
    expect(r.claseMaxima).toBe("D");
    expect(r.estado).toBe("dentro");
  });

  it("alumbrado de 12 kW sin alimentadores supera el tope de F (10 kW): tipo D, exige clase C", () => {
    const r = evaluar({ potenciaKw: 14, alumbradoKw: 12, fuerzaKw: 2 });
    expect(r.tipos).toContain("D");
    expect(r.claseMinima).toBe("C");
    expect(r.estado).toBe("excede");
    expect(r.mensaje).toContain("clase C");
  });

  it("el tope de F es inclusivo: 10 kW de alumbrado sigue siendo tipo F", () => {
    const r = evaluar({ potenciaKw: 10, alumbradoKw: 10, fuerzaKw: 0 });
    expect(r.tipos).toEqual(["F"]);
    expect(r.estado).toBe("dentro");
  });

  it("fuerza de 6 kW supera el tope de G (5 kW): tipo E, exige clase C", () => {
    const r = evaluar({ potenciaKw: 6, alumbradoKw: 0, fuerzaKw: 6 });
    expect(r.tipos).toEqual(["E"]);
    expect(r.claseMinima).toBe("C");
    expect(r.estado).toBe("excede");
  });

  it("con alimentadores, aun con poca potencia, es tipo D/E: la clase D no alcanza", () => {
    const r = evaluar({ alimentadores: true });
    expect(r.tipos).toEqual(["D", "E"]);
    expect(r.claseMinima).toBe("C");
    expect(r.estado).toBe("excede");
    expect(evaluar({ alimentadores: true, clase: "C" }).estado).toBe("dentro");
  });

  it("alumbrado de 100 kW con alimentadores: tipo D (clase C); 101 kW: tipo B (clase B)", () => {
    const a = evaluar({
      clase: "C",
      potenciaKw: 100,
      alumbradoKw: 100,
      fuerzaKw: 0,
      alimentadores: true,
    });
    expect(a.tipos).toEqual(["D"]);
    expect(a.estado).toBe("dentro");
    const b = evaluar({
      clase: "C",
      potenciaKw: 101,
      alumbradoKw: 101,
      fuerzaKw: 0,
      alimentadores: true,
    });
    expect(b.tipos).toEqual(["B"]);
    expect(b.claseMinima).toBe("B");
    expect(b.estado).toBe("excede");
  });

  it("fuerza de 51 kW pasa el tope del tipo E (50 kW): tipo B", () => {
    const r = evaluar({
      clase: "C",
      potenciaKw: 51,
      alumbradoKw: 0,
      fuerzaKw: 51,
      alimentadores: true,
    });
    expect(r.tipos).toEqual(["B"]);
    expect(r.estado).toBe("excede");
  });

  it("500 kW en baja tensión es tipo B; sobre 500 kW es tipo A", () => {
    const b = evaluar({
      clase: "B",
      potenciaKw: 500,
      alumbradoKw: 200,
      fuerzaKw: 300,
      alimentadores: true,
    });
    expect(b.tipos).toEqual(["B"]);
    expect(b.estado).toBe("dentro");
    const a = evaluar({
      clase: "B",
      potenciaKw: 501,
      alumbradoKw: 200,
      fuerzaKw: 301,
      alimentadores: true,
    });
    expect(a.tipos).toEqual(["A"]);
    expect(a.claseMinima).toBe("A");
    expect(a.estado).toBe("excede");
  });

  it("empalme en media tensión: tipo A, solo la clase A alcanza", () => {
    const mt = evaluar({ clase: "B", mediaTension: true });
    expect(mt.tipos).toEqual(["A"]);
    expect(mt.estado).toBe("excede");
    expect(evaluar({ clase: "A", mediaTension: true }).estado).toBe("dentro");
  });

  it("riesgo de explosión o incendio (tipo C2): exige clase B aunque la potencia sea chica", () => {
    const r = evaluar({ riesgo: "si", clase: "C" });
    expect(r.tipos).toEqual(["C2"]);
    expect(r.claseMinima).toBe("B");
    expect(r.estado).toBe("excede");
    expect(evaluar({ riesgo: "si", clase: "B" }).estado).toBe("dentro");
  });

  it("riesgo y media tensión: tipo C1, solo clase A", () => {
    const r = evaluar({ riesgo: "si", mediaTension: true, clase: "B" });
    expect(r.tipos).toEqual(["C1"]);
    expect(r.estado).toBe("excede");
  });

  it("si la clase viene vacía o inexistente se evalúa como sin datos y pide declarar A, B, C o D", () => {
    const r = evaluar({ clase: normalizarClaseInstalador("E") });
    expect(r.estado).toBe("sin-datos");
    expect(r.mensaje).toContain("Declara la clase de licencia (A, B, C o D)");
  });
});

describe("evaluación del proyecto — lo que la app no sabe queda «verificar»", () => {
  it("alimentadores sin declarar: la clase D queda por verificar, la C alcanza", () => {
    const d = evaluar({ alimentadores: null });
    expect(d.estado).toBe("verificar");
    expect(d.incertidumbres).toContain("alimentadores");
    expect(d.claseMinima).toBe("D");
    expect(d.claseMaxima).toBe("C");
    expect(evaluar({ alimentadores: null, clase: "C" }).estado).toBe("dentro");
  });

  it("tensión del empalme sin declarar nunca se toma como baja: la clase B queda por verificar", () => {
    const r = evaluar({ clase: "B", mediaTension: null });
    expect(r.estado).toBe("verificar");
    expect(r.incertidumbres).toEqual(["tension"]);
    expect(r.claseMaxima).toBe("A");
    expect(evaluar({ clase: "A", mediaTension: null }).estado).toBe("dentro");
  });

  it("riesgo «posible» (p. ej. local de reunión): no se asume que no aplica", () => {
    const r = evaluar({ riesgo: "posible", clase: "C" });
    expect(r.estado).toBe("verificar");
    expect(r.incertidumbres).toContain("riesgo");
    expect(evaluar({ riesgo: "posible", clase: "B" }).estado).toBe("dentro");
  });

  it("sin desglose por categoría: toda la potencia puede ser alumbrado o fuerza", () => {
    const r = evaluar({ alumbradoKw: undefined, fuerzaKw: undefined, potenciaKw: 8 });
    // 8 kW de alumbrado sería F (clase D); 8 kW de fuerza es E (clase C).
    expect(r.claseMinima).toBe("D");
    expect(r.claseMaxima).toBe("C");
    expect(r.estado).toBe("verificar");
  });

  it("potencia sin clasificar (circuitos especiales) se evalúa en los dos casos", () => {
    const r = evaluar({ potenciaKw: 12, alumbradoKw: 6, fuerzaKw: 2 });
    expect(r.incertidumbres).toContain("circuitos-sin-clasificar");
    // 4 kW sin clasificar: como alumbrado 10 kW (F), como fuerza 6 kW (E).
    expect(r.claseMinima).toBe("D");
    expect(r.claseMaxima).toBe("C");
    expect(r.estado).toBe("verificar");
  });

  it("sin potencia o con dato inválido no se afirma nada", () => {
    for (const p of [0, -3, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = evaluar({ potenciaKw: p });
      expect(r.estado).toBe("sin-datos");
      expect(r.claseMinima).toBeNull();
      expect(r.mensaje).toBe("");
    }
  });

  it("siempre cita la fuente y lista los supuestos", () => {
    const r = evaluar({});
    expect(r.fuente).toContain("DS 92");
    expect(r.supuestos.length).toBeGreaterThan(0);
  });
});

describe("invariantes", () => {
  const clases: ClaseInstalador[] = ["D", "C", "B", "A"];
  const potencias = [0.5, 3, 5, 5.5, 10, 10.5, 40, 50, 55, 100, 120, 500, 600];

  it("monotonía: si una clase alcanza, cualquier clase mayor (A–D) también", () => {
    for (const p of potencias)
      for (const alimentadores of [false, true, null])
        for (const mediaTension of [false, true, null])
          for (const riesgo of ["no", "posible", "si"] as const) {
            const estados = clases.map(
              (clase) =>
                evaluarLicenciaElectrica({
                  clase,
                  potenciaKw: p,
                  alumbradoKw: p / 2,
                  fuerzaKw: p / 2,
                  mediaTension,
                  riesgo,
                  alimentadores,
                }).estado,
            );
            const rango = { excede: 0, verificar: 1, dentro: 2 } as Record<
              string,
              number
            >;
            for (let i = 1; i < estados.length; i++)
              expect(rango[estados[i]]).toBeGreaterThanOrEqual(
                rango[estados[i - 1]],
              );
          }
  });

  it("más potencia nunca exige menos clase", () => {
    const orden = { D: 0, C: 1, B: 2, A: 3 } as Record<string, number>;
    let previa = -1;
    for (const p of [1, 4, 5, 6, 9, 10, 11, 49, 50, 51, 99, 100, 101, 499, 500, 501]) {
      const r = evaluar({
        clase: "A",
        potenciaKw: p,
        alumbradoKw: p,
        fuerzaKw: 0,
        alimentadores: true,
      });
      const actual = orden[r.claseMaxima ?? "D"];
      expect(actual).toBeGreaterThanOrEqual(previa);
      previa = actual;
    }
  });

  it("la clase A siempre alcanza cuando hay potencia", () => {
    for (const p of potencias)
      expect(
        evaluar({
          clase: "A",
          potenciaKw: p,
          alumbradoKw: p,
          fuerzaKw: 0,
          mediaTension: true,
          riesgo: "si",
          alimentadores: true,
        }).estado,
      ).toBe("dentro");
  });

  it("la clase mínima exigida es siempre una clase que puede proyectar los tipos resultantes", () => {
    for (const p of potencias)
      for (const alimentadores of [false, true]) {
        const r = evaluar({
          potenciaKw: p,
          alumbradoKw: p / 2,
          fuerzaKw: p / 2,
          alimentadores,
        });
        for (const t of r.tipos)
          expect(puedeActuar(r.claseMaxima as ClaseInstalador, t, "proyectar")).toBe(
            true,
          );
      }
  });

  it("una clase guardada desconocida o inexistente se normaliza a vacía", () => {
    expect(normalizarClaseInstalador("Z")).toBe("");
    expect(normalizarClaseInstalador(undefined)).toBe("");
    expect(normalizarClaseInstalador("E")).toBe("");
  });
});

describe("tipo de proyecto → riesgo del tipo C", () => {
  it("todos los tipos del catálogo tienen riesgo clasificado", () => {
    for (const t of TIPOS_PROYECTO_ELECTRICO)
      expect(["si", "posible", "no"]).toContain(RIESGO_DS92[t.id]);
  });
  it("ambiente explosivo es riesgo; vivienda no; sin tipo elegido no se asume que no hay riesgo", () => {
    expect(riesgoDS92DeTipo("ambiente-explosivo")).toBe("si");
    expect(riesgoDS92DeTipo("vivienda-nueva")).toBe("no");
    expect(riesgoDS92DeTipo("local-reunion")).toBe("posible");
    expect(riesgoDS92DeTipo(null)).toBe("posible");
    expect(riesgoDS92DeTipo("inventado")).toBe("posible");
  });
});

describe("flujo eléctrico y licencia", () => {
  const estadoBase = () => {
    const e = estadoElectricoInicial();
    e.licencia = "D";
    e.flujo = { ...e.flujo, plantilla: "vivienda-nueva" };
    e.tensionEmpalme = "baja";
    return e;
  };
  const resumen = {
    circuitos: 3,
    potenciaInstaladaKw: 8,
    potenciaAlumbradoKw: 6,
    potenciaFuerzaKw: 2,
    demandaMaximaKw: 5,
    estadoGlobal: "ok" as const,
    alertasActivas: 0,
    incompletos: 0,
    criticos: 0,
  };
  const pendientesTipo = (e: ReturnType<typeof estadoBase>, r = resumen) =>
    pendientesElectrico({
      estado: e,
      datos: DATOS_PROYECTO_VACIOS,
      resumen: r,
      hallazgos: null,
    }).filter((p) => p.pasoId === "tipo");

  it("alimentadores sin declarar con clase D deja un pendiente en «Tipo»", () => {
    const p = pendientesTipo(estadoBase());
    expect(p).toHaveLength(1);
    expect(p[0].texto).toContain("alimentadores");
    expect(p[0].tipo).toBe("falta");
  });

  it("declarado «sin alimentadores», la clase D alcanza y no hay pendiente", () => {
    const e = { ...estadoBase(), alimentadores: "no" as const };
    expect(pendientesTipo(e)).toEqual([]);
    expect(evaluarLicenciaDelProyecto(e, resumen).estado).toBe("dentro");
  });

  it("declarado «con alimentadores», la clase D es un problema y pide clase C", () => {
    const e = { ...estadoBase(), alimentadores: "si" as const };
    const p = pendientesTipo(e);
    expect(p).toHaveLength(1);
    expect(p[0].tipo).toBe("problema");
    expect(p[0].texto).toContain("clase C");
  });

  it("si solo falta la tensión del empalme no se duplica el pendiente en «Tipo»", () => {
    const e = {
      ...estadoBase(),
      tensionEmpalme: "" as const,
      alimentadores: "no" as const,
      licencia: "B" as const,
    };
    expect(pendientesTipo(e)).toEqual([]);
  });

  it("estados guardados sin el campo quedan «sin declarar»; la clase E inexistente se normaliza a vacía", () => {
    expect(normalizarEstadoElectrico({ licencia: "C" }).alimentadores).toBe("");
    expect(normalizarEstadoElectrico({ alimentadores: "si" }).alimentadores).toBe(
      "si",
    );
    expect(normalizarEstadoElectrico({ alimentadores: "x" }).alimentadores).toBe(
      "",
    );
    expect(normalizarEstadoElectrico({ licencia: "E" }).licencia).toBe("");
  });

  it("ambiente explosivo exige clase B como mínimo", () => {
    const e = {
      ...estadoBase(),
      alimentadores: "no" as const,
      licencia: "C" as const,
    };
    e.flujo = { ...e.flujo, plantilla: "ambiente-explosivo" };
    const r = evaluarLicenciaDelProyecto(e, resumen);
    expect(r.estado).toBe("excede");
    expect(r.claseMinima).toBe("B");
  });
});

describe("panel de alcance", () => {
  it("muestra el cuadro de clases y el requerimiento del proyecto", () => {
    const evaluacion = evaluarLicenciaElectrica({
      ...base,
      alimentadores: true,
    });
    const html = renderToStaticMarkup(
      <AlcanceLicencia licencia="D" evaluacion={evaluacion} />,
    );
    expect(html).toContain("Licencia del instalador");
    expect(html).toContain("No alcanza");
    expect(html).toContain("clase C");
    expect(html).toContain("Clase D");
    expect(html).toContain("DS 92");
    expect(html).not.toContain("Clase E");
  });

  it("sin potencia no afirma ningún requerimiento", () => {
    const html = renderToStaticMarkup(
      <AlcanceLicencia
        licencia="D"
        evaluacion={evaluarLicenciaElectrica({ ...base, potenciaKw: 0 })}
      />,
    );
    expect(html).not.toContain("exige como mínimo");
    expect(html).toContain("Por declarar");
  });

  it("con licencia vacía muestra mensaje informativo sin error", () => {
    const html = renderToStaticMarkup(
      <AlcanceLicencia
        licencia=""
        evaluacion={evaluarLicenciaElectrica({ ...base, clase: "" })}
      />,
    );
    expect(html).toContain("Declara la clase de licencia");
    expect(html).toContain("Por declarar");
    expect(html).not.toContain("Clase E");
  });
});
