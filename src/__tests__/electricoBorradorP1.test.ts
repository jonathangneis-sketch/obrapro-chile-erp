/**
 * Suite del módulo eléctrico (P1): Icc estimada y contraste con el Icu,
 * criterio explícito del PE, simbología, cajetín, condiciones del alimentador,
 * reglas del tablero sin autodeclararse cumplidas y paginación de la memoria.
 */
import { describe, expect, it } from "vitest";
import {
  CircuitType,
  entradaTableroDesdeFilas,
  type CircuitRow,
} from "@/hooks/useElectricalState";
import { casoEjemploHabitacional } from "@/lib/electrico/propuestaCircuitos";
import { ElectricalEngine } from "@/lib/engines/electric";
import {
  contrastarIcu,
  estimarIccTablero,
  hayIcuInsuficiente,
  iccDeclaradaKA,
} from "@/lib/electrico/iccTablero";
import { criterioPE } from "@/lib/electrico/criterioPE";
import { camposCajetin, SIN_REGISTRO } from "@/lib/electrico/cajetin";
import { simbologiaUsada } from "@/lib/electrico/simbologia";
import { normalizarProteccion } from "@/lib/electrico/protecciones";
import {
  dibujarUnilineal,
  entradaUnilinealDesdeAuditoria,
} from "@/lib/electrico/unilineal";
import { unilinealADxf } from "@/lib/electrico/unilinealDxf";
import {
  condicionesAlimentador,
  estadoElectricoInicial,
  normalizarEstadoElectrico,
  pendientesElectrico,
  TEXTO_FALTA_ICC_EMPALME,
} from "@/lib/electrico/flujo";
import {
  extrasMemoria,
  iccDelProyecto,
} from "@/lib/electrico/memoriaExtras";
import { AVISO_BORRADOR_CORTO } from "@/lib/electrico/avisoBorrador";
import { ElectricalMemoGenerator } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";
import { sanearParaPdf, textoPdfSeguro } from "@/lib/electrico/textoPdf";

interface DocPdfSalida {
  output(tipo: string): Promise<ArrayBuffer | Blob | Buffer> | ArrayBuffer | Buffer | string;
}

async function textoDelPdf(doc: DocPdfSalida): Promise<string> {
  const out = await doc.output("arraybuffer");
  const buffer = Buffer.isBuffer(out)
    ? out
    : out instanceof ArrayBuffer
      ? Buffer.from(out)
      : Buffer.from(await (out as Blob).arrayBuffer());
  const pdfParse = (await import("pdf-parse")).default;
  // El texto se parte en líneas al ajustar el ancho: se compara con espacios normalizados.
  // La memoria se imprime en minúsculas normales: se compara sin distinguir mayúsculas.
  return (await pdfParse(buffer)).text.replace(/\s+/g, " ").toUpperCase();
}

function filasDemo(): CircuitRow[] {
  return casoEjemploHabitacional().map((r) => {
    const { propuesta: _p, ...resto } = r;
    void _p;
    return resto;
  });
}

function auditar(
  rows: CircuitRow[],
  tablero?: Parameters<typeof entradaTableroDesdeFilas>[1],
) {
  const { engineInput } = entradaTableroDesdeFilas(rows, tablero);
  return ElectricalEngine.auditTablero(engineInput);
}

