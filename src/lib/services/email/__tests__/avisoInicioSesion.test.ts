/**
 * Correo «¿Fuiste tú?» (`avisoInicioSesion.ts`).
 *
 * Fija que el correo muestra los datos REALES del acceso, que cada botón lleva
 * a donde dice (con enlace firmado o, sin él, a la página de seguridad), que
 * las acciones opcionales solo aparecen cuando existen de verdad y que nada de
 * lo que viene de la base de datos (nombre de la organización, correo) puede
 * inyectar marcado en el HTML.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  correoAvisoInicioSesion,
  fechaHoraAviso,
  type DatosAvisoInicioSesion,
} from "../avisoInicioSesion";

const ORIGEN = "https://obrapro.cl";
const FECHA = new Date("2026-11-18T02:30:00Z"); // 23:30 del martes 17 en Santiago (verano, UTC-3)
const TOKEN = "a+b/c=.firma_ok"; // con caracteres que obligan a codificar
const TOKEN_CODIFICADO = encodeURIComponent(TOKEN);

function datos(cambios: Partial<DatosAvisoInicioSesion> = {}): DatosAvisoInicioSesion {
  return {
    email: "ana@constructora.cl",
    organizacion: "Constructora Andes SpA",
    dispositivo: "Computador Windows · Chrome",
    tipoDispositivo: "computador",
    ubicacion: "Santiago, Chile",
    fecha: FECHA,
    proveedor: "password",
    token: TOKEN,
    origen: ORIGEN,
    ...cambios,
  };
}

/** Línea `Etiqueta: valor` de la versión en texto plano. */
function lineaTexto(texto: string, etiqueta: string): string | undefined {
  return texto.split("\n").find((l) => l.startsWith(`${etiqueta}: `));
}

let mfaOriginal: string | undefined;
beforeEach(() => {
  mfaOriginal = process.env.NEXT_PUBLIC_MFA_TOTP;
  delete process.env.NEXT_PUBLIC_MFA_TOTP;
});
afterEach(() => {
  if (mfaOriginal === undefined) delete process.env.NEXT_PUBLIC_MFA_TOTP;
  else process.env.NEXT_PUBLIC_MFA_TOTP = mfaOriginal;
});

describe("fechaHoraAviso", () => {
  it("muestra la hora de Chile con día de la semana en mayúscula y sin comas internas", () => {
    expect(fechaHoraAviso(FECHA)).toBe("Martes 17 de noviembre de 2026, 23:30");
  });

  it("usa formato de 24 horas", () => {
    expect(fechaHoraAviso(new Date("2026-12-29T22:16:00Z"))).toBe("Martes 29 de diciembre de 2026, 19:16");
  });
});

describe("correoAvisoInicioSesion — asunto y datos", () => {
  it("tiene el asunto del aviso", () => {
    expect(correoAvisoInicioSesion(datos()).asunto).toBe(
      "¿Fuiste tú? Nuevo inicio de sesión en tu cuenta de OBRA PRO",
    );
  });

  it("el texto plano lleva los datos reales del acceso", () => {
    const { texto } = correoAvisoInicioSesion(datos());
    expect(lineaTexto(texto, "Cuenta")).toBe("Cuenta: ana@constructora.cl");
    expect(lineaTexto(texto, "Organización")).toBe("Organización: Constructora Andes SpA");
    expect(lineaTexto(texto, "Dispositivo")).toBe("Dispositivo: Computador Windows · Chrome");
    expect(lineaTexto(texto, "Ubicación aproximada")).toBe("Ubicación aproximada: Santiago, Chile");
    expect(lineaTexto(texto, "Fecha y hora")).toBe("Fecha y hora: Martes 17 de noviembre de 2026, 23:30 (hora de Chile)");
  });

  it("sin ubicación dice «No disponible»", () => {
    const { texto, html } = correoAvisoInicioSesion(datos({ ubicacion: null }));
    expect(lineaTexto(texto, "Ubicación aproximada")).toBe("Ubicación aproximada: No disponible");
    expect(html).toContain("No disponible");
  });
});

