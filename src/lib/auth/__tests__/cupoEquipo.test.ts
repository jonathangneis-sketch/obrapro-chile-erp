import { describe, it, expect } from "vitest";
import { contarCupoOcupado, invitacionOcupaCupo, invitacionVigente } from "../cupoEquipo";

const AHORA = Date.parse("2026-12-30T12:00:00Z");
const AYER = "2026-12-29T12:00:00.000Z";
const MANANA = "2026-12-31T12:00:00.000Z";

describe("invitacionVigente", () => {
  it("vencida si la fecha ya pasó; vigente si no tiene fecha", () => {
    expect(invitacionVigente({ expiresAt: AYER }, AHORA)).toBe(false);
    expect(invitacionVigente({ expiresAt: MANANA }, AHORA)).toBe(true);
    expect(invitacionVigente({}, AHORA)).toBe(true);
    expect(invitacionVigente({ expiresAt: "no es fecha" }, AHORA)).toBe(true);
  });

  it("acepta Timestamp de Firestore", () => {
    expect(invitacionVigente({ expiresAt: { toMillis: () => AHORA - 1 } }, AHORA)).toBe(false);
    expect(invitacionVigente({ expiresAt: { toDate: () => new Date(AHORA + 1) } }, AHORA)).toBe(true);
  });
});

describe("invitacionOcupaCupo", () => {
  it("un ITO o mandante (lector) no ocupa cupo, tampoco en invitaciones antiguas", () => {
    expect(invitacionOcupaCupo({ rol: "lector", rolAplicacion: "ITO" }, AHORA)).toBe(false);
    expect(invitacionOcupaCupo({ rol: "ITO" }, AHORA)).toBe(false);
    expect(invitacionOcupaCupo({ rol: "editor", rolAplicacion: "JEFE_TERRENO" }, AHORA)).toBe(true);
  });

  it("una invitación vencida no ocupa cupo", () => {
    expect(invitacionOcupaCupo({ rol: "editor", expiresAt: AYER }, AHORA)).toBe(false);
  });
});

describe("contarCupoOcupado", () => {
  it("el plan gratuito con solo el dueño tiene 1 ocupado aunque haya ITO invitados", () => {
    expect(
      contarCupoOcupado(["owner", "lector"], [{ rol: "lector", rolAplicacion: "ITO" }], AHORA),
    ).toBe(1);
  });

  it("suma miembros internos e invitaciones vigentes internas", () => {
    expect(
      contarCupoOcupado(
        ["owner", "editor"],
        [{ rol: "editor", expiresAt: MANANA }, { rol: "editor", expiresAt: AYER }],
        AHORA,
      ),
    ).toBe(3);
  });

  it("un tenancy desconocido cuenta (falla hacia el lado del plan)", () => {
    expect(contarCupoOcupado(["member"], [], AHORA)).toBe(1);
  });
});
