import { describe, expect, it } from "vitest";
import {
  estadoDePasos,
  estadoEspecialidad,
  estadoFlujoInicial,
  marcarVisitado,
  normalizarEstadoFlujo,
  pasoAnterior,
  pasoSiguiente,
  type DefinicionPaso,
  type Pendiente,
} from "@/lib/ingenieria/flujo/flujo";
import {
  evaluarLicencia,
  etiquetaLicencia,
  LIMITES_LICENCIA,
  normalizarClaseLicencia,
} from "@/lib/ingenieria/licenciaSEC";
import {
  datosDesdeFicha,
  DATOS_PROYECTO_VACIOS,
  normalizarDatosProyecto,
  pendientesDatosProyecto,
} from "@/lib/ingenieria/datosProyecto";
import {
  actualizarDesdeCuadroDeCargas,
  construirDatosRealesRIC,
  sembrarProyectoRIC,
  tipoInstalacionDePlantilla,
} from "@/lib/electrico/semillaVerificacion";
import {
  esProyectoDeReferencia,
  INICIAL,
} from "@/lib/electrico/estadoVerificacionRIC";
import { verificarProyectoRIC } from "@/lib/electrico/pliegos/verificador";
import {
  estadoElectricoInicial,
  normalizarEstadoElectrico,
  PASOS_ELECTRICO,
  pendientesElectrico,
  plantillaPorId,
  PLANTILLAS_ELECTRICAS,
  type ResumenElectrico,
} from "@/lib/electrico/flujo";

const PASOS: DefinicionPaso[] = [
  { id: "a", titulo: "A" },
  { id: "b", titulo: "B", opcional: true },
  { id: "c", titulo: "C" },
];

describe("flujo por pasos", () => {
  it("navega entre pasos sin salirse de los extremos", () => {
    expect(pasoAnterior(PASOS, "a")).toBeNull();
    expect(pasoSiguiente(PASOS, "a")).toBe("b");
    expect(pasoSiguiente(PASOS, "c")).toBeNull();
    expect(pasoAnterior(PASOS, "c")).toBe("b");
    expect(pasoSiguiente(PASOS, "no-existe")).toBeNull();
  });

  it("marca como completo solo lo visitado y sin pendientes", () => {
    const pend: Pendiente[] = [{ texto: "x", pasoId: "c", tipo: "falta" }];
    const r = estadoDePasos(PASOS, pend, ["a", "c"]);
    expect(r.a).toBe("completo");
    expect(r.b).toBe("opcional");
    expect(r.c).toBe("pendiente");
  });

  it("un problema pesa más que una falta", () => {
    const pend: Pendiente[] = [
      { texto: "falta", pasoId: "a", tipo: "falta" },
      { texto: "problema", pasoId: "a", tipo: "problema" },
    ];
    expect(estadoDePasos(PASOS, pend, ["a"]).a).toBe("con-problemas");
  });

  it("un paso visitado queda bloqueado si un paso requerido anterior sigue abierto", () => {
    const pend: Pendiente[] = [{ texto: "falta", pasoId: "a" }];
    const r = estadoDePasos(PASOS, pend, ["a", "c"]);
    expect(r.a).toBe("pendiente");
    expect(r.c).toBe("bloqueado");
  });

  it("un paso opcional con pendientes no bloquea a los siguientes", () => {
    const pend: Pendiente[] = [{ texto: "opcional", pasoId: "b" }];
    const r = estadoDePasos(PASOS, pend, ["a", "c"]);
    expect(r.b).toBe("pendiente");
    expect(r.c).toBe("completo");
  });

  it("un paso no visitado sin pendientes sigue pendiente", () => {
    expect(estadoDePasos(PASOS, [], []).a).toBe("pendiente");
  });

  it("normaliza estados guardados corruptos o de otra versión", () => {
    expect(normalizarEstadoFlujo(null, PASOS)).toEqual(
      estadoFlujoInicial(PASOS),
    );
    const r = normalizarEstadoFlujo(
      {
        pasoActual: "zzz",
        visitados: ["a", "a", "zzz", 3],
        plantilla: 5,
        introCerrada: "si",
      },
      PASOS,
    );
    expect(r.pasoActual).toBe("a");
    expect(r.visitados).toEqual(["a"]);
    expect(r.plantilla).toBeNull();
    expect(r.introCerrada).toBe(false);
  });

  it("marcarVisitado no duplica", () => {
    const e = marcarVisitado(estadoFlujoInicial(PASOS), "b");
    expect(marcarVisitado(e, "b")).toBe(e);
    expect(e.visitados).toEqual(["b"]);
  });

  it("estado de especialidad según avance y pendientes", () => {
    const una: Pendiente[] = [{ texto: "x", pasoId: "a" }];
    expect(estadoEspecialidad({ visitados: [], pendientes: una })).toBe(
      "sin-iniciar",
    );
    expect(estadoEspecialidad({ visitados: ["a"], pendientes: una })).toBe(
      "en-progreso",
    );
    expect(estadoEspecialidad({ visitados: ["a"], pendientes: [] })).toBe(
      "listo-para-revision",
    );
    expect(
      estadoEspecialidad({ visitados: ["a"], pendientes: una, emitido: true }),
    ).toBe("emitido");
  });
});

