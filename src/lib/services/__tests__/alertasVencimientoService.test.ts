import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  UMBRALES_ALERTA,
  calcularDiasRestantes,
  clasificarAlerta,
  procesarAlertasGarantias,
  formatearMensajeAlerta,
  resumirAlertas,
  type AlertaVencimiento,
} from "../alertasVencimientoService";

beforeEach(() => {
  vi.useFakeTimers();
  // Mediodía local de un jueves: lejos de cualquier borde de día
  vi.setSystemTime(new Date(2026, 10, 12, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

const iso = (dias: number) => {
  const d = new Date(2026, 10, 12 + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("calcularDiasRestantes", () => {
  it("hoy = 0, mañana = 1, ayer = -1 (la fecha se lee como local, no UTC)", () => {
    expect(calcularDiasRestantes("2026-11-12")).toBe(0);
    expect(calcularDiasRestantes("2026-11-13")).toBe(1);
    expect(calcularDiasRestantes("2026-11-11")).toBe(-1);
  });

  it("cruza meses y años", () => {
    expect(calcularDiasRestantes("2026-12-12")).toBe(30);
    expect(calcularDiasRestantes("2027-01-01")).toBe(50);
  });

  it("da lo mismo a cualquier hora del día", () => {
    vi.setSystemTime(new Date(2026, 10, 12, 0, 1, 0));
    expect(calcularDiasRestantes("2026-11-19")).toBe(7);
    vi.setSystemTime(new Date(2026, 10, 12, 23, 59, 0));
    expect(calcularDiasRestantes("2026-11-19")).toBe(7);
  });
});

describe("clasificarAlerta", () => {
  it("umbrales de 7, 15 y 30 días (inclusive); más allá no hay alerta", () => {
    expect(UMBRALES_ALERTA).toEqual({ CRITICO: 7, URGENTE: 15, PROXIMO: 30 });
    expect(clasificarAlerta(0)).toBe("critico");
    expect(clasificarAlerta(7)).toBe("critico");
    expect(clasificarAlerta(8)).toBe("urgente");
    expect(clasificarAlerta(15)).toBe("urgente");
    expect(clasificarAlerta(16)).toBe("proximo");
    expect(clasificarAlerta(30)).toBe("proximo");
    expect(clasificarAlerta(31)).toBeNull();
  });
});

describe("procesarAlertasGarantias", () => {
  const g = (id: string, dias: number | null, over: Record<string, unknown> = {}) => ({
    id,
    tipo: "Fiel cumplimiento",
    beneficiario: "Mandante",
    monto: 100,
    moneda: "UF" as const,
    ...(dias === null ? {} : { fechaVencimiento: iso(dias) }),
    ...over,
  });

  it("solo devuelve las que están dentro de 30 días o ya vencidas, de la más urgente a la menos", () => {
    const r = procesarAlertasGarantias([g("lejos", 90), g("a20", 20), g("a3", 3), g("vencida", -5), g("a10", 10)]);
    expect(r.map((a) => a.docId)).toEqual(["vencida", "a3", "a10", "a20"]);
    expect(r.map((a) => a.nivel)).toEqual(["critico", "critico", "urgente", "proximo"]);
  });

  it("una vencida siempre es crítica y queda marcada como vencida", () => {
    const [a] = procesarAlertasGarantias([g("v", -1)]);
    expect(a).toMatchObject({ vencida: true, nivel: "critico", diasRestantes: -1 });
  });

  it("puede excluir las vencidas", () => {
    expect(procesarAlertasGarantias([g("v", -1), g("a3", 3)], false).map((a) => a.docId)).toEqual(["a3"]);
  });

  it("ignora las devueltas y las sin fecha (no se puede alertar)", () => {
    const r = procesarAlertasGarantias([g("dev", 3, { estado: "Devuelta" }), g("sinfecha", null), g("ok", 3)]);
    expect(r.map((a) => a.docId)).toEqual(["ok"]);
  });

  it("completa datos faltantes con valores neutros", () => {
    const [a] = procesarAlertasGarantias([{ id: "x", fechaVencimiento: iso(2) }]);
    expect(a).toMatchObject({ descripcion: "Garantía", beneficiario: "—", monto: 0, moneda: "CLP" });
  });

  it("lista vacía → vacía", () => {
    expect(procesarAlertasGarantias([])).toEqual([]);
  });
});

describe("formatearMensajeAlerta", () => {
  const alerta = (over: Partial<AlertaVencimiento>): AlertaVencimiento => ({
    docId: "1",
    descripcion: "Boleta",
    beneficiario: "Mandante",
    monto: 1,
    moneda: "UF",
    fechaVencimiento: "2026-11-12",
    diasRestantes: 5,
    nivel: "critico",
    vencida: false,
    ...over,
  });

  it("vencida: singular y plural", () => {
    expect(formatearMensajeAlerta(alerta({ vencida: true, diasRestantes: -1 }))).toContain("VENCIDA hace 1 día —");
    expect(formatearMensajeAlerta(alerta({ vencida: true, diasRestantes: -4 }))).toContain("VENCIDA hace 4 días —");
  });

  it("vence hoy", () => {
    expect(formatearMensajeAlerta(alerta({ diasRestantes: 0 }))).toContain("VENCE HOY — Boleta (Mandante)");
  });

  it("vence en N días con el ícono según el nivel", () => {
    expect(formatearMensajeAlerta(alerta({ diasRestantes: 1 }))).toBe("🔴 Vence en 1 día — Boleta (Mandante)");
    expect(formatearMensajeAlerta(alerta({ diasRestantes: 12, nivel: "urgente" }))).toBe("🟠 Vence en 12 días — Boleta (Mandante)");
    expect(formatearMensajeAlerta(alerta({ diasRestantes: 25, nivel: "proximo" }))).toBe("🟡 Vence en 25 días — Boleta (Mandante)");
  });
});

describe("resumirAlertas", () => {
  it("cuenta por nivel; las vencidas se cuentan aparte (no como críticas)", () => {
    const base = { docId: "x", descripcion: "", beneficiario: "", monto: 0, moneda: "CLP" as const, fechaVencimiento: "" };
    const r = resumirAlertas([
      { ...base, diasRestantes: -2, nivel: "critico", vencida: true },
      { ...base, diasRestantes: 3, nivel: "critico", vencida: false },
      { ...base, diasRestantes: 10, nivel: "urgente", vencida: false },
      { ...base, diasRestantes: 20, nivel: "proximo", vencida: false },
      { ...base, diasRestantes: 25, nivel: "proximo", vencida: false },
    ]);
    expect(r).toEqual({ total: 5, criticos: 1, urgentes: 1, proximos: 2, vencidas: 1 });
    expect(resumirAlertas([])).toEqual({ total: 0, criticos: 0, urgentes: 0, proximos: 0, vencidas: 0 });
  });
});
