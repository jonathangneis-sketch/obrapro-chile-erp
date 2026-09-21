/**
 * OBRAPRO CHILE — Tests del generador de XML DTE
 *
 * Estos tests existen porque `npm run build` solo valida tipos, y acá el
 * riesgo no son los tipos sino la aritmética: un peso de diferencia entre el
 * detalle y los totales hace que el SII rechace el documento, y un IVA mal
 * calculado se traduce en plata mal declarada.
 *
 * Los casos numéricos están fijos a propósito. En particular el de bruto 53
 * es el que detecta la regresión más probable: si alguien vuelve a calcular
 * el IVA de la boleta como `Math.round(neto * IVA_TASA)` en vez de como
 * residuo, ese caso da 54 y el test falla.
 */

import { describe, it, expect } from "vitest";
import { XMLValidator } from "fast-xml-parser";
import {
  generarXMLDTE,
  calcularTotales,
  escapeXML,
  type DatosDTE,
  type TipoDTE,
} from "./dteXml";

// ── Fixtures ─────────────────────────────────────────────────────────────────

const EMISOR = {
  rut: "76.543.210-K",
  razonSocial: "CONSTRUCTORA OBRAPRO SPA",
  giro: "Construcción de edificios",
  direccion: "Av. Providencia 1234",
  comuna: "Providencia",
  ciudad: "Santiago",
};

const RECEPTOR = {
  rut: "12.345.678-5",
  razonSocial: "INMOBILIARIA DEL SUR LTDA",
};

function dte(over: Partial<DatosDTE> = {}): DatosDTE {
  return {
    tipo: 33,
    folio: 1,
    fecha: "2026-09-18",
    emisor: EMISOR,
    receptor: RECEPTOR,
    detalle: [
      { nombre: "Hormigón H-25", cantidad: 1, unidad: "M3", precioUnitario: 10000 },
    ],
    ...over,
  };
}

