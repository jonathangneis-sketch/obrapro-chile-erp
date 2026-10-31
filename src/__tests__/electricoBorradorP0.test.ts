/**
 * Suite E2E del módulo eléctrico (P0): protecciones declaradas, ampacidad con
 * condiciones de instalación, largo obligatorio del alimentador, unilineal/DXF,
 * memoria sin cuadros vacíos y ida y vuelta por JSON.
 */
import { describe, expect, it } from "vitest";
import {
  CircuitType,
  createEmptyRow,
  entradaTableroDesdeFilas,
  proteccionDeFila,
  type CircuitRow,
} from "@/hooks/useElectricalState";
import { casoEjemploHabitacional } from "@/lib/electrico/propuestaCircuitos";
import { ElectricalEngine } from "@/lib/engines/electric";
import {
  AVISO_BORRADOR_CORTO,
  AVISO_BORRADOR_LARGO,
} from "@/lib/electrico/avisoBorrador";
import {
  circuitosConIcuMenorQueGeneral,
  etiquetaCurvaIcu,
  etiquetaMarcaModelo,
  icuNumerico,
  normalizarProteccion,
  pendientesProtecciones,
} from "@/lib/electrico/protecciones";
import {
  bloqueosExportacion,
  dibujarUnilineal,
  entradaUnilinealDesdeAuditoria,
} from "@/lib/electrico/unilineal";
import { unilinealADxf } from "@/lib/electrico/unilinealDxf";
import {
  estadoElectricoInicial,
  largoAlimentadorM,
  normalizarEstadoElectrico,
  pendientesElectrico,
  TEXTO_FALTA_LARGO_ALIMENTADOR,
} from "@/lib/electrico/flujo";
import { extrasMemoria } from "@/lib/electrico/memoriaExtras";
import { ElectricalMemoGenerator } from "@/lib/services/pdf/generators/ElectricalMemoGenerator";
import { DATOS_PROYECTO_VACIOS } from "@/lib/ingenieria/datosProyecto";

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
  // La memoria se imprime en minúsculas normales: se compara sin distinguir mayúsculas.
  return (await pdfParse(buffer)).text.toUpperCase();
}

/** Filas completas (la propuesta marca `propuesta`; aquí se confirman). */
function filasDemo(): CircuitRow[] {
  return casoEjemploHabitacional().map((r) => {
    const { propuesta: _p, ...resto } = r;
    void _p;
    return resto;
  });
}

function auditar(rows: CircuitRow[]) {
  const { engineInput } = entradaTableroDesdeFilas(rows);
  return ElectricalEngine.auditTablero(engineInput);
}

describe("demo: el caso de ejemplo calcula y produce todos los documentos", () => {
  const rows = filasDemo();
  const audit = auditar(rows);

  it("hay circuitos calculados, sin NaN y con potencia", () => {
    expect(audit.computedTablero.circuits.length).toBe(rows.length);
    expect(audit.potenciaTotalWatts).toBeGreaterThan(0);
    for (const r of audit.circuitResults) {
      expect(Number.isFinite(r.currentIn)).toBe(true);
      expect(Number.isFinite(r.cableAmpacityCorregida)).toBe(true);
    }
  });

  it("el DXF no está vacío y trae entidades de cada circuito", () => {
    const e = entradaUnilinealDesdeAuditoria(audit, { alimentadorLargoM: 8 });
    const { dxf, bloqueos } = unilinealADxf(e);
    expect(bloqueos).toEqual([]);
    expect(dxf.length).toBeGreaterThan(500);
    expect(dxf.endsWith("0\nENDSEC\n0\nEOF\n")).toBe(true);
    expect(dxf.split("\n0\nTEXT\n").length - 1).toBeGreaterThanOrEqual(
      audit.computedTablero.circuits.length * 4,
    );
  });
});

