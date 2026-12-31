import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setClienteParaTests, type ClienteLLM } from "@/lib/ai/asistentes";

const m = vi.hoisted(() => ({
  versiones: [] as unknown[],
  guardar: vi.fn(async () => undefined),
  confirmar: vi.fn(async () => undefined),
  aviso: vi.fn(async () => ({ alertaNueva: true, correoEnviado: true })),
  /** Filtros `where` que la ruta aplicó a la colección de indicadores. */
  filtros: [] as unknown[][],
  /** UF de referencia que la consulta (ya filtrada) entregó. */
  ufEntregada: [] as number[],
  /** Valores legales por releer; vacío salvo en las pruebas de ese aviso (no depende del día en que corre la suite). */
  porRevisar: [] as { descripcion: string; fuente: string; cambiaPorCalendarioEl?: string }[],
}));
vi.mock("@/lib/domain/hr/vigenciaIndicadores", () => ({ indicadoresPorRevisar: () => m.porRevisar }));

// La colección de indicadores trae un día FUTURO (anticipado) con una UF distinta: la ruta debe
// filtrar `fecha <= hoy` y ordenar por fecha. Sin el `where` este mock no tiene `orderBy` y falla.
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: () => ({
      where: (campo: string, op: string, valor: string) => {
        m.filtros.push([campo, op, valor]);
        return {
          orderBy: () => ({
            limit: () => ({
              get: async () => {
                const docs = [
                  { fecha: "2099-01-09", uf: 99_999 },
                  { fecha: "2026-01-01", uf: 41_247.63 },
                ]
                  .filter((d) => (op === "<=" ? d.fecha <= valor : true))
                  .sort((x, y) => (x.fecha < y.fecha ? 1 : -1));
                m.ufEntregada.push(docs[0].uf);
                return { docs: [{ data: () => docs[0] }] };
              },
            }),
          }),
        };
      },
    }),
  }),
}));
vi.mock("@/lib/services/parametrosLegalesAdminService", () => ({
  leerVersionesPrevired: async () => m.versiones,
  guardarVersionPrevired: m.guardar,
  confirmarVersionPrevired: m.confirmar,
}));
// La alerta del día y el correo a ALERTAS_EMAIL son del aviso común; su
// deduplicación se prueba en avisoFallos.test.ts.
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.aviso }));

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
  m.porRevisar = [];
  m.filtros.length = 0;
  m.ufEntregada.length = 0;
  process.env.CRON_SECRET = "secreto";
  process.env.ALERTAS_EMAIL = "dueno@example.com";
});

