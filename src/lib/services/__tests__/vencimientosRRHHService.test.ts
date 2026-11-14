import { describe, it, expect } from "vitest";
import {
  alertasDeTrabajador,
  calcularVencimientosNomina,
  resumirVencimientos,
  calcularCumpleanosNomina,
  UMBRALES_VENCIMIENTO,
} from "../vencimientosRRHHService";
import type { Trabajador } from "@/types/rrhh";

// Fechas locales a mediodía: el servicio compara por día calendario local.
const f = (iso: string) => new Date(`${iso}T12:00:00`);
const HOY = f("2026-11-04");

/** Trabajador "limpio": sin ninguna alerta (contrato adjunto, ODI y EPP al día). */
const limpio = (over: Record<string, unknown> = {}): Trabajador =>
  ({
    id: "t1",
    nombres: "Juan",
    apellidos: "Perez",
    rut: "12345678-5",
    estado: "activo",
    tipoContrato: "indefinido",
    fechaIngreso: f("2026-10-01"),
    urlContratoAdjunto: "https://x/contrato.pdf",
    seguridad: { tieneODI: true, eppEntregado: true },
    ...over,
  }) as unknown as Trabajador;

const tipos = (t: Trabajador, hoy = HOY, ...rest: number[]) =>
  alertasDeTrabajador(t, hoy, rest[0], rest[1]).map((a) => a.tipo);