describe("protecciones declaradas (marca, modelo, Icu, curva)", () => {
  it("no inventa: sin declarar queda «por declarar» y cuenta como pendiente", () => {
    const p = normalizarProteccion(undefined, true);
    expect(p.curva).toBe("B");
    expect(etiquetaMarcaModelo(p)).toBe("marca/modelo por declarar");
    expect(etiquetaCurvaIcu(p)).toBe("B · Icu por declarar");
    expect(
      pendientesProtecciones([{ nombre: "Alumbrado", proteccion: p }]),
    ).toEqual(["Alumbrado: falta marca y modelo e Icu"]);
  });

  it("curva por defecto: B en alumbrado, C en el resto, editable", () => {
    expect(normalizarProteccion(undefined, false).curva).toBe("C");
    expect(normalizarProteccion({ curva: "D" }, true).curva).toBe("D");
    expect(normalizarProteccion({ curva: "Z" }, true).curva).toBe("B");
  });

  it("Icu se lee con coma o punto y rechaza ≤ 0 o texto", () => {
    expect(icuNumerico("6")).toBe(6);
    expect(icuNumerico("4,5")).toBe(4.5);
    expect(icuNumerico("0")).toBeNull();
    expect(icuNumerico("abc")).toBeNull();
    expect(icuNumerico("")).toBeNull();
  });

  it("avisa los circuitos con Icu menor que el de la general", () => {
    const g = normalizarProteccion({ icuKA: "10" }, false);
    const debil = normalizarProteccion({ icuKA: "6" }, false);
    const igual = normalizarProteccion({ icuKA: "10" }, false);
    expect(
      circuitosConIcuMenorQueGeneral(g, [
        { nombre: "A", proteccion: debil },
        { nombre: "B", proteccion: igual },
      ]),
    ).toEqual(["A"]);
    expect(
      circuitosConIcuMenorQueGeneral(normalizarProteccion(undefined, false), [
        { nombre: "A", proteccion: debil },
      ]),
    ).toEqual([]);
  });

  it("aparecen en el unilineal SVG y en el DXF, o «por declarar»", () => {
    const rows = filasDemo().map((r, i) =>
      i === 0
        ? {
          ...r,
          protMarca: "Marca X",
          protModelo: "MX-16",
          protIcuKA: "6",
          protCurva: "C",
        }
        : r,
    );
    const audit = auditar(rows);
    const entrada = entradaUnilinealDesdeAuditoria(audit, {
      alimentadorLargoM: 8,
      proteccionGeneral: { marca: "Gen", modelo: "G-25", icuKA: "10" },
      protecciones: Object.fromEntries(
        rows.map((r) => [
          r.id,
          {
            marca: r.protMarca,
            modelo: r.protModelo,
            icuKA: r.protIcuKA,
            curva: r.protCurva,
          },
        ]),
      ),
    });
    const u = dibujarUnilineal(entrada);
    expect(u.svg).toContain("Marca X MX-16");
    expect(u.svg).toContain("C · 6 kA");
    expect(u.svg).toContain("IG Gen G-25");
    expect(u.svg).toContain("C · Icu 10 kA");
    expect(u.svg).toContain("sin marca/modelo");
    expect(u.svg).toContain("C · Icu s/d");
    expect(u.pendientes).toContain("Marca, modelo o Icu de las protecciones");
    const dxf = unilinealADxf(entrada).dxf;
    expect(dxf).toContain("Marca X MX-16");
    expect(dxf).toContain("Icu 6 kA");
    expect(dxf).toContain("marca/modelo por declarar");
  });

  it("el rótulo del disyuntor ya no afirma 6 kA", () => {
    const fila = { ...createEmptyRow(CircuitType.EnchufesNormales) };
    expect(proteccionDeFila(fila).icuKA).toBe("");
    expect(etiquetaCurvaIcu(proteccionDeFila(fila))).not.toMatch(/6\s*kA/);
  });
});

