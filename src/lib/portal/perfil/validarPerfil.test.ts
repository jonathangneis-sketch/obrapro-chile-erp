import { describe, expect, it } from "vitest";
import { validarCambiosPerfil } from "./validarPerfil";

describe("validarCambiosPerfil", () => {
  it("acepta y limpia los campos permitidos", () => {
    const r = validarCambiosPerfil({
      emailPersonal: "  ana@correo.cl ",
      telefonoPersonal: "+56 9 1234 5678",
      direccion: " Los Aromos 123 ",
      comuna: "Maipú",
      ciudad: "Santiago",
      alergiasEnfermedades: "Alergia a la penicilina",
      contactoEmergencia: { nombre: " Rosa ", parentesco: "Madre", telefono: "912345678" },
    });
    expect(r).toEqual({
      ok: true,
      cambios: {
        emailPersonal: "ana@correo.cl",
        direccion: "Los Aromos 123",
        comuna: "Maipú",
        ciudad: "Santiago",
        alergiasEnfermedades: "Alergia a la penicilina",
        telefonoPersonal: "+56 9 1234 5678",
        contactoEmergencia: { nombre: "Rosa", parentesco: "Madre", telefono: "912345678" },
      },
    });
  });

  it("ignora lo que el trabajador no puede cambiar", () => {
    const r = validarCambiosPerfil({ comuna: "Maipú", sueldoBase: 9_999_999, afp: "Otra", organizationId: "otra", cargoId: "GERENTE" });
    expect(r).toEqual({ ok: true, cambios: { comuna: "Maipú" } });
  });

  it("permite vaciar un dato con texto vacío", () => {
    expect(validarCambiosPerfil({ emailPersonal: "", telefonoPersonal: "" })).toEqual({
      ok: true,
      cambios: { emailPersonal: "", telefonoPersonal: "" },
    });
  });

  it("rechaza un cuerpo sin campos válidos", () => {
    for (const malo of [null, undefined, "x", 3, [], {}, { sueldoBase: 1 }]) {
      const r = validarCambiosPerfil(malo);
      expect(r.ok).toBe(false);
    }
  });

  it("rechaza valores que no son texto", () => {
    expect(validarCambiosPerfil({ direccion: 123 }).ok).toBe(false);
    expect(validarCambiosPerfil({ comuna: { x: 1 } }).ok).toBe(false);
    expect(validarCambiosPerfil({ contactoEmergencia: "Rosa" }).ok).toBe(false);
    expect(validarCambiosPerfil({ contactoEmergencia: { nombre: 5 } }).ok).toBe(false);
  });

  it("valida el correo y el teléfono con mensajes en español", () => {
    const correo = validarCambiosPerfil({ emailPersonal: "sin-arroba" });
    expect(correo.ok).toBe(false);
    if (!correo.ok) expect(correo.error).toMatch(/correo/i);

    const tel = validarCambiosPerfil({ telefonoPersonal: "abc" });
    expect(tel.ok).toBe(false);
    if (!tel.ok) expect(tel.error).toMatch(/teléfono/i);

    expect(validarCambiosPerfil({ contactoEmergencia: { nombre: "A", parentesco: "B", telefono: "xx" } }).ok).toBe(false);
  });

  it("limita el largo de los textos", () => {
    expect(validarCambiosPerfil({ alergiasEnfermedades: "a".repeat(501) }).ok).toBe(false);
    expect(validarCambiosPerfil({ alergiasEnfermedades: "a".repeat(500) }).ok).toBe(true);
    expect(validarCambiosPerfil({ direccion: "a".repeat(151) }).ok).toBe(false);
  });
});