describe("alertasDeTrabajador", () => {
  it("un trabajador al día no tiene alertas", () => {
    expect(alertasDeTrabajador(limpio(), HOY)).toEqual([]);
  });

  it("no alerta a finiquitados ni inactivos", () => {
    const sinNada = { seguridad: undefined, urlContratoAdjunto: undefined };
    expect(alertasDeTrabajador(limpio({ ...sinNada, estado: "finiquitado" }), HOY)).toEqual([]);
    expect(alertasDeTrabajador(limpio({ ...sinNada, estado: "inactivo" }), HOY)).toEqual([]);
  });

  it("ODI y EPP sin registrar quedan como vencidos, sin fecha", () => {
    const a = alertasDeTrabajador(limpio({ seguridad: {} }), HOY);
    expect(a.map((x) => x.tipo).sort()).toEqual(["epp_pendiente", "odi_pendiente"]);
    for (const x of a) {
      expect(x).toMatchObject({ nivel: "vencido", fechaVencimiento: null, diasRestantes: null });
    }
  });

  describe("niveles según días restantes", () => {
    const conVisa = (dias: number) =>
      alertasDeTrabajador(
        limpio({ vencimientoVisa: new Date(HOY.getTime() + dias * 86_400_000) }),
        HOY,
      ).find((a) => a.tipo === "visa");

    it("clasifica por los umbrales 7 / 15 / 30", () => {
      expect(UMBRALES_VENCIMIENTO).toEqual({ CRITICO: 7, URGENTE: 15, PROXIMO: 30 });
      expect(conVisa(-1)?.nivel).toBe("vencido");
      expect(conVisa(0)?.nivel).toBe("critico");
      expect(conVisa(7)?.nivel).toBe("critico");
      expect(conVisa(8)?.nivel).toBe("urgente");
      expect(conVisa(15)?.nivel).toBe("urgente");
      expect(conVisa(16)?.nivel).toBe("proximo");
      expect(conVisa(30)?.nivel).toBe("proximo");
    });

    it("no alerta con más de 30 días de margen", () => {
      expect(conVisa(31)).toBeUndefined();
    });

    it("informa los días restantes y la fecha en ISO", () => {
      expect(conVisa(10)).toMatchObject({ diasRestantes: 10, fechaVencimiento: "2026-11-14" });
    });
  });

  describe("contrato a plazo fijo / por faena", () => {
    it("alerta el término próximo del plazo fijo", () => {
      const a = alertasDeTrabajador(
        limpio({ tipoContrato: "plazo_fijo", fechaTermino: f("2026-11-10") }),
        HOY,
      );
      expect(a).toHaveLength(1);
      expect(a[0]).toMatchObject({ tipo: "contrato_plazo_fijo", detalle: "Contrato a plazo fijo", diasRestantes: 6 });
    });

    it("distingue el contrato por faena", () => {
      const a = alertasDeTrabajador(
        limpio({ tipoContrato: "por_faena", fechaTermino: f("2026-11-10") }),
        HOY,
      );
      expect(a[0].detalle).toBe("Contrato por faena");
    });

    it("el indefinido no tiene alerta de término", () => {
      expect(tipos(limpio({ fechaTermino: f("2026-11-10") }))).toEqual([]);
    });

    it("con dos o más contratos previos avisa que pasa a indefinido (Art. 159 N4)", () => {
      const t = limpio({ tipoContrato: "plazo_fijo", fechaTermino: f("2027-06-01") });
      expect(alertasDeTrabajador(t, HOY, 1)).toEqual([]);
      const a = alertasDeTrabajador(t, HOY, 2);
      expect(a).toHaveLength(1);
      expect(a[0]).toMatchObject({ nivel: "critico", fechaVencimiento: null });
      expect(a[0].detalle).toMatch(/indefinido/);
    });

    it("esa alerta solo aplica al plazo fijo, no a la faena", () => {
      const t = limpio({ tipoContrato: "por_faena", fechaTermino: f("2027-06-01") });
      expect(alertasDeTrabajador(t, HOY, 3)).toEqual([]);
    });
  });

  describe("escrituración del contrato (Art. 9 CT)", () => {
    const sinContrato = (over: Record<string, unknown>) =>
      limpio({ urlContratoAdjunto: undefined, documentos: undefined, ...over });

    it("con el contrato adjunto (cualquiera de los dos campos) no alerta", () => {
      expect(tipos(limpio({ fechaIngreso: f("2026-01-01") }))).toEqual([]);
      expect(
        tipos(
          sinContrato({ fechaIngreso: f("2026-01-01"), documentos: { contratoUrl: "https://x/c.pdf" } }),
        ),
      ).toEqual([]);
    });

    it("indefinido: plazo de 15 días desde el ingreso", () => {
      const a = alertasDeTrabajador(sinContrato({ fechaIngreso: f("2026-10-25") }), HOY);
      expect(a).toHaveLength(1);
      expect(a[0]).toMatchObject({ tipo: "escrituracion_contrato", fechaVencimiento: "2026-11-09", diasRestantes: 5 });
      expect(a[0].accionSugerida).toMatch(/15 dias/);
    });

    it("por faena: plazo de 5 días", () => {
      const a = alertasDeTrabajador(
        sinContrato({ tipoContrato: "por_faena", fechaIngreso: f("2026-11-01"), fechaTermino: f("2027-03-01") }),
        HOY,
      );
      const e = a.find((x) => x.tipo === "escrituracion_contrato");
      expect(e?.fechaVencimiento).toBe("2026-11-06");
      expect(e?.accionSugerida).toMatch(/5 dias/);
    });

    it("plazo fijo menor a 30 días: 5 días; de varios meses: 15 días", () => {
      const corto = alertasDeTrabajador(
        sinContrato({ tipoContrato: "plazo_fijo", fechaIngreso: f("2026-11-01"), fechaTermino: f("2026-11-20") }),
        HOY,
      ).find((x) => x.tipo === "escrituracion_contrato");
      expect(corto?.fechaVencimiento).toBe("2026-11-06");

      const largo = alertasDeTrabajador(
        sinContrato({ tipoContrato: "plazo_fijo", fechaIngreso: f("2026-10-25"), fechaTermino: f("2027-03-01") }),
        HOY,
      ).find((x) => x.tipo === "escrituracion_contrato");
      expect(largo?.fechaVencimiento).toBe("2026-11-09");
    });

    it("no se apaga con el tiempo: un contrato sin escriturar de hace meses sigue vencido", () => {
      const a = alertasDeTrabajador(sinContrato({ fechaIngreso: f("2026-01-05") }), HOY).find(
        (x) => x.tipo === "escrituracion_contrato",
      );
      expect(a?.nivel).toBe("vencido");
      expect(a!.diasRestantes!).toBeLessThan(0);
    });
  });

  describe("acreditaciones y exámenes médicos", () => {
    it("alerta cada acreditación próxima a vencer, con número si lo tiene", () => {
      const a = alertasDeTrabajador(
        limpio({
          acreditaciones: [
            { tipo: "SEC Clase A", numero: "123", vencimiento: f("2026-11-12") },
            { tipo: "Licencia D", vencimiento: f("2027-12-01") },
          ],
        }),
        HOY,
      );
      expect(a).toHaveLength(1);
      expect(a[0]).toMatchObject({ tipo: "acreditacion", detalle: "SEC Clase A N123" });
    });

    it("el examen médico vence al año del ÚLTIMO examen de cada tipo", () => {
      const a = alertasDeTrabajador(
        limpio({
          seguridad: {
            tieneODI: true,
            eppEntregado: true,
            examenMedico: [
              { tipo: "Altura", fecha: f("2025-01-10") }, // viejo: lo reemplaza el de abajo
              { tipo: "Altura", fecha: f("2025-11-15") }, // vence 2026-11-15
              { tipo: "Ruido", fecha: f("2026-06-01") }, // vence 2027: sin alerta
            ],
          },
        }),
        HOY,
      );
      expect(a).toHaveLength(1);
      expect(a[0]).toMatchObject({
        tipo: "examen_medico",
        detalle: "Examen ocupacional: Altura",
        fechaVencimiento: "2026-11-15",
      });
    });
  });

  describe("cotizaciones del mes (Art. 19 Ley 17.322)", () => {
    it("solo alerta los días 10, 11 y 12", () => {
      for (const dia of ["09", "13", "20"]) {
        expect(tipos(limpio(), f(`2026-11-${dia}`))).not.toContain("cotizaciones_mes");
      }
      for (const dia of ["10", "11", "12"]) {
        expect(tipos(limpio(), f(`2026-11-${dia}`))).toContain("cotizaciones_mes");
      }
    });

    it("pasa a crítica el día 12 y vence el 13 del mes en curso", () => {
      const a10 = alertasDeTrabajador(limpio(), f("2026-11-10")).find((x) => x.tipo === "cotizaciones_mes");
      expect(a10).toMatchObject({ nivel: "urgente", diasRestantes: 3, fechaVencimiento: "2026-11-13" });
      const a12 = alertasDeTrabajador(limpio(), f("2026-11-12")).find((x) => x.tipo === "cotizaciones_mes");
      expect(a12).toMatchObject({ nivel: "critico", diasRestantes: 1 });
    });
  });

  describe("feriado acumulado (Art. 70 CT)", () => {
    it("alerta a quien acumula más de dos períodos sin tomar feriado", () => {
      const a = alertasDeTrabajador(limpio({ fechaIngreso: f("2018-01-02") }), HOY, 0, 0);
      expect(a.map((x) => x.tipo)).toContain("feriado_acumulado");
    });

    it("los días efectivamente tomados lo apagan", () => {
      const conUsados = alertasDeTrabajador(limpio({ fechaIngreso: f("2018-01-02") }), HOY, 0, 400);
      expect(conUsados.map((x) => x.tipo)).not.toContain("feriado_acumulado");
    });

    it("un trabajador reciente no dispara la alerta", () => {
      expect(tipos(limpio())).not.toContain("feriado_acumulado");
    });
  });
});

