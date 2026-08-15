import { describe, it, expect } from "vitest";
import { Timestamp } from "firebase/firestore";
import {
  alertasDeTrabajador,
  calcularVencimientosNomina,
  resumirVencimientos,
} from "@/lib/services/vencimientosRRHHService";
import type { Trabajador } from "@/types/rrhh";

// Fecha fija de referencia: el motor recibe `hoy` inyectado justamente para
// que los tests no dependan del reloj y no se pongan rojos con el paso del
// tiempo (un test que caduca solo es peor que no tener test).
const HOY = new Date(2026, 7, 13); // 13-ago-2026

function ts(y: number, m: number, d: number): Timestamp {
  return Timestamp.fromDate(new Date(y, m - 1, d));
}

function trabajador(over: Partial<Trabajador> = {}): Trabajador {
  return {
    id: "11111111-1",
    organizationId: "org1",
    rut: "11.111.111-1",
    nombres: "Juan",
    apellidos: "Pérez Soto",
    cargoId: "MAESTRO_PRIMERA",
    tipoContrato: "indefinido",
    fechaIngreso: ts(2020, 1, 1),
    sueldoBase: 800000,
    afp: "Habitat",
    prevision: "fonasa",
    mutual: "achs",
    estado: "activo",
    // Por defecto sin incumplimientos de seguridad, para que cada test
    // controle exactamente qué alerta espera.
    seguridad: { tieneODI: true, eppEntregado: true },
    ...over,
  } as Trabajador;
}

describe("vencimientosRRHHService", () => {
  it("no genera alertas para un trabajador al día", () => {
    expect(alertasDeTrabajador(trabajador(), HOY)).toHaveLength(0);
  });

  it("ignora a finiquitados e inactivos (no son accionables)", () => {
    const finiquitado = trabajador({
      estado: "finiquitado",
      seguridad: { tieneODI: false, eppEntregado: false },
    });
    expect(alertasDeTrabajador(finiquitado, HOY)).toHaveLength(0);
  });

  it("alerta un contrato a plazo fijo dentro de los 30 días (Art. 159 N°4)", () => {
    const t = trabajador({ tipoContrato: "plazo_fijo", fechaTermino: ts(2026, 8, 28) });
    const alertas = alertasDeTrabajador(t, HOY);
    expect(alertas).toHaveLength(1);
    expect(alertas[0].tipo).toBe("contrato_plazo_fijo");
    expect(alertas[0].diasRestantes).toBe(15);
    expect(alertas[0].nivel).toBe("urgente");
  });

  it("NO alerta un plazo fijo que vence más allá del umbral", () => {
    const t = trabajador({ tipoContrato: "plazo_fijo", fechaTermino: ts(2026, 12, 1) });
    expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
  });

  it("marca como vencido lo que ya pasó, con días negativos", () => {
    const t = trabajador({ vencimientoVisa: ts(2026, 8, 3) });
    const alertas = alertasDeTrabajador(t, HOY);
    expect(alertas[0].tipo).toBe("visa");
    expect(alertas[0].nivel).toBe("vencido");
    expect(alertas[0].diasRestantes).toBe(-10);
  });

  it("alerta acreditaciones técnicas por vencer", () => {
    const t = trabajador({
      acreditaciones: [{ tipo: "Licencia clase D", numero: "123", vencimiento: ts(2026, 8, 18) }],
    });
    const alertas = alertasDeTrabajador(t, HOY);
    expect(alertas[0].tipo).toBe("acreditacion");
    expect(alertas[0].detalle).toContain("Licencia clase D");
    expect(alertas[0].nivel).toBe("critico");
  });

  it("usa el examen médico MÁS RECIENTE de cada tipo, no el más antiguo", () => {
    const t = trabajador({
      seguridad: {
        tieneODI: true,
        eppEntregado: true,
        examenMedico: [
          { tipo: "Altura física", fecha: ts(2024, 1, 1), resultado: "apto" },
          { tipo: "Altura física", fecha: ts(2026, 3, 1), resultado: "apto" },
        ],
      },
    });
    // El de 2024 vencería hace más de un año; el de 2026 vence en mar-2027,
    // fuera del umbral. Si el motor tomara el antiguo, aparecería una alerta.
    expect(alertasDeTrabajador(t, HOY)).toHaveLength(0);
  });

  it("reporta ODI y EPP faltantes como incumplimiento presente", () => {
    const t = trabajador({ seguridad: { tieneODI: false, eppEntregado: false } });
    const alertas = alertasDeTrabajador(t, HOY);
    const tipos = alertas.map((a) => a.tipo);
    expect(tipos).toContain("odi_pendiente");
    expect(tipos).toContain("epp_pendiente");
    expect(alertas.every((a) => a.nivel === "vencido")).toBe(true);
  });

  it("ordena la nómina por urgencia: vencidos primero", () => {
    const nomina = [
      trabajador({ id: "a", vencimientoVisa: ts(2026, 9, 5) }), // proximo
      trabajador({ id: "b", vencimientoVisa: ts(2026, 8, 1) }), // vencido
      trabajador({ id: "c", vencimientoVisa: ts(2026, 8, 16) }), // critico
    ];
    const orden = calcularVencimientosNomina(nomina, HOY).map((a) => a.nivel);
    expect(orden).toEqual(["vencido", "critico", "proximo"]);
  });

  it("resume contando trabajadores afectados sin duplicar", () => {
    const t = trabajador({
      vencimientoVisa: ts(2026, 8, 1),
      seguridad: { tieneODI: false, eppEntregado: false },
    });
    const resumen = resumirVencimientos(calcularVencimientosNomina([t], HOY));
    expect(resumen.total).toBe(3); // visa + odi + epp
    expect(resumen.trabajadoresAfectados).toBe(1);
    expect(resumen.vencidos).toBe(3);
  });
});
