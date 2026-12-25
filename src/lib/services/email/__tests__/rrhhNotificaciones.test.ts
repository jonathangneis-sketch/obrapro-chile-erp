import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * Notificaciones de RRHH por correo. Se prueba qué se manda, a quién y con qué
 * asunto, el formato de montos y plazos y el tratamiento de los casos vacíos.
 * No se afirma nada sobre los plazos legales que mencionan los textos fijos.
 */
const h = vi.hoisted(() => ({ enviar: vi.fn() }));

vi.mock("../enviarEmail", () => ({
  enviarEmail: (...a: unknown[]) => h.enviar(...a),
}));

import {
  notificarContratoCreado,
  notificarFiniquito,
  notificarLiquidacion,
  notificarSolicitudArcopRecibida,
  notificarSolicitudArcopResuelta,
  notificarVacacionesAprobadas,
  notificarVacacionesRechazadas,
  notificarVencimientosEmpleador,
  type AlertaResumenEmail,
} from "../rrhhNotificaciones";

const llamada = () => {
  const [destinatario, asunto, html, etiqueta] = h.enviar.mock.calls[0] as [string, string, string, string];
  return { destinatario, asunto, html, etiqueta };
};

const alerta = (over: Partial<AlertaResumenEmail> = {}): AlertaResumenEmail => ({
  trabajadorNombre: "Ana Pérez",
  rut: "11.111.111-1",
  tipo: "contrato",
  detalle: "Contrato a plazo fijo por vencer",
  diasRestantes: 5,
  nivel: "critico",
  accionSugerida: "Renovar o finiquitar",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.enviar.mockResolvedValue({ ok: true, messageId: "m1" });
});

describe("liquidación disponible", () => {
  it("avisa al trabajador con el líquido en pesos chilenos y el enlace al portal", async () => {
    const r = await notificarLiquidacion({
      destinatario: "ana@correo.cl",
      nombreTrabajador: "Ana Pérez",
      periodo: "2026-10",
      alcanceLiquido: 1_234_567,
      portalUrl: "https://app.obrapro.cl/portal",
    });
    expect(r).toEqual({ ok: true, messageId: "m1" });
    const m = llamada();
    expect(m.destinatario).toBe("ana@correo.cl");
    expect(m.asunto).toBe("Tu liquidación de 2026-10 está disponible — ObraPro");
    expect(m.etiqueta).toBe("rrhhEmail");
    expect(m.html).toContain("$1.234.567");
    expect(m.html).toContain("Hola, Ana Pérez");
    expect(m.html).toContain('href="https://app.obrapro.cl/portal"');
  });

  it("el monto se redondea al peso (mitad hacia arriba) y no muestra decimales", async () => {
    const enviarCon = async (alcanceLiquido: number) => {
      h.enviar.mockClear();
      await notificarLiquidacion({ destinatario: "a@b.cl", nombreTrabajador: "A", periodo: "2026-10", alcanceLiquido, portalUrl: "u" });
      return llamada().html;
    };
    expect(await enviarCon(1_000_000.5)).toContain("$1.000.001");
    expect(await enviarCon(999.4)).toContain("$999<");
    expect(await enviarCon(0)).toContain("$0<");
  });

  it("devuelve tal cual el resultado del envío, también cuando falla", async () => {
    h.enviar.mockResolvedValue({ ok: false, error: "RESEND_API_KEY no configurada" });
    const r = await notificarLiquidacion({ destinatario: "a@b.cl", nombreTrabajador: "A", periodo: "2026-10", alcanceLiquido: 1, portalUrl: "u" });
    expect(r).toEqual({ ok: false, error: "RESEND_API_KEY no configurada" });
  });
});

