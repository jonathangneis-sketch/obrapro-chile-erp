import { describe, expect, it } from "vitest";
import { mensajeErrorUsuario } from "../mensajeError";

describe("mensajeErrorUsuario", () => {
  it("traduce el permission-denied de Firestore sin mostrar detalles internos", () => {
    const err = Object.assign(new Error("PERMISSION_DENIED: \nfalse for 'create' @ L713"), { code: "permission-denied" });
    const m = mensajeErrorUsuario(err);
    expect(m).toMatch(/No tienes permiso/);
    expect(m).not.toMatch(/L713/);
  });
  it("respeta los mensajes propios en español", () => {
    expect(mensajeErrorUsuario(new Error("El trabajador debe tener un RUT válido."))).toBe("El trabajador debe tener un RUT válido.");
  });
  it("usa el texto por defecto para errores técnicos desconocidos", () => {
    expect(mensajeErrorUsuario(new Error("FirebaseError: internal"), "x")).toBe("x");
    expect(mensajeErrorUsuario("raro", "x")).toBe("x");
  });
  it("no deja pasar mensajes del SDK ni errores internos a la pantalla", () => {
    const sdk = Object.assign(new Error("Expected first argument to collection() to be a CollectionReference"), { name: "FirebaseError" });
    expect(mensajeErrorUsuario(sdk, "x")).toBe("x");
    expect(mensajeErrorUsuario(new Error("CRITICAL: No authenticated user."), "x")).toBe("x");
    expect(mensajeErrorUsuario(new Error("Cannot read properties of undefined (reading 'id')"), "x")).toBe("x");
    expect(mensajeErrorUsuario(Object.assign(new Error("The query requires an index"), { code: "failed-precondition" }), "x")).toBe("x");
  });
  it("un mensaje propio que menciona «token» ya no se confunde con sesión vencida", () => {
    expect(mensajeErrorUsuario(new Error("El enlace de cotización no es válido."))).toBe("El enlace de cotización no es válido.");
    expect(mensajeErrorUsuario(new Error("Token inválido"))).toBe("Tu sesión expiró. Vuelve a entrar.");
  });
  it("deja pasar el motivo de un bloqueo de cumplimiento sin el prefijo técnico", () => {
    expect(
      mensajeErrorUsuario(new Error("ComplianceError: El subcontratista no tiene su Certificado F30-1 al día. Pago bloqueado por Responsabilidad Solidaria.")),
    ).toBe("El subcontratista no tiene su Certificado F30-1 al día. Pago bloqueado por Responsabilidad Solidaria.");
  });
  it("el error del Admin SDK por un campo undefined no llega a la pantalla", () => {
    const e = new Error('Value for argument "data" is not a valid Firestore document. Cannot use "undefined" as a Firestore value (found in field "receptorDTE.ciudad"). If you want to ignore undefined values, enable `ignoreUndefinedProperties`.');
    expect(mensajeErrorUsuario(e, "x")).toBe("x");
  });
});
