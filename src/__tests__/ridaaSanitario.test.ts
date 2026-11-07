/**
 * RIDAA (DS MOP 50/2002) — valores de oro tomados de los anexos oficiales de la
 * SISS y del articulado. Si una de estas pruebas cambia, hay que volver al
 * documento oficial, no ajustar el número.
 */
import { describe, it, expect } from "vitest";
import {
  gastoInstalado,
  uehArtefacto,
  qmpFormula,
  qmpRIDAA,
  seleccionMedidor,
  perdidaMedidorMca,
  diametroMinimoCobreMm,
  capacidadHorizontalUEH,
  diametroMinimoHorizontal,
  capacidadDescarga,
  verificarDescarga,
  largoMaxVentilacion,
  ramalRequiereVentilacion,
  distanciaMaxCamarasM,
  requiereDescompresion,
  capacidadMinimaEstanques,
  verificarElevacionServidas,
  verificarSistemaElevacionAP,
  pruebaPresionAguaPotableOk,
  pruebaHidraulicaAlcantarilladoOk,
  verificarProyectoRIDAA,
  resumenChequeos,
} from "@/lib/sanitario/ridaa";
import { SanitaryEngine } from "@/lib/engines/sanitary";
import { SewerEngine } from "@/lib/engines/sewer";
import { LogicQMPExcepciones } from "@/lib/engines/logic-qmp-excepciones";
import { auditTramosSewer, calculateMedidorJMAP, auditRedAP } from "@/lib/domain/sanitary/validators";
import { dotacionesDiarias, CAPACIDADES_ALCANTARILLADO } from "@/lib/data/sanitaryData";

describe("RIDAA agua potable — Anexo 3 y Art. 52", () => {
  it("gasto instalado Anexo 3: inodoro 10, tina 15, lavatorio 8, urinario 6, bebedero 5", () => {
    expect(gastoInstalado("wc")).toBe(10);
    expect(gastoInstalado("tina")).toBe(15);
    expect(gastoInstalado("lavamanos")).toBe(8);
    expect(gastoInstalado("urinario")).toBe(6);
    expect(gastoInstalado("bebedero")).toBe(5);
    expect(gastoInstalado("inodoro", "caliente")).toBeNull();
    expect(gastoInstalado("lavaplatos", "caliente")).toBe(12);
  });

  it("QMP = 1,7391·QI^0,6891 (Art. 52 b.b)", () => {
    expect(qmpFormula(100)).toBeCloseTo(41.5456, 3);
    expect(qmpFormula(30)).toBeCloseTo(18.1221, 3);
    expect(qmpFormula(0)).toBe(0);
  });

  it("casa tipo (WC, lavatorio, baño lluvia, lavaplatos, lavadero): QI 55, QMP 27,5 L/min", () => {
    const q = qmpRIDAA([10, 8, 10, 12, 15]);
    expect(q.qi).toBe(55);
    expect(q.regla).toBe("FORMULA");
    expect(q.qmp).toBeCloseTo(27.5175, 3);
  });

  it("1 y 2 artefactos: QMP = ΣQI; nunca supera el gasto instalado", () => {
    expect(qmpRIDAA([10]).qmp).toBe(10);
    expect(qmpRIDAA([10, 8]).qmp).toBe(18);
    const q = qmpRIDAA([5, 5, 5]); // fórmula daría 1,7391·15^0,6891 = 11,2 < ΣQI
    expect(q.qmp).toBeLessThanOrEqual(q.qi);
  });

  it("selección de medidor: por QMP y por consumo, se adopta el mayor (Art. 52 c.b)", () => {
    expect(seleccionMedidor({ qmpLmin: 40 }).diametroMm).toBe(13);
    expect(seleccionMedidor({ qmpLmin: 60 }).diametroMm).toBe(19);
    expect(seleccionMedidor({ qmpLmin: 117 }).diametroMm).toBe(25);
    expect(seleccionMedidor({ qmpLmin: 333 }).diametroMm).toBe(38);
    // consumo 4 m³/día → 19 mm aunque el QMP sólo pida 13
    const r = seleccionMedidor({ consumoDiarioM3: 4, qmpLmin: 30 });
    expect(r.diametroMm).toBe(19);
    expect(r.nota).toMatch(/mayor/);
    // sobre 38 mm: fabricante
    const g = seleccionMedidor({ consumoDiarioM3: 25 });
    expect(g.diametroMm).toBeNull();
    expect(g.segunFabricante).toBe(true);
  });

  it("pérdida en medidor K = 0,036·(QMP/C)²: QMP 40 L/min, C = 5 m³/día → 2,304 m", () => {
    expect(perdidaMedidorMca(40, 5)).toBeCloseTo(2.304, 4);
  });

  it("cobre mínimo: 13 mm con un artefacto, 19 mm con dos o más", () => {
    expect(diametroMinimoCobreMm(1)).toBe(13);
    expect(diametroMinimoCobreMm(2)).toBe(19);
  });

  it("calculateMedidorJMAP ya no confunde caudal punta con consumo diario", () => {
    // Antes: 30 L/min × 1.440 = 43 m³/día → 50 mm. Ahora 13 mm (QMP ≤ 50 L/min)
    expect(calculateMedidorJMAP(30)).toBe(13);
    expect(calculateMedidorJMAP(30, 6)).toBe(25);
  });
});

