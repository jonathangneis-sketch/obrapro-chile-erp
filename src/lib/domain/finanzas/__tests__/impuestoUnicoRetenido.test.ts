import { expect, it } from "vitest";
import { impuestoUnicoRetenido } from "../impuestoUnicoRetenido";

it("suma lo retenido en liquidaciones emitidas o pagadas, nunca en borradores", () => {
  expect(
    impuestoUnicoRetenido([
      { estado: "emitida", impuestoUnico: 12_000 },
      { estado: "pagada", impuestoUnico: 8_000 },
      { estado: "borrador", impuestoUnico: 99_000 },
      { estado: "emitida" },
    ]),
  ).toBe(20_000);
});
