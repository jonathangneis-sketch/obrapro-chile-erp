import { describe, expect, it } from "vitest";
import {
  DURACION_BLOQUEO_MS,
  ESTADO_LIMPIO,
  MAX_FALLOS,
  VENTANA_FALLOS_MS,
  estaBloqueado,
  mensajeBloqueo,
  registrarFallo,
  type EstadoBloqueo,
} from "../bloqueoLogin";
import { construirAccesoPortal, enmascararRut, truncarIp } from "../accesoPortal";

const T0 = 1_000_000;

function fallar(n: number, desde: number, paso = 1000) {
  let estado: EstadoBloqueo = ESTADO_LIMPIO;
  let ultimo = false;
  for (let i = 0; i < n; i++) {
    const r = registrarFallo(estado, desde + i * paso);
    estado = r.estado;
    ultimo = r.recienBloqueado;
  }
  return { estado, ultimo };
}

describe("bloqueo progresivo del portal", () => {
  it("no bloquea antes del umbral", () => {
    const { estado, ultimo } = fallar(MAX_FALLOS - 1, T0);
    expect(ultimo).toBe(false);
    expect(estaBloqueado(estado, T0 + 60_000).bloqueado).toBe(false);
  });

  it("bloquea al décimo fallo y avisa una sola vez", () => {
    const { estado, ultimo } = fallar(MAX_FALLOS, T0);
    expect(ultimo).toBe(true);
    const ahora = T0 + MAX_FALLOS * 1000;
    expect(estaBloqueado(estado, ahora).bloqueado).toBe(true);
    // Un fallo más durante el bloqueo no extiende ni vuelve a avisar.
    const otro = registrarFallo(estado, ahora + 5000);
    expect(otro.recienBloqueado).toBe(false);
    expect(otro.estado.bloqueadoHasta).toBe(estado.bloqueadoHasta);
  });

  it("el bloqueo termina a los 15 minutos", () => {
    const { estado } = fallar(MAX_FALLOS, T0);
    const fin = estado.bloqueadoHasta!;
    expect(fin - (T0 + (MAX_FALLOS - 1) * 1000)).toBe(DURACION_BLOQUEO_MS);
    expect(estaBloqueado(estado, fin + 1).bloqueado).toBe(false);
  });

  it("los fallos fuera de la ventana no cuentan", () => {
    const viejo: EstadoBloqueo = {
      fallos: Array.from({ length: MAX_FALLOS - 1 }, (_, i) => T0 + i),
    };
    const r = registrarFallo(viejo, T0 + VENTANA_FALLOS_MS + 10_000);
    expect(r.recienBloqueado).toBe(false);
    expect(r.estado.fallos).toHaveLength(1);
  });

  it("el mensaje no revela si la cuenta existe y habla en minutos", () => {
    expect(mensajeBloqueo(14 * 60_000 + 1)).toContain("15 minutos");
    expect(mensajeBloqueo(10)).toContain("1 minuto.");
  });
});

describe("registro de accesos enmascarado", () => {
  it("enmascara el RUT y trunca la IP", () => {
    expect(enmascararRut("12345678-5")).toBe("12.***.678-5");
    expect(enmascararRut("9876543-K")).toBe("9.***.543-K");
    expect(truncarIp("190.20.30.41")).toBe("190.20.30.0");
    expect(truncarIp("2800:300:abcd:1234::1")).toBe("2800:300:abcd::");
    expect(truncarIp(null)).toBeNull();
  });

  it("no guarda el RUT completo ni la IP completa", () => {
    const a = construirAccesoPortal({
      organizationId: "o1",
      trabajadorId: "t1",
      rutCanonico: "12345678-5",
      ip: "190.20.30.41",
      userAgent: "x".repeat(500),
      resultado: "fallo",
    });
    expect(JSON.stringify(a)).not.toContain("12345678");
    expect(JSON.stringify(a)).not.toContain("30.41");
    expect(a.userAgent).toHaveLength(160);
  });
});
