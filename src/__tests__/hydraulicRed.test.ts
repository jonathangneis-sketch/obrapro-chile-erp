import { describe, it, expect } from "vitest";
import { HydraulicEngine, diametroNominalAMm, type TramoAP } from "@/lib/engines/hydraulic";

/**
 * Red interior de agua potable en cadena (HydraulicEngine.auditNetwork).
 * Cálculo manual de referencia: QMP por artefactos (1 → QI, 2 → suma),
 * V = 21,221·Q/D² (Q en L/min, D en mm) y Hazen-Williams
 * hf = 10,67·L·Q^1,85 / (C^1,85·D^4,87) con C = 140 para cobre.
 */

const hazenWilliams = (qLmin: number, lM: number, c: number, dMm: number) =>
  (10.67 * lM * Math.pow(qLmin / 60000, 1.85)) /
  (Math.pow(c, 1.85) * Math.pow(dMm / 1000, 4.87));

const tramo = (p: Partial<TramoAP> & Pick<TramoAP, "id" | "nodoOrigen" | "nodoDestino">): TramoAP => ({
  nombre: p.id,
  longitudM: 5,
  cotaOrigen: 0,
  cotaDestino: 0,
  material: "Cobre",
  diametroNominal: '1/2"',
  artefactoId: "lavamanos",
  cantidadArtefactos: 1,
  ...p,
});

// MAP → N1 (inodoro) → N2 (lavamanos); cobre 1/2" (Di 13,84 mm), sin desnivel.
const red: TramoAP[] = [
  tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", artefactoId: "wc" }),
  tramo({ id: "T2", nodoOrigen: "N1", nodoDestino: "N2", artefactoId: "lavamanos" }),
];