describe("GET /api/cron/parametros-legales", () => {
  it("rechaza sin el secreto del cron", async () => {
    fuente(HTML);
    expect((await GET(req("otro"))).status).toBe(401);
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it("la UF de referencia sale de la colección filtrada a fecha <= hoy (no de un día futuro anticipado)", async () => {
    fuente(HTML);
    await GET(req());
    const hoy = new Date().toISOString().slice(0, 10);
    expect(m.filtros).toEqual([["fecha", "<=", hoy]]);
    expect(m.ufEntregada).toEqual([41_247.63]);
  });

  it("guarda la versión nueva cuando la lectura es completa y válida", async () => {
    fuente(HTML);
    const res = await GET(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, periodo: "2026-10", cambio: true });
    expect(m.guardar).toHaveBeenCalledTimes(1);
    expect(m.aviso).not.toHaveBeenCalled();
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
    expect(m.aviso).toHaveBeenCalledTimes(1);
    expect(m.aviso).toHaveBeenCalledWith(
      expect.objectContaining({ origen: "previred", titulo: "La página de Previred cambió de forma" }),
      expect.any(String),
    );
  });

  it("si un valor sale de rango no escribe nada y avisa", async () => {
    fuente(HTML.replace("$553.553", "$5.535"));
    const res = await GET(req());
    expect(res.status).toBe(422);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.aviso).toHaveBeenCalledTimes(1);
  });

  it("si la fuente no responde, avisa y devuelve 502", async () => {
    fuente("", 503);
    const res = await GET(req());
    expect(res.status).toBe(502);
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.aviso).toHaveBeenCalledTimes(1);
  });

  it("una excepción inesperada (Firestore caído) también avisa y responde 500", async () => {
    fuente(HTML);
    m.guardar.mockRejectedValueOnce(new Error("UNAVAILABLE"));
    const res = await GET(req());
    expect(res.status).toBe(500);
    expect(m.aviso).toHaveBeenCalledWith(
      expect.objectContaining({ origen: "previred", titulo: expect.stringContaining("falló") }),
    );
  });

  describe("respaldo por IA cuando el regex no matchea", () => {
    const SALIDA_IA_COMPLETA = {
      periodo: "2026-10",
      rentaMinima: 553_553,
      topeAfpUF: 90,
      topeAfpPesos: 3_712_287,
      topeIpsUF: 60,
      topeCesantiaUF: 135.2,
      tasasAfp: [
        { clave: "capital", tasaTrabajador: 0.1144, tasaEmpleador: 0.001, tasaTotal: 0.1154 },
        { clave: "cuprum", tasaTrabajador: 0.1144, tasaEmpleador: 0.001, tasaTotal: 0.1154 },
        { clave: "habitat", tasaTrabajador: 0.1127, tasaEmpleador: 0.001, tasaTotal: 0.1137 },
        { clave: "modelo", tasaTrabajador: 0.1058, tasaEmpleador: 0.001, tasaTotal: 0.1068 },
        { clave: "planvital", tasaTrabajador: 0.1116, tasaEmpleador: 0.001, tasaTotal: 0.1126 },
        { clave: "provida", tasaTrabajador: 0.1145, tasaEmpleador: 0.001, tasaTotal: 0.1155 },
        { clave: "uno", tasaTrabajador: 0.1046, tasaEmpleador: 0.001, tasaTotal: 0.1056 },
      ],
    };

    afterEach(() => setClienteParaTests(null));

    it("si el regex no matchea pero la IA (inyectada) sí lee todo, guarda la versión igual", async () => {
      // HTML con el período redactado de una forma que el regex de hoy NO reconoce
      // (como el cambio real de Previred del 31-oct-2026), pero con todos los
      // datos presentes — exactamente el caso que el respaldo por IA cubre.
      const htmlSinDe = HTML.replace(
        "con remuneraciones de octubre de 2026",
        "remuneraciones octubre de 2026 pero con una redacción que el regex actual no cubre",
      );
      fuente(htmlSinDe);
      const cliente: ClienteLLM = { generar: async () => ({ texto: JSON.stringify(SALIDA_IA_COMPLETA) }) };
      setClienteParaTests(cliente);

      const res = await GET(req());
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ ok: true, periodo: "2026-10", cambio: true });
      expect(m.guardar).toHaveBeenCalledTimes(1);
      expect(m.aviso).not.toHaveBeenCalled();
    });

    it("si el regex no matchea y la IA tampoco está configurada (sin cliente), avisa igual que antes", async () => {
      fuente("<html>Mantenimiento</html>");
      // Sin setClienteParaTests y sin GEMINI_API_KEY: generarJSON lanza
      // ia_no_configurada antes de cualquier red.
      const res = await GET(req());
      expect(res.status).toBe(422);
      expect(m.guardar).not.toHaveBeenCalled();
      expect(m.aviso).toHaveBeenCalledTimes(1);
    });

    it("si el regex no matchea y la IA tampoco encuentra los datos, avisa con lo que la IA reportó como faltante", async () => {
      fuente("<html>Mantenimiento</html>");
      const cliente: ClienteLLM = {
        generar: async () => ({ texto: JSON.stringify({ ...SALIDA_IA_COMPLETA, periodo: null, tasasAfp: [] }) }),
      };
      setClienteParaTests(cliente);

      const res = await GET(req());
      expect(res.status).toBe(422);
      expect(m.guardar).not.toHaveBeenCalled();
      expect(m.aviso).toHaveBeenCalledTimes(1);
      const detalle = (m.aviso.mock.calls[0] as unknown[])[0] as { detalle: string[] };
      expect(detalle.detalle).toContain("período de las remuneraciones");
    });

    /**
     * La forma que tenía la página desde el 14-nov-2026: el período se lee,
     * pero cada etiqueta y su valor quedan en bloques distintos y el regex no
     * lee ninguna cifra (11 faltantes a la vez). Aquí sí entra la IA.
     */
    const HTML_EN_BLOQUES = `<p>Para cotizaciones a pagar en noviembre 2026 (remuneraciones octubre 2026).</p>
<p>Trab. Dependientes e Independientes:</p><p>$ 553.553</p>
<p>Para afiliados a una AFP (90 UF):</p><p>$ 3.712.287</p>
<p>Para afiliados al IPS (ex INP) (60 UF):</p><p>$ 2.463.432</p>
<p>Para Seguro de Cesantía (135,2 UF):</p><p>$ 5.576.680</p>
<p>Capital</p><p>11,44%</p><p>0,1%</p><p>11,54%</p>
<p>Cuprum</p><p>11,44%</p><p>0,1%</p><p>11,54%</p>
<p>Habitat</p><p>11,27%</p><p>0,1%</p><p>11,37%</p>
<p>PlanVital</p><p>11,16%</p><p>0,1%</p><p>11,26%</p>
<p>ProVida</p><p>11,45%</p><p>0,1%</p><p>11,55%</p>
<p>Modelo</p><p>10,58%</p><p>0,1%</p><p>10,68%</p>
<p>Uno</p><p>10,46%</p><p>0,1%</p><p>10,56%</p>`;

    function detalleDeLaAlerta(): string[] {
      return ((m.aviso.mock.calls[0] as unknown[])[0] as { detalle: string[] }).detalle;
    }

    it("lee con la IA una página que el regex no puede leer y la guarda", async () => {
      fuente(HTML_EN_BLOQUES);
      setClienteParaTests({ generar: async () => ({ texto: JSON.stringify(SALIDA_IA_COMPLETA) }) });

      const res = await GET(req());
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ ok: true, periodo: "2026-10", cambio: true });
      expect(m.guardar).toHaveBeenCalledTimes(1);
      expect(m.aviso).not.toHaveBeenCalled();
    });

    it("no escribe si la IA devuelve una cifra que la página no trae, y el aviso trae el extracto de lo leído", async () => {
      fuente(HTML_EN_BLOQUES);
      setClienteParaTests({
        generar: async () => ({ texto: JSON.stringify({ ...SALIDA_IA_COMPLETA, rentaMinima: 560_000 }) }),
      });

      const res = await GET(req());
      expect(res.status).toBe(422);
      expect(m.guardar).not.toHaveBeenCalled();
      expect(m.aviso).toHaveBeenCalledTimes(1);
      const detalle = detalleDeLaAlerta();
      expect(detalle).toContain("renta mínima imponible: el valor leído ($560.000) no aparece en la página");
      expect(detalle.some((l) => l.startsWith("diagnóstico: la página dejó"))).toBe(true);
      expect(detalle.some((l) => l.startsWith("diagnóstico «renta mínima»") && l.includes("⏎"))).toBe(true);
    });

    it("si la IA no está disponible, el aviso dice por qué y trae el extracto de la página", async () => {
      fuente(HTML_EN_BLOQUES);
      setClienteParaTests({ generar: () => Promise.reject(new Error("401 invalid api key")) });

      const res = await GET(req());
      expect(res.status).toBe(422);
      expect(m.guardar).not.toHaveBeenCalled();
      const detalle = detalleDeLaAlerta();
      expect(detalle.some((l) => l.startsWith("el respaldo por IA no pudo leerla: ia_no_disponible"))).toBe(true);
      expect(detalle).toContain("renta mínima imponible (dependientes e independientes)");
      expect(detalle.some((l) => l.startsWith("diagnóstico «tasas AFP»"))).toBe(true);
    });
  });
});

