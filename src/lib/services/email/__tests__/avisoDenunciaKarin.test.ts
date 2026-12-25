import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  correoAdmin: vi.fn(async (): Promise<string | null> => null),
  get: vi.fn(),
  enviar: vi.fn(),
  falla: vi.fn(),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({ doc: () => ({ get: m.get }) }),
  }),
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.falla }));
vi.mock("@/lib/services/email/adminOrganizacion", () => ({ correoAdministradorOrganizacion: m.correoAdmin }));
vi.mock("@/lib/services/email/leyKarin", () => ({
  etiquetaTipoDenuncia: (t: string) => t,
  notificarDenunciaKarinRecibida: m.enviar,
}));

import { avisarDenunciaKarinARrhh } from "../avisoDenunciaKarin";

const p = {
  organizationId: "org1",
  tipo: "acoso_laboral",
  tokenSeguimiento: "KARIN-2026-AAAAAAAAAA",
  descripcion: "Hechos",
  anonima: true,
  canal: "canal-publico",
  appOrigin: "https://app.test",
};

describe("avisarDenunciaKarinARrhh", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.falla.mockResolvedValue({ alertaNueva: true });
  });

  it("envía el correo al emailRrhh", async () => {
    m.get.mockResolvedValue({ exists: true, data: () => ({ emailRrhh: "rrhh@x.cl", nombre: "X" }) });
    m.enviar.mockResolvedValue({ ok: true });
    expect(await avisarDenunciaKarinARrhh(p)).toBe(true);
    expect(m.enviar.mock.calls[0][0].destinatario).toBe("rrhh@x.cl");
    expect(m.falla).not.toHaveBeenCalled();
  });

  it("sin ningún correo configurado deja alerta crítica y no lanza", async () => {
    m.get.mockResolvedValue({ exists: true, data: () => ({}) });
    expect(await avisarDenunciaKarinARrhh(p)).toBe(false);
    expect(m.enviar).not.toHaveBeenCalled();
    expect(m.falla.mock.calls[0][0].gravedad).toBe("critica");
    // A1: la clave incluye organización y código para que dos denuncias el mismo día no se tapen.
    expect(m.falla.mock.calls[0][0].claveExtra).toBe("org1-KARIN-2026-AAAAAAAAAA");
  });

  it("sin correo de RRHH avisa a un administrador de la empresa en vez de dejar la denuncia sin aviso", async () => {
    m.get.mockResolvedValue({ exists: true, data: () => ({ members: { uid1: "owner" } }) });
    m.correoAdmin.mockResolvedValueOnce("admin@x.cl");
    m.enviar.mockResolvedValue({ ok: true });
    expect(await avisarDenunciaKarinARrhh(p)).toBe(true);
    expect(m.enviar.mock.calls[0][0].destinatario).toBe("admin@x.cl");
    expect(m.falla).not.toHaveBeenCalled();
  });

  it("un emailRrhh vacío no gana sobre emailContacto (A5)", async () => {
    m.get.mockResolvedValue({ exists: true, data: () => ({ emailRrhh: "  ", emailContacto: "c@x.cl" }) });
    m.enviar.mockResolvedValue({ ok: true });
    expect(await avisarDenunciaKarinARrhh(p)).toBe(true);
    expect(m.enviar.mock.calls[0][0].destinatario).toBe("c@x.cl");
  });

  it("si el correo falla deja alerta crítica y no lanza", async () => {
    m.get.mockResolvedValue({ exists: true, data: () => ({ emailAdmin: "a@x.cl" }) });
    m.enviar.mockResolvedValue({ ok: false, error: "SMTP caído" });
    expect(await avisarDenunciaKarinARrhh(p)).toBe(false);
    expect(m.falla.mock.calls[0][0].detalle.join(" ")).toContain("SMTP caído");
  });
});
