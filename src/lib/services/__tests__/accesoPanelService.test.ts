import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  huellasPrevias: vi.fn(),
  registrar: vi.fn(),
  listarPorUsuario: vi.fn(),
  enviarEmail: vi.fn(),
}));

vi.mock("@/lib/repositories/AccesoPanelRepository", () => ({
  accesoPanelRepository: {
    huellasPrevias: (...a: unknown[]) => h.huellasPrevias(...a),
    registrar: (...a: unknown[]) => h.registrar(...a),
    listarPorUsuario: (...a: unknown[]) => h.listarPorUsuario(...a),
  },
}));
vi.mock("@/lib/services/email/enviarEmail", () => ({
  enviarEmail: (...a: unknown[]) => h.enviarEmail(...a),
}));

import { registrarAccesoPanel, listarAccesosPanel } from "../accesoPanelService";
import { huellaDeDispositivo, MAX_UA } from "@/lib/auth/registroAccesos";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0";
const AHORA = new Date("2026-11-18T02:30:00Z"); // en Chile todavía es 17-nov, 23:30

const datos = (over: Record<string, unknown> = {}) => ({
  uid: "u1",
  email: "ana@empresa.cl" as string | null,
  ip: "190.1.2.3" as string | null,
  userAgent: UA as string | null,
  proveedor: "password" as string | null,
  ahora: AHORA,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.huellasPrevias.mockResolvedValue([]);
  h.registrar.mockResolvedValue(undefined);
  h.enviarEmail.mockResolvedValue({ ok: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("registrarAccesoPanel — dispositivo nuevo", () => {
  it("guarda el acceso y avisa por correo al dueño de la cuenta", async () => {
    const acceso = await registrarAccesoPanel(datos());
    expect(acceso).toMatchObject({
      uid: "u1",
      email: "ana@empresa.cl",
      ip: "190.1.2.3",
      userAgent: UA,
      huellaDispositivo: huellaDeDispositivo(UA),
      dispositivoConocido: false,
      proveedor: "password",
      fecha: "2026-11-18T02:30:00.000Z",
    });
    expect(h.huellasPrevias).toHaveBeenCalledWith("u1");
    expect(h.registrar).toHaveBeenCalledWith(acceso);

    expect(h.enviarEmail).toHaveBeenCalledTimes(1);
    const [para, asunto, html, etiqueta] = h.enviarEmail.mock.calls[0];
    expect(para).toBe("ana@empresa.cl");
    expect(asunto).toBe("Nuevo inicio de sesión en tu cuenta de ObraPro");
    expect(etiqueta).toBe("email:acceso-nuevo");
    expect(html).toContain("190.1.2.3");
    expect(html).toContain(UA);
  });

  it("el aviso muestra la fecha en hora de Chile (17-11, no el 18 de UTC)", async () => {
    await registrarAccesoPanel(datos());
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html).toContain("17-11-2026");
    expect(html).not.toContain("18-11-2026");
  });

  it("el aviso usa la plantilla de ObraPro, en español, con el dispositivo en su propio párrafo", async () => {
    await registrarAccesoPanel(datos());
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(html).toContain('<html lang="es">');
    expect(html).toMatch(/>Dispositivo: [^<]*<\/p>/);
    expect(html).toContain("Nuevo inicio de sesión en tu cuenta de ObraPro");
  });

  it("sin IP el aviso no inventa una", async () => {
    await registrarAccesoPanel(datos({ ip: null }));
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html).not.toContain("desde la IP");
  });

  it("sin correo en la cuenta no hay a quién avisar, pero el acceso igual se guarda", async () => {
    const acceso = await registrarAccesoPanel(datos({ email: null }));
    expect(acceso).not.toBeNull();
    expect(h.registrar).toHaveBeenCalledTimes(1);
    expect(h.enviarEmail).not.toHaveBeenCalled();
  });

  it("recorta el user-agent a MAX_UA antes de guardarlo", async () => {
    const largo = "X".repeat(MAX_UA + 80);
    const acceso = await registrarAccesoPanel(datos({ userAgent: largo }));
    expect(acceso?.userAgent).toHaveLength(MAX_UA);
  });

  // El aviso arma el HTML con el user-agent y la IP, que controla quien inicia
  // sesión (son cabeceras), y el correo llega al DUEÑO de la cuenta con el sello
  // «Nuevo inicio de sesión en tu cuenta de ObraPro»: con un user-agent como
  // `<a href="https://falso">cambia tu clave</a>` quien tenga la contraseña
  // robada inyectaría un enlace de phishing en un correo de seguridad legítimo.
  // Por eso se escapa `& < > " '` antes de armar el HTML.
  it("escapa el user-agent antes de meterlo en el HTML del aviso", async () => {
    const malo = '<a href="https://falso.example">cambia tu clave</a>';
    await registrarAccesoPanel(datos({ userAgent: malo }));
    const html = h.enviarEmail.mock.calls[0][2] as string;
    // El pie de la plantilla lleva sus propios enlaces; lo que no debe existir es el enlace del user-agent.
    expect(html).not.toContain('<a href="https://falso.example"');
    expect(html).toContain("&lt;a href");
    expect(html).toContain(
      "Dispositivo: &lt;a href=&quot;https://falso.example&quot;&gt;cambia tu clave&lt;/a&gt;",
    );
  });

  it("un user-agent con <script>, comillas y & no deja HTML vivo", async () => {
    await registrarAccesoPanel(datos({ userAgent: `<script>alert("x")</script> Mozilla & O'Brien` }));
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; Mozilla &amp; O&#39;Brien");
  });

  it("la IP también se escapa (llega en una cabecera como X-Forwarded-For)", async () => {
    await registrarAccesoPanel(datos({ ip: `1.2.3.4"><img src=x onerror=alert(1)>` }));
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html).not.toMatch(/<img(?![^>]*obrapro-email\.png)/); // el único <img> permitido es el logo
    expect(html).toContain("desde la IP 1.2.3.4&quot;&gt;&lt;img src=x onerror=alert(1)&gt;");
  });

  it("con datos hostiles no queda ninguna etiqueta viva venida de la IP ni del user-agent", async () => {
    await registrarAccesoPanel(
      datos({ ip: "<b>1.2.3.4</b>", userAgent: `<iframe src="https://falso.example"></iframe>\nsegunda línea` }),
    );
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("<b>1.2.3.4");
    expect(html).toContain("&lt;iframe src=&quot;https://falso.example&quot;&gt;&lt;/iframe&gt;");
    expect(html).toContain("segunda línea");
  });

  it("con datos normales el texto del aviso sale igual: acentos y puntuación intactos, sin entidades de más", async () => {
    await registrarAccesoPanel(datos());
    const html = h.enviarEmail.mock.calls[0][2] as string;
    expect(html).toContain("Se inició sesión en tu cuenta de ObraPro desde la IP 190.1.2.3 el ");
    expect(html).toContain(`Dispositivo: ${UA}`);
    expect(html).toContain("Si no reconoces este acceso, cambia tu contraseña y avisa a quien administra tu organización.");
    // Nada de lo que se mostró necesitaba escape: ni doble escape, ni acentos hechos entidad.
    expect(html).not.toContain("&amp;amp;");
    expect(html).not.toMatch(/&(?:[aeiou]acute|ntilde);/i);
    expect(html).not.toContain("&lt;");
  });
});

describe("registrarAccesoPanel — dispositivo conocido", () => {
  it("no manda correo si la huella ya estaba entre las previas (aunque cambie la IP)", async () => {
    h.huellasPrevias.mockResolvedValue(["otra", huellaDeDispositivo(UA)]);
    const acceso = await registrarAccesoPanel(datos({ ip: "200.9.9.9" }));
    expect(acceso?.dispositivoConocido).toBe(true);
    expect(h.registrar).toHaveBeenCalledTimes(1);
    expect(h.enviarEmail).not.toHaveBeenCalled();
  });

  it("un navegador distinto sí se considera dispositivo nuevo", async () => {
    h.huellasPrevias.mockResolvedValue([huellaDeDispositivo("Safari/17 (iPhone)")]);
    const acceso = await registrarAccesoPanel(datos());
    expect(acceso?.dispositivoConocido).toBe(false);
    expect(h.enviarEmail).toHaveBeenCalledTimes(1);
  });
});

describe("registrarAccesoPanel — fallos (nunca deben tumbar un inicio de sesión)", () => {
  it("si no puede leer los accesos previos devuelve null, no guarda ni avisa, y lo registra", async () => {
    h.huellasPrevias.mockRejectedValue(new Error("sin permiso"));
    await expect(registrarAccesoPanel(datos())).resolves.toBeNull();
    expect(h.registrar).not.toHaveBeenCalled();
    expect(h.enviarEmail).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("si no puede guardar el acceso devuelve null y NO manda un aviso de un acceso que no quedó registrado", async () => {
    h.registrar.mockRejectedValue(new Error("firestore caído"));
    await expect(registrarAccesoPanel(datos())).resolves.toBeNull();
    expect(h.enviarEmail).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("si el correo no sale (ok:false) el acceso guardado se devuelve igual", async () => {
    h.enviarEmail.mockResolvedValue({ ok: false, error: "RESEND_API_KEY no configurada" });
    const acceso = await registrarAccesoPanel(datos());
    expect(acceso).not.toBeNull();
    expect(h.registrar).toHaveBeenCalledTimes(1);
  });
});

describe("listarAccesosPanel", () => {
  it("usa el uid recibido y el límite por defecto de 20", async () => {
    h.listarPorUsuario.mockResolvedValue([]);
    await listarAccesosPanel("u9");
    expect(h.listarPorUsuario).toHaveBeenCalledWith("u9", 20);
  });

  it("respeta un límite explícito y devuelve la lista del repositorio", async () => {
    const lista = [{ uid: "u9" }];
    h.listarPorUsuario.mockResolvedValue(lista);
    expect(await listarAccesosPanel("u9", 5)).toBe(lista);
    expect(h.listarPorUsuario).toHaveBeenCalledWith("u9", 5);
  });
});
