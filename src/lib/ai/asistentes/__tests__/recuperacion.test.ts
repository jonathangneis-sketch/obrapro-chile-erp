import { describe, expect, it } from "vitest";
import {
  RecuperadorBM25,
  raiz,
  seleccionarPaginas,
  seleccionarPaginasCon,
  terminos,
  type ItemIndexable,
  type Recuperador,
} from "../recuperacion";
import type { PaginaTexto } from "../tipos";

const EXPEDIENTE: PaginaTexto[] = [
  { pagina: 1, texto: "Especificaciones técnicas de fundaciones: el hormigón de las zapatas será H25 con armadura A630-420H." },
  { pagina: 2, texto: "Las instalaciones eléctricas cumplirán el reglamento RIC y la norma NCh Elec 4/2003 de la SEC." },
  { pagina: 3, texto: "El diseño sísmico de la estructura se hará según la NCh433 con análisis modal espectral." },
  { pagina: 4, texto: "Terminaciones: pintura látex en muros interiores y esmalte al agua en cielos." },
  { pagina: 5, texto: "" },
];

describe("terminos / raiz", () => {
  it("normaliza, quita stopwords y aplica raíz ligera", () => {
    expect(terminos("¿Cuáles son las Fundaciones del edificio?")).toEqual(["fund", "edifici"]);
  });
  it("singular y plural, masculino y femenino comparten raíz", () => {
    expect(raiz("fundaciones")).toBe(raiz("fundacion"));
    expect(raiz("muros")).toBe(raiz("muro"));
    expect(raiz("armaduras")).toBe(raiz("armadura"));
    expect(raiz("cruces")).toBe(raiz("cruz"));
    expect(raiz("cimientos")).toBe(raiz("cimiento"));
  });
  it("palabras cortas y números no se tocan", () => {
    expect(raiz("sol")).toBe("sol");
    expect(raiz("a630")).toBe("a630");
    expect(raiz("120")).toBe("120");
  });
  it("códigos con y sin espacio generan la misma forma pegada", () => {
    expect(terminos("NCh 433")).toContain("nch433");
    expect(terminos("NCh433")).toContain("nch433");
    expect(terminos("RIC 07")).toContain("ric07");
  });
  it("texto vacío o solo stopwords → sin términos", () => {
    expect(terminos("")).toEqual([]);
    expect(terminos("el de la que")).toEqual([]);
  });
});

describe("RecuperadorBM25", () => {
  const items: ItemIndexable[] = EXPEDIENTE.filter((p) => p.texto).map((p) => ({
    id: String(p.pagina),
    texto: p.texto,
  }));

  it("encuentra la página correcta aunque la consulta tenga tildes/plurales distintos", () => {
    const r = new RecuperadorBM25();
    r.indexar(items);
    expect(r.buscar("¿qué hormigon llevan las fundación?", 3)[0].id).toBe("1");
    expect(r.buscar("instalacion electrica SEC", 3)[0].id).toBe("2");
    expect(r.buscar("pinturas en muro", 1)[0].id).toBe("4");
  });

  it("encuentra códigos normativos escritos de otra forma", () => {
    const r = new RecuperadorBM25();
    r.indexar(items);
    expect(r.buscar("NCh 433", 1)[0].id).toBe("3");
    expect(r.buscar("nch433 sismo", 1)[0].id).toBe("3");
  });

  it("devuelve en orden de score descendente, solo con score > 0, respetando k", () => {
    const r = new RecuperadorBM25();
    r.indexar(items);
    const res = r.buscar("estructura sísmica norma", 2);
    expect(res.length).toBeLessThanOrEqual(2);
    for (let i = 1; i < res.length; i++) expect(res[i - 1].score).toBeGreaterThanOrEqual(res[i].score);
    expect(r.buscar("xyzzy inexistente", 5)).toEqual([]);
    expect(r.buscar("", 5)).toEqual([]);
    expect(r.buscar("hormigón", 0)).toEqual([]);
  });

  it("términos extra (sinónimos de la expansión) amplían la búsqueda con menor peso", () => {
    const r = new RecuperadorBM25();
    r.indexar(items);
    expect(r.buscar("cimentación", 3)).toEqual([]);
    const conExtra = r.buscar("cimentación", 3, { terminosExtra: ["fundaciones", "zapatas"] });
    expect(conExtra[0].id).toBe("1");
    const directo = r.buscar("fundaciones zapatas", 1)[0];
    expect(conExtra[0].score).toBeLessThan(directo.score); // los extra pesan 0.6
    expect(conExtra[0].score).toBeGreaterThan(0);
  });

  it("un término raro pesa más que uno común (IDF) y la longitud normaliza", () => {
    const r = new RecuperadorBM25();
    r.indexar([
      { id: "a", texto: "obra obra obra obra obra" },
      { id: "b", texto: "obra grúa torre" },
      { id: "c", texto: "obra bodega" },
    ]);
    expect(r.buscar("grúa", 3)[0].id).toBe("b");
    // empate exacto → gana el que se indexó primero (determinista)
    const r2 = new RecuperadorBM25();
    r2.indexar([{ id: "x", texto: "zapata" }, { id: "y", texto: "zapata" }]);
    expect(r2.buscar("zapata", 2).map((h) => h.id)).toEqual(["x", "y"]);
  });

  it("reindexar reemplaza el índice; índice vacío no falla", () => {
    const r = new RecuperadorBM25();
    expect(r.buscar("algo", 3)).toEqual([]);
    r.indexar(items);
    expect(r.tamano).toBe(4);
    r.indexar([{ id: "z", texto: "solo esto" }]);
    expect(r.tamano).toBe(1);
    expect(r.buscar("hormigón", 3)).toEqual([]);
  });
});