describe("vacaciones", () => {
  const base = { destinatario: "ana@correo.cl", nombreTrabajador: "Ana", fechaInicio: "2026-12-01", fechaFin: "2026-12-12", diasHabiles: 10 };

  it("aprobadas: muestra período, días y saldo, y el enlace al comprobante", async () => {
    await notificarVacacionesAprobadas({ ...base, saldoRestante: 7.5, comprobanteUrl: "https://app/comprobante/1" });
    const m = llamada();
    expect(m.asunto).toBe("Tu solicitud de vacaciones fue aprobada — ObraPro");
    expect(m.html).toContain("2026-12-01 → 2026-12-12");
    expect(m.html).toContain("10 días");
    expect(m.html).toContain("7.5 días disponibles");
    expect(m.html).toContain('href="https://app/comprobante/1"');
  });

  it("rechazadas: aclara que el saldo no cambia y solo muestra el motivo si lo hay", async () => {
    await notificarVacacionesRechazadas({ ...base, portalUrl: "https://app/portal", motivo: "Cierre de faena" });
    const conMotivo = llamada();
    expect(conMotivo.asunto).toBe("Tu solicitud de vacaciones fue rechazada — ObraPro");
    expect(conMotivo.html).toContain("Cierre de faena");
    expect(conMotivo.html).toContain("no se vio afectado");

    h.enviar.mockClear();
    await notificarVacacionesRechazadas({ ...base, portalUrl: "https://app/portal" });
    expect(llamada().html).not.toContain("Motivo:");

    h.enviar.mockClear();
    await notificarVacacionesRechazadas({ ...base, portalUrl: "https://app/portal", motivo: "" });
    expect(llamada().html).not.toContain("Motivo:");
  });
});

