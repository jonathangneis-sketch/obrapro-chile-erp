import { describe, expect, it } from "vitest";
import {
  CLAVES_AFP_ESPERADAS,
  conTasaVigente,
  diagnosticoDeLectura,
  htmlATexto,
  leerParametrosPrevired,
  leerPeriodoDeRemuneraciones,
  parametrosIguales,
  parametrosParaLiquidacion,
  periodosCandidatos,
  resolverVersionParametros,
  validarParametrosPrevired,
  verificarParametrosContraTexto,
  type ParametrosPreviredPeriodo,
} from "../parametrosPrevired";
import { TASAS_AFP_VIGENTES, getTasaAFP } from "../previredIndicadores";

/**
 * Fixture con la forma de la página «Indicadores Previsionales» de Previred
 * (valores de las remuneraciones de octubre de 2026, leídos el 30-10-2026).
 */
const HTML = `
<html><body>
<p>Cotizaciones a pagar en noviembre de 2026, con remuneraciones de octubre de 2026</p>
<h3>Rentas topes imponibles</h3>
<table>
<tr><td>Afiliados a una AFP (90 UF)</td><td>$3.712.287</td></tr>
<tr><td>Afiliados al IPS (ex INP) (60 UF)</td><td>$2.463.432</td></tr>
<tr><td>Seguro de Cesantía (135,2 UF)</td><td>$5.576.680</td></tr>
</table>
<h3>Rentas mínimas imponibles</h3>
<table>
<tr><td>Trabajadores dependientes e independientes</td><td>$553.553</td></tr>
<tr><td>Menores de 18 y mayores de 65</td><td>$412.938</td></tr>
</table>
<h3>Tasas AFP</h3>
<table>
<tr><td>Capital</td><td>11,44%</td><td>0,1%</td><td>11,54%</td></tr>
<tr><td>Cuprum</td><td>11,44%</td><td>0,1%</td><td>11,54%</td></tr>
<tr><td>Habitat</td><td>11,27%</td><td>0,1%</td><td>11,37%</td></tr>
<tr><td>PlanVital</td><td>11,16%</td><td>0,1%</td><td>11,26%</td></tr>
<tr><td>ProVida</td><td>11,45%</td><td>0,1%</td><td>11,55%</td></tr>
<tr><td>Modelo</td><td>10,58%</td><td>0,1%</td><td>10,68%</td></tr>
<tr><td>Uno</td><td>10,46%</td><td>0,1%</td><td>10,56%</td></tr>
</table>
</body></html>`;

const LEIDO = "2026-10-30T12:00:00.000Z";

function leer(html = HTML): ParametrosPreviredPeriodo {
  const r = leerParametrosPrevired(html, LEIDO);
  if (!r.parametros) throw new Error(`no leyó: ${r.faltantes.join(", ")}`);
  return r.parametros;
}

