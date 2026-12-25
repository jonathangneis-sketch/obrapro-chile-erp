import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  send: vi.fn(),
  construido: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (...a: unknown[]) => h.send(...a) };
    constructor(clave: string) {
      h.construido(clave);
    }
  },
}));

import {
  adjuntarPdfHabilitado,
  enviarEmailLiquidacion,
  periodoLegible,
  type LiquidacionEmailParams,
} from "../liquidacion";

const params = (over: Partial<LiquidacionEmailParams> = {}): LiquidacionEmailParams => ({
  destinatario: "ana@correo.cl",
  trabajadorNombre: "Ana Pérez",
  organizacionNombre: "Constructora Sur",
  periodo: "2026-10",
  liquidoFormateado: "$1.234.567",
  portalUrl: "https://app.obrapro.cl/portal/liquidaciones/abc?x=1&y=2",
  codigoVerificacion: "VER-12345",
  pdfBuffer: Buffer.from("%PDF-1.4 falso"),
  nombreArchivoPdf: "liquidacion-2026-10.pdf",
  ...over,
});

const enviado = () => h.send.mock.calls[0][0] as {
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: Array<{ filename: string; content: Buffer }>;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RESEND_API_KEY", "re_clave_de_prueba");
  vi.stubEnv("RESEND_FROM_LIQUIDACIONES", "");
  vi.stubEnv("RESEND_FROM_EMAIL", "");
  vi.stubEnv("LIQUIDACION_EMAIL_ADJUNTAR_PDF", "");
  delete process.env.RESEND_FROM_LIQUIDACIONES;
  delete process.env.RESEND_FROM_EMAIL;
  delete process.env.LIQUIDACION_EMAIL_ADJUNTAR_PDF;
  h.send.mockResolvedValue({ data: { id: "msg_1" }, error: null });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllEnvs());

describe("periodoLegible", () => {
  it("convierte YYYY-MM al mes en palabras", () => {
    expect(periodoLegible("2026-01")).toBe("enero de 2026");
    expect(periodoLegible("2026-08")).toBe("agosto de 2026");
    expect(periodoLegible("2026-12")).toBe("diciembre de 2026");
  });

  it("un período mal formado se devuelve tal cual, sin inventar un mes", () => {
    expect(periodoLegible("2026-13")).toBe("2026-13");
    expect(periodoLegible("2026-00")).toBe("2026-00");
    expect(periodoLegible("2026")).toBe("2026");
    expect(periodoLegible("")).toBe("");
    expect(periodoLegible("hola-mundo")).toBe("hola-mundo");
  });
});

describe("adjuntarPdfHabilitado", () => {
  it("por defecto sí; solo un «false» explícito lo desactiva", () => {
    expect(adjuntarPdfHabilitado()).toBe(true);
    vi.stubEnv("LIQUIDACION_EMAIL_ADJUNTAR_PDF", "true");
    expect(adjuntarPdfHabilitado()).toBe(true);
    vi.stubEnv("LIQUIDACION_EMAIL_ADJUNTAR_PDF", "false");
    expect(adjuntarPdfHabilitado()).toBe(false);
  });
});

describe("enviarEmailLiquidacion — sin proveedor de correo (falla en voz alta)", () => {
  it.each([["sin clave", ""], ["clave de relleno PENDIENTE", "PENDIENTE"]])(
    "%s: no se avisó a nadie y el resultado lo dice (ok:false), sin llamar a Resend",
    async (_n, clave) => {
      vi.stubEnv("RESEND_API_KEY", clave);
      const r = await enviarEmailLiquidacion(params());
      expect(r).toEqual({
        ok: false,
        error: "RESEND_API_KEY no configurada: no se envió ningún correo.",
        adjuntoIncluido: false,
      });
      expect(h.construido).not.toHaveBeenCalled();
      expect(h.send).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect((console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]).toContain("ana@correo.cl");
    },
  );
});

