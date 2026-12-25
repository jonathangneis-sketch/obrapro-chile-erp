import { describe, expect, it } from "vitest";
import {
  buscarClienteCoincidente,
  idProyectoDesdeOrigen,
  normalizarNombreCliente,
  propuestaAceptada,
  rutParaGuardar,
} from "../origenProyecto";

describe("idProyectoDesdeOrigen", () => {
  it("es siempre el mismo para el mismo origen", () => {
    expect(idProyectoDesdeOrigen("org-1", "licitacion", "L1")).toBe(idProyectoDesdeOrigen("org-1", "licitacion", "L1"));
  });
  it("cambia con la organización, el tipo o el id", () => {
    const base = idProyectoDesdeOrigen("org-1", "licitacion", "L1");
    expect(idProyectoDesdeOrigen("org-2", "licitacion", "L1")).not.toBe(base);
    expect(idProyectoDesdeOrigen("org-1", "propuesta", "L1")).not.toBe(base);
    expect(idProyectoDesdeOrigen("org-1", "licitacion", "L2")).not.toBe(base);
  });
  it("no trae barras (es un id de documento válido)", () => {
    expect(idProyectoDesdeOrigen("org/1", "licitacion", "a/b")).toMatch(/^po_[0-9a-f]{24}$/);
  });
});

describe("buscarClienteCoincidente", () => {
  const clientes = [
    { id: "a", razonSocial: "Constructora Demo SpA", rut: "76.123.456-0", archivado: false },
    { id: "b", razonSocial: "Municipalidad de Ñuñoa Demo", rut: "", archivado: false },
    { id: "c", razonSocial: "Archivada Demo", rut: "12345678-5", archivado: true },
  ];
  it("calza por RUT aunque venga con otro formato", () => {
    expect(buscarClienteCoincidente(clientes, { rut: "76123456-0" })?.id).toBe("a");
  });
  it("el RUT manda sobre el nombre", () => {
    expect(buscarClienteCoincidente(clientes, { rut: "76123456-0", nombre: "Municipalidad de Ñuñoa Demo" })?.id).toBe("a");
  });
  it("calza por nombre sin tildes ni mayúsculas cuando no hay RUT", () => {
    expect(buscarClienteCoincidente(clientes, { nombre: "  municipalidad DE nunoa demo " })?.id).toBe("b");
  });
  it("no reutiliza clientes archivados", () => {
    expect(buscarClienteCoincidente(clientes, { rut: "12345678-5" })).toBeUndefined();
    expect(buscarClienteCoincidente(clientes, { nombre: "Archivada Demo" })).toBeUndefined();
  });
  it("sin datos no devuelve nada", () => {
    expect(buscarClienteCoincidente(clientes, {})).toBeUndefined();
  });
  it("un RUT inválido se ignora y se prueba el nombre", () => {
    expect(buscarClienteCoincidente(clientes, { rut: "11111111-1", nombre: "Constructora Demo SpA" })?.id).toBe("a");
  });
});

describe("helpers", () => {
  it("normalizarNombreCliente", () => {
    expect(normalizarNombreCliente("  Ñandú,  S.A. ")).toBe("nandu s a");
  });
  it("rutParaGuardar devuelve vacío si es inválido o falta", () => {
    expect(rutParaGuardar("12.345.678-5")).toBe("12345678-5");
    expect(rutParaGuardar("12.345.678-9")).toBe("");
    expect(rutParaGuardar(undefined)).toBe("");
  });
  it("propuestaAceptada reconoce ambos vocabularios", () => {
    expect(propuestaAceptada("APROBADA")).toBe(true);
    expect(propuestaAceptada("Aceptada")).toBe(true);
    expect(propuestaAceptada("ENVIADA")).toBe(false);
  });
});
