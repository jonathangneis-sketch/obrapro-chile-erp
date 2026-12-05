import { beforeEach, describe, expect, it, vi } from "vitest";

/** A8: el reporte semanal ya no exige RESEND_API_KEY; manda el transporte único (Resend o SMTP). */
const h = vi.hoisted(() => ({ enviar: vi.fn(async () => ({ ok: true, messageId: "m", intentos: 1 })) }));
vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend: h.enviar,
  remitente: () => "ObraPro <no-reply@obrapro.cl>",
}));

import type { CorreoReporte } from "@/lib/domain/asistentes/reporteSemanal";
import { correoReporteSemanal } from "@/lib/services/email/reporteSemanal";

const BASE: CorreoReporte = {
  destinatarios: ["jefe@obra.cl"],
  asunto: "Reporte",
  organizacionNombre: "Org",
  obraNombre: "Obra",
  semanaEtiqueta: "Semana 1",
  texto: "x",
  puntosAtencion: [],
  cifras: [],
  enlace: "https://app.test/x",
  borradorSinRevisar: false,
  conIA: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.RESEND_API_KEY;
});

describe("reporte semanal con solo SMTP configurado", () => {
  it("sin RESEND_API_KEY igual llama al transporte único y responde ok", async () => {
    expect(await correoReporteSemanal.enviar(BASE)).toEqual({ ok: true });
    expect(h.enviar).toHaveBeenCalledTimes(1);
  });
});
