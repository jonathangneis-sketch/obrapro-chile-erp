// @vitest-environment jsdom
/**
 * Planilla de cubicación con Handsontable REAL (no un doble): la pantalla se
 * congelaba porque cada redibujo volvía a avisar un «cambio» (React #185), y
 * medía 0 px de alto. Datos inventados.
 */
import { act, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FilaPlanilla } from "@/lib/domain/cubicacion/planilla";
import { filaVacia } from "@/lib/domain/cubicacion/planilla";
import {
  desmontarTodo,
  montarPantalla,
  tocar,
} from "@/components/engineering/sso/__tests__/domMinimo";

class ObservadorFalso {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}
vi.stubGlobal("ResizeObserver", ObservadorFalso);
vi.stubGlobal("IntersectionObserver", ObservadorFalso);
// jsdom recorre toda la hoja de estilos de Handsontable en cada consulta (18 s
// por prueba). Acá no se mide nada: basta el estilo en línea del elemento.
window.getComputedStyle = (el: Element) => (el as HTMLElement).style;

const { CubicacionGrid } = await import("../CubicacionGrid");

interface Hot {
  setDataAtRowProp: (f: number, p: string, v: unknown, s?: string) => void;
  alter: (a: string, i: number, n?: number) => void;
  populateFromArray: (f: number, c: number, d: unknown[][], ff?: number, fc?: number, s?: string) => void;
  propToCol: (p: string) => number;
  getPlugin: (n: "undoRedo") => { undo: () => void; redo: () => void };
  getSourceData: () => FilaPlanilla[];
}
const hot = () =>
  (document.querySelector(".ht-root-wrapper") as unknown as { __hotInstance: Hot }).__hotInstance;

const onCambio = vi.fn<(f: FilaPlanilla[]) => void>();
const ultimas = () => onCambio.mock.calls.at(-1)![0];
const inicial = (): FilaPlanilla[] => [
  { ...filaVacia("hormigon_pilares"), id: "a", largo: 2 },
  { ...filaVacia("hormigon_pilares"), id: "b", largo: 3 },
];

/** Igual que la página: cada cambio redibuja y el nombre vive arriba. */
function Pagina() {
  const [datos, setDatos] = useState(inicial);
  const [nombre, setNombre] = useState("Estudio");
  const [, setFilas] = useState<FilaPlanilla[]>(datos);
  return (
    <>
      <button onClick={() => setNombre((n) => n + "x")}>Cambiar nombre</button>
      <button onClick={() => setDatos([{ ...filaVacia(""), id: "z", largo: 9 }, ...inicial()])}>Cargar otra</button>
      <p>{nombre}</p>
      <CubicacionGrid
        datos={datos}
        onCambio={(f) => {
          onCambio(f);
          setFilas(f);
        }}
      />
    </>
  );
}

beforeEach(() => {
  onCambio.mockReset();
  // jsdom no entiende el CSS de Handsontable y lo vuelca entero en la consola.
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  desmontarTodo();
  vi.restoreAllMocks();
});

describe("CubicacionGrid", () => {
  it("abrir, cambiar el nombre o cargar otra planilla no cuenta como edición ni entra en bucle", async () => {
    await montarPantalla(<Pagina />);
    await tocar("Cambiar nombre");
    await tocar("Cargar otra");
    await tocar("Cambiar nombre");
    expect(onCambio).not.toHaveBeenCalled();
    expect(hot().getSourceData()[0].id).toBe("z");
  });

  it("escribir, pegar, rellenar, deshacer y rehacer sí avisan con los datos nuevos", async () => {
    await montarPantalla(<Pagina />);
    await act(async () => hot().setDataAtRowProp(0, "largo", 5));
    expect(ultimas()[0].largo).toBe(5);

    const col = hot().propToCol("ancho");
    await act(async () => hot().populateFromArray(0, col, [[1], [4]], undefined, undefined, "CopyPaste.paste"));
    expect(ultimas().slice(0, 2).map((f) => f.ancho)).toEqual([1, 4]);
    await act(async () => hot().populateFromArray(0, col, [[7]], 1, col, "Autofill.fill"));
    expect(ultimas().slice(0, 2).map((f) => f.ancho)).toEqual([7, 7]);

    await act(async () => hot().getPlugin("undoRedo").undo());
    expect(ultimas().slice(0, 2).map((f) => f.ancho)).toEqual([1, 4]);
    await act(async () => hot().getPlugin("undoRedo").redo());
    expect(ultimas().slice(0, 2).map((f) => f.ancho)).toEqual([7, 7]);
  });

  it("borrar una fila avisa, y deshacer el borrado la repone también en la página", async () => {
    await montarPantalla(<Pagina />);
    await act(async () => hot().alter("remove_row", 0));
    expect(ultimas()[0].id).toBe("b");
    await act(async () => hot().getPlugin("undoRedo").undo());
    expect(ultimas().slice(0, 2).map((f) => f.id)).toEqual(["a", "b"]);
  });

  it("tras cargar otra planilla, deshacer no altera filas que no corresponden", async () => {
    await montarPantalla(<Pagina />);
    await act(async () => hot().setDataAtRowProp(0, "largo", 5));
    await tocar("Cargar otra");
    await act(async () => hot().getPlugin("undoRedo").undo());
    expect(hot().getSourceData()[0].largo).toBe(9);
  });

  it("el contenedor de Handsontable tiene un alto definido", async () => {
    await montarPantalla(<Pagina />);
    const contenedor = document.querySelector<HTMLElement>(".ht-root-wrapper")!.parentElement!;
    expect(contenedor.style.height).toBe("100%");
    expect(contenedor.parentElement!.className).toContain("absolute inset-0");
  });
});
