/**
 * Paso «Circuitos» — marcado y regresiones de presentación.
 *
 * Fija tres cosas que se rompieron en la tabla histórica:
 *  1. El estado vacío se ve y ofrece las dos formas de empezar.
 *  2. El aviso de motor obsoleto no aparece si no hay circuitos.
 *  3. Un circuito se muestra como ficha, con sus datos y su resultado.
 */
import { describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PasoCircuitosElectrico from "@/components/engineering/electrico/flujo/PasoCircuitosElectrico";
import {
  CircuitType,
  ComplianceStatus,
  createEmptyRow,
  normalizarFase,
  type CircuitCalculated,
  type CircuitRow,
  type useElectricalState,
} from "@/hooks/useElectricalState";

vi.mock("@/components/engineering/AvisoMotorObsoleto", () => ({
  default: () => "AVISO_MOTOR",
}));

type Electrico = ReturnType<typeof useElectricalState>;

function estadoElectrico({
  rows = [],
  calculados = [],
}: {
  rows?: CircuitRow[];
  calculados?: CircuitCalculated[];
}): Electrico {
  const vacio = rows.length === 0;
  return {
    rows,
    projectInfo: {
      nombre: "Proyecto de prueba",
      propietario: "",
      profesional: "",
      ubicacion: "",
    },
    calculatedCircuits: calculados,
    summary: {
      totalInstalledW: vacio ? 0 : 1000,
      maxDemandW: vacio ? 0 : 1000,
      totalCurrentA: vacio ? 0 : 5.2,
      activeAlerts: 0,
      criticalAlerts: 0,
      overallStatus: ComplianceStatus.OK,
      systemVoltage: 220,
      systemType: "Monofásico",
    },
    rawAudit: {} as Electrico["rawAudit"],
    metadata: null,
    handleAddRow: vi.fn(),
    handleUpdateRow: vi.fn(),
    handleRemoveRow: vi.fn(),
    proteccionGeneral: undefined,
    handleUpdateProteccionGeneral: vi.fn(),
    tableroDeclarado: undefined,
    handleUpdateTableroDeclarado: vi.fn(),
    saveProjectInfo: vi.fn(),
    persistRows: vi.fn(),
    computeCircuitVoltageDrop: vi.fn(),
  };
}

const fila: CircuitRow = {
  ...createEmptyRow(CircuitType.Iluminacion),
  id: "circuit_prueba",
  ubicacion: "Living",
  powerW: "1000",
  lengthM: "15",
};

const calculado: CircuitCalculated = {
  id: fila.id,
  type: fila.type,
  quantity: 1,
  powerW: 1000,
  lengthM: 15,
  totalPowerW: 1000,
  currentA: 5.2,
  spec: {
    sectionMm2: 1.5,
    breakerLabel: "1x10A, C, 6kA",
    breakerAmperes: 10,
    conductorTipo: "Cu",
    canalizacionId: "pvc_20",
    diferencialLabel: "2x25A, 30mA",
  },
  voltageDrop: {
    deltaV: 0,
    dropPct: 1.8,
    maxAllowedPct: 5,
    exceeds: false,
  },
  validation: { status: ComplianceStatus.OK, alerts: [] },
};

function render(
  electrico: Electrico,
  props: Partial<ComponentProps<typeof PasoCircuitosElectrico>> = {},
) {
  return renderToStaticMarkup(
    <PasoCircuitosElectrico
      projectId="proyecto-prueba"
      electrico={electrico}
      {...props}
    />,
  );
}

describe("PasoCircuitosElectrico — estado vacío", () => {
  const html = render(estadoElectrico({}), {
    nombrePlantilla: "Vivienda unifamiliar nueva",
    cantidadPlantilla: 3,
    onCargarPlantilla: () => {},
  });

  it("explica que no hay circuitos y ofrece las dos formas de empezar", () => {
    expect(html).toContain("Sin circuitos todavía");
    expect(html).toContain("Cargar plantilla (3)");
    expect(html).toContain("Circuito en blanco");
    expect(html).toContain("Vivienda unifamiliar nueva");
  });

  it("no muestra el aviso de motor obsoleto sin circuitos", () => {
    expect(html).not.toContain("AVISO_MOTOR");
  });

  it("no declara «Conforme» un cuadro sin circuitos", () => {
    expect(html).toContain("Sin circuitos");
    expect(html).not.toMatch(/>Conforme</);
  });

  it("no muestra indicadores en cero con el cuadro vacío", () => {
    expect(html).not.toContain("Potencia instalada");
    expect(html).not.toContain("Demanda máxima");
    expect(html).not.toContain(">00<");
  });
});

describe("PasoCircuitosElectrico — ficha del circuito", () => {
  const html = render(
    estadoElectrico({ rows: [fila], calculados: [calculado] }),
    {
      nombrePlantilla: "Vivienda unifamiliar nueva",
      cantidadPlantilla: 3,
      onCargarPlantilla: () => {},
    },
  );

  it("identifica el circuito y sus datos de entrada", () => {
    expect(html).toContain("Circuito 01: Living");
    expect(html).toContain("Datos de entrada");
    expect(html).toContain("Potencia unitaria");
    expect(html).toContain("Centros de luz");
    expect(html).toContain("Living");
  });

  it("muestra el resultado del motor con etiquetas legibles", () => {
    expect(html).toContain("Resultado del cálculo");
    expect(html).toContain("1x10A, C, 6kA");
    expect(html).toContain("PVC 20mm");
    expect(html).toContain("1,8");
    expect(html).toContain("Conforme");
  });

  it("sí muestra el aviso de motor cuando hay circuitos guardados", () => {
    expect(html).toContain("AVISO_MOTOR");
  });

  it("no repite la tabla histórica ni el estado vacío", () => {
    expect(html).not.toContain("Sin circuitos todavía");
    expect(html).not.toContain("<table");
  });
});

describe("modelo de circuitos", () => {
  it("crea circuitos con cantidad 1 para que el motor los calcule", () => {
    expect(createEmptyRow().quantity).toBe("1");
  });

  it("normaliza la fase que entrega un select de texto", () => {
    expect(normalizarFase("1")).toBe(1);
    expect(normalizarFase("3")).toBe(3);
    expect(normalizarFase(3)).toBe(3);
    expect(normalizarFase("sin dato")).toBe(1);
  });
});
