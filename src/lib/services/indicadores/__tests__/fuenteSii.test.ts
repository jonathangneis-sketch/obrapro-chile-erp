import { describe, expect, it, vi } from "vitest";
import { consultarSerieSii, htmlATexto, numeroChileno, parsearUfSii, parsearUtmSii } from "../fuenteSii";
import { crearConsultaSerieAnual, obtenerIndicadorConRespaldo } from "../fuentesIndicadores";

/**
 * Respaldo oficial del SII (alerta 9-dic-2026). El HTML de los tests lo arma este
 * archivo con la forma que tenía la página el 23-dic-2026 (una tabla por mes con
 * pares «día valor», tabla resumen al final; UTM una fila por mes). NO se probó
 * contra el sitio real desde Vercel: si el SII cambia el diseño, esta fuente falla
 * con un error claro y no guarda nada dudoso.
 */
const sinEspera = async () => undefined;
const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });
const html = (cuerpo: string, status = 200) => new Response(cuerpo, { status });

const miles = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const clp2 = (n: number) => {
  const [e, d] = n.toFixed(2).split(".");
  return `${miles(Number(e))},${d}`;
};
const NOMBRES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** Valores de diciembre 2026 leídos del SII el 23-dic-2026; el resto se rellena en línea recta. */
const DIC_CONOCIDOS: Record<number, number> = { 1: 41446.78, 10: 41509.95, 11: 41517.96, 20: 41590.13, 21: 41598.15, 24: 41622.24, 30: 41670.46, 31: 41678.5 };

function valoresDelMes(base: number, dias: number, conocidos: Record<number, number> = {}) {
  const v: Record<number, number> = {};
  for (let d = 1; d <= dias; d++) v[d] = conocidos[d] ?? Math.round((base + (d - 1) * 7.7) * 100) / 100;
  return v;
}

/** Tabla de un mes: 3 pares día-valor por fila, como en la página. `sin` quita días. */
function tablaMes(nombre: string, v: Record<number, number>, sin: number[] = []) {
  const celda = (d: number) =>
    d in v && !sin.includes(d) ? `<td><strong>${d}</strong></td><td>${clp2(v[d])}</td>` : `<td>&nbsp;</td><td>&nbsp;</td>`;
  const filas: string[] = [];
  for (let d = 1; d <= 10; d++) filas.push(`<tr>${celda(d)}${celda(d + 10)}${celda(d + 20)}</tr>`);
  // Como en la página: una fila final con solo el día 31.
  filas.push(`<tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td>${celda(31)}</tr>`);
  return `<h3>${nombre}</h3><table><tr><th>Día</th><th>Valor</th><th>Día</th><th>Valor</th><th>Día</th><th>Valor</th></tr>${filas.join("")}</table>`;
}

const RESUMEN = `<h3>Resumen</h3><table><tr><th>Día</th>${["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"].map((m) => `<th>${m}</th>`).join("")}</tr>
<tr><td>1</td>${Array.from({ length: 12 }, (_, i) => `<td>${clp2(39000 + i * 200)}</td>`).join("")}</tr>
<tr><td>24</td>${Array.from({ length: 12 }, (_, i) => `<td>${clp2(39700 + i * 180)}</td>`).join("")}</tr></table>`;

function paginaUf(opciones: { sinNov?: number[]; extra?: string } = {}) {
  const dic = valoresDelMes(41446.78, 31, DIC_CONOCIDOS);
  const nov = valoresDelMes(41210.47, 30);
  const ene = valoresDelMes(39000, 31);
  return `<html><head><style>.x{}</style><script>var a=1;</script></head><body>
  <p>Valores de la UF</p>${tablaMes("Diciembre", dic)}${tablaMes("Noviembre", nov, opciones.sinNov)}${tablaMes("Enero", ene)}${RESUMEN}${opciones.extra ?? ""}</body></html>`;
}

