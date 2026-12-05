import { beforeEach, describe, expect, it, vi } from "vitest";

/** Aviso común de fallas: una alerta por origen y día, y correo a ALERTAS_EMAIL. */
const h = vi.hoisted(() => ({
  credenciales: true,
  crearAlerta: vi.fn(async () => true),
  enviar: vi.fn(async () => ({ ok: true, messageId: "m1", intentos: 1 })),
}));

vi.mock("@/lib/infrastructure/credencialesAdmin", () => ({
  hayCredencialesAdmin: () => h.credenciales,
}));
vi.mock("@/lib/services/parametrosLegalesAdminService", () => ({
  crearAlertaSistema: h.crearAlerta,
}));
vi.mock("@/lib/services/email/transporteResend", () => ({
  EVENTO_AVISO_SISTEMA: "aviso_sistema",
  enviarPorResend: h.enviar,
  remitente: () => "ObraPro <avisos@obrapro.cl>",
}));

import { avisarFalla } from "../avisoFallos";

const FALLA = {
  origen: "licitaciones",
  titulo: "La tarea programada falló",
  detalle: ["Error: <script>x</script>"],
};
const HOY = "2026-11-18T12:47:00.000Z";

beforeEach(() => {
  vi.clearAllMocks();
  h.credenciales = true;
  process.env.ALERTAS_EMAIL = "dueno@correo.cl";
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("avisarFalla", () => {
  it("primera falla del día: deja la alerta y manda el correo, con el texto escapado", async () => {
    const r = await avisarFalla(FALLA, HOY);
    expect(r).toEqual({ alertaNueva: true, correoEnviado: true });
    expect(h.crearAlerta).toHaveBeenCalledWith(
      { origen: "licitaciones", gravedad: "critica", titulo: FALLA.titulo, detalle: FALLA.detalle },
      HOY,
    );
    const [mensaje, contexto] = h.enviar.mock.calls[0] as unknown as [
      { to: string; subject: string; html: string; text: string },
      { evento: string; destinatarioTipo: string },
    ];
    expect(mensaje.to).toBe("dueno@correo.cl");
    expect(mensaje.subject).toBe("ObraPro: La tarea programada falló");
    expect(mensaje.html).not.toContain("<script>");
    expect(mensaje.html).toContain("&lt;script&gt;");
    expect(mensaje.text).toContain("<script>x</script>"); // el texto plano no es HTML
    expect(contexto).toMatchObject({ evento: "aviso_sistema", destinatarioTipo: "sistema" });
  });

  it("pasa claveExtra a la alerta para no tapar casos distintos del mismo origen", async () => {
    await avisarFalla({ ...FALLA, claveExtra: "org-1" }, HOY);
    expect(h.crearAlerta).toHaveBeenCalledWith(expect.objectContaining({ origen: "licitaciones" }), HOY, "org-1");
  });

  it("si la alerta del día ya existía, no manda otro correo", async () => {
    h.crearAlerta.mockResolvedValueOnce(false);
    const r = await avisarFalla(FALLA, HOY);
    expect(r).toEqual({ alertaNueva: false, correoEnviado: false });
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("si no se pudo registrar la alerta, el correo sale igual (vale más repetido que ninguno)", async () => {
    h.crearAlerta.mockRejectedValueOnce(new Error("UNAVAILABLE"));
    const r = await avisarFalla(FALLA, HOY);
    expect(r.correoEnviado).toBe(true);
  });

  it("sin credenciales de Admin SDK no toca Firestore (no se queda esperando)", async () => {
    h.credenciales = false;
    await avisarFalla(FALLA, HOY);
    expect(h.crearAlerta).not.toHaveBeenCalled();
  });

  it("sin ALERTAS_EMAIL deja la alerta pero no manda correo", async () => {
    delete process.env.ALERTAS_EMAIL;
    const r = await avisarFalla(FALLA, HOY);
    expect(h.crearAlerta).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ alertaNueva: true, correoEnviado: false });
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("siempre lo escribe primero en el log, pase lo que pase después", async () => {
    await avisarFalla(FALLA, HOY);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("[licitaciones] La tarea programada falló"));
  });

  it("agrega la fuente al pie y respeta la gravedad pedida", async () => {
    await avisarFalla({ ...FALLA, gravedad: "aviso", fuente: "https://mindicador.cl" }, HOY);
    expect(h.crearAlerta).toHaveBeenCalledWith(expect.objectContaining({ gravedad: "aviso" }), HOY);
    const [mensaje] = h.enviar.mock.calls[0] as unknown as [{ html: string }];
    expect(mensaje.html).toContain("Fuente: https://mindicador.cl");
  });
});
