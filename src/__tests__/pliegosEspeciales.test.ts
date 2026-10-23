import { describe, it, expect } from "vitest";
import {
  verificarProyectoRIC,
  resumenHallazgos,
  type ProyectoRIC,
  // N19
  aislamientoMinimo,
  zsMaximaOhm,
  limiteRaIdVoltios,
  verificarPuestaEnServicioRIC19,
  ENSAYOS_7_1_3,
  // N15
  verificarIRVERIC15,
  diferencialCumple,
  rangoLargoCableM,
  cargaSaveDimensionamientoKw,
  potenciaInstaladaIRVEKw,
  clasesInstaladorIRVE,
  // N16 / N17
  verificarSubsistemaDistribucionRIC16,
  exigeProgramaSeguridadElectrica,
  exigeNFPA70E,
  verificarMantenimientoRIC17,
  // N11
  enchufesMinSalaClases,
  enchufesMinOtrosRecintos,
  ipxMinimoPiscina,
  ipxMinimoBano,
  vigilanteAislamientoCumple,
  verificarInstalacionesEspecialesRIC11,
  // N13 / N08 / N09 / N12
  verificarSubestacionRIC13,
  verificarEmergenciaRIC08,
  verificarAutogeneracionRIC09,
  verificarAmbienteExplosivoRIC12,
  reglaReleReversa,
  diferencialMaximoMa,
  modoPermitidoEnZona,
  type HallazgoRIC,
} from "@/lib/electrico/pliegos";

const estados = ["cumple", "incumple", "verificar", "no_aplica"];

function sano(hs: HallazgoRIC[]) {
  const ids = new Set<string>();
  for (const h of hs) {
    expect(h.pliego).toMatch(/^RIC N°\d+/);
    expect(h.numeral.length).toBeGreaterThan(0);
    expect(estados).toContain(h.estado);
    expect(h.exigencia.length).toBeGreaterThan(0);
    expect(ids.has(h.id), `id duplicado ${h.id}`).toBe(false);
    ids.add(h.id);
  }
}

describe("RIC N°19 — puesta en servicio", () => {
  it("Tabla 19.1: aislamiento mínimo por tensión del circuito", () => {
    expect(aislamientoMinimo("MBT")).toEqual({
      tensionEnsayoV: 250,
      minMOhm: 0.25,
    });
    expect(aislamientoMinimo("HASTA_500V")).toEqual({
      tensionEnsayoV: 500,
      minMOhm: 0.5,
    });
    expect(aislamientoMinimo("SOBRE_500V")).toEqual({
      tensionEnsayoV: 1000,
      minMOhm: 1,
    });
  });

  it("Tabla 19.2.1: Zs máxima transcrita del pliego", () => {
    expect(zsMaximaOhm("B", 16)).toBe(2.8);
    expect(zsMaximaOhm("C", 16)).toBe(1.4);
    expect(zsMaximaOhm("D", 16)).toBe(0.7);
    expect(zsMaximaOhm("C", 63)).toBe(0.35);
    expect(zsMaximaOhm("B", 13)).toBeUndefined(); // no figura en la tabla
  });

  it("7.6.4.2: límite R_A·I_d en IT", () => {
    expect(limiteRaIdVoltios("CA", false)).toBe(50);
    expect(limiteRaIdVoltios("CA", true)).toBe(25);
    expect(limiteRaIdVoltios("CC", false)).toBe(120);
    expect(limiteRaIdVoltios("CC", true)).toBe(60);
  });

  it("lista los 11 ensayos de 7.1.3 en orden", () => {
    expect(ENSAYOS_7_1_3).toHaveLength(11);
    expect(ENSAYOS_7_1_3[0][0]).toBe("7.1.3.1");
    expect(ENSAYOS_7_1_3[10][0]).toBe("7.1.3.11");
  });

  it("aislamiento 0,4 MΩ en circuito de 500 V incumple; 0,6 MΩ cumple; sin medición queda por verificar", () => {
    const base = {
      aislamiento: [
        { circuito: "C1", tipo: "HASTA_500V" as const, medidoMOhm: 0.4 },
        { circuito: "C2", tipo: "HASTA_500V" as const, medidoMOhm: 0.6 },
        { circuito: "C3", tipo: "HASTA_500V" as const },
      ],
    };
    const hs = verificarPuestaEnServicioRIC19(base);
    sano(hs);
    expect(hs.find((h) => h.id === "N19-7.3-C1")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N19-7.3-C2")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N19-7.3-C3")?.estado).toBe("verificar");
  });

  it("TN: Zs medida contra tabla; TT exige < 80 Ω; 15 días hábiles de anticipación", () => {
    const hs = verificarPuestaEnServicioRIC19({
      esquemaTierra: "TN-S",
      bucle: [
        { circuito: "C1", curva: "C", inA: 16, zsMedidaOhm: 1.5 },
        { circuito: "C2", curva: "C", inA: 16, zsMedidaOhm: 1.2 },
      ],
      diasHabilesAnticipacion: 10,
    });
    expect(hs.find((h) => h.id === "N19-7.6.6-C1")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N19-7.6.6-C2")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N19-9.1.1")?.estado).toBe("incumple");
    const tt = verificarPuestaEnServicioRIC19({
      esquemaTierra: "TT",
      zsTTOhm: 80,
      diasHabilesAnticipacion: 15,
    });
    expect(tt.find((h) => h.id === "N19-7.6.3-Zs")?.estado).toBe("incumple"); // "inferior a 80 Ω"
    expect(tt.find((h) => h.id === "N19-9.1.1")?.estado).toBe("cumple");
  });

  it("sin datos declarados no hay ningún «cumple»", () => {
    const hs = verificarPuestaEnServicioRIC19({});
    sano(hs);
    expect(hs.some((h) => h.estado === "cumple")).toBe(false);
  });
});

