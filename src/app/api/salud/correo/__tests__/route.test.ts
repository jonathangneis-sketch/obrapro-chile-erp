import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  sesion: vi.fn(),
  resumen: vi.fn(),
  dominios: vi.fn(),
  operador: vi.fn(),
}));

vi.mock("@/lib/auth/operadorPlataforma", () => ({ esOperadorPlataforma: h.operador }));

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionStaff: h.sesion }));
vi.mock("@/lib/services/email/bitacoraCorreos", () => ({ resumenCorreos: h.resumen }));
vi.mock("@/lib/services/email/transporteResend", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/services/email/transporteResend")>();
  return { ...real, estadoDominiosResend: h.dominios };
});

import { GET } from "../route";

const req = () => new Request("http://localhost/api/salud/correo") as never;
const RESUMEN = {
  desde: "x",
  total: 3,
  sinOrganizacion: 0,
  sinOrganizacionFallidos: 0,
  porEstado: { pendiente: 0, enviado: 3, fallido: 0 },
  ultimoFallo: null,
  disponible: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.stubEnv("RESEND_API_KEY", "re_secreta_123");
  vi.stubEnv("RESEND_FROM_EMAIL", "ObraPro <rrhh@obrapro.cl>");
  vi.stubEnv("ALERTAS_EMAIL", "dueno@correo.cl");
  vi.stubEnv("SMTP_HOST", "");
  vi.stubEnv("SMTP_USER", "");
  vi.stubEnv("SMTP_PASS", "");
  h.sesion.mockResolvedValue({ ok: true, sesion: { uid: "u1", organizationId: "org-a", role: "owner", rolAplicacion: "SUPER_ADMIN" } });
  h.resumen.mockResolvedValue(RESUMEN);
  h.dominios.mockResolvedValue({ consultado: true, dominios: [{ nombre: "obrapro.cl", estado: "verified" }] });
  // Por defecto, quien pregunta es el operador de la plataforma (vista completa).
  h.operador.mockResolvedValue(true);
});

describe("GET /api/salud/correo", () => {
  it("solo para administradores: pide el rol y devuelve el rechazo de la sesión", async () => {
    h.sesion.mockResolvedValue({ ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." });
    const res = await GET(req());
    expect(res.status).toBe(403);
    expect(h.sesion).toHaveBeenCalledWith(expect.anything(), ["SUPER_ADMIN", "ADMIN"]);
    expect(h.resumen).not.toHaveBeenCalled();
  });

  it("todo en orden: ok, sin problemas, y el resumen es de la organización de quien pregunta", async () => {
    const res = await GET(req());
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.problemas).toEqual([]);
    expect(body.configuracion).toMatchObject({
      clavePresente: true,
      remitenteDePrueba: false,
      dominio: "obrapro.cl",
      dominioVerificado: true,
      alertasEmailConfigurado: true,
    });
    expect(h.resumen).toHaveBeenCalledWith(expect.any(String), "org-a");
  });

  it("nunca devuelve la clave de Resend", async () => {
    const texto = await (await GET(req())).text();
    expect(texto).not.toContain("re_secreta_123");
  });

  it("con el remitente de pruebas lo dice primero y explica cómo arreglarlo", async () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "ObraPro <onboarding@resend.dev>");
    const body = await (await GET(req())).json();
    expect(body.ok).toBe(false);
    expect(body.configuracion.remitenteDePrueba).toBe(true);
    expect(body.problemas[0]).toMatch(/pruebas de Resend/);
    expect(body.problemas[0]).toMatch(/RESEND_FROM_EMAIL/);
  });

  it("dominio agregado pero sin verificar, o ni siquiera agregado", async () => {
    h.dominios.mockResolvedValue({ consultado: true, dominios: [{ nombre: "obrapro.cl", estado: "pending" }] });
    let body = await (await GET(req())).json();
    expect(body.configuracion.dominioVerificado).toBe(false);
    expect(body.problemas.join(" ")).toMatch(/aún no verificado/);

    h.dominios.mockResolvedValue({ consultado: true, dominios: [] });
    body = await (await GET(req())).json();
    expect(body.problemas.join(" ")).toMatch(/no está agregado/);
  });

  it("si la clave no permite listar dominios, no inventa un problema de dominio", async () => {
    h.dominios.mockResolvedValue({ consultado: false, dominios: [], error: "restricted_api_key" });
    const body = await (await GET(req())).json();
    expect(body.configuracion.dominioVerificado).toBeNull();
    expect(body.problemas).toEqual([]);
  });

  it("sin clave, sin ALERTAS_EMAIL y con correos fallidos: lo lista todo", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("ALERTAS_EMAIL", "");
    h.resumen.mockResolvedValue({ ...RESUMEN, porEstado: { pendiente: 0, enviado: 1, fallido: 2 } });
    const body = await (await GET(req())).json();
    expect(h.dominios).not.toHaveBeenCalled();
    expect(body.problemas.join(" | ")).toMatch(/No hay proveedor de correo/);
    expect(body.problemas.join(" | ")).toMatch(/Falta ALERTAS_EMAIL/);
    expect(body.problemas.join(" | ")).toMatch(/2 correo\(s\)/);
  });

  it("con SMTP configurado (Gmail sin dominio) sale por SMTP y no exige dominio ni marca remitente de pruebas", async () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "ObraPro <onboarding@resend.dev>");
    vi.stubEnv("SMTP_HOST", "smtp.gmail.com");
    vi.stubEnv("SMTP_USER", "empresa@gmail.com");
    vi.stubEnv("SMTP_PASS", "abcd efgh ijkl mnop");
    const res = await GET(req());
    const texto = await res.text();
    const body = JSON.parse(texto);
    expect(body.configuracion).toMatchObject({
      proveedor: "smtp",
      remitente: "ObraPro <empresa@gmail.com>",
      remitenteDePrueba: false,
      dominioVerificado: null,
    });
    expect(h.dominios).not.toHaveBeenCalled();
    expect(body.ok).toBe(true);
    expect(texto).not.toContain("abcd efgh");
  });
});