/** Extrae el contenido de un tag simple del XML generado. */
function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}>([^<]*)</${name}>`));
  return m ? m[1] : null;
}

/** Suma todos los <MontoItem> del documento. */
function sumaMontoItem(xml: string): number {
  return [...xml.matchAll(/<MontoItem>(\d+)<\/MontoItem>/g)].reduce(
    (s, m) => s + Number(m[1]),
    0,
  );
}

// ── Matemática por tipo de documento ─────────────────────────────────────────

describe("calcularTotales", () => {
  it("boleta 39: extrae el neto hacia atrás y el IVA como residuo (bruto 53)", () => {
    // Caso centinela. round(53/1.19) = 45; round(45*0.19) = 9 → 54, que es un
    // peso inventado. Como residuo: 53 - 45 = 8, y cierra exacto.
    const t = calcularTotales(39, [
      { nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 53 },
    ]);
    expect(t).toMatchObject({ neto: 45, iva: 8, exento: 0, total: 53 });
  });

  it("boleta 39: bruto 10.000 se desglosa en 8.403 + 1.597", () => {
    const t = calcularTotales(39, [
      { nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 },
    ]);
    expect(t).toMatchObject({ neto: 8403, iva: 1597, exento: 0, total: 10000 });
  });

  it("factura 33: el detalle es neto y se le suma el 19%", () => {
    const t = calcularTotales(33, [
      { nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 },
    ]);
    expect(t).toMatchObject({ neto: 10000, iva: 1900, exento: 0, total: 11900 });
  });

  it("factura exenta 34: todo va a exento, sin IVA", () => {
    const t = calcularTotales(34, [
      { nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 },
    ]);
    expect(t).toMatchObject({ neto: 0, iva: 0, exento: 10000, total: 10000 });
  });

  it("boleta exenta 41: todo va a exento, sin IVA", () => {
    const t = calcularTotales(41, [
      { nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 },
    ]);
    expect(t).toMatchObject({ neto: 0, iva: 0, exento: 10000, total: 10000 });
  });

  it("NC 61 contra una factura afecta (33): lleva IVA", () => {
    const t = calcularTotales(
      61,
      [{ nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 }],
      0,
      33,
    );
    expect(t).toMatchObject({ neto: 10000, iva: 1900, exento: 0, total: 11900 });
  });

  it("NC 61 contra una factura EXENTA (34): hereda la exención, sin IVA", () => {
    // Sin esto, acreditar una factura exenta inventaba un crédito fiscal.
    const t = calcularTotales(
      61,
      [{ nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 }],
      0,
      34,
    );
    expect(t).toMatchObject({ neto: 0, iva: 0, exento: 10000, total: 10000 });
  });
});

// ── Redondeo y descuadres ────────────────────────────────────────────────────

describe("redondeo detalle vs totales", () => {
  it("el subtotal se arma con los MontoItem ya redondeados", () => {
    // Tres líneas de 33,4: cada MontoItem redondea a 33 (suma 99). Sumando los
    // productos sin redondear daría 100,2 → 100, y el SII rechaza el descuadre.
    const detalle = [1, 2, 3].map((i) => ({
      nombre: `item ${i}`,
      cantidad: 1,
      unidad: "UN",
      precioUnitario: 33.4,
    }));
    const t = calcularTotales(34, detalle);
    expect(t.sumaDetalle).toBe(99);
    expect(t.montoBase).toBe(99);
    expect(t.total).toBe(99);
  });

  it("el descuento global se reparte sin dejar pesos sueltos", () => {
    const t = calcularTotales(
      34,
      [{ nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 1000 }],
      7, // 7% → 70
    );
    expect(t.descuentoGlobalMonto).toBe(70);
    expect(t.sumaDetalle - t.descuentoGlobalMonto).toBe(t.montoBase);
    expect(t.total).toBe(930);
  });
});

// ── Invariantes sobre todos los casos ────────────────────────────────────────

describe("invariantes", () => {
  const TIPOS: TipoDTE[] = [33, 34, 39, 41, 61];
  const MONTOS = [1, 53, 99, 100, 119, 1000, 1234, 9999, 10000, 123457];
  const DESCUENTOS = [0, 7, 33];

  it("neto + iva + exento === total, para toda combinación", () => {
    for (const tipo of TIPOS) {
      for (const monto of MONTOS) {
        for (const desc of DESCUENTOS) {
          const t = calcularTotales(
            tipo,
            [{ nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: monto }],
            desc,
            tipo === 61 ? 33 : undefined,
          );
          expect(
            t.neto + t.iva + t.exento,
            `tipo ${tipo}, monto ${monto}, desc ${desc}%`,
          ).toBe(t.total);
        }
      }
    }
  });

  it("sumaDetalle - descuentoGlobal === montoBase, para toda combinación", () => {
    for (const tipo of TIPOS) {
      for (const monto of MONTOS) {
        for (const desc of DESCUENTOS) {
          const t = calcularTotales(
            tipo,
            [{ nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: monto }],
            desc,
            tipo === 61 ? 33 : undefined,
          );
          expect(
            t.sumaDetalle - t.descuentoGlobalMonto,
            `tipo ${tipo}, monto ${monto}, desc ${desc}%`,
          ).toBe(t.montoBase);
        }
      }
    }
  });
});

// ── Escape XML ───────────────────────────────────────────────────────────────

describe("escapeXML", () => {
  it("escapa las cinco entidades sin doble-escapar el &", () => {
    expect(escapeXML(`PEREZ & CIA <"'>`)).toBe(
      "PEREZ &amp; CIA &lt;&quot;&apos;&gt;",
    );
  });

  it("un & en la razón social no rompe el documento", () => {
    // "& CIA" / "& HNOS" es de lo más común en razones sociales chilenas, y
    // sanitizeString (anti-XSS) deja pasar el & intacto.
    const xml = generarXMLDTE(
      dte({
        emisor: { ...EMISOR, razonSocial: "PEREZ & CIA LTDA" },
      }),
    );
    expect(xml).toContain("<RznSoc>PEREZ &amp; CIA LTDA</RznSoc>");
    expect(XMLValidator.validate(xml)).toBe(true);
  });
});

// ── Estructura del XML ───────────────────────────────────────────────────────

