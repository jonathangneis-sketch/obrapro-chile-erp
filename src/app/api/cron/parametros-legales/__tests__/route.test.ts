import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  versiones: [] as unknown[],
  guardar: vi.fn(async () => undefined),
  confirmar: vi.fn(async () => undefined),
  alerta: vi.fn(async () => true),
  email: vi.fn(async () => ({ ok: true })),
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [{ data: () => ({ uf: 41_247.63 }) }] }) }) }),
    }),
  }),
}));
vi.mock("@/lib/services/parametrosLegalesAdminService", () => ({
  leerVersionesPrevired: async () => m.versiones,
  guardarVersionPrevired: m.guardar,
  confirmarVersionPrevired: m.confirmar,
  crearAlertaSistema: m.alerta,
}));
vi.mock("@/lib/services/email/enviarEmail", () => ({ enviarEmail: m.email }));

import { GET } from "../route";

const HTML = `<p>con remuneraciones de octubre de 2026</p>
<table>
<tr><td>Afiliados a una AFP (90 UF)</td><td>$3.712.287</td></tr>
<tr><td>Afiliados al IPS (ex INP) (60 UF)</td><td>$2.463.432</td></tr>
<tr><td>Seguro de Cesantía (135,2 UF)</td><td>$5.576.680</td></tr>
<tr><td>Trabajadores dependientes e independientes</td><td>$553.553</td></tr>
<tr><td>Capital</td><td>11,44%</td><td>0,1%</td><td>11,54%</td></tr>
<tr><td>Cuprum</td><td>11,44%</td><td>0,1%</td><td>11,54%</td></tr>
<tr><td>Habitat</td><td>11,27%</td><td>0,1%</td><td>11,37%</td></tr>
<tr><td>PlanVital</td><td>11,16%</td><td>0,1%</td><td>11,26%</td></tr>
<tr><td>ProVida</td><td>11,45%</td><td>0,1%</td><td>11,55%</td></tr>
<tr><td>Modelo</td><td>10,58%</td><td>0,1%</td><td>10,68%</td></tr>
<tr><td>Uno</td><td>10,46%</td><td>0,1%</td><td>10,56%</td></tr></table>`;

const req = (token = "secreto") =>
  ({ headers: { get: (k: string) => (k.toLowerCase() === "authorization" ? `Bearer ${token}` : null) } }) as never;

function fuente(html: string, status = 200) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(html, { status })));
}

beforeEach(() => {
  vi.clearAllMocks();
  m.versiones = [];
  process.env.CRON_SECRET = "secreto";
  process.env.ALERTAS_EMAIL = "dueno@example.com";
});

describe("GET /api/cron/parametros-legales", () => {
  it("rechaza sin el secreto del cron", async () => {
    fuente(HTML);
    expect((await GET(req("otro"))).status).toBe(401);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("guarda la versión nueva cuando la lectura es completa y válida", async () => {
    fuente(HTML);
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, periodo: "2026-10", cambio: true });
    expect(m.guardar).toHaveBeenCalledTimes(1);
    expect(m.alerta).not.toHaveBeenCalled();
  });

  it("sin novedad solo confirma la fecha de verificación", async () => {
    fuente(HTML);
    await GET(req());
    const guardada = (m.guardar.mock.calls[0] as unknown[])[0];
    m.versiones = [guardada];
    m.guardar.mockClear();
    const res = await GET(req());
    expect(await res.json()).toMatchObject({ ok: true, cambio: false });
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.confirmar).toHaveBeenCalledWith("2026-10", expect.any(String));
  });

  it("si la página cambió de forma no escribe nada y avisa", async () => {
    fuente("<html>Mantenimiento</html>");
    const res = await GET(req());
    expect(res.status).toBe(422);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.alerta).toHaveBeenCalledTimes(1);
    expect(m.email).toHaveBeenCalledTimes(1);
  });

  it("si un valor sale de rango no escribe nada y avisa", async () => {
    fuente(HTML.replace("$553.553", "$5.535"));
    const res = await GET(req());
    expect(res.status).toBe(422);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.alerta).toHaveBeenCalledTimes(1);
  });

  it("si la fuente no responde, avisa y devuelve 502", async () => {
    fuente("", 503);
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.alerta).toHaveBeenCalledTimes(1);
  });

  it("no manda un segundo correo si la alerta del día ya existía", async () => {
    fuente("<html>x</html>");
    m.alerta.mockResolvedValueOnce(false);
    await GET(req());
    expect(m.email).not.toHaveBeenCalled();
  });
});