describe("Icc estimada en el tablero (RIC N°18 6.2.3.2.7)", () => {
  it("sin Icc del empalme no estima nada: «por declarar»", () => {
    const e = estimarIccTablero({
      iccEmpalmeKA: null,
      alimentadorSeccionMm2: 10,
      alimentadorLargoM: 20,
      fases: 3,
    });
    expect(e.estado).toBe("sin_icc_empalme");
    expect(e.iccTableroKA).toBeNull();
    expect(e.descripcion).toMatch(/por declarar/i);
  });

  it("con Icc pero sin alimentador, tampoco estima (no inventa sección ni largo)", () => {
    const e = estimarIccTablero({
      iccEmpalmeKA: 10,
      alimentadorSeccionMm2: null,
      alimentadorLargoM: 20,
      fases: 3,
    });
    expect(e.estado).toBe("sin_alimentador");
    expect(e.iccTableroKA).toBeNull();
  });

  it("ejemplo manual trifásico: 10 kA, 10 mm² Cu, 20 m → 4,60 kA", () => {
    // z = (400/√3)/10000 = 0,023094 Ω; R = z/√(1+3²) = 0,007303; X = 3R = 0,021909
    // cable: R = 0,01851·20/10 = 0,03702; X = 0,00008·20 = 0,0016
    // Z = √((0,007303+0,03702)² + (0,021909+0,0016)²) = 0,050171 → Icc = 230,94/0,050171 = 4,603 kA
    const e = estimarIccTablero({
      iccEmpalmeKA: 10,
      alimentadorSeccionMm2: 10,
      alimentadorLargoM: 20,
      fases: 3,
    });
    expect(e.estado).toBe("estimada");
    expect(e.iccTableroKA).toBeCloseTo(4.603, 2);
  });

  it("invariantes: nunca supera la del empalme; baja con el largo y sube con la sección", () => {
    const icc = (sec: number, largo: number) =>
      estimarIccTablero({
        iccEmpalmeKA: 6,
        alimentadorSeccionMm2: sec,
        alimentadorLargoM: largo,
        fases: 1,
      }).iccTableroKA!;
    expect(icc(6, 1)).toBeLessThanOrEqual(6);
    expect(icc(6, 10)).toBeLessThan(icc(6, 5));
    expect(icc(6, 20)).toBeLessThan(icc(6, 10));
    expect(icc(10, 10)).toBeGreaterThan(icc(6, 10));
  });

  it("declara sus hipótesis (cobre a 20 °C, X/R = 3, Icc oficial = distribuidora)", () => {
    const e = estimarIccTablero({
      iccEmpalmeKA: 6,
      alimentadorSeccionMm2: 6,
      alimentadorLargoM: 8,
      fases: 1,
    });
    expect(e.hipotesis.join(" ")).toMatch(/20 °C/);
    expect(e.hipotesis.join(" ")).toMatch(/X\/R/);
    expect(e.hipotesis.join(" ")).toMatch(/distribuidora/);
  });

  it("iccDeclaradaKA acepta coma y rechaza vacío, cero y texto", () => {
    expect(iccDeclaradaKA("4,5")).toBe(4.5);
    expect(iccDeclaradaKA("6")).toBe(6);
    expect(iccDeclaradaKA("")).toBeNull();
    expect(iccDeclaradaKA("0")).toBeNull();
    expect(iccDeclaradaKA("abc")).toBeNull();
    expect(iccDeclaradaKA(undefined)).toBeNull();
  });
});

describe("contraste Icu vs Icc estimada", () => {
  const est = estimarIccTablero({
    iccEmpalmeKA: 10,
    alimentadorSeccionMm2: 10,
    alimentadorLargoM: 20,
    fases: 3,
  });
  const p = (icuKA: string) => normalizarProteccion({ icuKA }, false);

  it("Icu menor que la Icc estimada es insuficiente y pide filiación", () => {
    const c = contrastarIcu(est, [{ nombre: "General", proteccion: p("4,5") }]);
    expect(c[0].estado).toBe("insuficiente");
    expect(c[0].mensaje).toMatch(/filiación/);
    expect(hayIcuInsuficiente(c)).toBe(true);
  });

  it("Icu mayor es «suficiente (estimado)», nunca «cumple» a secas", () => {
    const c = contrastarIcu(est, [{ nombre: "C1", proteccion: p("6") }]);
    expect(c[0].estado).toBe("suficiente_estimado");
    expect(c[0].mensaje).toMatch(/estimad/i);
    expect(c[0].mensaje).not.toMatch(/\bcumple\b/i);
  });

  it("sin Icu declarado queda «por declarar»; sin estimación no contrasta", () => {
    expect(contrastarIcu(est, [{ nombre: "C1", proteccion: p("") }])[0].estado).toBe(
      "icu_por_declarar",
    );
    const sin = estimarIccTablero({
      iccEmpalmeKA: null,
      alimentadorSeccionMm2: 10,
      alimentadorLargoM: 20,
      fases: 3,
    });
    expect(contrastarIcu(sin, [{ nombre: "C1", proteccion: p("6") }])[0].estado).toBe(
      "sin_estimacion",
    );
  });
});