describe("generarXMLDTE", () => {
  it("la boleta 39 declara el desglose neto/IVA y marca montos brutos", () => {
    // El bug original: la boleta afecta salía con <Totales> conteniendo solo
    // <MntTotal>, o sea declarando IVA cero.
    const xml = generarXMLDTE(
      dte({
        tipo: 39,
        detalle: [
          { nombre: "x", cantidad: 1, unidad: "UN", precioUnitario: 10000 },
        ],
      }),
    );
    expect(tag(xml, "IndMntNeto")).toBe("2");
    expect(tag(xml, "MntNeto")).toBe("8403");
    expect(tag(xml, "IVA")).toBe("1597");
    expect(tag(xml, "TasaIVA")).toBe("19");
    expect(tag(xml, "MntTotal")).toBe("10000");
    expect(xml).not.toContain("<MntExe>");
  });

  it("en boleta 39 la suma del detalle cuadra con MntTotal, no con MntNeto", () => {
    const xml = generarXMLDTE(
      dte({
        tipo: 39,
        detalle: [
          { nombre: "a", cantidad: 2, unidad: "UN", precioUnitario: 5000 },
          { nombre: "b", cantidad: 1, unidad: "UN", precioUnitario: 3000 },
        ],
      }),
    );
    expect(sumaMontoItem(xml)).toBe(Number(tag(xml, "MntTotal")));
    expect(sumaMontoItem(xml)).not.toBe(Number(tag(xml, "MntNeto")));
  });

  it("la factura exenta 34 usa MntExe y no emite tags de IVA", () => {
    const xml = generarXMLDTE(dte({ tipo: 34 }));
    expect(tag(xml, "MntExe")).toBe("10000");
    expect(xml).not.toContain("<IVA>");
    expect(xml).not.toContain("<TasaIVA>");
    expect(xml).not.toContain("<MntNeto>");
    expect(xml).not.toContain("<IndMntNeto>");
  });

  it("el descuento global se declara en pesos y explica el descuadre", () => {
    const xml = generarXMLDTE(dte({ tipo: 34, descuentoGlobal: 10 }));
    expect(tag(xml, "TpoValor")).toBe("$");
    expect(tag(xml, "ValorDR")).toBe("1000");
    expect(tag(xml, "TpoMov")).toBe("D");
    // El detalle suma 10.000 y el total es 9.000: la diferencia queda
    // declarada en el nodo, no escondida.
    expect(sumaMontoItem(xml)).toBe(10000);
    expect(tag(xml, "MntTotal")).toBe("9000");
    expect(Number(tag(xml, "ValorDR"))).toBe(
      sumaMontoItem(xml) - Number(tag(xml, "MntTotal")),
    );
  });

  it("sin descuento global no aparece el nodo DscRcgGlobal", () => {
    const xml = generarXMLDTE(dte({ tipo: 34 }));
    expect(xml).not.toContain("<DscRcgGlobal>");
  });

  it("la NC respeta el CodRef que se le pasa en vez de anular siempre", () => {
    const xml = generarXMLDTE(
      dte({
        tipo: 61,
        referenciaFolio: 42,
        referenciaTipo: 33,
        referenciaCodigo: 3,
        referenciaFecha: "2026-08-01",
      }),
    );
    expect(tag(xml, "CodRef")).toBe("3");
    expect(tag(xml, "RazonRef")).toBe("Corrige montos");
    expect(tag(xml, "TpoDocRef")).toBe("33");
    expect(tag(xml, "FolioRef")).toBe("42");
    // FchRef es la fecha del documento referenciado, no la de la NC.
    expect(tag(xml, "FchRef")).toBe("2026-08-01");
    expect(tag(xml, "FchEmis")).toBe("2026-09-18");
  });

  it("la NC contra un documento exento no emite IVA", () => {
    const xml = generarXMLDTE(
      dte({ tipo: 61, referenciaFolio: 7, referenciaTipo: 34 }),
    );
    expect(tag(xml, "MntExe")).toBe("10000");
    expect(xml).not.toContain("<IVA>");
  });

  it("declara UTF-8 y sobrevive a caracteres chilenos", () => {
    const xml = generarXMLDTE(
      dte({
        receptor: { ...RECEPTOR, razonSocial: "CONSTRUCCIÓN PEÑA Y MUÑOZ" },
      }),
    );
    expect(xml).toContain(`<?xml version="1.0" encoding="UTF-8"?>`);
    expect(xml).toContain("CONSTRUCCIÓN PEÑA Y MUÑOZ");
    expect(xml).not.toContain("ISO-8859-1");
  });

  it("el XML generado es válido para todos los tipos", () => {
    for (const tipo of [33, 34, 39, 41, 61] as TipoDTE[]) {
      const xml = generarXMLDTE(
        dte({
          tipo,
          descuentoGlobal: 5,
          referenciaFolio: tipo === 61 ? 99 : undefined,
          referenciaTipo: tipo === 61 ? 33 : undefined,
        }),
      );
      expect(XMLValidator.validate(xml), `tipo ${tipo}`).toBe(true);
    }
  });

  it("conserva la advertencia de que no sirve para emitir", () => {
    // Si alguien limpia los comentarios, que al menos falle un test.
    const xml = generarXMLDTE(dte());
    expect(xml).toContain("BORRADOR SIN VALIDEZ TRIBUTARIA");
  });
});