describe("seleccionarPaginas", () => {
  it("elige las páginas relevantes y las devuelve en orden de lectura con su score", () => {
    const r = seleccionarPaginas("norma sísmica y eléctrica NCh", EXPEDIENTE, 10_000);
    expect(r.map((p) => p.pagina)).toEqual([2, 3]);
    expect(r.every((p) => p.score > 0)).toBe(true);
  });

  it("orden por relevancia opcional", () => {
    const r = seleccionarPaginas("sísmico NCh433 modal", EXPEDIENTE, 10_000, { orden: "relevancia" });
    expect(r[0].pagina).toBe(3);
  });

  it("respeta el presupuesto: nunca corta una página a la mitad si hay otras que caben", () => {
    const largo: PaginaTexto[] = [
      { pagina: 1, texto: `hormigón ${"relleno ".repeat(200)}` },
      { pagina: 2, texto: "hormigón hormigón hormigón armado" },
    ];
    const r = seleccionarPaginas("hormigón", largo, 100);
    expect(r.map((p) => p.pagina)).toEqual([2]);
    expect(r[0].texto).toBe(largo[1].texto);
  });

  it("si ninguna página cabe entera, devuelve la mejor truncada", () => {
    const r = seleccionarPaginas("hormigón", [{ pagina: 7, texto: `hormigón ${"x ".repeat(100)}` }], 30);
    expect(r).toHaveLength(1);
    expect(r[0].texto).toHaveLength(30);
  });

  it("conserva campos extra (varios documentos) y no confunde páginas con el mismo número", () => {
    const mix = [
      { documentoId: "A", pagina: 1, texto: "pintura látex interior" },
      { documentoId: "B", pagina: 1, texto: "hormigón en zapatas" },
    ];
    const r = seleccionarPaginas("zapatas", mix, 1_000);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ documentoId: "B", pagina: 1 });
  });

  it("entradas degeneradas", () => {
    expect(seleccionarPaginas("x", [], 100)).toEqual([]);
    expect(seleccionarPaginas("hormigón", EXPEDIENTE, 0)).toEqual([]);
    expect(seleccionarPaginas("", EXPEDIENTE, 1000)).toEqual([]);
    expect(seleccionarPaginas("hormigón", [{ pagina: 1, texto: "   " }], 1000)).toEqual([]);
  });
});

describe("Recuperador (punto de enchufe para embeddings)", () => {
  it("seleccionarPaginasCon acepta cualquier implementación, incluso asíncrona", async () => {
    const llamadas: string[] = [];
    const falso: Recuperador = {
      async indexar(items) {
        llamadas.push(`indexar:${items.length}`);
      },
      async buscar(consulta, k) {
        llamadas.push(`buscar:${consulta}:${k}`);
        return [{ id: "1", score: 0.9 }]; // índice 1 = segunda página con texto
      },
    };
    const r = await seleccionarPaginasCon(falso, "lo que sea", EXPEDIENTE, 10_000);
    expect(r.map((p) => p.pagina)).toEqual([2]);
    expect(llamadas).toEqual(["indexar:4", "buscar:lo que sea:4"]);
  });
});