describe("límites por licencia SEC", () => {
  it("conserva los valores del producto y los declara sin verificar", () => {
    expect(LIMITES_LICENCIA.D.kwMax).toBe(10);
    expect(LIMITES_LICENCIA.C.kwMax).toBe(100);
    expect(LIMITES_LICENCIA.B.kwMax).toBe(500);
    expect(LIMITES_LICENCIA.A.kwMax).toBeNull();
    for (const l of Object.values(LIMITES_LICENCIA))
      expect(l.verificado).toBe(false);
  });

  it("avisa al exceder pero dice que el límite se debe verificar", () => {
    const r = evaluarLicencia("D", 12.5);
    expect(r.estado).toBe("excede");
    expect(r.mensaje).toContain("verificar con la SEC");
    expect(evaluarLicencia("D", 10).estado).toBe("dentro");
    expect(evaluarLicencia("A", 9999).estado).toBe("sin-limite");
  });

  it("una potencia inválida no se interpreta como exceso", () => {
    expect(evaluarLicencia("D", Number.NaN).estado).toBe("dentro");
  });

  it("clase desconocida cae en la más restrictiva", () => {
    expect(normalizarClaseLicencia("Z")).toBe("D");
    expect(normalizarClaseLicencia(undefined)).toBe("D");
    expect(etiquetaLicencia("C")).toBe("Clase C (hasta 100 kW)");
  });
});

describe("datos comunes del proyecto", () => {
  it("parte de la ficha y no pisa lo que el usuario escribió", () => {
    const d = datosDesdeFicha(
      {
        mandante: "Inmobiliaria Sur",
        direccion: "Av. 1",
        comuna: "Temuco",
        metadatos: { superficieM2: 120 },
      },
      { comuna: "Villarrica" },
    );
    expect(d.comuna).toBe("Villarrica");
    expect(d.propietario).toBe("Inmobiliaria Sur");
    expect(d.superficieM2).toBe(120);
  });

  it("normaliza basura sin inventar valores", () => {
    const d = normalizarDatosProyecto({
      superficieM2: -5,
      pisos: "2",
      profesionales: [{ rut: 5 }],
    });
    expect(d.superficieM2).toBeNull();
    expect(d.pisos).toBeNull();
    expect(d.profesionales[0].rut).toBe("");
  });

  it("pide los datos que faltan y valida el RUT", () => {
    const base = { ...DATOS_PROYECTO_VACIOS };
    const p1 = pendientesDatosProyecto(base, [
      "propietario",
      "comuna",
      "profesional",
    ]);
    expect(p1.map((p) => p.texto)).toEqual([
      "Falta el propietario o mandante",
      "Falta la comuna",
      "Falta el profesional responsable (nombre y RUT)",
    ]);
    const p2 = pendientesDatosProyecto(
      {
        ...base,
        profesionales: [
          {
            nombre: "Ana",
            rut: "12.345.678-4",
            titulo: "",
            licenciaClase: "D",
            registro: "",
          },
        ],
      },
      ["profesional"],
    );
    expect(p2[0]).toMatchObject({
      tipo: "problema",
      texto: "El RUT del profesional no es válido",
    });
    const p3 = pendientesDatosProyecto(
      {
        ...base,
        profesionales: [
          {
            nombre: "Ana",
            rut: "12.345.678-5",
            titulo: "",
            licenciaClase: "D",
            registro: "",
          },
        ],
      },
      ["profesional"],
    );
    expect(p3).toEqual([]);
  });
});