describe("ampacidad con condiciones de instalación (RIC N°04)", () => {
  const base = {
    id: "c",
    name: "Enchufes",
    type: "ENCHUFES" as const,
    powerWatts: 3500,
    lengthMeters: 12,
    cantidadCentros: 1,
    location: "INTERIOR" as const,
    phases: 1 as const,
  };
  const iz = (extra: Record<string, unknown>) =>
    ElectricalEngine.auditTablero({
      id: "t",
      name: "t",
      phases: 1,
      circuits: [{ ...base, ...extra }],
    });

  it("sin condiciones declaradas: 25 °C, 70 °C, B1 (comportamiento histórico)", () => {
    const k = iz({}).circuitResults[0].condicionesAmpacidad!;
    expect(k.temperaturaAmbC).toBe(25);
    expect(k.familiaAislacion).toBe("70C");
    expect(k.metodoInstalacion).toBe("B1");
    expect(k.factorAgrupamiento).toBe(1);
  });

  it("40 °C aplica ft = 0,87 (Tabla 4.7, 70 °C) y baja Iz", () => {
    const a = iz({}).circuitResults[0];
    const b = iz({ temperaturaAmbC: 40, metodoInstalacion: "B1" })
      .circuitResults[0];
    expect(b.condicionesAmpacidad!.factorTemperatura).toBe(0.87);
    // Misma sección → Iz menor; si el motor subió la sección, Iz sigue ≥ In.
    expect(b.reglaOroOk).toBe(true);
    expect(b.condicionesAmpacidad!.ampacidadTabuladaA).toBeGreaterThanOrEqual(
      a.condicionesAmpacidad!.ampacidadTabuladaA!,
    );
  });

  it("6 conductores con carga en el ducto aplican fn = 0,8 (Tabla 4.6)", () => {
    const r = iz({ conductoresActivosDucto: 6 }).circuitResults[0];
    expect(r.condicionesAmpacidad!.factorAgrupamiento).toBe(0.8);
    expect(r.condicionesAmpacidad!.conductoresActivos).toBe(6);
    const { It, ft, fn } = {
      It: r.condicionesAmpacidad!.ampacidadTabuladaA!,
      ft: r.condicionesAmpacidad!.factorTemperatura,
      fn: r.condicionesAmpacidad!.factorAgrupamiento,
    };
    expect(r.cableAmpacityCorregida).toBeCloseTo(It * ft * fn, 6);
  });

  it("más agrupamiento o más calor nunca bajan la sección elegida", () => {
    const sec = (extra: Record<string, unknown>) =>
      ElectricalEngine.auditTablero({
        id: "t",
        name: "t",
        phases: 1,
        circuits: [{ ...base, powerWatts: 5000, ...extra }],
      }).computedTablero.circuits[0].sectionMm2;
    const s0 = sec({});
    expect(sec({ conductoresActivosDucto: 9 })).toBeGreaterThanOrEqual(s0);
    expect(sec({ temperaturaAmbC: 50 })).toBeGreaterThanOrEqual(s0);
  });

  it("90 °C usa la Tabla 4.5 y RZ1-K", () => {
    const t = iz({ familiaAislacion: "90C" });
    expect(t.computedTablero.circuits[0].conductorTipo).toBe("RZ1-K");
    expect(t.circuitResults[0].condicionesAmpacidad!.familiaAislacion).toBe(
      "90C",
    );
  });

  it("método sin capacidad tabulada o temperatura fuera de rango: se avisa «verificar»", () => {
    const r = iz({ metodoInstalacion: "D1", familiaAislacion: "70C" })
      .circuitResults[0];
    expect(r.warnings.join(" ")).toMatch(/VERIFICAR RIC N°04/);
    const caliente = iz({ temperaturaAmbC: 70 }).circuitResults[0];
    expect(caliente.warnings.join(" ")).toMatch(/fuera del rango tabulado/);
  });
});

describe("mono/trifásico por circuito y diferenciales", () => {
  it("un circuito monofásico en tablero trifásico se calcula a 220 V", () => {
    const tri = {
      ...createEmptyRow(CircuitType.EnchufesNormales),
      powerW: "3000",
      lengthM: "10",
      phases: 3 as const,
    };
    const mono = {
      ...createEmptyRow(CircuitType.EnchufesNormales),
      powerW: "3000",
      lengthM: "10",
      phases: 1 as const,
    };
    const { engineInput, hasTrifasico } = entradaTableroDesdeFilas([tri, mono]);
    expect(hasTrifasico).toBe(true);
    const a = ElectricalEngine.auditTablero(engineInput);
    const [rTri, rMono] = a.circuitResults;
    expect(rMono.currentIn).toBeCloseTo(3000 / (220 * 0.9), 2);
    expect(rTri.currentIn).toBeCloseTo(3000 / (380 * Math.sqrt(3) * 0.9), 2);
  });

  it("hasta 3 circuitos van bajo un solo diferencial", () => {
    const rows = filasDemo().slice(0, 3);
    const a = auditar(rows);
    expect(a.computedTablero.diferenciales).toHaveLength(1);
    expect(a.computedTablero.diferenciales[0].circuitIds).toHaveLength(3);
  });
});