describe("aviso de valores legales por actualizar", () => {
  const imm = { descripcion: "Ingreso mínimo", fuente: "https://www.dt.gob.cl", cambiaPorCalendarioEl: "2027-01-15" };
  const correr = async (iso: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
    fuente(HTML);
    const res = await GET(req());
    vi.useRealTimers();
    return res;
  };

  it("avisa el día del cambio (viernes 15-ene) y los lunes siguientes, no todos los días", async () => {
    m.porRevisar = [imm];
    expect((await correr("2027-01-15T12:30:00Z")).status).toBe(200);
    expect(m.aviso).toHaveBeenCalledTimes(1);
    expect((m.aviso.mock.calls[0] as unknown[])[0]).toMatchObject({
      gravedad: "aviso",
      claveExtra: "vigencia",
      detalle: ["Ingreso mínimo. Fuente: https://www.dt.gob.cl"],
    });
    await correr("2027-01-16T12:30:00Z");
    expect(m.aviso).toHaveBeenCalledTimes(1);
    await correr("2027-01-18T12:30:00Z");
    expect(m.aviso).toHaveBeenCalledTimes(2);
  });

  it("sin valores vencidos no avisa, tampoco un lunes; y si el aviso falla el cron sigue", async () => {
    await correr("2027-01-18T12:30:00Z");
    expect(m.aviso).not.toHaveBeenCalled();
    m.porRevisar = [imm];
    m.aviso.mockRejectedValueOnce(new Error("correo caído"));
    expect((await correr("2027-01-25T12:30:00Z")).status).toBe(200);
  });
});
