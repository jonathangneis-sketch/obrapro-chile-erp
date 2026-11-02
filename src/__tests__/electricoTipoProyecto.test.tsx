/**
 * Tipo de proyecto eléctrico: la categoría gobierna verificador, alimentador,
 * circuitos de partida y documentos. Trazable a RIC N°18 5.5, 6.1.1, 6.2.1,
 * 6.2.3.2.8, 6.2.6 y 6.4.1 (texto en el pliego).
 */
import {
  evaluarLicenciaElectrica,
  matrizAlcance,
  normalizarClaseInstalador,
  CLASES_INSTALADOR,
} from "@/lib/electrico/licenciaInstalador";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  TIPOS_PROYECTO_ELECTRICO,
  esConjuntoHabitacional,
  exigenciasDocumentales,
  tipoEdificioDeTipo,
  tipoInstalacionDeTipo,
  tipoProyectoPorId,
  type ExigenciaDocumental,
} from "@/lib/electrico/tipoProyecto";
import {
  exigeMemoriaExplicativa,
  verificarProyectoRIC,
  type ProyectoRIC,
} from "@/lib/electrico/pliegos/verificador";
import {
  actualizarDesdeCuadroDeCargas,
  construirDatosRealesRIC,
  tipoInstalacionDePlantilla,
} from "@/lib/electrico/semillaVerificacion";
import { tipoEdificioDeProyecto } from "@/lib/electrico/memoriaExtras";
import {
  PLANTILLAS_ELECTRICAS,
  TEXTO_FALTA_TENSION_EMPALME,
  empalmeEnMediaTension,
  estadoElectricoInicial,
  normalizarEstadoElectrico,
  pendientesElectrico,
} from "@/lib/electrico/flujo";
import { construirEstadoInicial } from "@/lib/electrico/estadoVerificacionRIC";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";
import ExigenciasDocumentales from "@/components/engineering/electrico/flujo/ExigenciasDocumentales";
import PasoTipoElectrico from "@/components/engineering/electrico/flujo/PasoTipoElectrico";

const ids = TIPOS_PROYECTO_ELECTRICO.map((t) => t.id);

function exigencia(
  tipo: string,
  potenciaKw: number,
  empalmeMT: boolean | null,
  id: ExigenciaDocumental["id"],
) {
  const f = exigenciasDocumentales(tipo, { potenciaKw, empalmeMT }).find(
    (e) => e.id === id,
  );
  if (!f) throw new Error(`falta ${id}`);
  return f;
}

describe("catálogo de tipos de proyecto", () => {
  it("conserva los ids de las plantillas anteriores (estados guardados siguen válidos)", () => {
    for (const id of ["vivienda-nueva", "ampliacion-vivienda", "local-comercial"])
      expect(tipoProyectoPorId(id)).not.toBeNull();
    expect(tipoProyectoPorId("otra-cosa")).toBeNull();
    expect(tipoProyectoPorId(null)).toBeNull();
  });

  it("ids únicos y la lista del flujo es la misma", () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(PLANTILLAS_ELECTRICAS).toBe(TIPOS_PROYECTO_ELECTRICO);
  });

  it("cubre toda clase de instalación del verificador", () => {
    const clases = new Set(TIPOS_PROYECTO_ELECTRICO.map((t) => t.instalacion));
    for (const c of [
      "VIVIENDA",
      "EDIFICIO_VIVIENDAS",
      "OFICINA",
      "LOCAL_COMERCIAL",
      "INDUSTRIAL",
      "LOCAL_REUNION",
      "AMBIENTE_EXPLOSIVO",
      "OTRO",
    ] as const)
      expect(clases.has(c)).toBe(true);
  });

  it("las plantillas no traen potencias ni largos; ambiente explosivo y «otro» no proponen circuitos", () => {
    for (const t of TIPOS_PROYECTO_ELECTRICO) {
      for (const c of t.circuitos) expect(c).toEqual({ tipo: c.tipo, ubicacion: c.ubicacion });
      if (t.id === "ambiente-explosivo" || t.id === "otro")
        expect(t.circuitos).toHaveLength(0);
      else expect(t.circuitos.length).toBeGreaterThan(0);
    }
  });

  it("solo la vivienda esconde el cortocircuito", () => {
    for (const t of TIPOS_PROYECTO_ELECTRICO)
      expect(t.cortocircuitoVisible).toBe(
        !(t.id === "vivienda-nueva" || t.id === "ampliacion-vivienda"),
      );
  });

  it("el conjunto habitacional es vivienda con el indicador de RIC N°18 6.2.1.2", () => {
    expect(tipoInstalacionDeTipo("conjunto-habitacional")).toBe("VIVIENDA");
    expect(esConjuntoHabitacional("conjunto-habitacional")).toBe(true);
    expect(esConjuntoHabitacional("vivienda-nueva")).toBe(false);
    expect(esConjuntoHabitacional(null)).toBe(false);
  });

  it("las categorías de demanda aproximadas llevan su aclaración", () => {
    for (const t of TIPOS_PROYECTO_ELECTRICO)
      if (["edificio-viviendas", "ambiente-explosivo", "otro"].includes(t.id))
        expect(t.notaDemanda).toBeTruthy();
  });
});