const FILA_UTM = (mes: string, utm: number, uta: number) => `<tr><td>${mes}</td><td>${miles(utm)}</td><td>${miles(uta)}</td><td>109,71</td><td>0,4</td></tr>`;
function paginaUtm(arregloDic?: number) {
  const filas = NOMBRES.map((m, i) => FILA_UTM(m, 69751 + i * 100, (69751 + i * 100) * 12));
  if (arregloDic !== undefined) filas[11] = FILA_UTM("Diciembre", 72802, arregloDic);
  return `<html><body><table><tr><th>Mes</th><th>UTM</th><th>UTA</th></tr>${filas.join("")}</table></body></html>`;
}

describe("numeroChileno / htmlATexto", () => {
  it("lee el formato chileno y rechaza lo demás", () => {
    expect(numeroChileno("41.622,24")).toBe(41622.24);
    expect(numeroChileno("72.802")).toBe(72802);
    expect(numeroChileno("41622.24")).toBeNull();
    expect(numeroChileno("abc")).toBeNull();
    expect(numeroChileno("")).toBeNull();
  });
  it("quita etiquetas, scripts y estilos", () => {
    expect(htmlATexto("<style>.a{}</style><p>Hola&nbsp;<b>mundo</b></p><script>x()</script>")).toBe("Hola mundo");
  });
});

describe("parsearUfSii", () => {
  it("lee los días de cada mes y no se deja pisar por la tabla resumen", () => {
    const serie = parsearUfSii(paginaUf(), "2026");
    const por = new Map(serie.map((p) => [p.fecha, p.valor]));
    expect(por.get("2026-12-01")).toBe(41446.78);
    expect(por.get("2026-12-24")).toBe(41622.24);
    expect(por.get("2026-12-31")).toBe(41678.5);
    expect(por.get("2026-11-30")).toBeDefined();
    expect(por.get("2026-11-31")).toBeUndefined();
    // La tabla resumen repite el día 24 con otros valores: manda la tabla del mes.
    expect(por.get("2026-01-24")).toBe(valoresDelMes(39000, 31)[24]);
    expect(serie.length).toBe(31 + 30 + 31);
    expect(serie.map((p) => p.fecha)).toEqual([...serie.map((p) => p.fecha)].sort());
  });

  it("un mes con un día faltante en el medio se descarta entero (lectura dudosa); los demás siguen", () => {
    const serie = parsearUfSii(paginaUf({ sinNov: [15] }), "2026");
    expect(serie.some((p) => p.fecha.startsWith("2026-11"))).toBe(false);
    expect(serie.some((p) => p.fecha === "2026-12-24")).toBe(true);
  });

  it("un mes en curso con solo los primeros días publicados se acepta (días 1..n seguidos)", () => {
    const parcial = `${tablaMes("Enero", valoresDelMes(41700, 31), Array.from({ length: 22 }, (_, i) => i + 10))}`;
    const serie = parsearUfSii(`<body>${parcial}</body>`, "2027");
    expect(serie.map((p) => p.fecha.slice(-2))).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09"]);
  });

  it("ignora valores fuera de rango razonable", () => {
    const malo = tablaMes("Marzo", { 1: 100.5, 2: 40000.1 });
    expect(parsearUfSii(`<body>${malo}</body>`, "2026")).toEqual([]);
  });

  it("una página sin tablas devuelve vacío", () => {
    expect(parsearUfSii("<html><body>Mantención</body></html>", "2026")).toEqual([]);
  });
});

describe("parsearUtmSii", () => {
  it("una entrada por mes, el día 1", () => {
    const serie = parsearUtmSii(paginaUtm(), "2026");
    expect(serie).toHaveLength(12);
    expect(serie[0]).toEqual({ fecha: "2026-01-01", valor: 69751 });
    expect(serie[11].fecha).toBe("2026-12-01");
  });
  it("rechaza una fila donde UTA no es 12 × UTM", () => {
    const serie = parsearUtmSii(paginaUtm(900_000), "2026");
    expect(serie.some((p) => p.fecha === "2026-12-01")).toBe(false);
    expect(serie).toHaveLength(11);
  });
});