describe("motores reconectados al RIDAA", () => {
  it("SanitaryEngine: red de 5 artefactos calcula con QI (Anexo 3), no con UEH", () => {
    const seg = (id: string, art: string) => ({ id, tramo: id, artefactoId: art, cantidad: 1, longitudCm: 300, material: "Cobre" });
    const r = SanitaryEngine.auditNetwork("AGUA_FRIA", [
      seg("a", "wc"), seg("b", "lavamanos"), seg("c", "ducha"), seg("d", "lavaplatos"), seg("e", "lavadero"),
    ]);
    expect(r.totalQiLmin).toBe(55);
    expect(r.maxQmpLmin).toBeCloseTo(27.5175, 3);
    expect(r.medidorSugeridoMm).toBe(13);
  });

  it("SanitaryEngine: tramo con 2 artefactos en cobre nunca queda en 13 mm", () => {
    const r = SanitaryEngine.auditNetwork("AGUA_FRIA", [
      { id: "a", tramo: "T1", artefactoId: "lavamanos", cantidad: 2, longitudCm: 200, material: "Cobre" },
    ]);
    expect(r.segmentsAudit[0].diametroComercialMm).toBeGreaterThanOrEqual(19);
  });

  it("SanitaryEngine: cobre 13 mm ingresado a mano con 2 artefactos se rechaza (Art. 52 a)", () => {
    const r = SanitaryEngine.auditNetwork("AGUA_FRIA", [
      { id: "a", tramo: "T1", artefactoId: "lavamanos", cantidad: 2, longitudCm: 200, material: "Cobre", diametroIngresadoMm: 13 },
    ]);
    expect(r.segmentsAudit[0].isValid).toBe(false);
    expect(r.segmentsAudit[0].warnings.join(" ")).toMatch(/19 mm/);
  });

  it("SanitaryEngine: presión inicial < 14 m.c.a. desde matriz advierte (Art. 52 f)", () => {
    const r = SanitaryEngine.auditNetwork(
      "AGUA_FRIA",
      [{ id: "a", tramo: "T1", artefactoId: "wc", cantidad: 1, longitudCm: 100, material: "Cobre" }],
      { presionRedMca: 10 },
    );
    expect(r.warnings?.join(" ")).toMatch(/14 m\.c\.a\./);
  });

  it("LogicQMPExcepciones: ≥3 artefactos usa la fórmula, no la suma de los 2 mayores", () => {
    const r = LogicQMPExcepciones.calcularQMP([
      { id: "wc", cantidad: 1 }, { id: "lavamanos", cantidad: 1 }, { id: "ducha", cantidad: 1 },
      { id: "lavaplatos", cantidad: 1 }, { id: "lavadero", cantidad: 1 },
    ]);
    expect(r.qmpLmin).toBeCloseTo(27.52, 1);
    expect(LogicQMPExcepciones.getQI("wc")).toBe(10);
  });

  it("auditRedAP: presión inicial < 14 m.c.a. desde matriz es observación global", () => {
    const r = auditRedAP([], [], "EQUIVALENT_LENGTH", "GRAVEDAD", 10);
    expect(r.warnings.join(" ")).toMatch(/PRESION_ENTRADA_BAJA/);
  });

  describe("auditRedAP: presiones mínima y máxima (Art. 52 d.a + NCh 2485 §5.6)", () => {
    // Tramo corto y holgado: pérdida de carga despreciable, velocidad baja pero > 0,3 m/s,
    // de modo que la presión final ≈ presión inicial ± desnivel.
    const tramo = (cotaOrigen: number, cotaDestino: number) => ({
      id: "t1",
      nombre: "T1",
      longitudM: 1,
      diametroInteriorMm: 13,
      material: "Cobre" as const,
      qmpLmin: 3,
      cotaOrigen,
      cotaDestino,
      esInterior: true,
      fittings: [],
    });

    it("desde la matriz, bajo 4 m.c.a. es incumplimiento (NCh 2485 §5.6.1)", () => {
      // 20 m.c.a. de entrada y 18 m de subida → ≈ 2 m.c.a. al final.
      const r = auditRedAP([], [tramo(0, 18)], "EQUIVALENT_LENGTH", "GRAVEDAD", 20);
      const t = r.tramoResults[0];
      expect(t.presionFinalMca).toBeLessThan(4);
      expect(t.warnings.join(" ")).toMatch(/PRESION_INSUFICIENTE/);
      expect(t.warnings.join(" ")).toMatch(/NCh 2485 §5\.6\.1/);
      expect(t.isPresionOk).toBe(false);
      expect(t.isValid).toBe(false);
      expect(r.isValid).toBe(false);
    });

    it("desde la matriz, sobre 4 m.c.a. cumple el mínimo", () => {
      // 20 m.c.a. de entrada y 10 m de subida → ≈ 10 m.c.a. al final.
      const r = auditRedAP([], [tramo(0, 10)], "EQUIVALENT_LENGTH", "GRAVEDAD", 20);
      const t = r.tramoResults[0];
      expect(t.presionFinalMca).toBeGreaterThan(4);
      expect(t.warnings.join(" ")).not.toMatch(/PRESION_INSUFICIENTE/);
      expect(t.isPresionOk).toBe(true);
    });

    it("con medios mecánicos, bajo 7 m.c.a. sí es incumplimiento (cifra presente en Art. 52 d.a)", () => {
      const r = auditRedAP([], [tramo(0, 18)], "EQUIVALENT_LENGTH", "BOMBA", 20);
      const t = r.tramoResults[0];
      expect(t.warnings.join(" ")).toMatch(/PRESION_INSUFICIENTE/);
      expect(t.isPresionOk).toBe(false);
      expect(t.isValid).toBe(false);
      expect(r.isValid).toBe(false);
    });

    it("con elevación mecánica, sobre 50 m.c.a. es incumplimiento (NCh 2485 §5.6.2)", () => {
      // 30 m.c.a. de entrada y 30 m de bajada → ≈ 60 m.c.a. al final.
      const r = auditRedAP([], [tramo(30, 0)], "EQUIVALENT_LENGTH", "BOMBA", 30);
      const t = r.tramoResults[0];
      expect(t.presionFinalMca).toBeGreaterThan(50);
      expect(t.warnings.join(" ")).toMatch(/PRESION_EXCESIVA/);
      expect(t.warnings.join(" ")).toMatch(/NCh 2485 §5\.6\.2/);
      expect(t.isPresionOk).toBe(false);
      expect(t.isValid).toBe(false);
    });

    it("desde la matriz, sobre 50 m.c.a. solo avisa «verificar»: la norma no fija máximo desde la red pública", () => {
      const r = auditRedAP([], [tramo(30, 0)], "EQUIVALENT_LENGTH", "GRAVEDAD", 30);
      const t = r.tramoResults[0];
      expect(t.presionFinalMca).toBeGreaterThan(50);
      expect(t.warnings.join(" ")).toMatch(/VERIFICAR_PRESION_MAXIMA/);
      expect(t.warnings.join(" ")).toMatch(/Art\. 84 l/);
      expect(t.warnings.join(" ")).not.toMatch(/PRESION_EXCESIVA/);
      expect(t.isValid).toBe(true);
    });
  });

  it("dotaciones del Anexo 4: hospital 1.300–2.000 L/cama/día (antes 250), hotel 200, oficina 150 L/empleado", () => {
    const hosp = dotacionesDiarias.find((d) => d.recinto.startsWith("Hospitales"))!;
    expect(hosp.dotacion).toBe(1300);
    expect(hosp.dotacionMax).toBe(2000);
    expect(dotacionesDiarias.find((d) => d.recinto === "Hoteles")!.dotacion).toBe(200);
    expect(dotacionesDiarias.find((d) => d.recinto === "Oficinas")!.dotacion).toBe(150);
  });
});

