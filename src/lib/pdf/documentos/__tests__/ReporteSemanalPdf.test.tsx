import { describe, expect, it } from "vitest";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import {
  armarCifras,
  resumenPlantilla,
  textoCanonicoCifras,
  type ReporteSemanalDoc,
} from "@/lib/domain/asistentes/reporteSemanal";
import { entradaCompleta } from "@/lib/domain/asistentes/reporteSemanal/__tests__/fixtures";
import { ReporteSemanalPdf } from "../ReporteSemanalPdf";

const empresa = { nombre: "Constructora Demo SpA", rut: "76.123.456-7" };

function docDe(entrada = entradaCompleta(), extra: Partial<ReporteSemanalDoc> = {}): ReporteSemanalDoc {
  const cifras = armarCifras(entrada);
  const r = resumenPlantilla(cifras);
  return {
    clave: cifras.semana.clave,
    proyectoId: "obra-1",
    organizationId: "org-1",
    semana: cifras.semana,
    estado: "borrador",
    origen: "cron",
    version: 1,
    cifras,
    cifrasHash: "a".repeat(64) + textoCanonicoCifras(cifras).length,
    resumen: { ...r, origen: "plantilla", editado: false, iaNoUsada: { motivo: "no_solicitada" } },
    trazabilidad: { modelo: null, versionPrompt: null, creadoPor: "cron", creadoEn: "2026-10-18T22:00:00.000Z", entradasHash: "x" },
    envios: [],
    creadoEn: "2026-10-18T22:00:00.000Z",
    actualizadoEn: "2026-10-18T22:00:00.000Z",
    ...extra,
  };
}

const esPdf = (b: Buffer) => b.subarray(0, 5).toString() === "%PDF-";

describe("ReporteSemanalPdf", () => {
  it("renderiza un PDF válido con curva S, partidas, metrados e incidencias", async () => {
    const buf = await renderToBuffer(<ReporteSemanalPdf empresa={empresa} doc={docDe()} />);
    expect(esPdf(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(8_000);
  }, 60_000);

  it("renderiza con resumen de IA, estado emitido y logo ausente", async () => {
    const d = docDe(entradaCompleta(), {
      estado: "emitido",
      resumen: { texto: "Resumen de prueba suficientemente largo.", puntosAtencion: ["Una cosa"], origen: "ia", editado: true, iaNoUsada: null },
    });
    expect(esPdf(await renderToBuffer(<ReporteSemanalPdf empresa={empresa} doc={d} />))).toBe(true);
  }, 60_000);

  it("renderiza una obra sin Gantt, sin partes ni plan semanal (no inventa curva)", async () => {
    const base = entradaCompleta();
    const e = { ...base, tareas: null, curvaProgramada: [], partes: [], tarjetas: null, partidas: [], incidencias: { rdi: null, ncr: null, sso: null }, realCierreSemanaAnterior: null };
    const d = docDe(e);
    expect(d.cifras.faltantes.sinGantt).toBe(true);
    expect(d.cifras.curva).toEqual([]);
    expect(esPdf(await renderToBuffer(<ReporteSemanalPdf empresa={empresa} doc={d} />))).toBe(true);
  }, 60_000);

  it("renderiza con la alerta de integridad", async () => {
    expect(esPdf(await renderToBuffer(<ReporteSemanalPdf empresa={empresa} doc={docDe()} integridadOk={false} />))).toBe(true);
  }, 60_000);
});
