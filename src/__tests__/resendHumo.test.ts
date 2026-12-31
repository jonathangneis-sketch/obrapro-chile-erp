/**
 * Contrato del SDK de Resend que usa `transporteResend.ts` (las demás pruebas
 * lo simulan, así que una actualización rota no la notarían): envío con
 * `replyTo`, clave de idempotencia, error del proveedor y lista de dominios.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { Resend } from "resend";

const responder = (cuerpo: unknown, status = 200) =>
  vi.fn<(url: string, opciones: RequestInit) => Promise<Response>>(async () =>
    new Response(JSON.stringify(cuerpo), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("SDK de Resend", () => {
  it("envía html, reply_to, adjuntos e Idempotency-Key y devuelve el id", async () => {
    const fetchFalso = responder({ id: "abc" });
    vi.stubGlobal("fetch", fetchFalso);

    const r = await new Resend("re_prueba").emails.send(
      {
        from: "ObraPro <no-reply@ejemplo.cl>",
        to: "destino@ejemplo.cl",
        subject: "Hola",
        html: "<p>Hola</p>",
        replyTo: "respuesta@ejemplo.cl",
        attachments: [{ filename: "a.txt", content: Buffer.from("x") }],
      },
      { idempotencyKey: "clave-1" },
    );

    expect(r.error).toBeNull();
    expect(r.data?.id).toBe("abc");
    const [url, opciones] = fetchFalso.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(opciones.headers).get("Idempotency-Key")).toBe("clave-1");
    const cuerpo = JSON.parse(String(opciones.body));
    expect(cuerpo.reply_to).toBe("respuesta@ejemplo.cl");
    expect(cuerpo.html).toBe("<p>Hola</p>");
    expect(cuerpo.attachments[0].filename).toBe("a.txt");
  });

  it("el rechazo llega en `error` con nombre y mensaje, sin lanzar", async () => {
    vi.stubGlobal(
      "fetch",
      responder({ name: "validation_error", message: "dominio no verificado", statusCode: 403 }, 403),
    );
    const r = await new Resend("re_prueba").emails.send({
      from: "a@ejemplo.cl",
      to: "b@ejemplo.cl",
      subject: "x",
      text: "x",
    });
    expect(r.data).toBeNull();
    expect(r.error?.name).toBe("validation_error");
    expect(r.error?.message).toBe("dominio no verificado");
  });

  it("domains.list entrega data.data", async () => {
    vi.stubGlobal("fetch", responder({ data: [{ name: "ejemplo.cl", status: "verified" }] }));
    const r = await new Resend("re_prueba").domains.list();
    expect(r.data?.data[0]).toMatchObject({ name: "ejemplo.cl", status: "verified" });
  });
});
