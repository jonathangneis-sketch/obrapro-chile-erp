import { describe, expect, it } from "vitest";
import {
  cambiosDeFichaPorContrato,
  conDatosDelContrato,
  contarContratos,
  contratoQueRige,
} from "../fichaDesdeContrato";
import { calcularVencimientosNomina } from "@/lib/services/vencimientosRRHHService";
import type { Trabajador } from "@/types/rrhh";

const ts = (iso: string) => {
  const d = new Date(`${iso}T15:00:00Z`);
  return { toMillis: () => d.getTime(), toDate: () => d };
};
const HOY = new Date("2026-12-01T15:00:00Z");
const plazoFijo = {
  trabajadorId: "t1", tipoContrato: "plazo_fijo", estadoContrato: "vigente", sueldoBase: 900_000,
  fechaInicio: ts("2026-09-10"), fechaTermino: ts("2026-12-10"),
};
const ficha = {
  id: "t1", nombres: "Ana", apellidos: "Uno", rut: "1-9", estado: "activo",
  tipoContrato: "plazo_fijo", fechaIngreso: ts("2026-09-10"),
} as unknown as Trabajador;

describe("contrato y ficha dicen lo mismo", () => {
  it("un plazo fijo que vence en 9 días avisa aunque la ficha no traiga la fecha", () => {
    const deContrato = (ts: Trabajador[]) =>
      calcularVencimientosNomina(ts, HOY).filter((a) => a.tipo === "contrato_plazo_fijo");
    expect(deContrato([ficha])).toEqual([]); // lo que pasaba antes
    expect(deContrato(conDatosDelContrato([ficha], [plazoFijo], HOY))).toEqual([
      expect.objectContaining({ trabajadorId: "t1", diasRestantes: 9 }),
    ]);
  });

  it("si ya pasó a indefinido deja de avisar el vencimiento antiguo", () => {
    const indefinido = { trabajadorId: "t1", tipoContrato: "indefinido", estadoContrato: "vigente", fechaInicio: ts("2026-11-15") };
    const [t] = conDatosDelContrato([{ ...ficha, fechaTermino: plazoFijo.fechaTermino }], [plazoFijo, indefinido], HOY);
    expect(t).toMatchObject({ tipoContrato: "indefinido", fechaTermino: undefined });
  });

  it("firmar en el portal apaga la alerta de contrato sin escriturar; aprobarlo no", () => {
    const sinEscriturar = (c: object) =>
      calcularVencimientosNomina(conDatosDelContrato([ficha], [{ ...plazoFijo, ...c }], HOY), HOY)
        .some((a) => a.tipo === "escrituracion_contrato");
    expect(sinEscriturar({})).toBe(true);
    expect(sinEscriturar({ firmadaEn: "2026-09-12T10:00:00Z" })).toBe(false);
  });

  it("no toca borradores, contratos futuros ni finiquitados", () => {
    expect(contratoQueRige([{ ...plazoFijo, estadoContrato: "borrador" }], HOY)).toBeUndefined();
    expect(cambiosDeFichaPorContrato({ ...plazoFijo, fechaInicio: ts("2027-01-02") }, HOY)).toBeNull();
    const fin = { ...ficha, estado: "inactivo" } as Trabajador;
    expect(conDatosDelContrato([fin], [plazoFijo], HOY)[0]).toBe(fin);
  });

  it("lo que copia a la ficha: tipo, sueldo y término; en faena la fecha es estimada y no corta el pago", () => {
    expect(cambiosDeFichaPorContrato(plazoFijo, HOY)).toEqual({
      tipoContrato: "plazo_fijo", sueldoBase: 900_000, fechaTermino: plazoFijo.fechaTermino,
    });
    expect(cambiosDeFichaPorContrato({ ...plazoFijo, tipoContrato: "por_faena" }, HOY)).not.toHaveProperty("fechaTermino");
    expect(cambiosDeFichaPorContrato({ ...plazoFijo, tipoContrato: "indefinido", sueldoBase: 0 }, HOY)).toEqual({
      tipoContrato: "indefinido", fechaTermino: null,
    });
  });

  it("cuenta altas y renovaciones", () => {
    expect(contarContratos([plazoFijo, plazoFijo, {}]).get("t1")).toBe(2);
  });
});