describe("calcularVencimientosNomina", () => {
  it("emite la alerta de cotizaciones UNA sola vez aunque haya muchos trabajadores", () => {
    const todas = calcularVencimientosNomina(
      [limpio({ id: "a" }), limpio({ id: "b" }), limpio({ id: "c" })],
      f("2026-11-11"),
    );
    expect(todas.filter((x) => x.tipo === "cotizaciones_mes")).toHaveLength(1);
  });

  it("ordena por gravedad y, dentro del nivel, por urgencia", () => {
    const todas = calcularVencimientosNomina(
      [
        limpio({ id: "a", vencimientoVisa: f("2026-11-25") }), // próximo, 21 días → urgente? (<=30 próximo)
        limpio({ id: "b", vencimientoVisa: f("2026-11-06") }), // crítico, 2 días
        limpio({ id: "c", vencimientoVisa: f("2026-11-02") }), // vencido
        limpio({ id: "d", vencimientoVisa: f("2026-11-09") }), // crítico, 5 días
      ],
      HOY,
    );
    expect(todas.map((x) => x.trabajadorId)).toEqual(["c", "b", "d", "a"]);
  });

  it("usa los mapas de feriado usado y de contratos previos por trabajador", () => {
    const t = limpio({ id: "a", fechaIngreso: f("2018-01-02"), tipoContrato: "plazo_fijo", fechaTermino: f("2027-06-01") });
    const sinMapas = calcularVencimientosNomina([t], HOY).map((x) => x.tipo);
    expect(sinMapas).toContain("feriado_acumulado");
    expect(sinMapas.filter((x) => x === "contrato_plazo_fijo")).toHaveLength(0);

    const conMapas = calcularVencimientosNomina([t], HOY, new Map([["a", 400]]), new Map([["a", 2]])).map(
      (x) => x.tipo,
    );
    expect(conMapas).not.toContain("feriado_acumulado");
    expect(conMapas).toContain("contrato_plazo_fijo");
  });
});

describe("resumirVencimientos", () => {
  it("cuenta por nivel y trabajadores distintos afectados", () => {
    const alertas = calcularVencimientosNomina(
      [
        limpio({ id: "a", seguridad: {} }), // 2 vencidas (ODI, EPP)
        limpio({ id: "b", vencimientoVisa: f("2026-11-06") }), // 1 crítica
      ],
      HOY,
    );
    expect(resumirVencimientos(alertas)).toEqual({
      total: 3,
      vencidos: 2,
      criticos: 1,
      urgentes: 0,
      proximos: 0,
      trabajadoresAfectados: 2,
    });
  });

  it("sin alertas devuelve ceros", () => {
    expect(resumirVencimientos([]).total).toBe(0);
  });
});

describe("calcularCumpleanosNomina", () => {
  it("lista los del mes ordenados por día y marca a quien cumple hoy", () => {
    const r = calcularCumpleanosNomina(
      [
        limpio({ id: "a", fechaNacimiento: f("1990-11-20") }),
        limpio({ id: "b", fechaNacimiento: f("1985-11-04") }),
        limpio({ id: "c", fechaNacimiento: f("1980-12-04") }), // otro mes
        limpio({ id: "d" }), // sin fecha
        limpio({ id: "e", fechaNacimiento: f("1991-11-10"), estado: "finiquitado" }),
      ],
      HOY,
    );
    expect(r.map((x) => x.trabajadorId)).toEqual(["b", "a"]);
    expect(r[0]).toMatchObject({ esHoy: true, dia: 4 });
    expect(r[1].esHoy).toBe(false);
  });
});
