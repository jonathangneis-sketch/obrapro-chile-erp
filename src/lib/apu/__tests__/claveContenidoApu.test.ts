import { describe, it, expect } from "vitest";
import { claveContenidoApu } from "../claveContenidoApu";
import type { APU } from "@/types/apu";

const base = {
  id: "a1",
  codigo: "APU-1",
  descripcion: "Hormigón H20",
  unidad: "m3",
  costoDirecto: 1000,
  actualizadoEn: "2026-12-20T10:00:00.000Z",
  detalles: [{ id: "d1", cantidad: 2 }],
} as unknown as APU;

describe("claveContenidoApu", () => {
  it("no cambia cuando solo cambian el costo y la fecha que devuelve el servidor", () => {
    const conRespuestaDelServidor = {
      ...base,
      costoDirecto: 1234.56,
      actualizadoEn: "2026-12-20T10:00:05.000Z",
    } as APU;
    expect(claveContenidoApu(conRespuestaDelServidor)).toBe(claveContenidoApu(base));
  });

  it("cambia cuando la persona edita una línea del APU", () => {
    const editado = { ...base, detalles: [{ id: "d1", cantidad: 3 }] } as unknown as APU;
    expect(claveContenidoApu(editado)).not.toBe(claveContenidoApu(base));
  });

  it("cambia cuando se edita la descripción", () => {
    expect(claveContenidoApu({ ...base, descripcion: "Otro" })).not.toBe(claveContenidoApu(base));
  });
});