describe("el tipo activa los pliegos que declara (contra el verificador real)", () => {
  const base = construirEstadoInicial().proyecto;
  const hallazgosDe = (id: string) => {
    const t = tipoProyectoPorId(id)!;
    const p: ProyectoRIC = {
      ...base,
      tipo: t.instalacion,
      conjuntoHabitacional: t.conjuntoHabitacional,
    };
    return new Set(verificarProyectoRIC(p).map((h) => h.id));
  };
  const marcador: Record<string, string> = {
    "RIC N°10 5.2": "N10-5.2-empalme",
    "RIC N°10 5.3": "N10-5.3-diferencial",
    "RIC N°08": "N08-aviso",
    "RIC N°12": "N12-aviso",
  };

  it("cada pliego declarado aparece, y ninguno aparece sin declararse", () => {
    for (const t of TIPOS_PROYECTO_ELECTRICO) {
      const hs = hallazgosDe(t.id);
      for (const [etiqueta, hallazgo] of Object.entries(marcador))
        expect(
          hs.has(hallazgo),
          `${t.id} · ${etiqueta}`,
        ).toBe(t.pliegosPropios.includes(etiqueta));
    }
  });
});

describe("documentos exigidos — RIC N°18", () => {
  it("sin tipo elegido no se afirma ninguna exigencia", () => {
    expect(exigenciasDocumentales(null, { potenciaKw: 30, empalmeMT: true })).toEqual([]);
    expect(exigenciasDocumentales("x", { potenciaKw: 30, empalmeMT: true })).toEqual([]);
  });

  it("planos (6.1.1) e informe de verificación inicial (6.2.6) rigen para todo tipo", () => {
    for (const id of ids)
      for (const kw of [0, 3, 50]) {
        expect(exigencia(id, kw, false, "planos").estado).toBe("exigible");
        expect(exigencia(id, kw, false, "verificacion-inicial").estado).toBe(
          "exigible",
        );
      }
  });

  it("6.2.1.2 — edificio y conjunto habitacional: memoria con cualquier potencia", () => {
    for (const id of ["edificio-viviendas", "conjunto-habitacional"]) {
      const m = exigencia(id, 2, false, "memoria");
      expect(m.estado).toBe("exigible");
      expect(m.motivo).toContain("6.2.1.2");
    }
  });

  it("6.2.1.3 — local de reunión y ambiente explosivo: memoria con cualquier potencia", () => {
    for (const id of ["local-reunion", "ambiente-explosivo"]) {
      const m = exigencia(id, 1, false, "memoria");
      expect(m.estado).toBe("exigible");
      expect(m.motivo).toContain("6.2.1.3");
    }
  });

  it("6.2.1.1 — vivienda: no exigible hasta 10 kW, exigible sobre 10 kW", () => {
    expect(exigencia("vivienda-nueva", 10, false, "memoria").estado).toBe("no-exigible");
    expect(exigencia("vivienda-nueva", 10.01, false, "memoria").estado).toBe("exigible");
  });

  it("6.2.1.4 — empalme MT: exigible; sin declarar queda condicional, nunca «no exigible»", () => {
    expect(exigencia("local-comercial", 3, true, "memoria").estado).toBe("exigible");
    expect(exigencia("local-comercial", 3, null, "memoria").estado).toBe("condicional");
    expect(exigencia("local-comercial", 3, false, "memoria").estado).toBe("no-exigible");
  });

  it("6.4.1 — el informe de imágenes sigue siempre a la memoria", () => {
    for (const id of ids)
      for (const kw of [0, 5, 10, 10.5, 25])
        for (const mt of [true, false, null]) {
          expect(exigencia(id, kw, mt, "informe-imagenes").estado).toBe(
            exigencia(id, kw, mt, "memoria").estado,
          );
        }
  });

  it("6.2.3.2.8 — anexos solo sobre 20 kW o con MT", () => {
    expect(exigencia("industrial", 20, false, "anexos-memoria").estado).toBe("no-exigible");
    expect(exigencia("industrial", 20.01, false, "anexos-memoria").estado).toBe("exigible");
    expect(exigencia("industrial", 5, true, "anexos-memoria").estado).toBe("exigible");
    expect(exigencia("industrial", 5, null, "anexos-memoria").estado).toBe("condicional");
  });

  it("5.5 — el detalle de montaje de empalmes es exigible en edificio de viviendas y no en vivienda", () => {
    expect(exigencia("edificio-viviendas", 5, false, "montaje-empalme").estado).toBe("exigible");
    expect(exigencia("vivienda-nueva", 5, false, "montaje-empalme").estado).toBe("no-exigible");
    expect(exigencia("oficina", 5, false, "montaje-empalme").estado).toBe("condicional");
  });

  it("monotonía: más potencia nunca vuelve no exigible lo que ya era exigible", () => {
    const rank = { "no-exigible": 0, condicional: 1, exigible: 2 } as const;
    for (const id of ids)
      for (const mt of [true, false, null])
        for (const eid of ["memoria", "anexos-memoria"] as const) {
          let previo = -1;
          for (const kw of [0, 5, 10, 10.01, 20, 20.01, 100]) {
            const r = rank[exigencia(id, kw, mt, eid).estado];
            expect(r).toBeGreaterThanOrEqual(previo);
            previo = r;
          }
        }
  });

  it("la memoria exigible coincide con exigeMemoriaExplicativa del verificador", () => {
    const base = construirEstadoInicial().proyecto;
    for (const t of TIPOS_PROYECTO_ELECTRICO)
      for (const kw of [4, 12])
        for (const mt of [true, false]) {
          const exige = exigeMemoriaExplicativa({
            ...base,
            tipo: t.instalacion,
            conjuntoHabitacional: t.conjuntoHabitacional,
            potenciaInstaladaKw: kw,
            empalmeMT: mt,
          }).exige;
          expect(exigencia(t.id, kw, mt, "memoria").estado === "exigible").toBe(exige);
        }
  });

  it("no promete más de lo que ObraPro hace: informe de imágenes y verificación inicial no se generan", () => {
    expect(exigencia("edificio-viviendas", 5, false, "informe-imagenes").app).toBe("no-genera");
    expect(exigencia("edificio-viviendas", 5, false, "verificacion-inicial").app).toBe("no-genera");
    expect(exigencia("edificio-viviendas", 5, false, "memoria").app).toBe("genera");
  });

  it("datos inválidos de potencia no rompen ni inventan exigencias", () => {
    expect(exigencia("vivienda-nueva", Number.NaN, false, "memoria").estado).toBe("no-exigible");
    expect(exigencia("vivienda-nueva", -5, false, "memoria").estado).toBe("no-exigible");
  });
});

