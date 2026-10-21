/**
 * Destinatario de los avisos al trabajador (liquidaciones, contratos,
 * finiquitos, vacaciones).
 *
 * Fija la propiedad que causó el defecto de la Parte D: el correo SINTÉTICO del
 * portal por RUT (`123456785@portal.obrapro.cl`) NO es un buzón real y jamás
 * debe quedar como destinatario. Antes iba primero, así que la liquidación de un
 * trabajador habilitado por RUT se enviaba al vacío y Resend la aceptaba igual:
 * `notificadaEn` quedaba marcado y nadie reintentaba.
 */
import { describe, expect, it } from "vitest";
import {
  correoDeTrabajador,
  esCorreoSinteticoPortal,
} from "@/lib/services/email/destinatarioTrabajador";

describe("correoDeTrabajador", () => {
  it("prefiere el correo personal sobre los demás", () => {
    expect(
      correoDeTrabajador({
        portalEmail: "real@empresa.cl",
        emailPersonal: "ana@personal.cl",
        emailEmpresa: "ana@empresa.cl",
      }),
    ).toBe("ana@personal.cl");
  });

  it("usa el correo de empresa si no hay personal", () => {
    expect(
      correoDeTrabajador({
        emailEmpresa: "ana@empresa.cl",
      }),
    ).toBe("ana@empresa.cl");
  });

  it("NUNCA devuelve el correo sintético del portal por RUT", () => {
    // El defecto: esta ficha tenía el sintético primero y la liquidación se
    // enviaba a una dirección que no existe.
    expect(
      correoDeTrabajador({
        portalEmail: "123456785@portal.obrapro.cl",
        emailPersonal: "ana@personal.cl",
      }),
    ).toBe("ana@personal.cl");
  });

  it("devuelve null si lo ÚNICO que hay es el correo sintético", () => {
    // Mejor no prometer un aviso que enviarlo al vacío: el llamador marcará el
    // envío como no realizado en vez de mentir con `notificadaEn`.
    expect(
      correoDeTrabajador({ portalEmail: "123456785@portal.obrapro.cl" }),
    ).toBeNull();
  });

  it("acepta portalEmail cuando es un correo real (alta por invitación)", () => {
    expect(correoDeTrabajador({ portalEmail: "ana@personal.cl" })).toBe(
      "ana@personal.cl",
    );
  });

  it("ignora valores vacíos en blanco y cae al siguiente candidato", () => {
    expect(
      correoDeTrabajador({
        emailPersonal: "   ",
        emailEmpresa: "  ana@empresa.cl  ",
      }),
    ).toBe("ana@empresa.cl");
  });

  it("devuelve null sin correos o con basura", () => {
    expect(correoDeTrabajador(null)).toBeNull();
    expect(correoDeTrabajador(undefined)).toBeNull();
    expect(correoDeTrabajador({})).toBeNull();
    expect(correoDeTrabajador({ emailPersonal: "sin arroba" })).toBeNull();
  });

  it("cae al correo de empresa si el personal tiene el sintético", () => {
    expect(
      correoDeTrabajador({
        emailPersonal: "123456785@portal.obrapro.cl",
        emailEmpresa: "ana@empresa.cl",
      }),
    ).toBe("ana@empresa.cl");
  });

  it("normaliza el correo devuelto (sin espacios alrededor)", () => {
    expect(correoDeTrabajador({ emailPersonal: "  ana@personal.cl " })).toBe(
      "ana@personal.cl",
    );
  });
});

describe("esCorreoSinteticoPortal", () => {
  it("reconoce las cuentas sintéticas del portal por RUT", () => {
    expect(esCorreoSinteticoPortal("123456785@portal.obrapro.cl")).toBe(true);
    expect(esCorreoSinteticoPortal("12345670K@portal.obrapro.cl")).toBe(true);
    // Sin distinguir mayúsculas ni espacios.
    expect(esCorreoSinteticoPortal(" 123456785@PORTAL.OBRAPRO.CL ")).toBe(true);
  });

  it("no confunde un correo real con el dominio sintético", () => {
    expect(esCorreoSinteticoPortal("ana@personal.cl")).toBe(false);
    expect(esCorreoSinteticoPortal("ana@empresa.cl")).toBe(false);
    // Un dominio que solo TERMINA parecido no es el sintético.
    expect(esCorreoSinteticoPortal("ana@otro-portal.obrapro.cl")).toBe(false);
    expect(esCorreoSinteticoPortal("")).toBe(false);
    expect(esCorreoSinteticoPortal(null)).toBe(false);
    expect(esCorreoSinteticoPortal(undefined)).toBe(false);
  });
});