describe("correoAvisoInicioSesion — botones", () => {
  it("con token, «No fui yo» lleva a la página firmada con el token codificado", () => {
    const { texto, html } = correoAvisoInicioSesion(datos());
    const esperado = `${ORIGEN}/seguridad/acceso?t=${TOKEN_CODIFICADO}`;
    expect(lineaTexto(texto, "No fui yo")).toBe(`No fui yo: ${esperado}`);
    expect(html).toContain(`href="${esperado}"`);
  });

  it("con token, «Avisar al administrador» lleva a la misma página con accion=avisar (escapado en HTML)", () => {
    const { texto, html } = correoAvisoInicioSesion(datos());
    expect(lineaTexto(texto, "Avisar al administrador")).toBe(
      `Avisar al administrador: ${ORIGEN}/seguridad/acceso?t=${TOKEN_CODIFICADO}&accion=avisar`,
    );
    expect(html).toContain(`href="${ORIGEN}/seguridad/acceso?t=${TOKEN_CODIFICADO}&amp;accion=avisar"`);
    expect(html).toMatch(/<a [^>]*>Avisar al administrador<\/a>/);
  });

  it("con token, el correo avisa que los enlaces vencen en 72 horas", () => {
    expect(correoAvisoInicioSesion(datos()).texto).toContain("vencen en 72 horas");
  });

  it("sin token, «No fui yo» y «Avisar al administrador» van a la página de seguridad", () => {
    const { texto, html } = correoAvisoInicioSesion(datos({ token: null }));
    const seguridad = `${ORIGEN}/dashboard/configuracion/seguridad`;
    expect(lineaTexto(texto, "No fui yo")).toBe(`No fui yo: ${seguridad}`);
    expect(lineaTexto(texto, "Avisar al administrador")).toBe(`Avisar al administrador: ${seguridad}`);
    expect(html).not.toContain("/seguridad/acceso?t=");
    expect(texto).not.toContain("vencen en 72 horas");
  });

  it("«Sí, fui yo» va a la página de agradecimiento, sin token", () => {
    const { texto, html } = correoAvisoInicioSesion(datos());
    expect(lineaTexto(texto, "Sí, fui yo")).toBe(`Sí, fui yo: ${ORIGEN}/seguridad/acceso?respuesta=si`);
    expect(html).toContain(`href="${ORIGEN}/seguridad/acceso?respuesta=si"`);
  });

  it("quita las barras finales del origen", () => {
    const { texto } = correoAvisoInicioSesion(datos({ origen: `${ORIGEN}///` }));
    expect(lineaTexto(texto, "Sí, fui yo")).toBe(`Sí, fui yo: ${ORIGEN}/seguridad/acceso?respuesta=si`);
  });
});

describe("correoAvisoInicioSesion — acciones de seguridad", () => {
  it("«Cambiar contraseña» aparece solo si se entró con contraseña", () => {
    expect(correoAvisoInicioSesion(datos({ proveedor: "password" })).texto).toContain("Cambiar contraseña");
    expect(correoAvisoInicioSesion(datos({ proveedor: "google.com" })).texto).not.toContain("Cambiar contraseña");
    expect(correoAvisoInicioSesion(datos({ proveedor: null })).html).not.toContain("Cambiar contraseña");
  });

  it("«Cerrar todas las sesiones» y «Revisar dispositivos» aparecen siempre", () => {
    const { texto } = correoAvisoInicioSesion(datos({ proveedor: "google.com" }));
    expect(texto).toContain("Cerrar todas las sesiones");
    expect(texto).toContain("Revisar dispositivos y actividad");
  });

  it("«Activar verificación en dos pasos» solo con NEXT_PUBLIC_MFA_TOTP=1", () => {
    expect(correoAvisoInicioSesion(datos()).texto).not.toContain("Activar verificación en dos pasos");
    process.env.NEXT_PUBLIC_MFA_TOTP = "0";
    expect(correoAvisoInicioSesion(datos()).texto).not.toContain("Activar verificación en dos pasos");
    process.env.NEXT_PUBLIC_MFA_TOTP = "1";
    const { texto, html } = correoAvisoInicioSesion(datos());
    expect(texto).toContain("Activar verificación en dos pasos");
    expect(html).toContain("Activar verificación en dos pasos");
  });
});

describe("correoAvisoInicioSesion — sin organización", () => {
  it("no muestra la fila «Organización» ni «Avisar al administrador»", () => {
    const { texto, html } = correoAvisoInicioSesion(datos({ organizacion: null }));
    expect(lineaTexto(texto, "Organización")).toBeUndefined();
    expect(lineaTexto(texto, "Avisar al administrador")).toBeUndefined();
    expect(texto).not.toContain("accion=avisar");
    expect(html).not.toContain("accion=avisar");
    expect(html).not.toMatch(/<a [^>]*>Avisar al administrador<\/a>/);
  });
});

describe("correoAvisoInicioSesion — HTML seguro y accesible", () => {
  it("escapa un nombre de organización hostil", () => {
    const { html } = correoAvisoInicioSesion(
      datos({ organizacion: `<img src=x onerror="alert(1)">Andes & Cía` }),
    );
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain(`onerror="alert(1)"`);
    expect(html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;Andes &amp; Cía");
  });

  it("escapa un correo hostil", () => {
    const { html } = correoAvisoInicioSesion(datos({ email: `x"><script>alert(1)</script>@a.cl` }));
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("la plantilla declara lang=\"es\", tiene <title> y versión en texto plano", () => {
    const { html, texto } = correoAvisoInicioSesion(datos());
    expect(html).toContain('<html lang="es">');
    expect(html).toMatch(/<title>[^<]+<\/title>/);
    expect(texto.length).toBeGreaterThan(100);
    expect(texto).not.toMatch(/<[a-z][^>]*>/i);
  });
});