describe("el tipo reemplaza la lectura del destino", () => {
  it("con tipo elegido manda el tipo, aunque el destino diga otra cosa", () => {
    expect(tipoEdificioDeProyecto("vivienda-nueva", "bodega industrial")).toBe("VIVIENDA");
    expect(tipoEdificioDeProyecto("oficina", "casa")).toBe("COMERCIO");
    expect(tipoEdificioDeProyecto("local-reunion", "")).toBe("LUGAR_REUNION");
    expect(tipoEdificioDeProyecto("industrial", "vivienda")).toBe("INDUSTRIAL");
  });

  it("sin tipo (o id desconocido) se usa el respaldo por destino", () => {
    expect(tipoEdificioDeProyecto(null, "Casa habitación")).toBe("VIVIENDA");
    expect(tipoEdificioDeProyecto("viejo", "Taller")).toBe("INDUSTRIAL");
    expect(tipoEdificioDeProyecto(undefined, undefined)).toBe("COMERCIO");
    expect(tipoEdificioDeTipo(null)).toBeNull();
  });
});

describe("semilla de la verificación con el tipo", () => {
  const entrada = (plantillaId: string | null) =>
    construirDatosRealesRIC({
      plantillaId,
      superficieM2: 80,
      potenciaKw: 4,
      circuitos: [],
    });

  it("cada tipo llega al verificador con su clase", () => {
    for (const t of TIPOS_PROYECTO_ELECTRICO) {
      expect(entrada(t.id).tipo).toBe(t.instalacion);
      expect(tipoInstalacionDePlantilla(t.id)).toBe(t.instalacion);
    }
    expect(entrada(null).tipo).toBeNull();
  });

  it("el conjunto habitacional viaja a la verificación y cambiar de tipo lo apaga", () => {
    const base = construirEstadoInicial().proyecto;
    const conj = actualizarDesdeCuadroDeCargas(base, entrada("conjunto-habitacional"));
    expect(conj.tipo).toBe("VIVIENDA");
    expect(conj.conjuntoHabitacional).toBe(true);
    const casa = actualizarDesdeCuadroDeCargas(conj, entrada("vivienda-nueva"));
    expect(casa.conjuntoHabitacional).toBe(false);
  });

  it("sin tipo elegido no pisa lo que ya estaba declarado", () => {
    const base = { ...construirEstadoInicial().proyecto, conjuntoHabitacional: true };
    expect(actualizarDesdeCuadroDeCargas(base, entrada(null)).conjuntoHabitacional).toBe(true);
  });
});

