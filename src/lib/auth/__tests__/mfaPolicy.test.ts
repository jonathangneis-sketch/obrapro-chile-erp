/**
 * Política de MFA (Parte C, punto 4 y 9).
 *
 * El prompt dice: "Para TOTP basta con probar la lógica de «rol exige MFA /
 * días de gracia» como función pura". Eso es exactamente lo que fija este test:
 * quién debe enrolarse, cuántos días le quedan y cuándo se bloquea — sin tocar
 * Firebase, porque la activación real depende de la consola de Google Cloud.
 */
import { describe, expect, it } from "vitest";
import {
  DIAS_GRACIA_MFA,
  ROLES_QUE_EXIGEN_MFA,
  estadoMfa,
  primerAvisoMfa,
  rolExigeMfa,
} from "@/lib/auth/mfaPolicy";

const AHORA = new Date("2026-10-21T12:00:00.000Z");

/** ISO de hace `dias` días respecto de AHORA. */
function haceDias(dias: number): string {
  return new Date(AHORA.getTime() - dias * 24 * 60 * 60 * 1000).toISOString();
}

describe("rolExigeMfa", () => {
  it("exige segundo factor a los roles con poder", () => {
    expect(ROLES_QUE_EXIGEN_MFA).toEqual(["SUPER_ADMIN", "ADMIN", "RRHH"]);
    expect(rolExigeMfa("SUPER_ADMIN")).toBe(true);
    expect(rolExigeMfa("ADMIN")).toBe(true);
    expect(rolExigeMfa("RRHH")).toBe(true);
  });

  it("no lo exige a los roles acotados", () => {
    expect(rolExigeMfa("CONTADOR")).toBe(false);
    expect(rolExigeMfa("ITO")).toBe(false);
    expect(rolExigeMfa("BODEGUERO")).toBe(false);
    expect(rolExigeMfa("CLIENTE")).toBe(false);
  });

  it("no lo exige si el rol falta", () => {
    expect(rolExigeMfa(null)).toBe(false);
    expect(rolExigeMfa(undefined)).toBe(false);
    expect(rolExigeMfa("")).toBe(false);
  });
});

describe("estadoMfa", () => {
  it("no exige nada si la cuenta ya tiene MFA", () => {
    expect(
      estadoMfa({
        rolAplicacion: "ADMIN",
        tieneMfa: true,
        ahora: AHORA,
      }),
    ).toEqual({ debeEnrolar: false, diasRestantes: 0, bloqueado: false });
  });

  it("no exige nada a un rol sin poder", () => {
    expect(
      estadoMfa({
        rolAplicacion: "CONTADOR",
        tieneMfa: false,
        ahora: AHORA,
      }),
    ).toEqual({ debeEnrolar: false, diasRestantes: 0, bloqueado: false });
  });

  it("exige enrolar y concede los días completos en el primer aviso", () => {
    expect(
      estadoMfa({
        rolAplicacion: "RRHH",
        tieneMfa: false,
        primerAvisoEn: null,
        ahora: AHORA,
      }),
    ).toEqual({
      debeEnrolar: true,
      diasRestantes: DIAS_GRACIA_MFA,
      bloqueado: false,
    });
  });

  it("cuenta los días restantes hacia arriba dentro de la gracia", () => {
    const r = estadoMfa({
      rolAplicacion: "ADMIN",
      tieneMfa: false,
      primerAvisoEn: haceDias(3),
      ahora: AHORA,
    });
    expect(r.debeEnrolar).toBe(true);
    expect(r.bloqueado).toBe(false);
    expect(r.diasRestantes).toBe(DIAS_GRACIA_MFA - 3);
  });

  it("bloquea cuando la gracia se agota", () => {
    const r = estadoMfa({
      rolAplicacion: "SUPER_ADMIN",
      tieneMfa: false,
      primerAvisoEn: haceDias(DIAS_GRACIA_MFA),
      ahora: AHORA,
    });
    expect(r).toEqual({ debeEnrolar: true, diasRestantes: 0, bloqueado: true });
  });

  it("el último día aún no bloquea", () => {
    const r = estadoMfa({
      rolAplicacion: "ADMIN",
      tieneMfa: false,
      primerAvisoEn: haceDias(DIAS_GRACIA_MFA - 1),
      ahora: AHORA,
    });
    expect(r.bloqueado).toBe(false);
    expect(r.diasRestantes).toBe(1);
  });

  it("no bloquea por un dato que falta (decisión segura)", () => {
    expect(
      estadoMfa({
        rolAplicacion: "ADMIN",
        tieneMfa: false,
        primerAvisoEn: "fecha-invalida",
        ahora: AHORA,
      }).bloqueado,
    ).toBe(false);
  });

  it("acepta 'ahora' como Date o como ISO", () => {
    const a = estadoMfa({
      rolAplicacion: "ADMIN",
      tieneMfa: false,
      primerAvisoEn: haceDias(2),
      ahora: AHORA,
    });
    const b = estadoMfa({
      rolAplicacion: "ADMIN",
      tieneMfa: false,
      primerAvisoEn: haceDias(2),
      ahora: AHORA.toISOString(),
    });
    expect(a).toEqual(b);
  });
});

describe("primerAvisoMfa", () => {
  it("registra la fecha del primer aviso si no existía", () => {
    expect(primerAvisoMfa(null, AHORA)).toBe(AHORA.toISOString());
    expect(primerAvisoMfa(undefined, AHORA)).toBe(AHORA.toISOString());
  });

  it("conserva el aviso original: la gracia no se reinicia", () => {
    const original = haceDias(5);
    expect(primerAvisoMfa(original, AHORA)).toBe(original);
  });
});