describe("criterio explícito del PE (RIC N°06 Anexo 6.7)", () => {
  it("S ≤ 25: igual a la fase; 25 < S ≤ 50: 25; S > 50: S/2", () => {
    expect(criterioPE(2.5).peMm2).toBe(2.5);
    expect(criterioPE(25).peMm2).toBe(25);
    expect(criterioPE(35).peMm2).toBe(25);
    expect(criterioPE(50).peMm2).toBe(25);
    expect(criterioPE(70).peMm2).toBe(35);
  });
  it("siempre queda en estado «verificar» y trae la regla en palabras", () => {
    for (const s of [1.5, 16, 35, 95]) {
      const k = criterioPE(s);
      expect(k.estado).toBe("verificar");
      expect(k.regla).toMatch(/PE/);
    }
  });
});

describe("cajetín del unilineal", () => {
  it("lo no declarado dice «Sin registro»; nunca un dato supuesto", () => {
    const c = camposCajetin(undefined);
    expect(c).toHaveLength(6);
    expect(c.find((x) => x.etiqueta === "Proyecto")!.valor).toBe(SIN_REGISTRO);
    expect(c.find((x) => x.etiqueta === "Propietario")!.valor).toBe(SIN_REGISTRO);
    expect(c.find((x) => x.etiqueta === "Profesional")!.valor).toBe(SIN_REGISTRO);
    expect(c.find((x) => x.etiqueta === "Fecha")!.valor).toBe(SIN_REGISTRO);
  });
  it("junta profesional y registro cuando existen", () => {
    const c = camposCajetin({
      proyecto: "Casa Lo Barnechea",
      profesional: "Ana Soto",
      registro: "Clase B",
      lamina: "U-02",
    });
    expect(c.find((x) => x.etiqueta === "Profesional")!.valor).toBe("Ana Soto · Clase B");
    expect(c.find((x) => x.etiqueta === "Lámina")!.valor).toBe("U-02");
  });
});

describe("unilineal: cajetín, PE, Icc y simbología en SVG y DXF", () => {
  const audit = auditar(filasDemo());
  const sinIcc = entradaUnilinealDesdeAuditoria(audit, { alimentadorLargoM: 8 });
  const conIcc = entradaUnilinealDesdeAuditoria(audit, {
    alimentadorLargoM: 8,
    alimentadorSeccionMm2: 6,
    icc: estimarIccTablero({
      iccEmpalmeKA: 6,
      alimentadorSeccionMm2: 6,
      alimentadorLargoM: 8,
      fases: audit.computedTablero.phases === 3 ? 3 : 1,
    }),
    cajetin: {
      proyecto: "Casa de prueba",
      propietario: "María Pérez",
      profesional: "Ana Soto",
      registro: "Clase B",
      fecha: "30 oct 2026",
    },
  });

  it("el SVG trae el cajetín, el criterio del PE y el aviso de borrador", () => {
    const u = dibujarUnilineal(conIcc);
    expect(u.svg).toContain("Proyecto: ");
    expect(u.svg).toContain("Casa de prueba");
    expect(u.svg).toContain("María Pérez");
    expect(u.svg).toContain("Ana Soto · Clase B");
    expect(u.svg).toContain("PE por circuito");
    expect(u.svg).toContain("RIC N°06 Anexo 6.7");
    expect(u.svg).toContain(AVISO_BORRADOR_CORTO);
    expect(u.svg).toContain(`height="${u.alto}"`);
  });

  it("sin Icc declarada el SVG dice «Icc: por declarar» y lo lista como pendiente", () => {
    const u = dibujarUnilineal(sinIcc);
    expect(u.svg).toContain("Icc: por declarar");
    expect(u.pendientes.join(" ")).toMatch(/Icc del empalme/);
    expect(u.svg).toContain(SIN_REGISTRO);
  });

  it("con Icc estimada la rotula como estimación", () => {
    const u = dibujarUnilineal(conIcc);
    expect(u.svg).toMatch(/Icc estimada en tablero/);
    expect(u.pendientes.join(" ")).not.toMatch(/Icc del empalme/);
  });

  it("el DXF trae cajetín, criterio del PE e Icc", () => {
    const d = unilinealADxf(conIcc);
    expect(d.dxf).toContain("Proyecto: Casa de prueba");
    expect(d.dxf).toContain("Propietario: Maria Perez");
    expect(d.dxf).toContain("PE por circuito: criterio RIC N06 Anexo 6.7");
    expect(d.dxf).toMatch(/Icc estimada en tablero/);
    const sin = unilinealADxf(sinIcc);
    expect(sin.dxf).toContain("Icc: por declarar");
    expect(sin.pendientes).toContain("Icc del empalme");
  });

  it("la simbología lista solo lo que el dibujo muestra", () => {
    const ids = simbologiaUsada(conIcc).map((s) => s.id);
    expect(ids).toEqual(
      expect.arrayContaining(["empalme", "medidor", "general", "disyuntor", "circuito", "tierra"]),
    );
    const sinDif = simbologiaUsada({ ...conIcc, diferenciales: [] }).map((s) => s.id);
    expect(sinDif).not.toContain("diferencial");
    const sinCircuitos = simbologiaUsada({ ...conIcc, circuitos: [] }).map((s) => s.id);
    expect(sinCircuitos).not.toContain("circuito");
  });
});

