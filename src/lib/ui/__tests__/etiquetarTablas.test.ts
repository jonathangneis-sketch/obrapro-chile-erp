// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { alternarFilaTarjeta, etiquetarTablas } from "../etiquetarTablas";

function tabla(columnas: string[], filas: string[][]): HTMLTableElement {
  const t = document.createElement("table");
  t.innerHTML = `<thead><tr>${columnas.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filas
    .map((f) => `<tr>${f.map((v) => `<td>${v}</td>`).join("")}</tr>`)
    .join("")}</tbody>`;
  document.body.appendChild(t);
  return t;
}

describe("tablas anchas en el celular", () => {
  it("deja cinco datos y la columna de acciones a la vista; el resto queda para «Ver más»", () => {
    const t = tabla(
      ["Folio", "Proveedor", "Obra", "Fecha", "Neto", "IVA", "Total", "Estado", ""],
      [["1", "A", "B", "hoy", "10", "2", "12", "ok", "Ver"]],
    );
    etiquetarTablas(document.body);
    const fila = t.tBodies[0].rows[0];
    const extras = Array.from(fila.cells).filter((c) => c.hasAttribute("data-extra")).map((c) => c.textContent);
    expect(extras).toEqual(["2", "12", "ok"]);
    expect(fila.getAttribute("data-extras")).toBe("3");
    expect(fila.cells[8].hasAttribute("data-extra")).toBe(false);
  });

  it("no toca las tablas cortas", () => {
    const t = tabla(["A", "B", "C", "D", "E", "F"], [["1", "2", "3", "4", "5", "6"]]);
    etiquetarTablas(document.body);
    expect(t.tBodies[0].rows[0].hasAttribute("data-extras")).toBe(false);
  });

  it("abre y cierra la fila al tocar su pie, y no reacciona a otra cosa", () => {
    const t = tabla(["1", "2", "3", "4", "5", "6", "7"], [["a", "b", "c", "d", "e", "f", "g"]]);
    etiquetarTablas(document.body);
    const fila = t.tBodies[0].rows[0];
    expect(alternarFilaTarjeta(fila.cells[0])).toBe(false);
    expect(alternarFilaTarjeta(fila)).toBe(true);
    expect(fila.hasAttribute("data-abierta")).toBe(true);
    expect(alternarFilaTarjeta(fila)).toBe(true);
    expect(fila.hasAttribute("data-abierta")).toBe(false);
  });
});