describe("leerParametrosPrevired", () => {
  it("lee período, renta mínima, topes y las 7 tasas AFP", () => {
    const p = leer();
    expect(p.periodo).toBe("2026-10");
    expect(p.rentaMinima).toBe(553_553);
    expect(p.topeAfpUF).toBe(90);
    expect(p.topeAfpPesos).toBe(3_712_287);
    expect(p.topeIpsUF).toBe(60);
    expect(p.topeCesantiaUF).toBe(135.2);
    expect(p.tasasAfp).toHaveLength(7);
    const habitat = p.tasasAfp.find((t) => t.clave === "habitat")!;
    expect(habitat).toMatchObject({ tasaTrabajador: 0.1127, tasaEmpleador: 0.001, tasaTotal: 0.1137 });
  });

  it("coincide con los valores que hoy están en el código (renta mínima, topes y tasas)", () => {
    const p = leer();
    for (const t of TASAS_AFP_VIGENTES) {
      const leida = p.tasasAfp.find((x) => x.clave === t.clave);
      expect(leida?.tasaTrabajador, t.clave).toBe(t.tasaTotal);
    }
  });

  it("también lee texto plano en formato de tabla markdown", () => {
    const md = htmlATexto(HTML).replace(/ \| /g, " | ");
    expect(leer(md).rentaMinima).toBe(553_553);
  });

  it("si falta un dato no entrega nada y dice qué falta", () => {
    const sinAfp = HTML.replace(/<tr><td>Habitat[\s\S]*?<\/tr>/, "");
    const r = leerParametrosPrevired(sinAfp, LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toContain("tasa de Habitat");
    const sinPeriodo = leerParametrosPrevired(HTML.replace(/con remuneraciones de octubre de 2026/, ""), LEIDO);
    expect(sinPeriodo.faltantes).toContain("período de las remuneraciones");
  });

  it("lee el período con la redacción actual de Previred, sin «de» (verificado en vivo 7-nov-2026)", () => {
    // Previred cambió el banner de «con remuneraciones de octubre de 2026» a
    // «Para cotizaciones a pagar en noviembre 2026 (remuneraciones octubre 2026).»
    // — sin «de» entre «remuneraciones» y el mes. Esto rompía la lectura (todo
    // el período quedaba en faltantes). Fixture verificado contra la página
    // real el 7-nov-2026.
    const htmlNuevo = HTML.replace(
      /con remuneraciones de octubre de 2026/,
      "(remuneraciones octubre 2026)",
    );
    const p = leer(htmlNuevo);
    expect(p.periodo).toBe("2026-10");
  });

  it("una página distinta (sin la tabla) no produce parámetros", () => {
    const r = leerParametrosPrevired("<html><body>Error 503</body></html>", LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes.length).toBeGreaterThan(3);
  });
});

/**
 * Formas que puede tomar la página real. Desde el 14-nov-2026 el cron leía el
 * período pero ninguna cifra (11 faltantes a la vez): el período vive en un
 * solo bloque y no delata que etiquetas y valores se escriben con entidades o
 * en bloques separados. Estas pruebas fijan lo que se lee y lo que NO.
 */
describe("htmlATexto y lectura con entidades HTML", () => {
  it("decodifica entidades numéricas, hexadecimales y con nombre, y deja las desconocidas", () => {
    const texto = htmlATexto(
      "<p>Cesant&iacute;a&nbsp;($&#160;5.576.680) &#x24;1 &amp; &Uacute;nico &#0; &foo;</p>",
    );
    expect(texto).toBe("Cesantía ($ 5.576.680) $1 & Único &foo;");
  });

  it("no decodifica dos veces (&amp;iacute; queda como texto)", () => {
    expect(htmlATexto("<p>&amp;iacute;</p>")).toBe("&iacute;");
  });

  it("quita espacios de ancho cero y guiones blandos que parten una palabra", () => {
    expect(htmlATexto("<td>Independ​ien­tes</td>")).toBe("Independientes |");
  });

  it("lee la página completa aunque etiquetas y montos vengan con entidades", () => {
    const conEntidades = HTML.replace(
      "Trabajadores dependientes e independientes",
      "Trab.&nbsp;Dependientes e&#160;Independientes:",
    )
      .replace("Seguro de Cesantía (135,2 UF)", "Seguro de Cesant&iacute;a (135,2&nbsp;UF)")
      .replace(/\$(\d)/g, (_todo, digito: string) => `$&#160;${digito}`)
      .replace("<td>Capital</td><td>11,44%</td>", "<td>Capital</td><td>11,44&#37;</td>");
    expect(conEntidades).toContain("&#160;");
    expect(leer(conEntidades)).toEqual(leer());
  });

  it("si cada etiqueta y su valor quedan en bloques distintos no lee (falla cerrado) y el diagnóstico lo muestra", () => {
    const enBloques = `
<p>Para cotizaciones a pagar en noviembre 2026 (remuneraciones octubre 2026).</p>
<p>Trab. Dependientes e Independientes:</p><p>$ 553.553</p>
<p>Para afiliados a una AFP (90 UF):</p><p>$ 3.712.287</p>
<p>Capital</p><p>11,44%</p><p>0,1%</p><p>11,54%</p>
<p>Cuprum</p><p>11,44%</p><p>0,1%</p><p>11,54%</p>`;
    const r = leerParametrosPrevired(enBloques, LEIDO);
    expect(r.parametros).toBeNull();
    expect(r.faltantes).toContain("renta mínima imponible (dependientes e independientes)");
    expect(r.faltantes).not.toContain("período de las remuneraciones");

    const diag = diagnosticoDeLectura(enBloques).join("\n");
    expect(diag).toContain("⏎"); // se ve que el valor quedó en otra línea
    expect(diag).toMatch(/«renta mínima»: ….*Independientes:⏎\$ 553\.553/);
    expect(diag).toMatch(/«tasas AFP»: ….*Cuprum⏎11,44%/);
  });
});

describe("leerPeriodoDeRemuneraciones", () => {
  it("lee el banner actual de Previred", () => {
    expect(
      leerPeriodoDeRemuneraciones(
        "<p>Para cotizaciones a pagar en diciembre 2026 (remuneraciones noviembre 2026).</p>",
      ),
    ).toBe("2026-11");
  });

  it("salta una mención que no es un mes y toma la que sí lo es", () => {
    expect(
      leerPeriodoDeRemuneraciones(
        "<p>Las remuneraciones imponibles 2026 se reajustan.</p><p>Con remuneraciones de octubre de 2026</p>",
      ),
    ).toBe("2026-10");
  });

  it("devuelve null si la página no indica el período", () => {
    expect(leerPeriodoDeRemuneraciones("<p>Mantenimiento</p>")).toBeNull();
  });
});

describe("diagnosticoDeLectura", () => {
  it("avisa cuando nada de lo buscado aparece en el texto", () => {
    const lineas = diagnosticoDeLectura("<html>Mantenimiento</html>");
    expect(lineas[0]).toBe("diagnóstico: la página dejó 13 caracteres de texto en 1 líneas (⏎ marca un salto de línea)");
    expect(lineas.slice(1)).toEqual([
      "diagnóstico «período»: no aparece en el texto",
      "diagnóstico «renta mínima»: no aparece en el texto",
      "diagnóstico «tope AFP»: no aparece en el texto",
      "diagnóstico «tasas AFP»: no aparece en el texto",
    ]);
  });

  it("con la página buena muestra un extracto de cada dato, corto", () => {
    const lineas = diagnosticoDeLectura(HTML);
    expect(lineas).toHaveLength(5);
    expect(lineas[2]).toContain("independientes | $553.553");
    for (const l of lineas) expect(l.length).toBeLessThan(300);
  });
});

describe("verificarParametrosContraTexto", () => {
  it("no encuentra problemas cuando la lectura sale de la propia página", () => {
    expect(verificarParametrosContraTexto(leer(), HTML)).toEqual([]);
  });

  it("detecta un monto que la página no trae (cifra inventada o confundida)", () => {
    const p = { ...leer(), rentaMinima: 553_554 };
    expect(verificarParametrosContraTexto(p, HTML)).toEqual([
      "renta mínima imponible: el valor leído ($553.554) no aparece en la página",
    ]);
  });

  it("detecta una tasa que la página no trae", () => {
    const p = leer();
    const tasas = p.tasasAfp.map((t) => (t.clave === "habitat" ? { ...t, tasaTrabajador: 0.1131 } : t));
    expect(verificarParametrosContraTexto({ ...p, tasasAfp: tasas }, HTML)).toEqual([
      "tasa de Habitat (cargo del trabajador): el valor leído (11,31%) no aparece en la página",
    ]);
  });

  it("detecta un tope en UF que la página no trae", () => {
    const problemas = verificarParametrosContraTexto({ ...leer(), topeCesantiaUF: 131.3 }, HTML);
    expect(problemas).toEqual([
      "tope imponible seguro de cesantía en UF: el valor leído (131.3 UF) no aparece en la página",
    ]);
  });

  it("si el encabezado se lee y el período no coincide, lo rechaza", () => {
    const problemas = verificarParametrosContraTexto({ ...leer(), periodo: "2026-09" }, HTML);
    expect(problemas).toEqual([
      "período de las remuneraciones: se leyó 2026-09 pero el encabezado dice 2026-10",
    ]);
  });

  it("si el encabezado no se puede leer, acepta un período cuyo mes y año sí están en la página", () => {
    const sinBanner = HTML.replace(
      "con remuneraciones de octubre de 2026",
      "Indicadores de octubre 2026",
    );
    expect(leerPeriodoDeRemuneraciones(sinBanner)).toBeNull();
    expect(verificarParametrosContraTexto(leer(), sinBanner)).toEqual([]);
  });

  it("si el encabezado no se puede leer y el mes no está en la página, lo rechaza", () => {
    const sinMes = HTML.replace("con remuneraciones de octubre de 2026", "");
    expect(verificarParametrosContraTexto(leer(), sinMes)).toEqual([
      "período de las remuneraciones: 2026-10 no se ve en la página",
    ]);
  });
});

describe("validarParametrosPrevired", () => {
  it("acepta la lectura buena, con el tope en pesos cuadrando con la UF", () => {
    // 3.712.287 ÷ 90 = 41.247,63 por UF
    expect(validarParametrosPrevired(leer(), { ufReferencia: 41_247.63 }).ok).toBe(true);
  });

  it("rechaza una UF que no cuadra con el tope en pesos", () => {
    const r = validarParametrosPrevired(leer(), { ufReferencia: 38_000 });
    expect(r.ok).toBe(false);
    expect(r.motivos.join(" ")).toMatch(/no cuadra/);
  });

  it("rechaza valores fuera de rango o incoherentes", () => {
    const p = leer();
    expect(validarParametrosPrevired({ ...p, rentaMinima: 5_535 }).ok).toBe(false);
    expect(validarParametrosPrevired({ ...p, topeAfpUF: 9 }).ok).toBe(false);
    expect(validarParametrosPrevired({ ...p, topeIpsUF: 95 }).ok).toBe(false);
    const rota = { ...p, tasasAfp: p.tasasAfp.map((t) => (t.clave === "uno" ? { ...t, tasaTotal: 0.2 } : t)) };
    expect(validarParametrosPrevired(rota).motivos.join(" ")).toMatch(/no suma el total/);
  });

  it("rechaza si falta una AFP o llega una de más", () => {
    const p = leer();
    expect(validarParametrosPrevired({ ...p, tasasAfp: p.tasasAfp.slice(1) }).ok).toBe(false);
    expect(
      validarParametrosPrevired({
        ...p,
        tasasAfp: [...p.tasasAfp, { clave: "nueva", tasaTrabajador: 0.1, tasaEmpleador: 0.001, tasaTotal: 0.101 }],
      }).ok,
    ).toBe(false);
  });

  it("rechaza saltos imposibles respecto de la versión anterior", () => {
    const p = leer();
    const anterior = { rentaMinima: 539_000, topeAfpUF: 90, topeCesantiaUF: 135.2, tasasAfp: p.tasasAfp };
    expect(validarParametrosPrevired(p, { anterior }).ok).toBe(true); // +2,7 %: reajuste normal
    expect(validarParametrosPrevired({ ...p, rentaMinima: 900_000 }, { anterior }).ok).toBe(false);
    const saltoTasa = { ...anterior, tasasAfp: p.tasasAfp.map((t) => (t.clave === "capital" ? { ...t, tasaTrabajador: 0.1 } : t)) };
    expect(validarParametrosPrevired(p, { anterior: saltoTasa }).ok).toBe(false);
  });

  it("las 7 AFP esperadas son las del código", () => {
    expect([...CLAVES_AFP_ESPERADAS].sort()).toEqual(TASAS_AFP_VIGENTES.map((t) => t.clave).sort());
  });
});

describe("parametrosIguales y resolverVersionParametros", () => {
  const base = leer();
  const v = (periodo: string, extra: Partial<ParametrosPreviredPeriodo> = {}) => ({ ...base, periodo, ...extra });

  it("detecta que no hay novedad y que sí la hay", () => {
    expect(parametrosIguales(base, { ...base, leidoEl: "otro" })).toBe(true);
    expect(parametrosIguales(base, { ...base, rentaMinima: 560_000 })).toBe(false);
  });

  it("usa la versión exacta, arrastra hasta 2 meses y luego pide revisión", () => {
    const versiones = [v("2026-07"), v("2026-08", { rentaMinima: 553_000 })];
    expect(resolverVersionParametros("2026-08", versiones)).toMatchObject({ estado: "exacto" });
    const arrastrada = resolverVersionParametros("2026-10", versiones);
    expect(arrastrada.estado).toBe("arrastrado");
    expect(arrastrada.version?.periodo).toBe("2026-08");
    expect(resolverVersionParametros("2026-11", versiones).estado).toBe("sin_dato");
    expect(resolverVersionParametros("2026-06", versiones).estado).toBe("sin_dato");
    expect(resolverVersionParametros("2026-10", []).version).toBeNull();
  });
});

describe("uso en la liquidación", () => {
  const base = leer();

  it("candidatos: el mes y los dos anteriores, incluso cruzando de año", () => {
    expect(periodosCandidatos("2026-10")).toEqual(["2026-10", "2026-09", "2026-08"]);
    expect(periodosCandidatos("2027-01")).toEqual(["2027-01", "2026-12", "2026-11"]);
    expect(periodosCandidatos("mal")).toEqual([]);
  });

  it("entrega los valores vivos y dice si son del mes o arrastrados", () => {
    const exacto = parametrosParaLiquidacion("2026-10", [base]);
    expect(exacto).toMatchObject({ immMensual: 553_553, topeImponibleUF: 90, topeCesantiaUF: 135.2, estado: "exacto" });
    expect(exacto?.tasaTrabajadorPorAfp.habitat).toBe(0.1127);
    expect(parametrosParaLiquidacion("2026-11", [base])?.estado).toBe("arrastrado");
    expect(parametrosParaLiquidacion("2027-03", [base])).toBeNull();
    expect(parametrosParaLiquidacion("2026-10", [])).toBeNull();
  });

  it("conTasaVigente cambia solo la tasa y conserva nombre y código Previred", () => {
    const habitat = getTasaAFP("Habitat")!;
    const vivos = parametrosParaLiquidacion("2026-10", [
      { ...base, tasasAfp: base.tasasAfp.map((t) => (t.clave === "habitat" ? { ...t, tasaTrabajador: 0.1135, tasaTotal: 0.1145 } : t)) },
    ]);
    const nueva = conTasaVigente(habitat, vivos)!;
    expect(nueva.tasaTotal).toBe(0.1135);
    expect(nueva.codigo).toBe(habitat.codigo);
    expect(nueva.nombre).toBe(habitat.nombre);
    expect(conTasaVigente(habitat, null)).toBe(habitat);
    expect(conTasaVigente(null, vivos)).toBeNull();
  });
});
