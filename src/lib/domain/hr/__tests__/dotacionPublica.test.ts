import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => ({}), adminAuth: () => ({}) }));
import {
  ROLES_DOTACION,
  ROLES_FICHA_COMPLETA,
  esRolDeNomina,
  proyectarDotacion,
} from "../dotacionPublica";
import { ROLES_NOMINA } from "@/lib/auth/apiSession";

const FICHA = {
  organizationId: "org1",
  rut: "12345678-5",
  nombres: "Ana",
  apellidos: "Pérez",
  cargoId: "carpintero",
  proyectoId: "obra1",
  estado: "activo",
  sueldoBase: 900000,
  afp: "Modelo",
  prevision: "fonasa",
  mutual: "achs",
  datosBancarios: { banco: "Estado", numeroCuenta: "98765432" },
  direccion: "Calle 1",
  fechaNacimiento: "1990-01-01",
  telefono: "+56911111111",
  email: "ana@correo.cl",
};

describe("proyectarDotacion (lista blanca)", () => {
  it("entrega solo id, RUT, nombre, cargo, obra y estado", () => {
    expect(proyectarDotacion("12345678-5", FICHA)).toEqual({
      id: "12345678-5",
      proyectoId: "obra1",
      rut: "12345678-5",
      nombres: "Ana",
      apellidos: "Pérez",
      cargoId: "carpintero",
      estado: "activo",
    });
  });

  it("jamás deja pasar sueldo, banco, AFP, previsión, dirección ni contacto", () => {
    const json = JSON.stringify(proyectarDotacion("x", FICHA));
    for (const prohibido of ["sueldo", "900000", "afp", "Modelo", "banco", "98765432", "direccion", "Calle", "nacimiento", "telefono", "ana@correo", "mutual", "organizationId"]) {
      expect(json.toLowerCase()).not.toContain(prohibido.toLowerCase());
    }
  });

  it("un campo nuevo en la ficha no sale al navegador sin agregarlo a propósito", () => {
    const salida = proyectarDotacion("x", { ...FICHA, campoNuevoSensible: "secreto" });
    expect(Object.keys(salida)).not.toContain("campoNuevoSensible");
  });

  it("tolera datos incompletos o de tipo incorrecto", () => {
    expect(proyectarDotacion("x", { nombres: 5, estado: null })).toEqual({
      id: "x",
      nombres: "",
      apellidos: "",
      estado: "",
    });
  });
});

describe("roles", () => {
  it("el espejo de ficha completa coincide con ROLES_NOMINA del servidor", () => {
    expect([...ROLES_FICHA_COMPLETA].sort()).toEqual([...ROLES_NOMINA].sort());
  });

  it("la dotación suma gerente de proyecto y jefe de terreno, nada más", () => {
    expect(ROLES_DOTACION).toEqual([...ROLES_FICHA_COMPLETA, "GERENTE_PROYECTO", "JEFE_TERRENO"]);
    expect(ROLES_DOTACION).not.toContain("BODEGUERO");
  });

  it("solo nómina cuenta como ficha completa", () => {
    expect(esRolDeNomina("RRHH")).toBe(true);
    expect(esRolDeNomina("JEFE_TERRENO")).toBe(false);
    expect(esRolDeNomina("GERENTE_PROYECTO")).toBe(false);
    expect(esRolDeNomina("")).toBe(false);
  });
});
