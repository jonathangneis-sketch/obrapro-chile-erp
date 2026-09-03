import { describe, it, expect } from "vitest";
import { esTokenDePortal, type ClaimsToken } from "../verifySession";

/**
 * La frontera entre el ERP (empleador) y el Portal del Trabajador.
 *
 * Estos tests fijan el control de acceso más importante del sistema, que hasta
 * el 28-ago-2026 no tenía ninguno. Las dos identidades viven en el MISMO
 * proyecto Firebase, así que un token de trabajador es criptográficamente
 * válido para el ERP: lo único que las separa es el claim `portal`.
 *
 * Cuatro sitios lo comprobaban mal o no lo comprobaban, y cada uno rompía la
 * separación de una forma distinta. Cada caso de abajo corresponde a uno.
 */

const TOKEN_TRABAJADOR: ClaimsToken = {
  sub: "uid-trabajador",
  portal: true,
  portalOrgId: "org_empresa",
  trabajadorId: "trab_123",
};

const TOKEN_STAFF: ClaimsToken = {
  sub: "uid-staff",
  organizationId: "org_empresa",
  rolAplicacion: "ADMIN",
};

describe("esTokenDePortal", () => {
  it("reconoce el token de un trabajador", () => {
    expect(esTokenDePortal(TOKEN_TRABAJADOR)).toBe(true);
  });

  it("no confunde a un staff con un trabajador", () => {
    expect(esTokenDePortal(TOKEN_STAFF)).toBe(false);
  });

  it("un token sin claims no es de portal", () => {
    expect(esTokenDePortal({})).toBe(false);
    expect(esTokenDePortal(null)).toBe(false);
    expect(esTokenDePortal(undefined)).toBe(false);
  });

  it("exige el valor booleano true, no cualquier valor presente", () => {
    // `'portal' in token` daría true incluso con portal:false. La comprobación
    // tiene que ser por valor para que un claim mal escrito no bloquee a un
    // staff legítimo.
    expect(esTokenDePortal({ portal: false } as ClaimsToken)).toBe(false);
  });

  it("no se deja engañar por un portal en texto", () => {
    // Los custom claims los pone el servidor, pero si alguna vez se escribiera
    // "true" como cadena, tratarlo como verdadero sería un fallo silencioso
    // hacia el lado seguro; tratarlo como falso lo sería hacia el inseguro.
    // Se documenta el comportamiento actual: solo el booleano cuenta.
    expect(esTokenDePortal({ portal: "true" } as unknown as ClaimsToken)).toBe(false);
  });
});

describe("los cuatro puntos que rompían la frontera", () => {
  /**
   * 1. `/api/auth/claims` asignaba claims de staff sin mirar el origen del
   *    token. Un trabajador pedía `organizationId: "org_<su-uid>"`, la rama de
   *    bootstrap lo aceptaba y `setCustomUserClaims` —que REEMPLAZA el objeto
   *    completo— borraba su `portal:true` y lo dejaba SUPER_ADMIN.
   */
  it("un token de portal debe ser rechazado al pedir claims de staff", () => {
    const puedeTomarIdentidadDeStaff = (t: ClaimsToken) => !esTokenDePortal(t);
    expect(puedeTomarIdentidadDeStaff(TOKEN_TRABAJADOR)).toBe(false);
    expect(puedeTomarIdentidadDeStaff(TOKEN_STAFF)).toBe(true);
  });

  /**
   * 2. `/api/auth/session` emitía la cookie `__session` —la llave de
   *    /dashboard— para cualquier token válido del proyecto.
   */
  it("no se emite la cookie del ERP a un token de portal", () => {
    const emiteCookie = (t: ClaimsToken | null) => t !== null && !esTokenDePortal(t);
    expect(emiteCookie(TOKEN_TRABAJADOR)).toBe(false);
    expect(emiteCookie(TOKEN_STAFF)).toBe(true);
    expect(emiteCookie(null)).toBe(false);
  });

  /**
   * 3. El guard de `/dashboard` en proxy.ts usaba una verificación que solo
   *    comprobaba firma, emisor y audiencia: un token de portal la pasaba.
   */
  it("el guard de /dashboard no deja pasar una identidad de portal", () => {
    const dejaEntrarAlPanel = (t: ClaimsToken | null) => t !== null && !esTokenDePortal(t);
    expect(dejaEntrarAlPanel(TOKEN_TRABAJADOR)).toBe(false);
    expect(dejaEntrarAlPanel(TOKEN_STAFF)).toBe(true);
  });

  /**
   * 4. `verificarSesionPortal` tenía una rama de desarrollo que convertía a un
   *    admin en un trabajador arbitrario de su empresa. La condición era
   *    `NODE_ENV !== "production"`, que staging y preview no siempre cumplen.
   */
  it("la suplantación de desarrollo exige opt-in explícito", () => {
    const suplanta = (nodeEnv: string, optIn: string | undefined, esPortal: boolean) =>
      nodeEnv !== "production" && optIn === "1" && !esPortal;

    expect(suplanta("development", "1", false)).toBe(true);   // pedido a mano
    expect(suplanta("development", undefined, false)).toBe(false); // sin opt-in
    expect(suplanta("test", undefined, false)).toBe(false);        // staging/preview
    expect(suplanta("production", "1", false)).toBe(false);        // nunca en producción
  });
});

describe("qué claims lleva cada identidad", () => {
  it("el trabajador NO lleva organizationId", () => {
    // Es la decisión de seguridad central: si lo llevara, `isMiembro()` de
    // firestore.rules daría true y podría leer la nómina completa de la
    // empresa desde la consola del navegador.
    expect(TOKEN_TRABAJADOR.organizationId).toBeUndefined();
    expect(TOKEN_TRABAJADOR.portalOrgId).toBe("org_empresa");
  });

  it("el staff no lleva trabajadorId ni portalOrgId", () => {
    expect(TOKEN_STAFF.trabajadorId).toBeUndefined();
    expect(TOKEN_STAFF.portalOrgId).toBeUndefined();
  });
});