describe("flujo eléctrico", () => {
  const datosCompletos = {
    ...DATOS_PROYECTO_VACIOS,
    propietario: "Ana",
    direccion: "Calle 1",
    comuna: "Temuco",
    superficieM2: 90,
    profesionales: [
      {
        nombre: "Luis",
        rut: "12.345.678-5",
        titulo: "Instalador",
        licenciaClase: "D" as const,
        registro: "123",
      },
    ],
  };
  const resumenOk: ResumenElectrico = {
    circuitos: 3,
    potenciaInstaladaKw: 6,
    potenciaAlumbradoKw: 4,
    potenciaFuerzaKw: 2,
    demandaMaximaKw: 4,
    estadoGlobal: "ok",
    alertasActivas: 0,
    incompletos: 0,
    criticos: 0,
  };

  it("tiene seis pasos en el orden del patrón común", () => {
    expect(PASOS_ELECTRICO.map((p) => p.id)).toEqual([
      "tipo",
      "datos",
      "circuitos",
      "calculo",
      "revision",
      "documentos",
    ]);
  });

  it("un proyecto vacío acumula pendientes en los pasos que los resuelven", () => {
    const pend = pendientesElectrico({
      estado: estadoElectricoInicial(),
      datos: DATOS_PROYECTO_VACIOS,
      resumen: { ...resumenOk, circuitos: 0 },
      hallazgos: null,
    });
    const porPaso = new Set(pend.map((p) => p.pasoId));
    expect(porPaso).toEqual(new Set(["tipo", "datos", "circuitos"]));
  });

  it("un proyecto completo no tiene pendientes", () => {
    const estado = {
      ...estadoElectricoInicial(),
      alimentadores: "no" as const,
      distribuidora: "Frontel",
      tipoEmpalme: "monofasico" as const,
      tensionEmpalme: "baja" as const,
      alimentadorLargoM: "8",
      iccEmpalmeKA: "6",
    };
    estado.flujo = { ...estado.flujo, plantilla: "vivienda-nueva" };
    expect(
      pendientesElectrico({
        estado,
        datos: datosCompletos,
        resumen: resumenOk,
        hallazgos: { incumplen: 0, verificar: 0 },
      }),
    ).toEqual([]);
  });

  it("circuitos incompletos o que no cumplen quedan como pendientes del paso Circuitos", () => {
    const estado = {
      ...estadoElectricoInicial(),
      alimentadores: "no" as const,
      distribuidora: "F",
      tipoEmpalme: "monofasico" as const,
      tensionEmpalme: "baja" as const,
      alimentadorLargoM: "8",
      iccEmpalmeKA: "6",
    };
    estado.flujo = { ...estado.flujo, plantilla: "vivienda-nueva" };
    const pend = pendientesElectrico({
      estado,
      datos: datosCompletos,
      resumen: { ...resumenOk, incompletos: 2, criticos: 1 },
      hallazgos: null,
    });
    expect(pend).toEqual([
      {
        texto: "2 circuito(s) con datos incompletos",
        pasoId: "circuitos",
        tipo: "falta",
      },
      {
        texto: "1 circuito(s) no cumplen",
        pasoId: "circuitos",
        tipo: "problema",
      },
    ]);
  });

  it("la potencia sobre la clase es un problema en «Tipo» pero no bloquea", () => {
    const estado = {
      ...estadoElectricoInicial(),
      licencia: "D" as const,
      alimentadores: "no" as const,
      distribuidora: "F",
      tipoEmpalme: "monofasico" as const,
      tensionEmpalme: "baja" as const,
      alimentadorLargoM: "8",
      iccEmpalmeKA: "6",
    };
    estado.flujo = { ...estado.flujo, plantilla: "vivienda-nueva" };
    const pend = pendientesElectrico({
      estado,
      datos: datosCompletos,
      resumen: {
        ...resumenOk,
        potenciaInstaladaKw: 14,
        potenciaAlumbradoKw: 14,
        potenciaFuerzaKw: 0,
      },
      hallazgos: null,
    });
    expect(pend).toEqual([
      {
        texto:
          "La licencia clase D no alcanza para este proyecto: requiere clase C o superior (DS 92 arts. 6° y 7°)",
        pasoId: "tipo",
        tipo: "problema",
      },
    ]);
  });

  it("los incumplimientos de los pliegos llevan al paso de revisión", () => {
    const estado = {
      ...estadoElectricoInicial(),
      alimentadores: "no" as const,
      distribuidora: "F",
      tipoEmpalme: "monofasico" as const,
      tensionEmpalme: "baja" as const,
      alimentadorLargoM: "8",
      iccEmpalmeKA: "6",
    };
    estado.flujo = { ...estado.flujo, plantilla: "vivienda-nueva" };
    const pend = pendientesElectrico({
      estado,
      datos: datosCompletos,
      resumen: resumenOk,
      hallazgos: { incumplen: 2, verificar: 1 },
    });
    expect(pend.every((p) => p.pasoId === "revision")).toBe(true);
    expect(pend).toHaveLength(2);
  });

  it("migra estados antiguos o corruptos sin perder la licencia válida", () => {
    expect(normalizarEstadoElectrico(undefined)).toEqual(
      estadoElectricoInicial(),
    );
    expect(
      normalizarEstadoElectrico({ licencia: "B", tipoEmpalme: "x" }).licencia,
    ).toBe("B");
    expect(
      normalizarEstadoElectrico({ licencia: "B", tipoEmpalme: "x" })
        .tipoEmpalme,
    ).toBe("");
  });

  it("las plantillas no inventan potencias y solo vivienda esconde el cortocircuito", () => {
    expect(plantillaPorId("vivienda-nueva")?.cortocircuitoVisible).toBe(false);
    expect(plantillaPorId("local-comercial")?.cortocircuitoVisible).toBe(true);
    expect(plantillaPorId("otra")).toBeNull();
    // Ambiente explosivo y «otro» no proponen circuitos: no hay plantilla honesta.
    for (const p of PLANTILLAS_ELECTRICAS) {
      if (p.id === "ambiente-explosivo" || p.id === "otro")
        expect(p.circuitos).toHaveLength(0);
      else expect(p.circuitos.length).toBeGreaterThan(0);
    }
  });
});

