/**
 * alertasVencimiento.test.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Tests del motor de alertas de vencimiento para garantías legales.
 * Lógica pura — sin Firebase, sin mocks de red.
 */

import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import {
  calcularDiasRestantes,
  clasificarAlerta,
  procesarAlertasGarantias,
  formatearMensajeAlerta,
  resumirAlertas,
  UMBRALES_ALERTA,
  type AlertaVencimiento,
} from "@/lib/services/alertasVencimientoService";

// ─── Helper: construye una fecha ISO relativa a HOY (zona local) ─────────────
function fechaEnDias(dias: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  // Usar partes locales para evitar desfase UTC vs local en setHours(0,0,0,0)
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// ─── calcularDiasRestantes ────────────────────────────────────────────────────
describe("calcularDiasRestantes", () => {
  it("devuelve 0 para hoy", () => {
    expect(calcularDiasRestantes(fechaEnDias(0))).toBe(0);
  });

  it("devuelve positivo para fecha futura", () => {
    expect(calcularDiasRestantes(fechaEnDias(10))).toBe(10);
  });

  it("devuelve negativo para fecha pasada", () => {
    expect(calcularDiasRestantes(fechaEnDias(-5))).toBe(-5);
  });

  it("calcula correctamente a 30 días", () => {
    expect(calcularDiasRestantes(fechaEnDias(30))).toBe(30);
  });
});

// ─── clasificarAlerta ─────────────────────────────────────────────────────────
describe("clasificarAlerta", () => {
  // UMBRALES_ALERTA se importaba pero nunca se usaba en este archivo: los
  // tests de abajo ya usan los límites correctos como literales (7, 15, 30),
  // pero sin este pin un cambio accidental en el umbral real no lo detectaría
  // ningún test — solo se notaría si alguien también actualizara a mano cada
  // literal de aquí abajo.
  it("umbrales vigentes: crítico ≤7 días, urgente ≤15, próximo ≤30", () => {
    expect(UMBRALES_ALERTA.CRITICO).toBe(7);
    expect(UMBRALES_ALERTA.URGENTE).toBe(15);
    expect(UMBRALES_ALERTA.PROXIMO).toBe(30);
  });

  it("clasifica como critico cuando dias <= 7", () => {
    expect(clasificarAlerta(0)).toBe("critico");
    expect(clasificarAlerta(7)).toBe("critico");
    expect(clasificarAlerta(-1)).toBe("critico");
  });

  it("clasifica como urgente entre 8 y 15 dias", () => {
    expect(clasificarAlerta(8)).toBe("urgente");
    expect(clasificarAlerta(15)).toBe("urgente");
  });

  it("clasifica como proximo entre 16 y 30 dias", () => {
    expect(clasificarAlerta(16)).toBe("proximo");
    expect(clasificarAlerta(30)).toBe("proximo");
  });

  it("retorna null cuando no requiere alerta (> 30 dias)", () => {
    expect(clasificarAlerta(31)).toBeNull();
    expect(clasificarAlerta(365)).toBeNull();
  });
});

// ─── procesarAlertasGarantias ─────────────────────────────────────────────────
describe("procesarAlertasGarantias", () => {
  const garantias = [
    {
      id: "g1",
      tipo: "Boleta Fiel Cumplimiento",
      beneficiario: "Municipalidad de Santiago",
      monto: 500,
      moneda: "UF" as const,
      fechaVencimiento: fechaEnDias(5),
      estado: "Vigente",
    },
    {
      id: "g2",
      tipo: "Boleta Anticipo",
      beneficiario: "SERVIU",
      monto: 10_000_000,
      moneda: "CLP" as const,
      fechaVencimiento: fechaEnDias(20),
      estado: "Vigente",
    },
    {
      id: "g3",
      tipo: "Seguro",
      beneficiario: "MOP",
      monto: 100,
      moneda: "UF" as const,
      fechaVencimiento: fechaEnDias(60),
      estado: "Vigente",
    },
    {
      id: "g4",
      tipo: "Boleta Correcta Ejecución",
      beneficiario: "Cliente SA",
      monto: 50,
      moneda: "UF" as const,
      fechaVencimiento: fechaEnDias(-3),
      estado: "Vigente",
    },
    {
      id: "g5",
      tipo: "Boleta Fiel Cumplimiento",
      beneficiario: "DOM",
      monto: 200,
      moneda: "UF" as const,
      fechaVencimiento: fechaEnDias(10),
      estado: "Devuelta", // debe ser ignorada
    },
  ];

  it("no incluye garantías Devueltas", () => {
    const result = procesarAlertasGarantias(garantias);
    expect(result.find((a) => a.docId === "g5")).toBeUndefined();
  });

  it("no incluye garantías con vencimiento > 30 días", () => {
    const result = procesarAlertasGarantias(garantias);
    expect(result.find((a) => a.docId === "g3")).toBeUndefined();
  });

  it("incluye garantías vencidas por defecto", () => {
    const result = procesarAlertasGarantias(garantias);
    const vencida = result.find((a) => a.docId === "g4");
    expect(vencida).toBeDefined();
    expect(vencida?.vencida).toBe(true);
    expect(vencida?.nivel).toBe("critico");
  });

  it("excluye vencidas cuando incluirVencidas=false", () => {
    const result = procesarAlertasGarantias(garantias, false);
    expect(result.find((a) => a.docId === "g4")).toBeUndefined();
  });

  it("ordena de más crítica a menos crítica", () => {
    const result = procesarAlertasGarantias(garantias);
    // g4 vence en -3, g1 vence en 5, g2 vence en 20
    expect(result[0].docId).toBe("g4");
    expect(result[1].docId).toBe("g1");
    expect(result[2].docId).toBe("g2");
  });

  it("clasifica correctamente los niveles", () => {
    const result = procesarAlertasGarantias(garantias);
    const g1 = result.find((a) => a.docId === "g1");
    const g2 = result.find((a) => a.docId === "g2");
    expect(g1?.nivel).toBe("critico");
    expect(g2?.nivel).toBe("proximo");
  });

  it("maneja lista vacía", () => {
    expect(procesarAlertasGarantias([])).toEqual([]);
  });

  it("ignora garantías sin fechaVencimiento", () => {
    const sinFecha = [{ id: "gx", estado: "Vigente" }];
    expect(procesarAlertasGarantias(sinFecha)).toEqual([]);
  });
});

// ─── formatearMensajeAlerta ───────────────────────────────────────────────────
describe("formatearMensajeAlerta", () => {
  const base: AlertaVencimiento = {
    docId: "g1",
    descripcion: "Boleta Fiel Cumplimiento",
    beneficiario: "Municipalidad",
    monto: 500,
    moneda: "UF",
    fechaVencimiento: fechaEnDias(5),
    diasRestantes: 5,
    nivel: "critico",
    vencida: false,
  };

  it("incluye el emoji correcto segun nivel", () => {
    expect(formatearMensajeAlerta({ ...base, nivel: "critico" })).toContain("🔴");
    expect(formatearMensajeAlerta({ ...base, nivel: "urgente" })).toContain("🟠");
    expect(formatearMensajeAlerta({ ...base, nivel: "proximo" })).toContain("🟡");
  });

  it("indica cuando vence hoy", () => {
    const hoy = { ...base, diasRestantes: 0 };
    expect(formatearMensajeAlerta(hoy)).toContain("VENCE HOY");
  });

  it("indica vencida con días negativos", () => {
    const vencida: AlertaVencimiento = {
      ...base,
      diasRestantes: -3,
      vencida: true,
    };
    expect(formatearMensajeAlerta(vencida)).toContain("VENCIDA");
    expect(formatearMensajeAlerta(vencida)).toContain("3 días");
  });

  it("incluye la descripcion y beneficiario", () => {
    const msg = formatearMensajeAlerta(base);
    expect(msg).toContain("Boleta Fiel Cumplimiento");
    expect(msg).toContain("Municipalidad");
  });
});

// ─── resumirAlertas ───────────────────────────────────────────────────────────
describe("resumirAlertas", () => {
  const alertas: AlertaVencimiento[] = [
    { docId: "a", descripcion: "", beneficiario: "", monto: 0, moneda: "CLP", fechaVencimiento: "", diasRestantes: -1, nivel: "critico", vencida: true },
    { docId: "b", descripcion: "", beneficiario: "", monto: 0, moneda: "CLP", fechaVencimiento: "", diasRestantes: 5, nivel: "critico", vencida: false },
    { docId: "c", descripcion: "", beneficiario: "", monto: 0, moneda: "CLP", fechaVencimiento: "", diasRestantes: 10, nivel: "urgente", vencida: false },
    { docId: "d", descripcion: "", beneficiario: "", monto: 0, moneda: "CLP", fechaVencimiento: "", diasRestantes: 25, nivel: "proximo", vencida: false },
  ];

  it("cuenta correctamente todos los niveles", () => {
    const r = resumirAlertas(alertas);
    expect(r.total).toBe(4);
    expect(r.criticos).toBe(1); // solo el no-vencido nivel critico
    expect(r.urgentes).toBe(1);
    expect(r.proximos).toBe(1);
    expect(r.vencidas).toBe(1);
  });

  it("retorna ceros para lista vacía", () => {
    const r = resumirAlertas([]);
    expect(r.total).toBe(0);
    expect(r.criticos).toBe(0);
  });
});