describe("RIDAA alcantarillado — Anexos 5, 6-A, 6-B, 7", () => {
  it("UEH Anexo 5: inodoro 3/5/6 por clase, lavatorio 1/2, tina 3/4, pileta con botagua 3", () => {
    expect(uehArtefacto("wc", 1)!.ueh).toBe(3);
    expect(uehArtefacto("wc", 2)!.ueh).toBe(5);
    expect(uehArtefacto("wc", 3)!.ueh).toBe(6);
    expect(uehArtefacto("wc", 1)!.diametroDescargaMm).toBe(100);
    expect(uehArtefacto("lavamanos", 2)!.ueh).toBe(2);
    expect(uehArtefacto("tina", 3)!.ueh).toBe(4);
    expect(uehArtefacto("pileta_botagua", 2)!.ueh).toBe(3);
    // urinario sólo figura en clases 2-3: en clase 1 se asume y se avisa
    expect(uehArtefacto("urinario", 1)!.asumidaClase1).toBe(true);
  });

  it("capacidad colector principal Ø100 a 1/2/3/4 %: 450/630/780/900 UEH (Anexo 6-B)", () => {
    expect(capacidadHorizontalUEH(100, 1).capacidadUEH).toBe(450);
    expect(capacidadHorizontalUEH(100, 2).capacidadUEH).toBe(630);
    expect(capacidadHorizontalUEH(100, 3).capacidadUEH).toBe(780);
    expect(capacidadHorizontalUEH(100, 4).capacidadUEH).toBe(900);
    // comercial 110 → nominal 100; 160 → 150; 2,7 % se lee en la columna de 2 %
    expect(capacidadHorizontalUEH(110, 3).capacidadUEH).toBe(780);
    expect(capacidadHorizontalUEH(160, 3).capacidadUEH).toBe(2300);
    expect(capacidadHorizontalUEH(110, 2.7).capacidadUEH).toBe(630);
    // sobre 4 % se queda en la columna de 4 %; bajo 1 % no hay capacidad
    expect(capacidadHorizontalUEH(100, 9).capacidadUEH).toBe(900);
    expect(capacidadHorizontalUEH(100, 0.5).capacidadUEH).toBe(0);
  });

  it("ramal secundario Ø100 a 1 %: 180 UEH, muy bajo el colector principal (450)", () => {
    expect(capacidadHorizontalUEH(100, 1, "SECUNDARIA").capacidadUEH).toBe(180);
    expect(capacidadHorizontalUEH(50, 3, "SECUNDARIA").celdaDudosa).toBe(true);
  });

  it("diámetro mínimo para 500 UEH a 2 %: Ø100 (630 UEH)", () => {
    expect(diametroMinimoHorizontal(500, 2)).toBe(100);
    expect(diametroMinimoHorizontal(500, 1)).toBe(125); // Ø100@1% sólo 450
  });

  it("descargas Anexo 6-A: edificio de 2 pisos y de más de 2 pisos", () => {
    expect(capacidadDescarga(100, 2).totalMax).toBe(240);
    const c5 = capacidadDescarga(100, 5);
    expect(c5.totalMax).toBe(600);
    expect(c5.porPisoMax).toBeCloseTo(84, 6); // 120/5 + 60
    expect(capacidadDescarga(75, 4).porPisoMax).toBeCloseTo(12, 6); // 16/4 + 8
    expect(capacidadDescarga(50, 6).porPisoMax).toBe(6);
    const mal = verificarDescarga({ diametroMm: 100, pisos: 5, uehTotal: 650 });
    expect(mal.ok).toBe(false);
    const malPiso = verificarDescarga({ diametroMm: 100, pisos: 5, uehTotal: 400, uehPorPisoMax: 90 });
    expect(malPiso.ok).toBe(false);
  });

  it("ventilación Anexo 7: descarga Ø100, 96 UEH → vent. Ø75 25 m, Ø100 90 m", () => {
    expect(largoMaxVentilacion(100, 96, 75).largoMaxM).toBe(25);
    expect(largoMaxVentilacion(100, 96, 100).largoMaxM).toBe(90);
    expect(largoMaxVentilacion(100, 150, 100).largoMaxM).toBe(84); // sube a la fila de 192 UEH
    expect(largoMaxVentilacion(125, 720, 125).largoMaxM).toBe(68);
    expect(largoMaxVentilacion(200, 5400, 200).largoMaxM).toBe(210);
  });

  it("ventilación: filas ilegibles del original devuelven null, no un valor inventado", () => {
    const r = largoMaxVentilacion(175, 1898, 100);
    expect(r.largoMaxM).toBeNull();
    expect(r.dudosa).toBe(true);
    expect(largoMaxVentilacion(100, 9999, 100).largoMaxM).toBeNull();
  });

  it("ramales Art. 97: inodoro > 3 m, otros > 7 m, pileta > 15 m requieren ventilación", () => {
    expect(ramalRequiereVentilacion({ tipo: "INODORO", recorridoM: 3.5 }).requiere).toBe(true);
    expect(ramalRequiereVentilacion({ tipo: "INODORO", recorridoM: 2 }).requiere).toBe(false);
    expect(ramalRequiereVentilacion({ tipo: "INODORO", recorridoM: 2, recibeOtroArtefacto: true }).requiere).toBe(true);
    expect(ramalRequiereVentilacion({ tipo: "INODORO", recorridoM: 2, recibeOtroArtefacto: true, llegaACamara: true }).requiere).toBe(false);
    expect(ramalRequiereVentilacion({ tipo: "OTRO", recorridoM: 8 }).requiere).toBe(true);
    expect(ramalRequiereVentilacion({ tipo: "PILETA", recorridoM: 12 }).requiere).toBe(false);
  });

  it("cámaras: 30 m (Ø100), 50 m (Ø ≥ 150); descompresión de 9 a 14 pisos", () => {
    expect(distanciaMaxCamarasM(110)).toBe(30);
    expect(distanciaMaxCamarasM(150)).toBe(50);
    expect(requiereDescompresion(8)).toBe(false);
    expect(requiereDescompresion(9)).toBe(true);
    expect(requiereDescompresion(14)).toBe(true);
    expect(requiereDescompresion(15)).toBe(false);
  });

  it("auditTramosSewer usa el Anexo 6-B: 800 UEH en Ø110 a 3 % excede (780)", () => {
    const base = { id: "t", nombre: "T", longitudM: 10, diametroMm: 110, cotaTerrenoOrigen: 1, cotaTerrenoDestino: 0 };
    const r = auditTramosSewer([
      { ...base, pendientePercent: 3, uehAcumuladas: 800 },
      { ...base, pendientePercent: 3, uehAcumuladas: 700 },
      { ...base, pendientePercent: 2, uehAcumuladas: 100 },
    ]);
    expect(r[0].isCapacidadOk).toBe(false);
    expect(r[1].isCapacidadOk).toBe(true);
    // 2 %: capacidad ok pero bajo 3 % pide justificación (no invalida)
    expect(r[2].warnings.join(" ")).toMatch(/JUSTIFICAR_PENDIENTE/);
    expect(r[2].isValid).toBe(true);
  });

  it("SewerEngine: pendiente > 15 % es error; no hay factor de clase", () => {
    expect(SewerEngine.getSewerClassFactor("Clase 3: Hospital")).toBe(1);
    const r = SewerEngine.auditTramos([
      { id: "t", nudoOrigen: "a", nudoDestino: "b", longitudM: 5, pendientePercent: 20, diametroMm: 110, uehAcumuladas: 10, cotaTerrenoOrigen: 1, cotaTerrenoDestino: 0 },
    ]);
    expect(r[0].warnings.join(" ")).toMatch(/PENDIENTE_ALTA/);
  });

  it("SewerEngine: diámetros mínimos de descarga del Anexo 5", () => {
    expect(SewerEngine.verifyDiameterCompliance(110, ["wc", "lavamanos"]).isValid).toBe(true);
    expect(SewerEngine.verifyDiameterCompliance(50, ["wc"]).isValid).toBe(false);
    expect(SewerEngine.verifyDiameterCompliance(40, ["lavamanos"]).isValid).toBe(true); // 40 ≥ 38
    expect(SewerEngine.verifyDiameterCompliance(40, ["ducha"]).isValid).toBe(false); // 50 mm
  });

  it("tabla derivada CAPACIDADES_ALCANTARILLADO coincide con el Anexo 6-B", () => {
    const c110 = CAPACIDADES_ALCANTARILLADO.find((c) => c.diametroMm === 110)!;
    expect([c110.pendiente1, c110.pendiente2, c110.pendiente3, c110.pendiente4]).toEqual([450, 630, 780, 900]);
    const c200 = CAPACIDADES_ALCANTARILLADO.find((c) => c.diametroMm === 200)!;
    expect(c200.pendiente2).toBe(3900);
  });
});