describe("semilla de la verificación RIC", () => {
  const real = construirDatosRealesRIC({
    plantillaId: "vivienda-nueva",
    superficieM2: 96,
    potenciaKw: 4.567,
    circuitos: [
      {
        id: "a",
        nombre: "Alumbrado",
        tipo: "Iluminación",
        completo: true,
        breakerAmperes: 10,
        sectionMm2: 1.5,
        diferencialLabel: "2x25A, 30mA",
      },
      {
        id: "b",
        nombre: "",
        tipo: "Enchufes Normales",
        completo: true,
        breakerAmperes: 16,
        sectionMm2: 2.5,
        diferencialLabel: "2x25A, 300mA",
      },
      {
        id: "c",
        nombre: "Incompleto",
        tipo: "Fuerza",
        completo: false,
        breakerAmperes: 20,
        sectionMm2: 4,
      },
      {
        id: "d",
        nombre: "Empalme",
        tipo: "Empalme",
        completo: true,
        breakerAmperes: 25,
        sectionMm2: 4,
      },
    ],
  });

  it("toma del cuadro de cargas solo circuitos completos y de tipo reconocido", () => {
    expect(real.circuitos.map((c) => c.id)).toEqual(["Alumbrado", "C2"]);
    expect(real.circuitos[0].diferencial30mA).toBe(true);
    expect(real.circuitos[1].diferencial30mA).toBe(false);
    expect(real.tipo).toBe("VIVIENDA");
  });

  it("la siembra deja sin declarar lo que solo el proyectista afirma", () => {
    const p = sembrarProyectoRIC(INICIAL, real);
    expect(p.superficieM2).toBe(96);
    expect(p.potenciaInstaladaKw).toBe(4.57);
    expect(p.empalmeAmp).toBeUndefined();
    expect(p.tablero.omnipolarGeneral).toBe(false);
    expect(p.tablero.reservaPct).toBe(0);
  });

  it("un proyecto recién sembrado no sale como «todo cumple»", () => {
    const hallazgos = verificarProyectoRIC(sembrarProyectoRIC(INICIAL, real));
    expect(hallazgos.some((h) => h.estado === "incumple")).toBe(true);
    expect(
      hallazgos.some(
        (h) => h.estado === "verificar" || h.estado === "incumple",
      ),
    ).toBe(true);
  });

  it("actualizar desde el cuadro respeta las declaraciones del tablero", () => {
    const editado = {
      ...INICIAL,
      tablero: { ...INICIAL.tablero, reservaPct: 30 },
    };
    const p = actualizarDesdeCuadroDeCargas(editado, real);
    expect(p.tablero.reservaPct).toBe(30);
    expect(p.circuitos).toHaveLength(2);
  });

  it("reconoce el proyecto de referencia sin importar el orden de las claves", () => {
    const invertir = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(invertir)
        : v && typeof v === "object"
          ? Object.fromEntries(
              Object.entries(v)
                .reverse()
                .map(([k, x]) => [k, invertir(x)]),
            )
          : v;
    const invertido = invertir(INICIAL) as typeof INICIAL;
    expect(esProyectoDeReferencia(INICIAL)).toBe(true);
    expect(esProyectoDeReferencia({ ...INICIAL, superficieM2: 81 })).toBe(
      false,
    );
    expect(esProyectoDeReferencia(invertido)).toBe(true);
    expect(tipoInstalacionDePlantilla("local-comercial")).toBe(
      "LOCAL_COMERCIAL",
    );
    expect(tipoInstalacionDePlantilla(null)).toBeNull();
  });
});