describe("RIC N°15 — recarga de vehículos eléctricos", () => {
  it("12.5: exigencia de diferencial según modo de carga", () => {
    expect(
      diferencialCumple(2, 3.7, { tipo: "A", sensibilidadMa: 30 }).ok,
    ).toBe(true);
    expect(
      diferencialCumple(2, 3.7, { tipo: "AC", sensibilidadMa: 30 }).ok,
    ).toBe(false);
    expect(
      diferencialCumple(3, 7.4, { tipo: "B", sensibilidadMa: 30 }).ok,
    ).toBe(true);
    expect(
      diferencialCumple(3, 7.4, { tipo: "A", sensibilidadMa: 30 }).ok,
    ).toBe(false); // sin detección de fuga CC
    expect(
      diferencialCumple(3, 7.4, {
        tipo: "A",
        sensibilidadMa: 30,
        deteccionFugaCC6mA: true,
      }).ok,
    ).toBe(true);
    expect(
      diferencialCumple(4, 150, { tipo: "A", sensibilidadMa: 300 }).ok,
    ).toBe(true); // > 100 kW
    expect(
      diferencialCumple(4, 50, { tipo: "A", sensibilidadMa: 300 }).ok,
    ).toBe(false);
    expect(diferencialCumple(4, 50, undefined).ok).toBeUndefined();
  });

  it("16.3.4 / 16.4.8: largo del cable", () => {
    expect(rangoLargoCableM(3)).toEqual({ min: 3, max: 8 });
    expect(rangoLargoCableM(4)).toEqual({ min: 3, max: 7.5 });
    expect(rangoLargoCableM(4, true)).toEqual({ min: 3, max: 10 });
  });

  it("9.4.1 y 7.5: demanda y potencia instalada", () => {
    expect(cargaSaveDimensionamientoKw("PRIVADO", 50, false)).toEqual({
      minimoKw: 50,
      maximoKw: 50,
      estado: "referencia",
      tabla15_1Contrastada: false,
    });
    const conSgc = cargaSaveDimensionamientoKw("PRIVADO", 50, true);
    expect(conSgc.maximoKw).toBe(50);
    expect(conSgc.minimoKw).toBeNull();
    expect(conSgc.estado).toBe("verificar");
    expect(conSgc.tabla15_1Contrastada).toBe(false);
    expect(
      potenciaInstaladaIRVEKw({
        potenciaPCSKw: 2,
        potenciaSAVEKw: 20,
        factorGestionCargaMin: 0.5,
      }),
    ).toBe(12);
  });

  it("5.14: modo 4 solo clases A o B", () => {
    expect(clasesInstaladorIRVE(4)).toEqual(["A", "B"]);
    expect(clasesInstaladorIRVE(3)).toEqual(["A", "B", "C", "D"]);
  });

  it("servicio público prohíbe modo 2; exige OCPP y SPD tipo 2", () => {
    const hs = verificarIRVERIC15({
      servicio: "PUBLICO",
      saves: [{ id: "S1", modo: 2, potenciaKw: 3.7 }],
    });
    sano(hs);
    expect(hs.find((h) => h.id === "N15-6.1.2-S1")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N15-12.7")?.estado).toBe("verificar");
  });

  it("SAVE modo 3 exterior en vivienda: IP44/IK08; en BNUP exige IK10", () => {
    const vivienda = verificarIRVERIC15({
      servicio: "PRIVADO",
      saves: [
        {
          id: "S1",
          modo: 3,
          potenciaKw: 7.4,
          exterior: true,
          enVivienda: true,
          ip: 44,
          ik: 8,
        },
      ],
    });
    expect(vivienda.find((h) => h.id === "N15-16.3-IP-S1")?.estado).toBe(
      "cumple",
    );
    const bnup = verificarIRVERIC15({
      servicio: "PUBLICO",
      saves: [
        {
          id: "S1",
          modo: 3,
          potenciaKw: 22,
          exterior: true,
          enBNUP: true,
          ip: 54,
          ik: 8,
        },
      ],
    });
    expect(bnup.find((h) => h.id === "N15-16.3-IP-S1")?.estado).toBe(
      "incumple",
    );
  });

  it("tablero existente > 10 kW exige termografía", () => {
    const hs = verificarIRVERIC15({
      servicio: "PRIVADO",
      saves: [],
      tableroExistente: {
        potenciaInstalacionKw: 25,
        circuitosConDiferencial: true,
        conductoresProtegidosSobrecarga: true,
        inspeccionPuntosCalientes: "VISUAL",
      },
    });
    expect(hs.find((h) => h.id === "N15-13.2.3")?.estado).toBe("incumple");
  });
});

describe("RIC N°16 y N°17", () => {
  it("N16: sin factibilidad incumple; datos no declarados quedan por verificar", () => {
    const hs = verificarSubsistemaDistribucionRIC16({
      factibilidadDistribuidora: false,
    });
    sano(hs);
    expect(hs.find((h) => h.id === "N16-4.2")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N16-4.6")?.estado).toBe("verificar");
    expect(
      verificarSubsistemaDistribucionRIC16(undefined).some(
        (h) => h.estado === "cumple",
      ),
    ).toBe(false);
  });

  it("N17 5.3: programa de seguridad sobre 300 kW (estricto) o empalme MT", () => {
    expect(
      exigeProgramaSeguridadElectrica({
        potenciaKw: 300,
        empalmeMT: false,
        uso: "INDUSTRIAL",
      }),
    ).toBe(false);
    expect(
      exigeProgramaSeguridadElectrica({
        potenciaKw: 301,
        empalmeMT: false,
        uso: "INDUSTRIAL",
      }),
    ).toBe(true);
    expect(
      exigeProgramaSeguridadElectrica({
        potenciaKw: 50,
        empalmeMT: true,
        uso: "COMERCIAL",
      }),
    ).toBe(true);
    expect(
      exigeProgramaSeguridadElectrica({
        potenciaKw: 900,
        empalmeMT: false,
        uso: "VIVIENDA",
      }),
    ).toBe(false);
  });

  it("N17 5.2: NFPA 70E en atmósferas explosivas, minería o MT/AT ≥ 5 MW", () => {
    expect(
      exigeNFPA70E({
        atmosferaExplosiva: true,
        potenciaKw: 10,
        tensionMediaOAlta: false,
      }),
    ).toBe(true);
    expect(exigeNFPA70E({ potenciaKw: 4999, tensionMediaOAlta: true })).toBe(
      false,
    );
    expect(exigeNFPA70E({ potenciaKw: 5000, tensionMediaOAlta: true })).toBe(
      true,
    );
  });

  it("N17: programa incompleto genera hallazgos por cada elemento faltante", () => {
    const hs = verificarMantenimientoRIC17({
      uso: "INDUSTRIAL",
      potenciaKw: 500,
      empalmeMT: false,
      programa: { mantenimiento: true, evaluacionRiesgos: false },
    });
    sano(hs);
    expect(hs.find((h) => h.id === "N17-6.1.1")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N17-6.1.2")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N17-6.1.7")?.estado).toBe("verificar");
  });
});

describe("RIC N°11 — instalaciones especiales", () => {
  it("educacional: enchufes mínimos (4.3.3, 4.3.6)", () => {
    expect(enchufesMinSalaClases("BASICA_MEDIA")).toBe(3);
    expect(enchufesMinSalaClases("PARVULOS")).toBe(2);
    expect(enchufesMinOtrosRecintos(5)).toBe(1);
    expect(enchufesMinOtrosRecintos(5.1)).toBe(2);
    expect(enchufesMinOtrosRecintos(42)).toBe(9);
  });

  it("piscinas (5.7.3.4) y baños (6.4.3): grados de protección por volumen", () => {
    expect(ipxMinimoPiscina(0, "INTERIOR")).toBe(8);
    expect(ipxMinimoPiscina(1, "EXTERIOR")).toBe(5);
    expect(ipxMinimoPiscina(1, "INTERIOR", { interiorSinChorros: true })).toBe(
      4,
    );
    expect(ipxMinimoPiscina(2, "INTERIOR")).toBe(2);
    expect(ipxMinimoPiscina(2, "EXTERIOR")).toBe(4);
    expect(ipxMinimoPiscina(2, "INTERIOR", { chorrosDeLimpieza: true })).toBe(
      5,
    );
    expect(ipxMinimoBano(0)).toBeUndefined();
    expect(ipxMinimoBano(1)).toBeUndefined();
    expect(ipxMinimoBano(2, { banoComunConChorros: true })).toBeUndefined();
    expect(ipxMinimoBano(3)).toBeUndefined();
  });

  it("Tablas degradadas RIC N°08, N°11, N°13 y N°15 permanecen por verificar", () => {
    const emergencia = verificarEmergenciaRIC08({
      destino: "ASISTENCIAL",
      tieneSistema: true,
    });
    expect(emergencia.find((h) => h.id === "N08-10.13")?.estado).toBe(
      "verificar",
    );

    const bano = verificarInstalacionesEspecialesRIC11({
      bano: {
        elementos: [
          {
            descripcion: "Luminaria ducha",
            volumen: 0,
            tipo: "APARATO_FIJO",
            ipx: 7,
          },
        ],
      },
    });
    expect(bano.find((h) => h.id === "N11-6.4.3-Luminaria ducha")?.estado).toBe(
      "verificar",
    );
    expect(
      bano.find((h) => h.id === "N11-secciones-no-cotejadas")?.estado,
    ).toBe("verificar");

    const subestacion = verificarSubestacionRIC13({
      tipo: "AEREA",
      tensionNominalKv: 12,
      potenciaTotalKva: 500,
      aislante: "SECO",
      impedanciaPu: 0.05,
    });
    expect(subestacion.find((h) => h.id === "N13-13.5")?.estado).toBe(
      "verificar",
    );

    const irve = verificarIRVERIC15({
      servicio: "PRIVADO",
      saves: [{ id: "S1", modo: 3, potenciaKw: 20 }],
      sgcInstalado: true,
    });
    expect(irve.find((h) => h.id === "N15-9.4.1-tabla15.1")?.estado).toBe(
      "verificar",
    );
  });

  it("vigilante de aislamiento IT médico (3.8.3.2)", () => {
    expect(
      vigilanteAislamientoCumple({
        impedanciaKOhm: 100,
        tensionTestVcc: 25,
        corrientePeakMa: 1,
        indicaDesdeKOhm: 50,
      }),
    ).toBe(true);
    expect(
      vigilanteAislamientoCumple({
        impedanciaKOhm: 90,
        tensionTestVcc: 25,
        corrientePeakMa: 1,
        indicaDesdeKOhm: 50,
      }),
    ).toBe(false);
    expect(vigilanteAislamientoCumple({ impedanciaKOhm: 100 })).toBeUndefined();
  });

  it("sala de grupo 2: transformador fuera de rango incumple; datos faltantes por verificar", () => {
    const hs = verificarInstalacionesEspecialesRIC11({
      asistencial: {
        salasGrupo2: [
          {
            nombre: "Pab1",
            esquemaIT: true,
            transformador: {
              tensionSecundariaVca: 230,
              potenciaKVA: 12,
              fugaMa: 0.4,
            },
            equipotencial: { resistenciaOhm: 0.3, seccionMm2: 4 },
          },
        ],
      },
    });
    sano(hs);
    expect(hs.find((h) => h.id === "N11-3-3.6.4.1-Pab1")?.estado).toBe(
      "cumple",
    );
    expect(hs.find((h) => h.id === "N11-3-3.9.1.6-Pab1")?.estado).toBe(
      "incumple",
    );
    expect(hs.find((h) => h.id === "N11-3-3.9.1.5-Pab1")?.estado).toBe(
      "cumple",
    );
    expect(hs.find((h) => h.id === "N11-3-3.8.4.2-Pab1")?.estado).toBe(
      "incumple",
    );
    expect(hs.find((h) => h.id === "N11-3-3.9.1.4-Pab1")?.estado).toBe(
      "verificar",
    );
  });

  it("provisional: 18 meses renovable una vez; enchufes ≤ 32 A con 30 mA, > 32 A con 300 mA", () => {
    const hs = verificarInstalacionesEspecialesRIC11({
      provisional: {
        duracionMeses: 30,
        renovacionesSolicitadas: 1,
        ipIntemperie: 44,
        circuitosEnchufes: [
          { id: "E1", inA: 32, diferencialMa: 30 },
          { id: "E2", inA: 63, diferencialMa: 300 },
          { id: "E3", inA: 63, diferencialMa: 500 },
        ],
        tendidoAereoAlturaM: 2.2,
      },
    });
    expect(hs.find((h) => h.id === "N11-16.3.2")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N11-16.3.5")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N11-16.4.3.5-E1")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N11-16.4.3.5-E2")?.estado).toBe("cumple");
    expect(hs.find((h) => h.id === "N11-16.4.3.5-E3")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N11-16.4.4.2")?.estado).toBe("incumple");
  });

  it("piscina: iluminación subacuática a 220 V incumple", () => {
    const hs = verificarInstalacionesEspecialesRIC11({
      humedo: {
        piscina: {
          ubicacion: "INTERIOR",
          iluminacionSubacuatica: { tension: 220, corriente: "CA" },
          ipxZona0: 8,
        },
      },
    });
    expect(hs.find((h) => h.id === "N11-5.7.7.1")?.estado).toBe("incumple");
    expect(hs.find((h) => h.id === "N11-5.7.3.4-Z0")?.estado).toBe("cumple");
  });
});

describe("Pliegos N08, N09, N12, N13 — consistencia general", () => {
  it("cada verificador devuelve hallazgos bien formados y sin «cumple» sin datos", () => {
    const grupos: HallazgoRIC[][] = [
      verificarSubestacionRIC13({
        tipo: "INTERIOR_EDIFICIO",
        tensionNominalKv: 12,
        potenciaTotalKva: 500,
        aislante: "SECO",
      }),
      verificarAmbienteExplosivoRIC12({
        zonas: [
          { nombre: "Sala bombas", zona: 1, modoProteccionEquipos: "nA" },
          { nombre: "Estanque", zona: 1, modoProteccionEquipos: "d" },
        ],
      }),
    ];
    for (const g of grupos) sano(g);
    const ex = grupos[1];
    expect(ex.find((h) => h.id === "N12-5-Sala bombas")?.estado).toBe(
      "incumple",
    ); // «nA» solo es admisible en zona 2
    expect(ex.find((h) => h.id === "N12-5-Estanque")?.estado).toBe("cumple"); // «d» sí es admisible en zona 1
  });

  it("N09: relé de potencia inversa y diferencial máximo", () => {
    expect(reglaReleReversa(300).tiempoOperacionS).toBe(10);
    expect(reglaReleReversa(301).tiempoOperacionS).toBe(5);
    expect(reglaReleReversa(1501).tiempoOperacionS).toBe(2);
    expect(diferencialMaximoMa(9.9)).toBe(30);
    expect(diferencialMaximoMa(10)).toBe(300);
  });

  it("N12: modos de protección por zona", () => {
    expect(modoPermitidoEnZona("ia", 0)).toBe(true);
    expect(modoPermitidoEnZona("d", 0)).toBe(false);
    expect(modoPermitidoEnZona("d", 1)).toBe(true);
    expect(modoPermitidoEnZona("nA", 1)).toBe(false);
    expect(modoPermitidoEnZona("nA", 2)).toBe(true);
  });

  it("N08 está exportado como función", () => {
    expect(typeof verificarEmergenciaRIC08).toBe("function");
    expect(typeof verificarAutogeneracionRIC09).toBe("function");
  });
});

describe("integración en verificarProyectoRIC", () => {
  const base: ProyectoRIC = {
    tipo: "INDUSTRIAL",
    nuevo: true,
    superficieM2: 2000,
    potenciaInstaladaKw: 450,
    empalmeMT: true,
    esquemaTierra: "TN-S",
    circuitos: [],
    tablero: {
      omnipolarGeneral: true,
      lucesPilotoPorFase: true,
      instrumentosVyI: true,
      reservaPct: 20,
      gradoIP: 54,
      ubicacion: "INTERIOR",
    },
  };

  it("sin bloques, agrega avisos «verificar» para N13 y N17 pero nunca los da por cumplidos", () => {
    const hs = verificarProyectoRIC(base);
    expect(hs.find((h) => h.id === "N13-aviso")?.estado).toBe("verificar");
    expect(hs.find((h) => h.id === "N17-aviso")?.estado).toBe("verificar");
    const r = resumenHallazgos(hs);
    expect(r.porVerificar).toBeGreaterThanOrEqual(2);
  });

  it("local de reunión sin datos de emergencia avisa RIC N°08; con bloque de puesta en servicio lo incorpora", () => {
    const hs = verificarProyectoRIC({
      ...base,
      tipo: "LOCAL_REUNION",
      empalmeMT: false,
      potenciaInstaladaKw: 40,
      pliegos: { puestaEnServicio: { diasHabilesAnticipacion: 20 } },
    });
    expect(hs.find((h) => h.id === "N08-aviso")?.estado).toBe("verificar");
    expect(hs.find((h) => h.id === "N19-9.1.1")?.estado).toBe("cumple");
  });

  it("ambiente explosivo sin bloque avisa RIC N°12", () => {
    const hs = verificarProyectoRIC({
      ...base,
      tipo: "AMBIENTE_EXPLOSIVO",
      empalmeMT: false,
      potenciaInstaladaKw: 30,
    });
    expect(hs.find((h) => h.id === "N12-aviso")?.estado).toBe("verificar");
  });

  it("ids únicos en todo el proyecto con varios bloques", () => {
    const hs = verificarProyectoRIC({
      ...base,
      pliegos: {
        irve: {
          servicio: "PRIVADO",
          saves: [{ id: "S1", modo: 3, potenciaKw: 7.4 }],
        },
        subsistemaDistribucion: { factibilidadDistribuidora: true },
        mantenimiento: { programa: { mantenimiento: true } },
        puestaEnServicio: { diasHabilesAnticipacion: 15 },
      },
    });
    sano(hs);
  });
});