describe("GET /api/salud/correo — vista del cliente (administrador de una empresa)", () => {
  beforeEach(() => {
    h.operador.mockResolvedValue(false);
  });

  it("no le muestra la configuración interna: ni remitente, ni dominio, ni variables", async () => {
    vi.stubEnv("RESEND_FROM_EMAIL", "ObraPro <onboarding@resend.dev>");
    const res = await GET(req());
    const texto = await res.text();
    const body = JSON.parse(texto);
    expect(body.vista).toBe("cliente");
    expect(body.configuracion).toBeNull();
    expect(texto).not.toMatch(/RESEND_|SMTP_|ALERTAS_EMAIL|resend\.dev|onboarding@|Vercel/);
    expect(body.problemas[0]).toMatch(/pueden no llegar/);
  });

  it("no le entrega el texto crudo del error del proveedor ni los correos de otras empresas", async () => {
    h.resumen.mockResolvedValue({
      ...RESUMEN,
      sinOrganizacion: 40,
      sinOrganizacionFallidos: 7,
      porEstado: { pendiente: 0, enviado: 2, fallido: 1 },
      ultimoFallo: { evento: "liquidacion", asunto: "Tu liquidación", motivo: "rechazado", error: "403 domain is not verified: obrapro.cl", cuando: "2026-12-29T10:00:00.000Z" },
    });
    const texto = await (await GET(req())).text();
    const body = JSON.parse(texto);
    expect(texto).not.toContain("domain is not verified");
    expect(body.bitacora.ultimoFallo).toMatchObject({ asunto: "Tu liquidación", motivo: null, error: null });
    expect(body.bitacora.sinOrganizacion).toBe(0);
    expect(body.bitacora.sinOrganizacionFallidos).toBe(0);
    expect(body.problemas).toContain("1 correo(s) de tu empresa no salieron en los últimos 7 días.");
  });

  it("sí le muestra un motivo que puede resolver él mismo (dirección mal escrita)", async () => {
    h.resumen.mockResolvedValue({
      ...RESUMEN,
      porEstado: { pendiente: 0, enviado: 2, fallido: 1 },
      ultimoFallo: { evento: "x", asunto: "Aviso", motivo: "destinatario_invalido", error: "detalle", cuando: "2026-12-29T10:00:00.000Z" },
    });
    const body = await (await GET(req())).json();
    expect(body.bitacora.ultimoFallo.motivo).toBe("destinatario_invalido");
  });

  it("con todo en orden, el cliente ve ok y sin problemas", async () => {
    const body = await (await GET(req())).json();
    expect(body).toMatchObject({ ok: true, vista: "cliente", problemas: [] });
  });
});