describe("pendientes del flujo", () => {
  const resumen = {
    circuitos: 0,
    potenciaInstaladaKw: 0,
    demandaMaximaKw: 0,
    estadoGlobal: "incompleto" as const,
    alertasActivas: 0,
    incompletos: 0,
    criticos: 0,
  };
  const textos = (plantilla: string | null) => {
    const estado = estadoElectricoInicial();
    estado.flujo = { ...estado.flujo, plantilla };
    return pendientesElectrico({
      estado,
      datos: DATOS_PROYECTO_VACIOS,
      resumen,
      hallazgos: null,
    })
      .filter((p) => p.pasoId === "tipo")
      .map((p) => p.texto);
  };

  it("sin tipo pide elegirlo; «Otro» pide clasificarlo; un tipo claro no deja pendiente", () => {
    expect(textos(null)).toEqual(["Elige el tipo de proyecto"]);
    expect(textos("otro")[0]).toContain("Clasifica el proyecto");
    expect(textos("edificio-viviendas")).toEqual([]);
  });
});

describe("vistas", () => {
  it("el paso Tipo lista todos los tipos agrupados y muestra los documentos exigidos", () => {
    const html = renderToStaticMarkup(
      <PasoTipoElectrico
        plantilla="edificio-viviendas"
        potenciaKw={5}
        licencia="D"
        alimentadores=""
        evaluacion={evaluarLicenciaElectrica({
          clase: "D",
          potenciaKw: 5,
          mediaTension: false,
          riesgo: "no",
          alimentadores: null,
        })}
        onPlantilla={() => {}}
        onLicencia={() => {}}
        onAlimentadores={() => {}}
      />,
    );
    expect(html.match(/name="plantilla-electrica"/g)).toHaveLength(ids.length);
    for (const g of ["Vivienda", "Edificios y conjuntos", "Comercio y servicios"])
      expect(html).toContain(g);
    expect(html).toContain("Documentos que exige este proyecto");
    expect(html).toContain("RIC N°18 5.5");
    expect(html).toContain("Verifica: RIC N°12");
  });

  it("sin tipo, el panel de documentos no afirma nada", () => {
    const html = renderToStaticMarkup(
      <ExigenciasDocumentales tipoId={null} potenciaKw={9} />,
    );
    expect(html).toContain("Elige el tipo de proyecto");
    expect(html).not.toContain("Exigible");
  });

});