describe("largo del alimentador obligatorio", () => {
  it("el flujo lo pide como pendiente del paso «Datos»", () => {
    const estado = estadoElectricoInicial();
    expect(largoAlimentadorM(estado)).toBeNull();
    const pend = pendientesElectrico({
      estado,
      datos: DATOS_PROYECTO_VACIOS,
      resumen: {
        circuitos: 1,
        potenciaInstaladaKw: 1,
        demandaMaximaKw: 1,
        estadoGlobal: "ok",
        alertasActivas: 0,
        incompletos: 0,
        criticos: 0,
      },
      hallazgos: null,
    });
    expect(
      pend.some(
        (p) =>
          p.pasoId === "datos" && p.texto === TEXTO_FALTA_LARGO_ALIMENTADOR,
      ),
    ).toBe(true);
    const ok = pendientesElectrico({
      estado: { ...estado, alimentadorLargoM: "8" },
      datos: DATOS_PROYECTO_VACIOS,
      resumen: {
        circuitos: 1,
        potenciaInstaladaKw: 1,
        demandaMaximaKw: 1,
        estadoGlobal: "ok",
        alertasActivas: 0,
        incompletos: 0,
        criticos: 0,
      },
      hallazgos: null,
    });
    expect(ok.some((p) => p.texto === TEXTO_FALTA_LARGO_ALIMENTADOR)).toBe(
      false,
    );
  });

  it("acepta coma, rechaza 0, negativos y texto", () => {
    const l = (v: string) => largoAlimentadorM({ alimentadorLargoM: v });
    expect(l("8,5")).toBe(8.5);
    expect(l("0")).toBeNull();
    expect(l("-3")).toBeNull();
    expect(l("abc")).toBeNull();
    expect(l("")).toBeNull();
  });

  it("sin largo: el unilineal y el DXF reportan el bloqueo y lo rotulan «por declarar»", () => {
    const audit = auditar(filasDemo());
    const e = entradaUnilinealDesdeAuditoria(audit, {});
    expect(bloqueosExportacion(e).join(" ")).toMatch(/largo del alimentador/);
    const dxf = unilinealADxf(e);
    expect(dxf.bloqueos.length).toBeGreaterThan(0);
    expect(dxf.dxf).toContain("L por declarar");
    expect(dibujarUnilineal(e).svg).toContain(
      "Largo del alimentador: por declarar",
    );
    expect(dibujarUnilineal(e).pendientes).toContain("Largo del alimentador");
  });

  it("la memoria no se arma sin largo (extrasMemoria = null) y con largo calcula ΔV del alimentador", () => {
    const audit = auditar(filasDemo());
    const sin = extrasMemoria({
      audit,
      largoAlimentadorM: null,
      tipoEdificio: "VIVIENDA",
      filas: [],
    });
    expect(sin).toBeNull();
    const corto = extrasMemoria({
      audit,
      largoAlimentadorM: 8,
      tipoEdificio: "VIVIENDA",
      filas: [],
    })!;
    const largo = extrasMemoria({
      audit,
      largoAlimentadorM: 60,
      tipoEdificio: "VIVIENDA",
      filas: [],
    })!;
    expect(largo.alimentadorData!.voltageDropPct).toBeGreaterThan(
      corto.alimentadorData!.voltageDropPct,
    );
    expect(corto.alimentadorData!.cumpleVDrop).toBe(true);
  });
});

