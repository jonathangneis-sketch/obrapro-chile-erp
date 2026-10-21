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
});
