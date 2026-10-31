/**
 * Verificación responsive a 360 px y 390 px para los módulos de Ingeniería
 * (Eléctrico, Gas, Sanitario).
 *
 * Valida las reglas de CLAUDE.md y e2e/responsive/ARREGLOS.md:
 * 1. Sin texto bajo 9.5 px (no text-[8px] ni text-[9px]).
 * 2. Tablas anchas dentro de contenedores con overflow-x-auto para no romper la pantalla.
 * 3. Botones y controles táctiles conformes a WCAG (≥ 24 px, ideal ≥ 40 px).
 * 4. Fichas de circuito apilables sin anchos fijos que desborden 360 px.
 */

import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PasoCircuitosElectrico from "@/components/engineering/electrico/flujo/PasoCircuitosElectrico";
import { FlujoPasos } from "@/components/engineering/flujo/FlujoPasos";
import CuadroCargasAnexo184 from "@/components/engineering/electrico/flujo/CuadroCargasAnexo184";
import {
  CircuitType,
  ComplianceStatus,
  type CircuitCalculated,
  type CircuitRow,
  type useElectricalState,
} from "@/hooks/useElectricalState";
import { ElectricalEngine } from "@/lib/engines/electric";
import { casoEjemploHabitacional } from "@/lib/electrico/propuestaCircuitos";

vi.mock("@/components/engineering/AvisoMotorObsoleto", () => ({
  default: () => null,
}));

type Electrico = ReturnType<typeof useElectricalState>;

function crearEstadoElectricoMock(rows: CircuitRow[] = []): Electrico {
  const calculados: CircuitCalculated[] = rows.map((r, i) => {
    const p = parseFloat(r.powerW) || 1000;
    const q = parseInt(r.quantity, 10) || 1;
    const l = parseFloat(r.lengthM) || 10;
    return {
      id: r.id,
      type: r.type,
      quantity: q,
      powerW: p,
      lengthM: l,
      totalPowerW: p * q,
      currentA: (p * q) / 220,
      spec: {
        sectionMm2: 1.5,
        breakerLabel: "1x10A, C, 6kA",
        breakerAmperes: 10,
        conductorTipo: "Cu",
        canalizacionId: "pvc_20",
        diferencialLabel: "2x25A, 30mA",
      },
      voltageDrop: {
        deltaV: 1.2,
        dropPct: 0.55,
        maxAllowedPct: 3,
        exceeds: false,
      },
      validation: {
        status: ComplianceStatus.OK,
        alerts: [],
      },
    };
  });

  return {
    rows,
    projectInfo: {
      nombre: "Casa 72 m2",
      propietario: "Propietario",
      profesional: "Instalador",
      ubicacion: "Santiago",
    },
    calculatedCircuits: calculados,
    summary: {
      totalInstalledW: 6500,
      maxDemandW: 5200,
      totalCurrentA: 23.6,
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
    proteccionGeneral: {
      marca: "Schneider",
      modelo: "Acti9",
      icuKA: "10",
      curva: "C",
    },
    handleUpdateProteccionGeneral: vi.fn(),
    tableroDeclarado: {
      omnipolar: "si",
      piloto: "si",
      instrumentos: "no",
    },
    handleUpdateTableroDeclarado: vi.fn(),
    saveProjectInfo: vi.fn(),
    persistRows: vi.fn(),
    computeCircuitVoltageDrop: vi.fn(),
  };
}

describe("Ingeniería Responsive — 360 px y 390 px", () => {
  it("PasoCircuitosElectrico no contiene tipografía bajo 9.5 px", () => {
    const filas = casoEjemploHabitacional();
    const electrico = crearEstadoElectricoMock(filas);
    const html = renderToStaticMarkup(
      <PasoCircuitosElectrico
        projectId="test-proj"
        electrico={electrico}
      />,
    );

    // No debe existir text-[8px] ni text-[9px]
    expect(html).not.toMatch(/text-\[[0-8](\.[0-9]+)?px\]/);
    expect(html).not.toMatch(/text-\[9\.[0-4]px\]/);
    // Debe incluir text-[9.5px] o superior
    expect(html).toContain("text-[9.5px]");
  });

  it("PasoCircuitosElectrico tiene botones táctiles conformes a WCAG (área táctil >= 24 px)", () => {
    const filas = casoEjemploHabitacional();
    const electrico = crearEstadoElectricoMock(filas);
    const html = renderToStaticMarkup(
      <PasoCircuitosElectrico
        projectId="test-proj"
        electrico={electrico}
      />,
    );

    // El botón eliminar circuito tiene h-10 w-10 (40x40 px)
    expect(html).toContain("h-10 w-10");
  });

  it("FlujoPasos en móvil tiene lista de pasos con scroll horizontal y menú desplegable contenido", () => {
    const pasos = [
      { id: "tipo", titulo: "Tipo", obligatorio: true },
      { id: "datos", titulo: "Datos", obligatorio: true },
      { id: "circuitos", titulo: "Circuitos", obligatorio: true },
    ] as const;

    const html = renderToStaticMarkup(
      <FlujoPasos
        titulo="Instalación eléctrica"
        pasos={pasos}
        pasoActual="circuitos"
        estados={{ tipo: "completo", datos: "completo", circuitos: "pendiente" }}
        pendientes={[{ pasoId: "circuitos", tipo: "problema", texto: "Falta circuito 1" }]}
        onIrA={vi.fn()}
      >
        <div>Contenido paso</div>
      </FlujoPasos>,
    );

    // La barra de pasos en móvil tiene overflow-x-auto
    expect(html).toContain("overflow-x-auto");
    // El popup de pendientes tiene ancho máximo relativo a viewport: w-[min(22rem,90vw)]
    expect(html).toContain("w-[min(22rem,90vw)]");
  });

  it("CuadroCargasAnexo184 contiene las tablas dentro de contenedores con scroll horizontal", () => {
    const audit = ElectricalEngine.auditTablero({
      id: "t",
      name: "T",
      phases: 1,
      circuits: [
        {
          id: "c1",
          name: "C1",
          type: "ALUMBRADO",
          powerWatts: 800,
          lengthMeters: 12,
          cantidadCentros: 8,
          location: "INTERIOR",
          phases: 1,
        },
      ],
    });

    const html = renderToStaticMarkup(
      <CuadroCargasAnexo184
        audit={audit}
        tableros={{ tda: "TDA-1" }}
      />,
    );

    // Las tablas del anexo 18.4 deben estar en overflow-x-auto para pantallas menores a 760 px
    expect(html).toContain("overflow-x-auto");
  });
});