describe("reglas del tablero: nada se autodeclara cumplido", () => {
  const filas = (n: number) => {
    const base = filasDemo();
    const out: CircuitRow[] = [];
    for (let i = 0; i < n; i++) out.push({ ...base[i % base.length], id: `c${i}` });
    return out;
  };
  const regla = (a: ReturnType<typeof auditar>, id: string) =>
    a.complianceSummary.ricRules.find((r) => r.id === id);

  it("con más de 3 circuitos y sin declarar, omnipolar/piloto quedan «advertencia: por verificar»", () => {
    const a = auditar(filas(5));
    for (const id of ["OMNIPOLAR_GENERAL", "PILOTO_FASE"]) {
      const r = regla(a, id)!;
      expect(r.estado).toBe("advertencia");
      expect(r.res.msg).toMatch(/por verificar/i);
    }
  });

  it("declarados como «sí» quedan conformes; como «no», no conformes", () => {
    const si = auditar(filas(5), {
      tablero: { omnipolar: "si", piloto: "si", instrumentos: "si" },
    });
    expect(regla(si, "OMNIPOLAR_GENERAL")!.estado).toBe("conforme");
    expect(regla(si, "PILOTO_FASE")!.estado).toBe("conforme");
    const no = auditar(filas(5), { tablero: { omnipolar: "no", piloto: "no" } });
    expect(regla(no, "OMNIPOLAR_GENERAL")!.estado).toBe("no_conforme");
    expect(regla(no, "PILOTO_FASE")!.estado).toBe("no_conforme");
  });

  it("con 3 circuitos o menos no se exigen (excepción domiciliaria)", () => {
    const a = auditar(filas(3));
    expect(regla(a, "OMNIPOLAR_GENERAL")!.estado).toBe("conforme");
    expect(regla(a, "PILOTO_FASE")!.estado).toBe("conforme");
  });

  it("la reserva del 25 % se muestra como recordatorio, no como cumplida", () => {
    const a = auditar(filas(5));
    expect(regla(a, "RESERVA_TABLERO_25")!.estado).toBe("advertencia");
  });

  it("el motor ya no inventa Icu del general (6 kA) ni Icc del empalme", () => {
    const a = auditar(filas(5));
    expect(a.computedTablero.declarado?.icuGeneralKA).toBeUndefined();
    expect(a.computedTablero.declarado?.iccEmpalmeKA).toBeUndefined();
  });
});

describe("un circuito con largo 0 no se calcula con un largo supuesto", () => {
  it("largo «0» deja el circuito fuera (antes entraba con 10 m)", () => {
    const rows = filasDemo();
    const conCero = rows.map((r, i) => (i === 0 ? { ...r, lengthM: "0" } : r));
    const { engineInput } = entradaTableroDesdeFilas(conCero);
    expect(engineInput.circuits.some((c) => c.id === rows[0].id)).toBe(false);
    expect(engineInput.circuits.every((c) => c.lengthMeters > 0)).toBe(true);
  });
});

