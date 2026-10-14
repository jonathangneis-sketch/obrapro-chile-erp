import { describe, expect, it } from "vitest";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { calcularLookahead } from "@/lib/domain/asistentes/lookahead/lookaheadEngine";
import { LookaheadPdf } from "../LookaheadPdf";

const empresa = { nombre: "Constructora Demo SpA", rut: "76.123.456-7" };

describe("LookaheadPdf", () => {
  it("renderiza un PDF válido con resumen, semanas y atrasadas", async () => {
    const r = calcularLookahead({
      hoy: "2026-10-14",
      semanas: 4,
      actividades: [
        { id: "A", nombre: "Excavación", inicio: "2026-10-12", fin: "2026-10-16", avance: 40, predecesoras: [], partidaId: "P1", responsable: "Jefe de obra" },
        { id: "B", nombre: "Moldaje", inicio: "2026-10-19", fin: "2026-10-23", avance: 0, predecesoras: ["A"], partidaId: "P2", responsable: null },
        { id: "C", nombre: "Sin fechas", inicio: null, fin: null, avance: null, predecesoras: [], partidaId: null, responsable: null },
      ],
    });
    const buf = await renderToBuffer(
      <LookaheadPdf empresa={empresa} obra="Edificio Los Aromos" resultado={r} numero="LKH-1" resumen={{ texto: "Texto", accionesSugeridas: ["Hacer X"], estado: "borrador", generadoConIA: true }} />,
    );
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(5_000);
  }, 60_000);

  it("renderiza con cronograma vacío", async () => {
    const r = calcularLookahead({ hoy: "2026-10-14", actividades: [] });
    const buf = await renderToBuffer(<LookaheadPdf empresa={empresa} obra="Obra" resultado={r} />);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  }, 60_000);
});