describe("HydraulicEngine.auditNetwork — red en cadena", () => {
  it("red vacía devuelve lista vacía", () => {
    expect(HydraulicEngine.auditNetwork([])).toEqual([]);
  });

  it("QMP acumula artefactos aguas abajo (1 → QI, 2 → suma)", () => {
    const [t1, t2] = HydraulicEngine.auditNetwork(red, 20);
    expect(t2.qmp).toBe(8); // solo lavamanos
    expect(t1.qmp).toBe(18); // inodoro 10 + lavamanos 8
    expect(t1.uehAcumuladas).toBe(4); // 3 + 1
    expect(t2.uehAcumuladas).toBe(1);
  });

  it("velocidad y pérdida de carga coinciden con el cálculo manual", () => {
    const [t1] = HydraulicEngine.auditNetwork(red, 20);
    expect(t1.diametroInteriorMm).toBeCloseTo(13.84, 2);
    expect(t1.velocidad).toBeCloseTo((21.221 * 18) / 13.84 ** 2, 6);
    expect(t1.perdidaCarga).toBeCloseTo(hazenWilliams(18, 5, 140, 13.84), 6);
  });

  it("propaga presiones: P_dest = P_orig + (cota_o − cota_d) − hf", () => {
    const [t1, t2] = HydraulicEngine.auditNetwork(red, 20);
    expect(t1.presionOrigen).toBe(20);
    expect(t1.presionDestino).toBeCloseTo(20 - t1.perdidaCarga, 9);
    expect(t2.presionOrigen).toBeCloseTo(t1.presionDestino, 9);
    expect(t2.presionDestino).toBeCloseTo(t2.presionOrigen - t2.perdidaCarga, 9);
  });

  it("el desnivel suma o resta presión según la cota", () => {
    const subida = [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", cotaDestino: 3 })];
    const bajada = [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", cotaDestino: -3 })];
    const [s] = HydraulicEngine.auditNetwork(subida, 20);
    const [b] = HydraulicEngine.auditNetwork(bajada, 20);
    expect(b.presionDestino - s.presionDestino).toBeCloseTo(6, 9);
  });

  it("marca la ruta crítica hasta el nodo de menor presión", () => {
    const ramal: TramoAP[] = [
      tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", artefactoId: "wc" }),
      tramo({ id: "T2", nodoOrigen: "N1", nodoDestino: "N2", cotaDestino: 4 }),
      tramo({ id: "T3", nodoOrigen: "N1", nodoDestino: "N3" }),
    ];
    const res = HydraulicEngine.auditNetwork(ramal, 20);
    const porId = Object.fromEntries(res.map((r) => [r.tramo.id, r]));
    expect(porId.T2.isCriticalRoute).toBe(true);
    expect(porId.T1.isCriticalRoute).toBe(true);
    expect(porId.T3.isCriticalRoute).toBe(false);
  });

  it("presión de llegada bajo 7 mca queda como infracción", () => {
    const [t] = HydraulicEngine.auditNetwork(
      [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1" })],
      7.01,
    );
    expect(t.presionDestino).toBeLessThan(7);
    expect(t.isValid).toBe(false);
    expect(t.warnings.join(" ")).toMatch(/PRESION_INSUFICIENTE/);
  });

  it("presión de llegada sobre 50 mca queda como excesiva", () => {
    const [t] = HydraulicEngine.auditNetwork(
      [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1" })],
      60,
    );
    expect(t.warnings.join(" ")).toMatch(/PRESION_EXCESIVA/);
  });

  it("velocidad sobre 2,0 m/s en red interior es infracción", () => {
    const muchos = [
      tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", artefactoId: "tina", cantidadArtefactos: 6 }),
    ];
    const [t] = HydraulicEngine.auditNetwork(muchos, 30);
    expect(t.velocidad).toBeGreaterThan(2);
    expect(t.warnings.join(" ")).toMatch(/Velocidad/);
    expect(t.isValid).toBe(false);
  });

  it("tubería fuera del catálogo queda 'verificar', nunca como cumplimiento", () => {
    const [t] = HydraulicEngine.auditNetwork(
      [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", diametroNominal: "7/8 inexistente" })],
      20,
    );
    expect(t.isValid).toBe(false);
    expect(t.warnings[0]).toMatch(/^VERIFICAR/);
  });

  it("piezas especiales alargan la longitud de cálculo y aumentan la pérdida", () => {
    const sin = HydraulicEngine.auditNetwork(
      [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1" })],
      20,
    )[0];
    const con = HydraulicEngine.auditNetwork(
      [tramo({ id: "T1", nodoOrigen: "MAP", nodoDestino: "N1", fittings: { codo_90: 4 } })],
      20,
    )[0];
    expect(con.longitudTotalM).toBeGreaterThanOrEqual(sin.longitudTotalM);
    expect(con.perdidaCarga).toBeGreaterThanOrEqual(sin.perdidaCarga);
  });
});

describe("diametroNominalAMm — serie de las tablas de longitud equivalente", () => {
  it.each([
    ['1/2"', 13],
    ['3/4"', 19],
    ['1"', 25],
    ['1 1/4"', 32],
    ['1 1/2"', 38],
    ['2"', 50],
    ['25 mm (3/4")', 19],
    ["32 mm", 32],
    ["20 mm", 20],
  ])("%s → %i mm", (nominal, mm) => {
    expect(diametroNominalAMm(nominal, 99)).toBe(mm);
  });

  it("texto sin diámetro reconocible usa el respaldo", () => {
    expect(diametroNominalAMm("sin dato", 14)).toBe(14);
  });

  it('un codo en 2" pesa más que en 1/2" (antes ambos se calculaban como 13 mm)', () => {
    const base = { nodoOrigen: "MAP", nodoDestino: "N1", fittings: { codo_90: 2 } };
    const chico = HydraulicEngine.auditNetwork([tramo({ id: "A", ...base, diametroNominal: '1/2"' })], 20)[0];
    const grande = HydraulicEngine.auditNetwork([tramo({ id: "B", ...base, diametroNominal: '2"' })], 20)[0];
    expect(grande.longitudEquivalenteM).toBeGreaterThan(chico.longitudEquivalenteM);
  });
});