describe("condiciones y pendientes del alimentador en el flujo", () => {
  it("sin declarar usa 25 °C y 2/3 conductores y lo rotula (declaradas = false)", () => {
    const e = estadoElectricoInicial();
    expect(condicionesAlimentador(e, 1)).toEqual({
      temperaturaAmbC: 25,
      numCondDucto: 2,
      declaradas: false,
    });
    expect(condicionesAlimentador(e, 3).numCondDucto).toBe(3);
  });

  it("declaradas se respetan (coma decimal incluida)", () => {
    const e = {
      ...estadoElectricoInicial(),
      alimentadorTempC: "35,5",
      alimentadorCondDucto: "4",
    };
    expect(condicionesAlimentador(e, 1)).toEqual({
      temperaturaAmbC: 35.5,
      numCondDucto: 4,
      declaradas: true,
    });
  });

  it("una temperatura mayor baja la capacidad corregida del alimentador", () => {
    const audit = auditar(filasDemo());
    const calc = (temperaturaAmbC: number) =>
      extrasMemoria({
        audit,
        largoAlimentadorM: 8,
        tipoEdificio: "VIVIENDA",
        filas: [],
        condiciones: { temperaturaAmbC, numCondDucto: 2, declaradas: true },
      })!.alimentadorData!;
    const frio = calc(25);
    const calor = calc(45);
    expect(calor.factorTemperatura!).toBeLessThan(frio.factorTemperatura!);
  });

  it("el estado guardado de versiones anteriores se lee sin romperse", () => {
    const e = normalizarEstadoElectrico({ alimentadorLargoM: 8 });
    expect(e.iccEmpalmeKA).toBe("");
    expect(e.alimentadorTempC).toBe("");
    expect(e.alimentadorCondDucto).toBe("");
    const n = normalizarEstadoElectrico({ iccEmpalmeKA: 6, alimentadorTempC: 30 });
    expect(n.iccEmpalmeKA).toBe("6");
    expect(n.alimentadorTempC).toBe("30");
  });

  it("la Icc del empalme faltante es un pendiente del paso «Cálculo»", () => {
    const resumen = {
      circuitos: 3,
      potenciaInstaladaKw: 5,
      demandaMaximaKw: 4,
      estadoGlobal: "ok" as const,
      alertasActivas: 0,
      incompletos: 0,
      criticos: 0,
    };
    const estado = { ...estadoElectricoInicial(), alimentadorLargoM: "8" };
    const falta = pendientesElectrico({
      estado,
      datos: DATOS_PROYECTO_VACIOS,
      resumen,
      hallazgos: null,
    }).find((p) => p.texto === TEXTO_FALTA_ICC_EMPALME);
    expect(falta?.pasoId).toBe("calculo");
    const ok = pendientesElectrico({
      estado: { ...estado, iccEmpalmeKA: "6" },
      datos: DATOS_PROYECTO_VACIOS,
      resumen,
      hallazgos: null,
    }).some((p) => p.texto === TEXTO_FALTA_ICC_EMPALME);
    expect(ok).toBe(false);
  });
});

