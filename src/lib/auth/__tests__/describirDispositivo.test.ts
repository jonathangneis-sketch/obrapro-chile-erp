/**
 * Descripción legible del dispositivo y ubicación aproximada (`registroAccesos.ts`).
 *
 * Es lo que la persona lee en el correo «¿Fuiste tú?» y en la página de
 * seguridad: tiene que reconocer su equipo («Computador Windows · Chrome»,
 * «iPhone · Safari») y la ciudad aproximada, sin que una cabecera hostil pueda
 * meter marcado en el correo.
 */
import { describe, expect, it } from "vitest";
import { describirDispositivo, ubicacionAproximada } from "../registroAccesos";

const UA = {
  windowsChrome130:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  windowsChrome131:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.2903.70",
  windowsOpera:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0",
  windowsFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
  macSafari:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  linuxFirefox: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
};

describe("describirDispositivo", () => {
  it("Windows con Chrome → «Computador Windows · Chrome»", () => {
    const d = describirDispositivo(UA.windowsChrome131);
    expect(d.texto).toBe("Computador Windows · Chrome");
    expect(d.tipo).toBe("computador");
    expect(d.sistema).toBe("Windows");
    expect(d.navegador).toBe("Chrome");
  });

  it("Mac con Safari → «Computador Mac · Safari»", () => {
    const d = describirDispositivo(UA.macSafari);
    expect(d.texto).toBe("Computador Mac · Safari");
    expect(d.tipo).toBe("computador");
  });

  it("iPhone con Safari → «iPhone · Safari»", () => {
    const d = describirDispositivo(UA.iphoneSafari);
    expect(d.texto).toBe("iPhone · Safari");
    expect(d.tipo).toBe("celular");
  });

  it("iPhone con Chrome (CriOS) → «iPhone · Chrome», no Safari", () => {
    const d = describirDispositivo(UA.iphoneChrome);
    expect(d.texto).toBe("iPhone · Chrome");
    expect(d.navegador).toBe("Chrome");
  });

  it("Android celular con Chrome → «Celular Android · Chrome»", () => {
    const d = describirDispositivo(UA.androidChrome);
    expect(d.texto).toBe("Celular Android · Chrome");
    expect(d.tipo).toBe("celular");
  });

  it("Android sin «Mobile» se trata como tablet", () => {
    const d = describirDispositivo(UA.androidTablet);
    expect(d.texto).toBe("Tablet Android · Chrome");
    expect(d.tipo).toBe("tablet");
  });

  it("Edge en Windows se reconoce como Edge aunque su UA diga Chrome", () => {
    const d = describirDispositivo(UA.windowsEdge);
    expect(d.navegador).toBe("Edge");
    expect(d.texto).toBe("Computador Windows · Edge");
  });

  it("Opera se reconoce como Opera, no Chrome", () => {
    expect(describirDispositivo(UA.windowsOpera).navegador).toBe("Opera");
  });

  it("Samsung Internet se reconoce como tal, no Chrome", () => {
    const d = describirDispositivo(UA.androidSamsung);
    expect(d.navegador).toBe("Samsung Internet");
    expect(d.texto).toBe("Celular Android · Samsung Internet");
  });

  it("Firefox en Windows y en Linux", () => {
    expect(describirDispositivo(UA.windowsFirefox).texto).toBe("Computador Windows · Firefox");
    expect(describirDispositivo(UA.linuxFirefox).texto).toBe("Computador Linux · Firefox");
  });

  it.each([
    ["cadena vacía", ""],
    ["solo espacios", "   "],
    ["null", null],
    ["undefined", undefined],
  ])("sin user-agent (%s) → «Dispositivo no identificado»", (_n, ua) => {
    const d = describirDispositivo(ua);
    expect(d.texto).toBe("Dispositivo no identificado");
    expect(d.tipo).toBe("desconocido");
    expect(d.familia).toBe("desconocido");
  });

  it("un UA que no se reconoce no inventa sistema ni navegador", () => {
    const d = describirDispositivo("curl/8.4.0");
    expect(d.texto).toBe("Dispositivo no identificado");
    expect(d.sistema).toBeNull();
    expect(d.navegador).toBeNull();
  });

  it("la familia no cambia al actualizar Chrome de 130 a 131", () => {
    const a = describirDispositivo(UA.windowsChrome130);
    const b = describirDispositivo(UA.windowsChrome131);
    expect(a.familia).toBe(b.familia);
    expect(a.familia).toBe("computador|windows|chrome");
  });

  it("la familia distingue navegadores distintos en el mismo equipo", () => {
    expect(describirDispositivo(UA.windowsChrome131).familia).not.toBe(
      describirDispositivo(UA.windowsEdge).familia,
    );
  });
});

/** Cabeceras falsas con la misma forma que `Headers#get`. */
function cabeceras(valores: Record<string, string>): { get(nombre: string): string | null } {
  return { get: (nombre: string) => valores[nombre.toLowerCase()] ?? null };
}

describe("ubicacionAproximada", () => {
  it("decodifica la ciudad y traduce el país: «Viña del Mar, Chile»", () => {
    const u = ubicacionAproximada(
      cabeceras({ "x-vercel-ip-city": "Vi%C3%B1a%20del%20Mar", "x-vercel-ip-country": "CL" }),
    );
    expect(u).toBe("Viña del Mar, Chile");
  });

  it("solo con país → «Chile»", () => {
    expect(ubicacionAproximada(cabeceras({ "x-vercel-ip-country": "CL" }))).toBe("Chile");
  });

  it("acepta el código de país en minúsculas", () => {
    expect(ubicacionAproximada(cabeceras({ "x-vercel-ip-country": "cl" }))).toBe("Chile");
  });

  it("solo con ciudad → la ciudad", () => {
    expect(ubicacionAproximada(cabeceras({ "x-vercel-ip-city": "Santiago" }))).toBe("Santiago");
  });

  it("una ciudad hostil pierde los caracteres < y >", () => {
    const u = ubicacionAproximada(
      cabeceras({ "x-vercel-ip-city": "<script>alert(1)</script>", "x-vercel-ip-country": "CL" }),
    );
    expect(u).not.toBeNull();
    expect(u).not.toMatch(/[<>]/);
    expect(u).toMatch(/, Chile$/);
  });

  it("una ciudad hostil codificada también se limpia después de decodificar", () => {
    const u = ubicacionAproximada(cabeceras({ "x-vercel-ip-city": "%3Cimg%20src%3Dx%3E" }));
    expect(u ?? "").not.toMatch(/[<>="]/);
  });

  it("una ciudad muy larga se recorta a 60 caracteres", () => {
    const u = ubicacionAproximada(cabeceras({ "x-vercel-ip-city": "a".repeat(200) }));
    expect(u).toHaveLength(60);
  });

  it.each(["XYZ", "1A", "C", "--"])("un código de país inválido (%s) se ignora", (codigo) => {
    expect(ubicacionAproximada(cabeceras({ "x-vercel-ip-country": codigo }))).toBeNull();
    expect(
      ubicacionAproximada(cabeceras({ "x-vercel-ip-city": "Santiago", "x-vercel-ip-country": codigo })),
    ).toBe("Santiago");
  });

  it("sin cabeceras → null", () => {
    expect(ubicacionAproximada(cabeceras({}))).toBeNull();
  });

  it("una ciudad que queda vacía tras limpiar → null", () => {
    expect(ubicacionAproximada(cabeceras({ "x-vercel-ip-city": "<<>>" }))).toBeNull();
  });
});