describe("tensión del empalme — RIC N°18 6.2.1.4", () => {
  it("sin declarar es null; declarada es booleana (nunca se supone baja tensión)", () => {
    expect(empalmeEnMediaTension({ tensionEmpalme: "" })).toBeNull();
    expect(empalmeEnMediaTension({ tensionEmpalme: "baja" })).toBe(false);
    expect(empalmeEnMediaTension({ tensionEmpalme: "media" })).toBe(true);
  });

  it("un estado guardado sin el campo (o con basura) queda sin declarar", () => {
    expect(estadoElectricoInicial().tensionEmpalme).toBe("");
    expect(normalizarEstadoElectrico({ licencia: "B" }).tensionEmpalme).toBe("");
    expect(
      normalizarEstadoElectrico({ tensionEmpalme: "alta" }).tensionEmpalme,
    ).toBe("");
    expect(
      normalizarEstadoElectrico({ tensionEmpalme: "media" }).tensionEmpalme,
    ).toBe("media");
  });

  it("falta la tensión del empalme como pendiente del paso «Datos»", () => {
    const estado = estadoElectricoInicial();
    const pend = pendientesElectrico({
      estado,
      datos: DATOS_PROYECTO_VACIOS,
      resumen: {
        circuitos: 0,
        potenciaInstaladaKw: 0,
        demandaMaximaKw: 0,
        estadoGlobal: "incompleto",
        alertasActivas: 0,
        incompletos: 0,
        criticos: 0,
      },
      hallazgos: null,
    });
    const falta = pend.find((p) => p.texto === TEXTO_FALTA_TENSION_EMPALME);
    expect(falta).toEqual({
      texto: TEXTO_FALTA_TENSION_EMPALME,
      pasoId: "datos",
      tipo: "falta",
    });
    expect(TEXTO_FALTA_TENSION_EMPALME).toContain("6.2.1.4");
  });

  it("declarada, viaja a la verificación; sin declarar no pisa lo que hubiera", () => {
    const base = { ...construirEstadoInicial().proyecto, empalmeMT: true };
    const con = (empalmeMT: boolean | null) =>
      construirDatosRealesRIC({
        plantillaId: "local-comercial",
        superficieM2: 50,
        potenciaKw: 4,
        circuitos: [],
        empalmeMT,
      });
    expect(con(true).empalmeMT).toBe(true);
    expect(con(false).empalmeMT).toBe(false);
    expect(con(null).empalmeMT).toBeUndefined();
    expect(actualizarDesdeCuadroDeCargas(base, con(false)).empalmeMT).toBe(false);
    expect(actualizarDesdeCuadroDeCargas(base, con(null)).empalmeMT).toBe(true);
  });

  it("media tensión hace obligatoria la memoria y sus anexos en cualquier tipo y potencia", () => {
    for (const id of ids) {
      expect(exigencia(id, 1, true, "memoria").estado).toBe("exigible");
      expect(exigencia(id, 1, true, "memoria").motivo).toContain("6.2.1.4");
      expect(exigencia(id, 1, true, "anexos-memoria").estado).toBe("exigible");
      expect(exigencia(id, 1, true, "informe-imagenes").estado).toBe("exigible");
    }
  });

  it("el panel dice qué empalme se usó y no lo supone", () => {
    const con = (mt: boolean | null) =>
      renderToStaticMarkup(
        <ExigenciasDocumentales tipoId="vivienda-nueva" potenciaKw={5} empalmeMT={mt} />,
      );
    expect(con(null)).toContain("Falta declarar la tensión del empalme");
    expect(con(null)).toContain("Por confirmar");
    expect(con(false)).toContain("el empalme en baja tensión");
    expect(con(false)).not.toContain("Por confirmar");
    expect(con(true)).toContain("el empalme en media tensión");
    expect(con(true)).not.toContain("Por confirmar");
  });

  describe("licencias de instalador SEC en el flujo", () => {
    it("matrizAlcance() tiene exactamente 4 filas: A, B, C y D", () => {
      const matriz = matrizAlcance();
      expect(matriz).toHaveLength(4);
      expect(matriz.map((m) => m.clase)).toEqual(["A", "B", "C", "D"]);
      expect(CLASES_INSTALADOR).toHaveLength(4);
    });

    it("alcance reglamentario intacto para A, B, C y D", () => {
      const matriz = matrizAlcance();
      const a = matriz.find((m) => m.clase === "A");
      const b = matriz.find((m) => m.clase === "B");
      const c = matriz.find((m) => m.clase === "C");
      const d = matriz.find((m) => m.clase === "D");

      expect(a?.tipos).toEqual(["A", "B", "C1", "C2", "D", "E", "F", "G"]);
      expect(b?.tipos).toEqual(["B", "C2", "D", "E", "F", "G"]);
      expect(c?.tipos).toEqual(["D", "E", "F", "G"]);
      expect(d?.tipos).toEqual(["F", "G"]);
    });

    it("normalizarClaseInstalador('E') === '' (la clase E no existe)", () => {
      expect(normalizarClaseInstalador("E")).toBe("");
      expect(normalizarClaseInstalador("e")).toBe("");
      expect(normalizarClaseInstalador(null)).toBe("");
    });

    it("PasoTipoElectrico no contiene ningún texto con 'Clase E'", () => {
      const evaluacion = evaluarLicenciaElectrica({
        clase: "B",
        potenciaKw: 10,
        mediaTension: false,
        riesgo: "no",
        alimentadores: false,
      });
      const html = renderToStaticMarkup(
        <PasoTipoElectrico
          plantilla="vivienda-nueva"
          potenciaKw={10}
          empalmeMT={false}
          licencia="B"
          alimentadores="no"
          evaluacion={evaluacion}
          onPlantilla={() => {}}
          onLicencia={() => {}}
          onAlimentadores={() => {}}
        />,
      );
      expect(html).not.toContain("Clase E");
      expect(html).not.toContain("clase E");
      expect(html).toContain("Clase A");
      expect(html).toContain("Clase B");
      expect(html).toContain("Clase C");
      expect(html).toContain("Clase D");
    });
  });
});
