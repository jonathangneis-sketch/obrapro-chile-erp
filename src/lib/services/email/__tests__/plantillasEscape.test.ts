import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Plantillas de correo que arman HTML con textos escritos por personas y que no
 * tienen su propio archivo de pruebas: invitación a la organización, aviso de
 * denuncia Ley Karin, correos de seguridad del portal y activación del portal.
 * (`rrhhNotificaciones` y `liquidacion` tienen el suyo.)
 *
 * Qué se comprueba, igual en todas:
 *  - nada de lo escrito por personas queda como HTML vivo (`<script>`, `<img>`,
 *    comillas que cierren un atributo);
 *  - con datos normales el texto visible es el mismo (acentos intactos, un `&` o
 *    una comilla salen como entidad y el lector los ve como siempre);
 *  - el asunto y el texto plano NO son HTML: van sin escapar.
 */
const h = vi.hoisted(() => ({ send: vi.fn(), enviar: vi.fn() }));

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: (...a: unknown[]) => h.send(...a) };
  },
}));
vi.mock("../enviarEmail", () => ({
  enviarEmail: (...a: unknown[]) => h.enviar(...a),
}));

import { sendEmailInvitacion } from "../invitacion";
import { notificarDenunciaKarinRecibida } from "../leyKarin";
import { enviarEmailInvitacionPortal } from "../portalTrabajador";
import { enviarAvisoBloqueoPortal, enviarEnlaceRecuperacionPortal } from "../portalSeguridad";

// Un texto distinto por campo, para saber CUÁL se escapó: lleva <script>, comillas
// dobles y simples, `&` y acentos.
const hostil = (campo: string) => `<script>alert("${campo}")</script> Muñoz & O'Brien`;
const escapado = (campo: string) =>
  `&lt;script&gt;alert(&quot;${campo}&quot;)&lt;/script&gt; Muñoz &amp; O&#39;Brien`;

/** Lo que se le entregó a Resend (invitación y activación del portal). */
const porResend = () =>
  h.send.mock.calls[0][0] as { to: string; subject: string; html: string; text?: string };

/** Lo que se le entregó a `enviarEmail` (Ley Karin y correos de seguridad del portal). */
const porEnviarEmail = () => {
  const [destinatario, asunto, html, etiqueta] = h.enviar.mock.calls[0] as [string, string, string, string];
  return { destinatario, asunto, html, etiqueta };
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("RESEND_API_KEY", "re_clave_de_prueba");
  h.send.mockResolvedValue({ data: { id: "msg_1" }, error: null });
  h.enviar.mockResolvedValue({ ok: true });
});
afterEach(() => vi.unstubAllEnvs());

describe("invitación a la organización", () => {
  const params = (over: Partial<Parameters<typeof sendEmailInvitacion>[0]> = {}) => ({
    destinatario: "ana@correo.cl",
    organizacionNombre: "Constructora Sur",
    link: "https://app.obrapro.cl/unirse?token=abc",
    expiresAt: "2026-12-01T12:00:00.000Z",
    ...over,
  });

  it("escapa el nombre de la organización en el título y el encabezado; el asunto va como texto", async () => {
    await sendEmailInvitacion(params({ organizacionNombre: hostil("organizacionNombre") }));
    const { html, subject } = porResend();
    expect(html).not.toContain("<script>");
    expect(html).toContain(`<title>Invitación a ${escapado("organizacionNombre")} — ObraPro</title>`);
    expect(html).toContain(`<span style="color:#15448C;">${escapado("organizacionNombre")}</span>`);
    expect(subject).toBe(`Te invitaron a ${hostil("organizacionNombre")} en ObraPro`);
  });

  it("escapa el correo del invitado, también dentro del href del mailto", async () => {
    await sendEmailInvitacion(params({ destinatario: 'a"><img src=x onerror=alert(1)>@correo.cl' }));
    const { html } = porResend();
    expect(html).not.toMatch(/<img(?![^>]*obrapro-email\.png)/); // el único <img> permitido es el logo
    expect(html).toContain('href="mailto:a&quot;&gt;&lt;img src=x onerror=alert(1)&gt;@correo.cl"');
  });

  it("el enlace que arma el servidor va tal cual en los href y escapado en el texto visible", async () => {
    await sendEmailInvitacion(params({ link: "https://app.obrapro.cl/unirse?token=abc&x=1" }));
    const { html } = porResend();
    expect(html).toContain('href="https://app.obrapro.cl/unirse?token=abc&x=1"');
    expect(html).toContain(">https://app.obrapro.cl/unirse?token=abc&amp;x=1</a>");
  });

  it("con datos normales el texto visible no cambia", async () => {
    await sendEmailInvitacion(params({ organizacionNombre: "Constructora Muñoz & Hijos Ltda." }));
    const { html, subject, to } = porResend();
    expect(to).toBe("ana@correo.cl");
    expect(html).toContain("Invitación a Constructora Muñoz &amp; Hijos Ltda. — ObraPro");
    expect(html).toContain("mailto:ana@correo.cl");
    expect(html).not.toContain("&amp;amp;");
    expect(subject).toBe("Te invitaron a Constructora Muñoz & Hijos Ltda. en ObraPro");
  });
});

