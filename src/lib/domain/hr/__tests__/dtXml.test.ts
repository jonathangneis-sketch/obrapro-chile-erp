import { describe, it, expect } from "vitest";
import { escapeXml, tipoContratoDT, xmlContratoOFiniquito, xmlLibroAsistencia } from "../dtXml";

const empresa = { rut: "76.123.456-7", razonSocial: "Pérez & Hijos <Ltda.>" };

describe("escapeXml", () => {
  it("escapa los caracteres reservados", () => {
    expect(escapeXml(`a & b < c > "d" 'e'`)).toBe("a &amp; b &lt; c &gt; &quot;d&quot; &apos;e&apos;");
  });
  it("quita caracteres de control inválidos y tolera null", () => {
    expect(escapeXml("a\u0000b\u0008c")).toBe("abc");
    expect(escapeXml(null)).toBe("");
    expect(escapeXml(undefined)).toBe("");
  });
});

describe("xmlContratoOFiniquito", () => {
  it("la razón social con & no rompe el XML", () => {
    const xml = xmlContratoOFiniquito({
      tipo: "contrato",
      fechaGeneracion: "2026-09-30",
      empresa,
      trabajador: { rut: "11.111.111-1", nombre: "Ana", cargo: "Maestro" },
      contrato: { tipoContrato: "por_faena", fechaInicio: "2026-01-05", sueldoBase: 650000.4 },
    });
    expect(xml).toContain("<RazonSocial>Pérez &amp; Hijos &lt;Ltda.&gt;</RazonSocial>");
    expect(xml).toContain("<TipoContrato>obra_faena</TipoContrato>");
    expect(xml).toContain("<SueldoBase>650000</SueldoBase>");
    expect(xml).not.toContain("<Finiquito>");
  });

  it("no inventa jornada ni horas semanales cuando el contrato no las declara", () => {
    const xml = xmlContratoOFiniquito({
      tipo: "contrato",
      fechaGeneracion: "2026-09-30",
      empresa,
      trabajador: { rut: "1-9", nombre: "X" },
      contrato: { tipoContrato: "indefinido", fechaInicio: "2026-01-05" },
    });
    expect(xml).not.toContain("<Jornada>");
    expect(xml).not.toContain("<HorasSemanales>");
  });

  it("incluye jornada y horas cuando existen, y el bloque de finiquito", () => {
    const xml = xmlContratoOFiniquito({
      tipo: "finiquito",
      fechaGeneracion: "2026-09-30",
      empresa,
      trabajador: { rut: "1-9", nombre: "X" },
      contrato: {
        tipoContrato: "indefinido",
        fechaInicio: "2024-01-05",
        fechaTermino: "2026-09-01",
        jornada: "parcial",
        horasSemanales: 30,
      },
      finiquito: { causal: "161", total: 1500000, indemnizacion: 1000000, aviso: 400000 },
    });
    expect(xml).toContain("<Jornada>parcial</Jornada>");
    expect(xml).toContain("<HorasSemanales>30</HorasSemanales>");
    expect(xml).toContain("<FechaTermino>2026-09-01</FechaTermino>");
    expect(xml).toContain("<MontoFiniquito>1500000</MontoFiniquito>");
    expect(xml).toContain("<MontoIndemnizacion>1000000</MontoIndemnizacion>");
    expect(xml).toContain("<MontoAvisoPrevio>400000</MontoAvisoPrevio>");
  });

  it("tipoContratoDT traduce por_faena", () => {
    expect(tipoContratoDT("por_faena")).toBe("obra_faena");
    expect(tipoContratoDT("plazo_fijo")).toBe("plazo_fijo");
    expect(tipoContratoDT(undefined)).toBe("");
  });
});

describe("xmlLibroAsistencia", () => {
  it("lista las jornadas reales del mes en vez de solo una cabecera", () => {
    const xml = xmlLibroAsistencia({
      fechaGeneracion: "2026-09-30",
      empresa,
      mes: "2026-09",
      hashContenido: "abc123",
      filas: [
        {
          trabajadorId: "11111111-1",
          trabajadorRut: "12.345.678-5",
          trabajadorNombre: "Ana O'Brien",
          fecha: "2026-09-01",
          entrada: "08:00",
          salida: "18:00",
          inicioColacion: "13:00",
          finColacion: "14:00",
          horasOrdinarias: 8.4,
          horasExtra: 0.6,
          horasExtraAprobadas: 0.5,
          estadoJornada: "completa",
          anomalias: ["fuera_geocerca"],
        },
      ],
    });
    expect(xml).toContain("<CantidadJornadas>1</CantidadJornadas>");
    expect(xml).toContain("<HashContenido>abc123</HashContenido>");
    expect(xml).toContain('<Jornada fecha="2026-09-01" estado="completa">');
    expect(xml).toContain("<Nombre>Ana O&apos;Brien</Nombre>");
    expect(xml).toContain("<HorasExtraAprobadas>0.5</HorasExtraAprobadas>");
    expect(xml).toContain("<Anomalias>fuera_geocerca</Anomalias>");
    expect(xml).not.toContain("se adjunta desde la DB");
  });

  it("un mes sin marcajes declara 0 jornadas", () => {
    const xml = xmlLibroAsistencia({ fechaGeneracion: "2026-09-30", empresa, mes: "2026-09", hashContenido: "h", filas: [] });
    expect(xml).toContain("<CantidadJornadas>0</CantidadJornadas>");
  });
});
