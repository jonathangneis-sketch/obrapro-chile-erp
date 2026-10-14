import { describe, expect, it } from "vitest";
import * as barril from "..";
import { AVISO_IA, ErrorAsistente, ESTADOS_ASISTENTE, transicionValida } from "../tipos";

describe("estados del asistente", () => {
  it("borrador → revisado → emitido, sin saltos y sin volver desde emitido", () => {
    expect(ESTADOS_ASISTENTE).toEqual(["borrador", "revisado", "emitido"]);
    expect(transicionValida("borrador", "revisado")).toBe(true);
    expect(transicionValida("revisado", "emitido")).toBe(true);
    expect(transicionValida("revisado", "borrador")).toBe(true); // editar un revisado lo devuelve a borrador
    expect(transicionValida("borrador", "emitido")).toBe(false); // nada se emite sin revisión humana
    expect(transicionValida("emitido", "borrador")).toBe(false);
    expect(transicionValida("emitido", "revisado")).toBe(false);
    expect(transicionValida("borrador", "borrador")).toBe(false);
  });
  it("el aviso obligatorio dice lo que exige el spec", () => {
    expect(AVISO_IA).toMatch(/Generado con ayuda de IA; verifique cada cita antes de firmar/);
    expect(AVISO_IA).toMatch(/asesoría legal/);
    expect(AVISO_IA).not.toMatch(/gemini|claude|gpt/i);
  });
});

describe("ErrorAsistente", () => {
  it("asigna status por código y marca los reembolsables", () => {
    const casos: Array<[ConstructorParameters<typeof ErrorAsistente>[0], number, boolean]> = [
      ["no_autenticado", 401, false],
      ["sin_permiso", 403, false],
      ["plan_sin_ia", 402, false],
      ["cuota_agotada", 429, false],
      ["entrada_muy_grande", 413, false],
      ["documento_escaneado", 422, false],
      ["ia_timeout", 504, true],
      ["ia_no_disponible", 502, true],
      ["salida_invalida", 502, true],
      ["ia_no_configurada", 503, true],
      ["error_interno", 500, false],
    ];
    for (const [codigo, status, reembolsa] of casos) {
      const e = new ErrorAsistente(codigo, "msg");
      expect([e.status, e.reembolsaCuota, e.name]).toEqual([status, reembolsa, "ErrorAsistente"]);
      expect(e).toBeInstanceOf(Error);
    }
  });
});

describe("index.ts reexporta toda la infraestructura", () => {
  it("expone las funciones que los asistentes importan", () => {
    for (const nombre of [
      "generarJSON", "setClienteParaTests", "esquemaGeminiDesdeZod",
      "verificarCita", "verificarCitas", "normalizarTexto",
      "extraerPaginasPdf", "detectarEscaneado", "fragmentar", "hashContenido", "armarContextoConPaginas",
      "RecuperadorBM25", "seleccionarPaginas",
      "envolverDocumento", "SISTEMA_BASE", "construirSistema",
      "consumirCuotaIA", "devolverCuotaIA", "leerEstadoCuota",
      "crearRutaAsistente", "ErrorAsistente", "AVISO_IA",
    ]) {
      expect(barril, nombre).toHaveProperty(nombre);
    }
  });
});