describe("RIDAA estanques, elevación y pruebas", () => {
  it("estanques Art. 55: ≥ 4 pisos, 50 % del consumo medio y 5 % arriba; hospital 100 %", () => {
    const e = capacidadMinimaEstanques({ pisos: 6, consumoMedioDiarioM3: 40 });
    expect(e.aplica).toBe(true);
    expect(e.totalMinM3).toBe(20);
    expect(e.superiorMinM3).toBe(2);
    expect(capacidadMinimaEstanques({ pisos: 3, consumoMedioDiarioM3: 40 }).aplica).toBe(false);
    expect(capacidadMinimaEstanques({ pisos: 2, consumoMedioDiarioM3: 40, hospitalario: true }).totalMinM3).toBe(40);
  });

  it("elevación de aguas servidas Art. 96: retención ≤ 12 h y bomba vacía el estanque en 1 h", () => {
    const ok = verificarElevacionServidas({ nBombas: 2, volumenUtilM3: 3, caudalDiarioM3: 10, caudalBombaM3h: 4, diametroImpulsionInteriorMm: 63, recibeInodoros: true, pasoSolidosMm: 50 });
    expect(ok.ok).toBe(true);
    const mal = verificarElevacionServidas({ nBombas: 1, volumenUtilM3: 8, caudalDiarioM3: 10, caudalBombaM3h: 4, diametroImpulsionInteriorMm: 40, recibeInodoros: true, pasoSolidosMm: 30 });
    expect(mal.ok).toBe(false);
    expect(mal.errores.length).toBeGreaterThanOrEqual(4);
  });

  it("elevación de agua potable Art. 84: banda de presión ≤ 12 m.c.a., reserva, sin by-pass", () => {
    const base = { nBombasTotal: 2, nBombasReserva: 1, reservaIgualAlMayor: true, presionPartidaMca: 30, presionDetencionMca: 40, presionMaximaSistemaMca: 40, presionMaxAdmisibleMca: 50, alimentaDesdeEstanqueSinPresion: true };
    expect(verificarSistemaElevacionAP(base).ok).toBe(true);
    expect(verificarSistemaElevacionAP({ ...base, presionDetencionMca: 45 }).errores.join(" ")).toMatch(/12 m\.c\.a\./);
    expect(verificarSistemaElevacionAP({ ...base, tieneByPass: true }).ok).toBe(false);
  });

  it("pruebas: AP 10 kg/cm² por 10 min; alcantarillado 1,60 m por 15 min", () => {
    expect(pruebaPresionAguaPotableOk({ presionKgCm2: 10, minutos: 10, variacionManometro: false }).ok).toBe(true);
    expect(pruebaPresionAguaPotableOk({ presionKgCm2: 8, minutos: 10, variacionManometro: false }).ok).toBe(false);
    expect(pruebaPresionAguaPotableOk({ presionKgCm2: 10, minutos: 5, variacionManometro: false }).ok).toBe(false);
    expect(pruebaHidraulicaAlcantarilladoOk({ cargaSobreBocaMasAltaM: 1.6, minutos: 15, filtracionLMin: 0, filtracionAdmisibleLMin: 0 }).ok).toBe(true);
    expect(pruebaHidraulicaAlcantarilladoOk({ cargaSobreBocaMasAltaM: 1.6, minutos: 15, filtracionLMin: 0.1, filtracionAdmisibleLMin: 0 }).ok).toBe(false);
  });
});

