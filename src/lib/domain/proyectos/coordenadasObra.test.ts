import { describe, it, expect } from "vitest";
import { coordenadasValidas } from "./coordenadasObra";
import { vistaProyecto } from "./vistaProyecto";

describe("coordenadasValidas (clima del Parte Diario)", () => {
  it("usa las coordenadas de la obra cuando existen", () => {
    const v = vistaProyecto({ id: "o1", ubicacion: { coordenadas: { lat: -41.47, lng: -72.94 } } });
    expect(coordenadasValidas(v.lat, v.lng)).toEqual({ lat: -41.47, lng: -72.94 });
  });

  it("sin coordenadas devuelve null: no cae a Santiago", () => {
    const v = vistaProyecto({ id: "o1", nombre: "Obra sin ubicación" });
    const c = coordenadasValidas(v.lat, v.lng);
    expect(c).toBeNull();
    expect(c).not.toEqual({ lat: -33.4489, lng: -70.6693 });
  });

  it("rechaza valores fuera de rango, no numéricos o (0, 0)", () => {
    expect(coordenadasValidas(-33.4, null)).toBeNull();
    expect(coordenadasValidas(Number.NaN, -70)).toBeNull();
    expect(coordenadasValidas(-95, -70)).toBeNull();
    expect(coordenadasValidas(-33, -190)).toBeNull();
    expect(coordenadasValidas(0, 0)).toBeNull();
  });
});
