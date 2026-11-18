import { describe, it, expect } from "vitest";
import { escapeHtml } from "../escapeHtml";
import { escapeHtml as desdeOcPrint } from "../ocPrint";

/** Lo que hace un navegador con las cinco entidades: devuelve el texto original. */
const comoLoLeeElNavegador = (html: string) =>
  html
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

describe("escapeHtml", () => {
  it("escapa los cinco caracteres que abren marcado o cierran un atributo", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );
    expect(escapeHtml(`<img src=x onerror="a()">&'`)).toBe(
      "&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;",
    );
  });

  it("un `&` ya escapado se trata como texto: se escapa una sola vez por llamada, sin recorridos cruzados", () => {
    // El `&` de una entidad recién insertada no se vuelve a escapar dentro de la misma llamada…
    expect(escapeHtml("<&>")).toBe("&lt;&amp;&gt;");
    // …pero un texto que YA venía con entidades es texto y se escapa tal cual.
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });

  it("deja pasar lo que no es peligroso: acentos, ñ, guiones largos, comillas tipográficas, emojis", () => {
    const normal = "Pérez Núñez — Ñuble · 100 % «Los Álamos» “hola” ✓ 😀 $1.234.567 (a/b) #1 a=b;c";
    expect(escapeHtml(normal)).toBe(normal);
  });

  it("null y undefined dan cadena vacía; el resto se convierte con String()", () => {
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml("")).toBe("");
    expect(escapeHtml(0)).toBe("0");
    expect(escapeHtml(7.5)).toBe("7.5");
    expect(escapeHtml(false)).toBe("false");
  });

  it("el texto que ve quien lee es el mismo que se escribió (ida y vuelta)", () => {
    for (const original of [
      "Muñoz & Hijos Ltda.",
      `O'Brien dijo "hola" <b>fuerte</b>`,
      `<a href="https://falso.example">cambia tu clave</a>`,
      "a < b && c > d",
      "Tabla\ncon\nsaltos",
    ]) {
      expect(comoLoLeeElNavegador(escapeHtml(original))).toBe(original);
    }
  });

  it("`ocPrint` lo re-exporta: es la misma función, no una copia", () => {
    expect(desdeOcPrint).toBe(escapeHtml);
  });
});
