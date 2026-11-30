import { beforeEach, describe, expect, it, vi } from "vitest";

// Los dos transportes de correo reales: ninguna llamada a esta ruta puede tocarlos.
const m = vi.hoisted(() => ({
  resendEnviar: vi.fn(),
  resendConstruido: vi.fn(),
  smtpEnviar: vi.fn(),
  smtpCrear: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class {
    constructor() {
      m.resendConstruido();
    }
    emails = { send: m.resendEnviar };
  },
}));
vi.mock("nodemailer", () => ({
  default: { createTransport: m.smtpCrear },
  createTransport: m.smtpCrear,
}));

import * as ruta from "../route";

const { POST } = ruta;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/email/enviar (endpoint retirado)", () => {
  it("responde 501 y nunca finge un envío exitoso", async () => {
    const res = await POST();
    expect(res.status).toBe(501);
    const body = await res.json();
    expect(body.error).toMatch(/no se envió ningún correo/i);
    expect(body).not.toHaveProperty("success");
    expect(body).not.toHaveProperty("ok");
  });

  it("no toca ningún transporte de correo (ni Resend ni SMTP)", async () => {
    await POST();
    expect(m.resendConstruido).not.toHaveBeenCalled();
    expect(m.resendEnviar).not.toHaveBeenCalled();
    expect(m.smtpCrear).not.toHaveBeenCalled();
    expect(m.smtpEnviar).not.toHaveBeenCalled();
  });

  it("es determinista: el handler ni siquiera lee la petición, así que no hay camino de éxito para nadie", async () => {
    // `POST()` no recibe la petición: no puede distinguir a un usuario con
    // sesión de uno sin ella; todas las llamadas dan el mismo 501.
    const a = await POST();
    const b = await POST();
    expect(a.status).toBe(501);
    expect(b.status).toBe(501);
    expect(await a.json()).toEqual(await b.json());
  });

  it("no filtra detalles internos en la respuesta", async () => {
    const texto = JSON.stringify(await (await POST()).json());
    expect(texto).not.toMatch(/stack|RESEND|SMTP|api[_-]?key|secret/i);
  });

  it("solo exporta POST (un route.ts no puede exportar nada más que métodos HTTP)", () => {
    expect(Object.keys(ruta)).toEqual(["POST"]);
  });
});