describe("memoria PDF (P1): Icc, simbología, PE, cajetín y condiciones", () => {
  function generar(opts: { icc: number | null; declaradas: boolean }) {
    const rows = filasDemo();
    const audit = auditar(rows);
    const extras = extrasMemoria({
      audit,
      largoAlimentadorM: 8,
      tipoEdificio: "VIVIENDA",
      filas: rows.map((r) => ({
        id: r.id,
        esAlumbrado: r.type === CircuitType.Iluminacion,
        proteccion: { marca: "Marca X", modelo: "MX-1", icuKA: "3" },
      })),
      proteccionGeneral: { marca: "Gen", modelo: "G-1", icuKA: "3" },
      iccEmpalmeKA: opts.icc,
      condiciones: opts.declaradas
        ? { temperaturaAmbC: 35, numCondDucto: 4, declaradas: true }
        : undefined,
    })!;
    return new ElectricalMemoGenerator().generate({
      projectName: "Vivienda de prueba",
      clientName: "Propietario",
      location: { lat: "-33.45", lng: "-70.6", address: "Calle 1" },
      propietario: { nombre: "María Pérez", rut: "", telefono: "", email: "", tipo: "" },
      profesional: { nombre: "Ana Soto", rut: "", titulo: "", reg: "Clase B" },
      date: "2026-10-30",
      auditResult: audit,
      bomData: [],
      hallazgosRIC: [],
      ...extras,
    });
  }

  it("trae simbología, criterio del PE y cajetín en el anexo del unilineal", async () => {
    const t = await textoDelPdf(generar({ icc: 6, declaradas: true }));
    expect(t).toContain("SIMBOLOGÍA DEL ESQUEMA UNILINEAL");
    expect(t).toContain("RIC N°18 6.3.9");
    expect(t).toContain("CONTRASTARLA CON LA SIMBOLOGÍA OFICIAL");
    expect(t).toContain("CONDUCTOR DE PROTECCIÓN (PE) POR CIRCUITO");
    expect(t).toContain("VERIFICAR CONTRA RIC N°06");
    expect(t).toContain("S <= 25 MM²: PE = FASE");
    expect(t).toContain("PROYECTO:");
    expect(t).toContain("MARÍA PÉREZ");
    expect(t).toContain("ANA SOTO");
  });

  it("sin Icc del empalme el 6.2.3.2.7 dice «por declarar» y no estima", async () => {
    const t = await textoDelPdf(generar({ icc: null, declaradas: false }));
    expect(t).toMatch(/ICC DEL EMPALME POR DECLARAR/);
    expect(t).not.toMatch(/ICC ESTIMADA EN EL TABLERO/);
  });

  it("con Icc alta y Icu declarado bajo (3 kA) marca el Icu como insuficiente", async () => {
    const t = await textoDelPdf(generar({ icc: 10, declaradas: true }));
    expect(t).toMatch(/ICC ESTIMADA EN EL TABLERO/);
    expect(t).toMatch(/ICU INSUFICIENTE/);
    expect(t).toMatch(/FILIACI/);
  });

  it("imprime las condiciones del alimentador declaradas, o avisa que son de partida", async () => {
    const dec = await textoDelPdf(generar({ icc: 6, declaradas: true }));
    expect(dec).toMatch(/35 °C Y 4 CONDUCTORES CON CARGA EN EL DUCTO \(DECLARADOS/);
    const sin = await textoDelPdf(generar({ icc: 6, declaradas: false }));
    expect(sin).toMatch(/VALORES DE PARTIDA: NO SE DECLARARON/);
  });

  it("ningún símbolo sale como basura: ≤, ≥, → y Ω se imprimen en ASCII (sin bytes nulos)", async () => {
    const t = await textoDelPdf(generar({ icc: 6, declaradas: true }));
    expect(t).not.toContain("\u0000");
    expect(t).not.toMatch(/[≤≥→Ω√φρΔ]/);
    // La inecuación de coordinación Ib <= In <= Iz y la tabla de ampacidad ya son legibles.
    expect(t).toMatch(/IB <= IN <= IZ/);
    expect(t).toContain("ID<IN<=IZ");
  });

  it("el aviso de borrador sigue en todas las páginas tras la paginación nueva", async () => {
    const doc = generar({ icc: 6, declaradas: true });
    const t = await textoDelPdf(doc);
    const paginas = doc.getNumberOfPages();
    const apariciones = t.split(AVISO_BORRADOR_CORTO.toUpperCase()).length - 1;
    expect(apariciones).toBeGreaterThanOrEqual(paginas);
  });
});

describe("saneador de texto del PDF", () => {
  it("reemplaza símbolos fuera de WinAnsi y conserva acentos, °, ² y ×", () => {
    expect(textoPdfSeguro("Ib ≤ In ≥ 3 → ok")).toBe("Ib <= In >= 3 -> ok");
    expect(textoPdfSeguro("0,5 MΩ y 20 Ω·m")).toBe("0,5 Mohm y 20 ohm·m");
    expect(textoPdfSeguro("ΔV = ρ·L / S, √3, cosφ")).toBe("DV = rho·L / S, raiz3, cosfi");
    expect(textoPdfSeguro("Sección 2,5 mm² a 25 °C × 3 — ok")).toBe("Sección 2,5 mm² a 25 °C × 3 — ok");
  });
  it("un carácter desconocido queda como «?», nunca como basura", () => {
    expect(textoPdfSeguro("a\u2603b")).toBe("a?b");
  });
  it("sanea listas de líneas y deja intactos números y objetos", () => {
    expect(sanearParaPdf(["a ≤ b", "c"])).toEqual(["a <= b", "c"]);
    expect(sanearParaPdf(5)).toBe(5);
  });
});

describe("iccDelProyecto", () => {
  it("sin auditoría no revienta y queda «por declarar»", () => {
    const e = iccDelProyecto({
      audit: null,
      largoAlimentadorM: null,
      tipoEdificio: "VIVIENDA",
      iccEmpalmeKA: null,
    });
    expect(e.iccTableroKA).toBeNull();
  });
  it("con todo declarado estima menos que la del empalme", () => {
    const e = iccDelProyecto({
      audit: auditar(filasDemo()),
      largoAlimentadorM: 12,
      tipoEdificio: "VIVIENDA",
      iccEmpalmeKA: 6,
    });
    expect(e.estado).toBe("estimada");
    expect(e.iccTableroKA!).toBeLessThanOrEqual(6);
    expect(e.iccTableroKA!).toBeGreaterThan(0);
  });
});