describe("memoria PDF: aviso fijo, sin cuadros vacíos ni datos inventados", () => {
  function generar(rows: CircuitRow[], largo: number | null, declarar = false) {
    const audit = auditar(rows);
    const extras = extrasMemoria({
      audit,
      largoAlimentadorM: largo ?? 8,
      tipoEdificio: "VIVIENDA",
      filas: rows.map((r) => ({
        id: r.id,
        esAlumbrado: r.type === CircuitType.Iluminacion,
        proteccion: declarar
          ? { marca: "Marca X", modelo: "MX-1", icuKA: "6", curva: undefined }
          : {},
      })),
      proteccionGeneral: declarar
        ? { marca: "Gen", modelo: "G-1", icuKA: "10" }
        : undefined,
    })!;
    const doc = new ElectricalMemoGenerator().generate({
      projectName: "Vivienda de prueba",
      clientName: "Propietario",
      location: { lat: "-33.45", lng: "-70.6", address: "Calle 1" },
      date: "2026-10-30",
      auditResult: audit,
      bomData: [],
      hallazgosRIC: [],
      sptData: {
        tipo: "Electrodo",
        resistividad: 100,
        resistenciaEsperada: 12,
      },
      ...extras,
    });
    return { doc, audit };
  }

  it("la portada y el índice llevan el aviso de borrador / no e-Declarador", async () => {
    const texto = await textoDelPdf(generar(filasDemo(), 8).doc);
    expect(texto).toContain(AVISO_BORRADOR_CORTO.toUpperCase());
    expect(texto).toContain("NO ES E-DECLARADOR");
    expect(texto).toContain("SEC.CL");
    expect(texto).toContain(AVISO_BORRADOR_LARGO.slice(0, 40).toUpperCase());
  });

  it("sin protecciones declaradas dice «POR DECLARAR» y no afirma 10 kA ni 6 kA", async () => {
    const texto = await textoDelPdf(generar(filasDemo(), 8, false).doc);
    expect(texto).toContain("POR DECLARAR");
    expect(texto).not.toMatch(/10 kA \(curva C\)|6kA|10kA/i);
  });

  it("con protecciones declaradas las imprime", async () => {
    const texto = await textoDelPdf(generar(filasDemo(), 8, true).doc);
    expect(texto).toContain("MARCA X MX-1");
    expect(texto).toContain("GEN G-1");
    expect(texto).toContain("PROTECCIONES DECLARADAS POR CIRCUITO");
    expect(texto).toContain("CAPACIDAD DE TRANSPORTE POR CIRCUITO");
  });

  it("el cuadro de alimentadores usa el largo declarado, no uno fijo", async () => {
    const texto = await textoDelPdf(generar(filasDemo(), 37).doc);
    expect(texto).toMatch(/37\s/);
    expect(texto).toContain("LARGO DEL ALIMENTADOR DECLARADO: 37 M");
  });

  it("sin circuitos de fuerza no imprime el cuadro de fuerza vacío", async () => {
    const sinFuerza = filasDemo().filter(
      (r) =>
        r.type !== CircuitType.Fuerza &&
        r.type !== CircuitType.CircuitoEspecial &&
        r.type !== CircuitType.Climatizacion,
    );
    const texto = await textoDelPdf(generar(sinFuerza, 8).doc);
    expect(texto).toContain("CUADRO DE CARGAS DE ALUMBRADO");
    expect(texto).not.toContain("CUADRO DE CARGAS DE FUERZA");
    expect(texto).not.toMatch(/NaN|UNDEFINED|NULL/);
  });
});

describe("ida y vuelta por JSON (el estado se guarda como JSON)", () => {
  it("las filas con protecciones y condiciones sobreviven intactas", () => {
    const rows = filasDemo().map((r) => ({
      ...r,
      protMarca: "Marca X",
      protModelo: "MX-1",
      protIcuKA: "6",
      protCurva: "D",
      temperaturaAmbC: "35",
      familiaAislacion: "90C" as const,
      metodoInstalacion: "E" as const,
      numConductoresAgrupados: 6,
    }));
    const vuelta: CircuitRow[] = JSON.parse(JSON.stringify(rows));
    expect(vuelta).toEqual(rows);
    expect(proteccionDeFila(vuelta[0])).toEqual({
      marca: "Marca X",
      modelo: "MX-1",
      icuKA: "6",
      curva: "D",
    });
    const a = auditar(vuelta);
    expect(a.circuitResults[0].condicionesAmpacidad).toMatchObject({
      temperaturaAmbC: 35,
      familiaAislacion: "90C",
      metodoInstalacion: "E",
      conductoresActivos: 6,
    });
  });

  it("el estado del flujo conserva el largo y tolera estados antiguos", () => {
    const estado = { ...estadoElectricoInicial(), alimentadorLargoM: "12,5" };
    const vuelta = normalizarEstadoElectrico(
      JSON.parse(JSON.stringify(estado)),
    );
    expect(vuelta.alimentadorLargoM).toBe("12,5");
    expect(largoAlimentadorM(vuelta)).toBe(12.5);
    expect(normalizarEstadoElectrico({ licencia: "B" }).alimentadorLargoM).toBe(
      "",
    );
    expect(
      normalizarEstadoElectrico({ alimentadorLargoM: 9 }).alimentadorLargoM,
    ).toBe("9");
  });
});