describe("vencimientos para el empleador", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 02:30 UTC del 18-nov = 23:30 del 17-nov en Chile.
    vi.setSystemTime(new Date("2026-11-18T02:30:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  const params = (alertas: AlertaResumenEmail[]) => ({
    destinatario: "rrhh@empresa.cl",
    empresaNombre: "Constructora Sur",
    alertas,
    panelUrl: "https://app/panel",
  });

  it("sin alertas NO manda correo y responde ok (no genera ruido)", async () => {
    expect(await notificarVencimientosEmpleador(params([]))).toEqual({ ok: true, messageId: "no-alertas" });
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("el asunto concuerda en singular y plural con la cantidad de alertas", async () => {
    await notificarVencimientosEmpleador(params([alerta()]));
    expect(llamada().asunto).toBe("⚠ 1 alerta RRHH pendiente — Constructora Sur");
    h.enviar.mockClear();
    await notificarVencimientosEmpleador(params([alerta(), alerta(), alerta()]));
    expect(llamada().asunto).toBe("⚠ 3 alertas RRHH pendientes — Constructora Sur");
  });

  it("la cabecera usa la fecha de Chile (17-11, no el 18 de UTC)", async () => {
    await notificarVencimientosEmpleador(params([alerta()]));
    const { html } = llamada();
    expect(html).toContain("17 de noviembre de 2026");
    expect(html).not.toContain("18 de noviembre de 2026");
  });

  it("cada alerta sale en su fila con nivel en palabras y plazo legible", async () => {
    await notificarVencimientosEmpleador(
      params([
        alerta({ trabajadorNombre: "Vencida", nivel: "vencido", diasRestantes: -3 }),
        alerta({ trabajadorNombre: "Crítica", nivel: "critico", diasRestantes: 2 }),
        alerta({ trabajadorNombre: "Urgente", nivel: "urgente", diasRestantes: 10 }),
        alerta({ trabajadorNombre: "Próxima", nivel: "proximo", diasRestantes: 25 }),
        alerta({ trabajadorNombre: "SinPlazo", nivel: "desconocido", diasRestantes: null }),
      ]),
    );
    const { html } = llamada();
    for (const parte of ["VENCIDO", "CRÍTICO", "URGENTE", "PRÓXIMO", "DESCONOCIDO", "Venció hace 3 días", "2 días", "10 días", "25 días"]) {
      expect(html).toContain(parte);
    }
    const filaSinPlazo = html.split("<tr ").find((f) => f.includes("SinPlazo"))!;
    expect(filaSinPlazo).toContain(">—<");
  });

  it("el plural de días: 1 día, 2 días", async () => {
    await notificarVencimientosEmpleador(
      params([alerta({ trabajadorNombre: "Uno", diasRestantes: 1 }), alerta({ trabajadorNombre: "Ayer", nivel: "vencido", diasRestantes: -1 })]),
    );
    const { html } = llamada();
    expect(html).toContain(">1 día<");
    expect(html).toContain("Venció hace 1 día<");
    expect(html).not.toContain("1 días");
  });

  it("el nivel desconocido usa un color neutro, no uno de alerta", async () => {
    await notificarVencimientosEmpleador(params([alerta({ nivel: "otro" })]));
    expect(llamada().html).toMatch(/color:#55554F;[^"]*">&#9679;&nbsp;OTRO</); // etiqueta gris neutra
  });

  it("incluye la cantidad de alertas en el cuerpo y el enlace al panel", async () => {
    await notificarVencimientosEmpleador(params([alerta(), alerta()]));
    const { html } = llamada();
    expect(html).toMatch(/<strong[^>]*>2 alertas<\/strong>/);
    expect(html).toContain('href="https://app/panel"');
  });
});

describe("derechos ARCOP", () => {
  it("solicitud recibida: va al responsable de RRHH con el derecho y el nombre en el asunto", async () => {
    await notificarSolicitudArcopRecibida({
      destinatario: "rrhh@empresa.cl",
      empresaNombre: "Constructora Sur",
      trabajadorNombre: "Ana Pérez",
      trabajadorRut: "11.111.111-1",
      derechoLabel: "Rectificación",
      detalle: "Mi dirección está mal",
      fechaLimiteTexto: "17-12-2026",
      panelUrl: "https://app/panel",
    });
    const m = llamada();
    expect(m.destinatario).toBe("rrhh@empresa.cl");
    expect(m.asunto).toBe("Nueva solicitud de Rectificación — Ana Pérez");
    expect(m.html).toContain("Mi dirección está mal");
    expect(m.html).toContain("17-12-2026");
    expect(m.html).toContain("11.111.111-1");
  });

  it("respuesta: el tono y la etiqueta cambian si fue acogida o rechazada", async () => {
    const base = { destinatario: "ana@correo.cl", nombreTrabajador: "Ana", derechoLabel: "Oposición", respuesta: "Resolución de RRHH", portalUrl: "https://app/portal" };
    await notificarSolicitudArcopResuelta({ ...base, acogida: true });
    const acogida = llamada();
    expect(acogida.asunto).toBe("Tu solicitud de Oposición fue respondida — ObraPro");
    expect(acogida.html).toContain(">Acogida<");
    expect(acogida.html).toContain("#15803D"); // tono "todo en orden"

    h.enviar.mockClear();
    await notificarSolicitudArcopResuelta({ ...base, acogida: false });
    const rechazada = llamada();
    expect(rechazada.html).toContain(">Rechazada<");
    expect(rechazada.html).toContain("#B45309"); // tono "requiere atención"
    expect(rechazada.html).toContain("Resolución de RRHH");
  });
});

describe("finiquito y contrato", () => {
  it("finiquito: asunto con la empresa y monto total en pesos", async () => {
    await notificarFiniquito({
      destinatario: "ana@correo.cl",
      nombreTrabajador: "Ana",
      empresaNombre: "Constructora Sur",
      fechaTermino: "2026-11-30",
      causalLabel: "Necesidades de la empresa",
      montoTotal: 2_450_000,
      portalUrl: "https://app/portal",
    });
    const m = llamada();
    expect(m.asunto).toBe("Tu finiquito laboral está disponible — Constructora Sur");
    expect(m.html).toContain("$2.450.000");
    expect(m.html).toContain("2026-11-30");
    expect(m.html).toContain("Necesidades de la empresa");
  });

  it("contrato: asunto con la empresa y datos del cargo", async () => {
    await notificarContratoCreado({
      destinatario: "ana@correo.cl",
      nombreTrabajador: "Ana",
      empresaNombre: "Constructora Sur",
      tipoContrato: "Plazo fijo",
      cargo: "Maestro de primera",
      fechaInicio: "2026-12-01",
      portalUrl: "https://app/portal",
    });
    const m = llamada();
    expect(m.asunto).toBe("Tu contrato de trabajo en Constructora Sur está listo para firmar");
    expect(m.html).toContain("Plazo fijo");
    expect(m.html).toContain("Maestro de primera");
    expect(m.html).toContain("2026-12-01");
  });
});

describe("textos escritos por personas", () => {
  const MALO = '<img src=x onerror="alert(1)">';
  const MALO_ESCAPADO = "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;";

  // Los campos de texto libre los escriben personas: el `detalle` de una solicitud
  // ARCOP lo redacta el trabajador y llega al correo del responsable de RRHH; el
  // `motivo` del rechazo y la `respuesta` los redacta RRHH y llegan al
  // trabajador; los nombres vienen de la ficha. Un `<img …>` o un `<a href>`
  // quedaría como HTML vivo en un correo con la marca de ObraPro (phishing), así
  // que todo lo que se interpola en el HTML se escapa (`& < > " '`).
  it.each([
    [
      "ARCOP recibida (detalle escrito por el trabajador)",
      () =>
        notificarSolicitudArcopRecibida({
          destinatario: "rrhh@e.cl", empresaNombre: "E", trabajadorNombre: "T", trabajadorRut: "1-9",
          derechoLabel: "Rectificación", detalle: MALO, fechaLimiteTexto: "x", panelUrl: "u",
        }),
    ],
    [
      "ARCOP respuesta (texto de RRHH)",
      () =>
        notificarSolicitudArcopResuelta({
          destinatario: "t@e.cl", nombreTrabajador: "T", derechoLabel: "Oposición", acogida: true, respuesta: MALO, portalUrl: "u",
        }),
    ],
    [
      "vacaciones rechazadas (motivo)",
      () =>
        notificarVacacionesRechazadas({
          destinatario: "t@e.cl", nombreTrabajador: "T", fechaInicio: "a", fechaFin: "b", diasHabiles: 1, motivo: MALO, portalUrl: "u",
        }),
    ],
    [
      "nombre del trabajador en la liquidación",
      () => notificarLiquidacion({ destinatario: "t@e.cl", nombreTrabajador: MALO, periodo: "2026-10", alcanceLiquido: 1, portalUrl: "u" }),
    ],
    [
      "contrato (cargo)",
      () =>
        notificarContratoCreado({
          destinatario: "t@e.cl", nombreTrabajador: "T", empresaNombre: "E", tipoContrato: "x", cargo: MALO, fechaInicio: "a", portalUrl: "u",
        }),
    ],
  ])("escapa el HTML en %s", async (_nombre, enviar) => {
    await enviar();
    const { html } = llamada();
    expect(html).not.toContain(MALO);
    expect(html).toContain(MALO_ESCAPADO);
  });

  // Un texto distinto por campo, para saber CUÁL se escapó: lleva <script>,
  // comillas dobles y simples, `&` y acentos.
  const hostil = (campo: string) => `<script>alert("${campo}")</script> Muñoz & O'Brien`;
  const escapado = (campo: string) =>
    `&lt;script&gt;alert(&quot;${campo}&quot;)&lt;/script&gt; Muñoz &amp; O&#39;Brien`;

  const CASOS: Array<{ nombre: string; campos: string[]; enviar: () => Promise<unknown> }> = [
    {
      nombre: "liquidación disponible",
      campos: ["nombreTrabajador", "periodo"],
      enviar: () =>
        notificarLiquidacion({
          destinatario: "t@e.cl",
          nombreTrabajador: hostil("nombreTrabajador"),
          periodo: hostil("periodo"),
          alcanceLiquido: 1,
          portalUrl: "https://app/portal",
        }),
    },
    {
      nombre: "vacaciones aprobadas",
      campos: ["nombreTrabajador", "fechaInicio", "fechaFin"],
      enviar: () =>
        notificarVacacionesAprobadas({
          destinatario: "t@e.cl",
          nombreTrabajador: hostil("nombreTrabajador"),
          fechaInicio: hostil("fechaInicio"),
          fechaFin: hostil("fechaFin"),
          diasHabiles: 10,
          saldoRestante: 5,
          comprobanteUrl: "https://app/comprobante/1",
        }),
    },
    {
      nombre: "vacaciones rechazadas",
      campos: ["nombreTrabajador", "fechaInicio", "fechaFin", "motivo"],
      enviar: () =>
        notificarVacacionesRechazadas({
          destinatario: "t@e.cl",
          nombreTrabajador: hostil("nombreTrabajador"),
          fechaInicio: hostil("fechaInicio"),
          fechaFin: hostil("fechaFin"),
          diasHabiles: 3,
          motivo: hostil("motivo"),
          portalUrl: "https://app/portal",
        }),
    },
    {
      nombre: "vencimientos para el empleador",
      campos: ["empresaNombre", "trabajadorNombre", "rut", "detalle", "accionSugerida"],
      enviar: () =>
        notificarVencimientosEmpleador({
          destinatario: "rrhh@e.cl",
          empresaNombre: hostil("empresaNombre"),
          alertas: [
            alerta({
              trabajadorNombre: hostil("trabajadorNombre"),
              rut: hostil("rut"),
              detalle: hostil("detalle"),
              accionSugerida: hostil("accionSugerida"),
            }),
          ],
          panelUrl: "https://app/panel",
        }),
    },
    {
      nombre: "ARCOP recibida",
      campos: ["empresaNombre", "trabajadorNombre", "trabajadorRut", "derechoLabel", "detalle", "fechaLimiteTexto"],
      enviar: () =>
        notificarSolicitudArcopRecibida({
          destinatario: "rrhh@e.cl",
          empresaNombre: hostil("empresaNombre"),
          trabajadorNombre: hostil("trabajadorNombre"),
          trabajadorRut: hostil("trabajadorRut"),
          derechoLabel: hostil("derechoLabel"),
          detalle: hostil("detalle"),
          fechaLimiteTexto: hostil("fechaLimiteTexto"),
          panelUrl: "https://app/panel",
        }),
    },
    {
      nombre: "ARCOP respuesta",
      campos: ["nombreTrabajador", "derechoLabel", "respuesta"],
      enviar: () =>
        notificarSolicitudArcopResuelta({
          destinatario: "t@e.cl",
          nombreTrabajador: hostil("nombreTrabajador"),
          derechoLabel: hostil("derechoLabel"),
          acogida: false,
          respuesta: hostil("respuesta"),
          portalUrl: "https://app/portal",
        }),
    },
    {
      nombre: "finiquito",
      campos: ["nombreTrabajador", "empresaNombre", "fechaTermino", "causalLabel"],
      enviar: () =>
        notificarFiniquito({
          destinatario: "t@e.cl",
          nombreTrabajador: hostil("nombreTrabajador"),
          empresaNombre: hostil("empresaNombre"),
          fechaTermino: hostil("fechaTermino"),
          causalLabel: hostil("causalLabel"),
          montoTotal: 1_000_000,
          portalUrl: "https://app/portal",
        }),
    },
    {
      nombre: "contrato",
      campos: ["nombreTrabajador", "empresaNombre", "tipoContrato", "cargo", "fechaInicio"],
      enviar: () =>
        notificarContratoCreado({
          destinatario: "t@e.cl",
          nombreTrabajador: hostil("nombreTrabajador"),
          empresaNombre: hostil("empresaNombre"),
          tipoContrato: hostil("tipoContrato"),
          cargo: hostil("cargo"),
          fechaInicio: hostil("fechaInicio"),
          portalUrl: "https://app/portal",
        }),
    },
  ];

  it.each(CASOS)("$nombre: escapa cada texto interpolado (<script>, comillas, &) y deja los acentos", async ({ campos, enviar }) => {
    await enviar();
    const { html } = llamada();
    expect(html).not.toContain("<script>");
    for (const campo of campos) expect(html).toContain(escapado(campo));
  });

  it("vencimientos: el nivel desconocido sale en mayúsculas y también escapado", async () => {
    await notificarVencimientosEmpleador({
      destinatario: "rrhh@e.cl",
      empresaNombre: "E",
      alertas: [alerta({ nivel: "<b>x</b>" })],
      panelUrl: "https://app/panel",
    });
    const { html } = llamada();
    expect(html).not.toContain("<B>X</B>");
    expect(html).toContain("&lt;B&gt;X&lt;/B&gt;");
  });

  it("el asunto NO se escapa (no es HTML): un `&` o una comilla se leen tal como se escribieron", async () => {
    const empresaNombre = `Muñoz & O'Brien "Sur"`;
    await notificarContratoCreado({
      destinatario: "t@e.cl",
      nombreTrabajador: "T",
      empresaNombre,
      tipoContrato: "x",
      cargo: "y",
      fechaInicio: "a",
      portalUrl: "u",
    });
    expect(llamada().asunto).toBe(`Tu contrato de trabajo en ${empresaNombre} está listo para firmar`);

    h.enviar.mockClear();
    await notificarFiniquito({
      destinatario: "t@e.cl",
      nombreTrabajador: "T",
      empresaNombre,
      fechaTermino: "a",
      causalLabel: "b",
      montoTotal: 1,
      portalUrl: "u",
    });
    expect(llamada().asunto).toBe(`Tu finiquito laboral está disponible — ${empresaNombre}`);
  });

  it("con datos normales el texto visible no cambia: acentos intactos y `&`/comillas como entidades que el lector ve como siempre", async () => {
    await notificarFiniquito({
      destinatario: "t@e.cl",
      nombreTrabajador: "María Núñez",
      empresaNombre: `Muñoz & Hijos "Los Álamos" Ltda.`,
      fechaTermino: "30-11-2026",
      causalLabel: "Necesidades de la empresa, Art. 161",
      montoTotal: 1_500_000,
      portalUrl: "https://app/portal",
    });
    const { html } = llamada();
    expect(html).toContain("Hola, María Núñez");
    expect(html).toContain("Muñoz &amp; Hijos &quot;Los Álamos&quot; Ltda.");
    expect(html).toContain("Necesidades de la empresa, Art. 161");
    expect(html).toContain("$1.500.000");
    expect(html).not.toContain("&amp;amp;");
    expect(html).not.toMatch(/&(?:[aeiou]acute|ntilde);/i);
  });

  it("el detalle conserva sus saltos de línea (la plantilla usa white-space:pre-wrap)", async () => {
    await notificarSolicitudArcopRecibida({
      destinatario: "rrhh@e.cl",
      empresaNombre: "E",
      trabajadorNombre: "T",
      trabajadorRut: "1-9",
      derechoLabel: "Rectificación",
      detalle: "Línea 1\nLínea 2 & fin",
      fechaLimiteTexto: "x",
      panelUrl: "u",
    });
    expect(llamada().html).toContain("Línea 1\nLínea 2 &amp; fin");
  });

  it("los enlaces del servidor llegan completos al href (el & se escribe como &amp;, que es lo válido en HTML)", async () => {
    await notificarLiquidacion({
      destinatario: "a@b.cl",
      nombreTrabajador: "A",
      periodo: "2026-10",
      alcanceLiquido: 1,
      portalUrl: "https://app.obrapro.cl/portal?periodo=2026-10&x=1",
    });
    expect(llamada().html).toContain('href="https://app.obrapro.cl/portal?periodo=2026-10&amp;x=1"');
  });
});