describe("aviso de denuncia Ley Karin", () => {
  const params = (over: Partial<Parameters<typeof notificarDenunciaKarinRecibida>[0]> = {}) => ({
    destinatario: "rrhh@empresa.cl",
    empresaNombre: "Constructora Sur",
    tipoLabel: "Acoso laboral",
    tokenSeguimiento: "KARIN-2026-ABCDE",
    descripcion: "Descripción de los hechos",
    anonima: false,
    fecha: "17-11-2026",
    panelUrl: "https://app.obrapro.cl/dashboard/rrhh/ley-karin",
    ...over,
  });

  it("escapa todo lo que se interpola: empresa, tipo, fecha, código y descripción", async () => {
    const campos = ["empresaNombre", "tipoLabel", "fecha", "tokenSeguimiento", "descripcion"] as const;
    await notificarDenunciaKarinRecibida(
      params({
        empresaNombre: hostil("empresaNombre"),
        tipoLabel: hostil("tipoLabel"),
        fecha: hostil("fecha"),
        tokenSeguimiento: hostil("tokenSeguimiento"),
        descripcion: hostil("descripcion"),
      }),
    );
    const { html, asunto, destinatario, etiqueta } = porEnviarEmail();
    expect(html).not.toContain("<script>");
    for (const campo of campos) expect(html).toContain(escapado(campo));
    expect(destinatario).toBe("rrhh@empresa.cl");
    expect(etiqueta).toBe("leyKarinEmail");
    // El asunto no es HTML: sin escapar.
    expect(asunto).toBe(`Denuncia Ley Karin recibida - ${hostil("empresaNombre")}`);
  });

  it("la descripción se recorta a 1200 caracteres ANTES de escapar: no se parte una entidad", async () => {
    await notificarDenunciaKarinRecibida(params({ descripcion: "&".repeat(1300) }));
    const { html } = porEnviarEmail();
    expect(html).toContain("&amp;".repeat(1200));
    expect(html).not.toContain("&amp;".repeat(1201));
  });

  it("con datos normales el texto visible no cambia y el enlace del panel va tal cual", async () => {
    await notificarDenunciaKarinRecibida(
      params({
        empresaNombre: "Muñoz & Hijos Ltda.",
        descripcion: "Me gritó delante de todos; dijo que 'no sirvo para nada' & más.\nSegunda línea.",
        anonima: true,
        panelUrl: "https://app.obrapro.cl/dashboard/rrhh/ley-karin?x=1&y=2",
      }),
    );
    const { html } = porEnviarEmail();
    expect(html).toMatch(/<strong[^>]*>Muñoz &amp; Hijos Ltda\.<\/strong>/);
    expect(html).toContain("dijo que &#39;no sirvo para nada&#39; &amp; más.\nSegunda línea.");
    expect(html).toContain("Pidió que su identidad no se comunique (anónimo)");
    expect(html).toContain("KARIN-2026-ABCDE");
    expect(html).toContain('href="https://app.obrapro.cl/dashboard/rrhh/ley-karin?x=1&amp;y=2"');
    expect(html).not.toContain("&amp;amp;");
  });
});