describe("enviarEmailLiquidacion — envío", () => {
  it("manda el aviso a su destinatario con asunto en palabras y devuelve el id del mensaje", async () => {
    const r = await enviarEmailLiquidacion(params());
    expect(r).toEqual({ ok: true, messageId: "msg_1", adjuntoIncluido: true });
    expect(h.construido).toHaveBeenCalledWith("re_clave_de_prueba");
    const m = enviado();
    expect(m.to).toBe("ana@correo.cl");
    expect(m.subject).toBe("Tu liquidación de sueldo de octubre de 2026 — Constructora Sur");
  });

  it("el remitente sale de RESEND_FROM_LIQUIDACIONES, luego RESEND_FROM_EMAIL y al final del valor por defecto", async () => {
    await enviarEmailLiquidacion(params());
    expect(enviado().from).toBe("ObraPro <no-reply@obrapro.cl>");

    vi.stubEnv("RESEND_FROM_EMAIL", "General <general@obrapro.cl>");
    h.send.mockClear();
    await enviarEmailLiquidacion(params());
    expect(enviado().from).toBe("General <general@obrapro.cl>");

    vi.stubEnv("RESEND_FROM_LIQUIDACIONES", "Remuneraciones <sueldos@obrapro.cl>");
    h.send.mockClear();
    await enviarEmailLiquidacion(params());
    expect(enviado().from).toBe("Remuneraciones <sueldos@obrapro.cl>");
  });

  it("muestra el líquido, el código de verificación y el enlace al portal (en HTML y en texto plano)", async () => {
    await enviarEmailLiquidacion(params());
    const m = enviado();
    for (const parte of ["$1.234.567", "VER-12345", "octubre de 2026"]) {
      expect(m.html).toContain(parte);
      expect(m.text).toContain(parte);
    }
    expect(m.text).toContain("https://app.obrapro.cl/portal/liquidaciones/abc?x=1&y=2");
    // En el atributo href el & se escapa como entidad HTML.
    expect(m.html).toContain('href="https://app.obrapro.cl/portal/liquidaciones/abc?x=1&amp;y=2"');
  });

  it("por defecto adjunta el PDF con el nombre indicado", async () => {
    const r = await enviarEmailLiquidacion(params());
    expect(r.adjuntoIncluido).toBe(true);
    const m = enviado();
    expect(m.attachments).toHaveLength(1);
    expect(m.attachments![0].filename).toBe("liquidacion-2026-10.pdf");
    expect(m.attachments![0].content).toBeInstanceOf(Buffer);
    expect(m.html).toContain("PDF adjunto");
    expect(m.text).toContain("va adjunto en PDF");
  });

  it("con LIQUIDACION_EMAIL_ADJUNTAR_PDF=false NO adjunta y remite al portal autenticado", async () => {
    vi.stubEnv("LIQUIDACION_EMAIL_ADJUNTAR_PDF", "false");
    const r = await enviarEmailLiquidacion(params());
    expect(r).toEqual({ ok: true, messageId: "msg_1", adjuntoIncluido: false });
    const m = enviado();
    expect(m.attachments).toBeUndefined();
    expect(m.html).toContain("no viaja adjunto");
    expect(m.text).toContain("no va adjunto");
  });

  it("sin bytes de PDF tampoco hay adjunto, aunque esté habilitado", async () => {
    const r = await enviarEmailLiquidacion(params({ pdfBuffer: undefined }));
    expect(r.adjuntoIncluido).toBe(false);
    expect(enviado().attachments).toBeUndefined();
  });

  it("escapa en el HTML los textos escritos por personas (nombre, organización, código)", async () => {
    await enviarEmailLiquidacion(
      params({
        trabajadorNombre: `<script>alert("x")</script> O'Brien & Hijos`,
        organizacionNombre: "Obras <b>Sur</b>",
        codigoVerificacion: `"><img src=x>`,
      }),
    );
    const { html, text } = enviado();
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>Sur</b>");
    expect(html).not.toContain("<img src=x>");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; O&#39;Brien &amp; Hijos");
    expect(html).toContain("Obras &lt;b&gt;Sur&lt;/b&gt;");
    // El texto plano no es HTML: va sin escapar.
    expect(text).toContain(`<script>alert("x")</script> O'Brien & Hijos`);
  });

  it("escapa también el período, el líquido, el destinatario y el enlace al portal (no solo los nombres)", async () => {
    await enviarEmailLiquidacion(
      params({
        periodo: "<i>2026</i>",
        liquidoFormateado: '$1 <b>"mil"</b>',
        destinatario: 'x"><img src=x>@correo.cl',
        portalUrl: 'https://app.obrapro.cl/p?a=1"><script>1</script>',
      }),
    );
    const { html } = enviado();
    for (const vivo of ["<script>", "<img src=x>", "<b>", "<i>"]) expect(html).not.toContain(vivo);
    expect(html).toContain("&lt;i&gt;2026&lt;/i&gt;");
    expect(html).toContain("$1 &lt;b&gt;&quot;mil&quot;&lt;/b&gt;");
    expect(html).toContain("x&quot;&gt;&lt;img src=x&gt;@correo.cl");
    expect(html).toContain('href="https://app.obrapro.cl/p?a=1&quot;&gt;&lt;script&gt;1&lt;/script&gt;"');
  });

  it("con datos normales el texto visible no cambia: acentos intactos, `&` y comillas como entidades, asunto y texto plano sin escapar", async () => {
    await enviarEmailLiquidacion(
      params({
        trabajadorNombre: "María Núñez",
        organizacionNombre: 'Constructora "Los Álamos" & Hijos',
      }),
    );
    const { html, subject, text } = enviado();
    expect(html).toContain("Hola, María Núñez");
    expect(html).toContain("Constructora &quot;Los Álamos&quot; &amp; Hijos");
    expect(html).not.toContain("&amp;amp;");
    expect(html).not.toMatch(/&(?:[aeiou]acute|ntilde);/i);
    expect(subject).toBe('Tu liquidación de sueldo de octubre de 2026 — Constructora "Los Álamos" & Hijos');
    expect(text).toContain('Si detectas un error, habla con Recursos Humanos de Constructora "Los Álamos" & Hijos antes de firmar.');
  });
});

describe("enviarEmailLiquidacion — fallos del proveedor (nunca lanzan)", () => {
  it("si Resend devuelve error, ok:false con su mensaje y sin marcar adjunto", async () => {
    h.send.mockResolvedValue({ data: null, error: { message: "dominio no verificado" } });
    const r = await enviarEmailLiquidacion(params());
    expect(r).toEqual({ ok: false, error: "dominio no verificado", adjuntoIncluido: false });
    expect(console.error).toHaveBeenCalled();
  });

  it("si Resend lanza una excepción, ok:false con el texto del error", async () => {
    h.send.mockRejectedValue(new Error("socket hang up"));
    const r = await enviarEmailLiquidacion(params());
    expect(r.ok).toBe(false);
    expect(r.error).toContain("socket hang up");
    expect(r.adjuntoIncluido).toBe(false);
  });

  it("una respuesta sin data todavía cuenta como enviada (sin id de mensaje)", async () => {
    h.send.mockResolvedValue({ data: null, error: null });
    const r = await enviarEmailLiquidacion(params());
    expect(r).toEqual({ ok: true, messageId: undefined, adjuntoIncluido: true });
  });
});
