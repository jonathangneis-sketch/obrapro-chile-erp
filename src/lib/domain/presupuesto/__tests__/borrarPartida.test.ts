import { describe, it, expect } from "vitest";
import { motivoNoBorrarPartida } from "../borrarPartida";

describe("motivoNoBorrarPartida (resguardo del presupuesto maestro)", () => {
  it("una partida limpia se puede borrar", () => {
    expect(motivoNoBorrarPartida({})).toBeNull();
    expect(motivoNoBorrarPartida({ avancePct: 0, costoIncurridoTotal: 0, costoComprometido: 0, cantidadFacturada: 0 })).toBeNull();
  });

  it("con avance no se borra", () => {
    expect(motivoNoBorrarPartida({ avancePct: 12 })).toMatch(/avance registrado.*no se puede eliminar/);
    expect(motivoNoBorrarPartida({ cantidadEjecutada: 3 })).toMatch(/avance registrado/);
  });

  it("con costo incurrido o comprometido no se borra", () => {
    expect(motivoNoBorrarPartida({ costoIncurridoTotal: 50_000 })).toMatch(/costo incurrido/);
    expect(motivoNoBorrarPartida({ costoComprometido: 10_000 })).toMatch(/órdenes de compra/);
  });

  it("con cantidad facturada en estados de pago no se borra", () => {
    expect(motivoNoBorrarPartida({ cantidadFacturada: 5 })).toMatch(/estados de pago/);
  });

  it("junta todas las razones en un solo aviso", () => {
    expect(motivoNoBorrarPartida({ avancePct: 10, costoIncurridoTotal: 1, cantidadFacturada: 1 })).toBe(
      "Esta partida tiene avance registrado, costo incurrido, cantidades cobradas en estados de pago: no se puede eliminar.",
    );
  });
});