describe("consultarSerieSii", () => {
  it("pide la página oficial del año y devuelve la serie", async () => {
    const urls: string[] = [];
    const f = vi.fn(async (u: string) => {
      urls.push(u);
      return html(paginaUf());
    });
    const serie = await consultarSerieSii("uf", "2026", f as never);
    expect(urls).toEqual(["https://www.sii.cl/valores_y_fechas/uf/uf2026.htm"]);
    expect(serie.length).toBeGreaterThan(60);
  });
  it("HTTP de error, página ilegible y red caída dan errores claros", async () => {
    await expect(consultarSerieSii("uf", "2026", (async () => html("x", 503)) as never)).rejects.toThrow("sii.cl: uf (2026) → HTTP 503");
    await expect(consultarSerieSii("utm", "2026", (async () => html("<p>nada</p>")) as never)).rejects.toThrow("no trae valores que se puedan leer");
    await expect(
      consultarSerieSii("uf", "2026", (async () => {
        throw new TypeError("fetch failed");
      }) as never),
    ).rejects.toThrow("sii.cl: uf (2026) → TypeError: fetch failed");
  });
});

describe("integración con la serie anual", () => {
  const SII = "sii.cl";
  const mindicadorCaido = (u: string) => u.includes("mindicador.cl");

  it("mindicador.cl caído por completo: la serie sale del SII", async () => {
    const f = vi.fn(async (u: string) => (mindicadorCaido(u) ? new Response("x", { status: 500 }) : u.includes(SII) ? html(paginaUf()) : json({})));
    const consulta = crearConsultaSerieAnual(f as never, sinEspera);
    const serie = await consulta("uf", "2026");
    expect(serie.find((p) => p.fecha === "2026-12-24")?.valor).toBe(41622.24);
  });

  it("si cae también el SII, el error nombra las dos fuentes", async () => {
    const f = vi.fn(async () => new Response("x", { status: 500 }));
    await expect(crearConsultaSerieAnual(f as never, sinEspera)("utm", "2026")).rejects.toThrow(/mindicador\.cl.*\|.*sii\.cl: utm \(2026\) → HTTP 500/);
  });

  it("obtenerIndicadorConRespaldo: diario y serie de mindicador caídos, responde el SII (fuente anotada, sin CMF)", async () => {
    const urls: string[] = [];
    const f = vi.fn(async (u: string) => {
      urls.push(u);
      if (u.includes("mindicador.cl")) return new Response("x", { status: 500 });
      return html(paginaUf());
    });
    const r = await obtenerIndicadorConRespaldo("uf", "2026-12-24", { fetchFn: f as never, esperar: sinEspera });
    expect(r).toEqual({ valor: 41622.24, fuente: "serie anual (mindicador.cl o sii.cl)" });
    expect(urls.some((u) => u.includes("cmfchile"))).toBe(false);
  });

  it("la UTM sale de la fila del mes", async () => {
    const f = vi.fn(async (u: string) => (u.includes("mindicador.cl") ? new Response("x", { status: 500 }) : html(paginaUtm())));
    const r = await obtenerIndicadorConRespaldo("utm", "2026-12-24", { fetchFn: f as never, esperar: sinEspera });
    expect(r.valor).toBe(69751 + 11 * 100);
  });

  it("dólar, euro e IPC no usan el SII", async () => {
    const urls: string[] = [];
    const f = vi.fn(async (u: string) => {
      urls.push(u);
      return new Response("x", { status: 500 });
    });
    await expect(obtenerIndicadorConRespaldo("dolar", "2026-12-24", { fetchFn: f as never, esperar: sinEspera })).rejects.toThrow();
    expect(urls.some((u) => u.includes(SII))).toBe(false);
  });
});