describe("correos de seguridad del portal", () => {
  it("el aviso de bloqueo escapa el nombre", async () => {
    await enviarAvisoBloqueoPortal("ana@correo.cl", hostil("nombre"));
    const { html, destinatario, asunto, etiqueta } = porEnviarEmail();
    expect(html).not.toContain("<script>");
    expect(html).toContain(`Hola, ${escapado("nombre")}`);
    expect(html).toContain("Hubo varios intentos fallidos");
    expect(destinatario).toBe("ana@correo.cl");
    expect(asunto).toBe("Bloqueamos temporalmente tu acceso al portal");
    expect(etiqueta).toBe("portal-bloqueo");
  });

  it("el enlace de recuperación no puede cerrar el atributo href ni abrir una etiqueta", async () => {
    await enviarEnlaceRecuperacionPortal(
      "ana@correo.cl",
      "Ana",
      'https://app.obrapro.cl/r?a=1&b=2"><script>alert(1)</script>',
    );
    const { html } = porEnviarEmail();
    expect(html).not.toContain("<script>");
    expect(html).toContain(
      'href="https://app.obrapro.cl/r?a=1&amp;b=2&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;"',
    );
  });

  it("con datos normales el texto visible no cambia y el enlace conserva su ?a=b&c=d", async () => {
    await enviarEnlaceRecuperacionPortal("ana@correo.cl", "María Núñez", "https://app.obrapro.cl/r?oob=abc&lang=es");
    const { html, asunto } = porEnviarEmail();
    expect(html).toContain("Hola, María Núñez");
    expect(html).toContain("Pediste restablecer tu contraseña");
    expect(html).toContain('href="https://app.obrapro.cl/r?oob=abc&amp;lang=es"');
    expect(asunto).toBe("Restablece tu contraseña del portal");
  });
});

describe("activación del portal del trabajador", () => {
  const params = {
    destinatario: "ana@correo.cl",
    trabajadorNombre: "Ana Pérez",
    organizacionNombre: "Constructora Sur",
    link: "https://fb.example/x?mode=resetPassword&oobCode=abc",
    portalUrl: "https://app.obrapro.cl/portal",
  };

  it("escapa nombre, organización, destinatario y enlaces en el HTML; el texto plano y el asunto van sin escapar", async () => {
    await enviarEmailInvitacionPortal({
      destinatario: 'ana"><img src=x>@correo.cl',
      trabajadorNombre: hostil("trabajadorNombre"),
      organizacionNombre: hostil("organizacionNombre"),
      link: 'https://fb.example/x?a=1&b="><script>1</script>',
      portalUrl: 'https://app.obrapro.cl/p"><script>2</script>',
    });
    const { html, text, subject } = porResend();
    expect(html).not.toContain("<script>");
    expect(html).not.toMatch(/<img(?![^>]*obrapro-email\.png)/); // el único <img> permitido es el logo
    expect(html).toContain(escapado("trabajadorNombre"));
    expect(html).toContain(escapado("organizacionNombre"));
    expect(html).toContain("por OBRA PRO a ana&quot;&gt;&lt;img src=x&gt;@correo.cl");
    expect(html).toContain('href="https://fb.example/x?a=1&amp;b=&quot;&gt;&lt;script&gt;1&lt;/script&gt;"');
    expect(text).toContain(`Hola ${hostil("trabajadorNombre")},`);
    expect(subject).toBe(`Activa tu Portal del Trabajador — ${hostil("organizacionNombre")}`);
  });

  it("con datos normales el texto visible no cambia y los enlaces salen con el & como entidad", async () => {
    await enviarEmailInvitacionPortal({
      ...params,
      trabajadorNombre: "María Núñez",
      organizacionNombre: "Muñoz & Hijos Ltda.",
    });
    const { html } = porResend();
    expect(html).toContain("Hola, María Núñez");
    expect(html).toContain("Muñoz &amp; Hijos Ltda. te habilitó tu portal");
    expect(html).toContain('href="https://fb.example/x?mode=resetPassword&amp;oobCode=abc"');
    expect(html).not.toContain("&amp;amp;");
  });
});