describe("verificador integral RIDAA", () => {
  it("edificio de 10 pisos con datos insuficientes produce no cumple y advertencias", () => {
    const c = verificarProyectoRIDAA({
      clase: 1,
      pisos: 10,
      abastecimiento: "MATRIZ",
      artefactos: [{ id: "wc", cantidad: 20 }, { id: "lavamanos", cantidad: 20 }, { id: "ducha", cantidad: 20 }, { id: "lavaplatos", cantidad: 20 }],
      consumoMaxDiarioM3: 60,
      presionLlavePasoMca: 12,
      estanqueTotalM3: 20,
      medidorProyectadoMm: 25,
      tramosAlcantarillado: [
        { nombre: "Colector", diametroMm: 110, pendientePct: 2, uehAcumuladas: 700 },
        { nombre: "Salida", diametroMm: 100, pendientePct: 1, uehAcumuladas: 700 },
      ],
      camaras: [{ nombre: "CI-1", longitudTramoM: 35, diametroMm: 110 }],
      descargas: [{ nombre: "D-1", diametroMm: 100, uehTotal: 650 }],
    });
    const r = resumenChequeos(c);
    expect(r.noCumple).toBeGreaterThan(3);
    const ids = c.filter((x) => x.estado === "NO_CUMPLE").map((x) => x.id);
    expect(ids).toContain("estanque_total");
    expect(ids).toContain("cap_Colector"); // 700 UEH > 630 a 2 %
    expect(ids).toContain("cam_CI-1");
    expect(ids).toContain("desc_D-1");
    expect(c.find((x) => x.id === "p_llave")!.estado).toBe("ADVERTENCIA");
    expect(c.find((x) => x.id === "descompresion")).toBeDefined();
  });

  it("proyecto de vivienda mínimo cumple", () => {
    const c = verificarProyectoRIDAA({
      clase: 1,
      pisos: 1,
      abastecimiento: "MATRIZ",
      artefactos: [{ id: "wc", cantidad: 1 }, { id: "lavamanos", cantidad: 1 }, { id: "ducha", cantidad: 1 }],
      consumoMaxDiarioM3: 0.6,
      presionLlavePasoMca: 20,
      medidorProyectadoMm: 13,
      tramosAlcantarillado: [{ nombre: "UD", diametroMm: 110, pendientePct: 3, uehAcumuladas: 6, esUnionDomiciliaria: true }],
    });
    expect(resumenChequeos(c).noCumple).toBe(0);
  });
});
