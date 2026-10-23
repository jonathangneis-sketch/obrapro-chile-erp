import { describe, expect, it } from "vitest";
import {
  MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA,
  resolverEstadoMotorGuardado,
} from "@/lib/domain/engineering/motorVersiones";

describe("versiones de resultados guardados", () => {
  it("marca gas versionado anterior a 0.28.0 como afectado", () => {
    expect(
      resolverEstadoMotorGuardado({
        versionMotor: "renouard-bp@0.27.1",
        actualizadoEn: "2026-10-22T12:00:00-03:00",
      }),
    ).toBe("afectado");
  });

  it("detecta un estado sin sello guardado antes de la publicación de 0.28.0", () => {
    expect(
      resolverEstadoMotorGuardado({
        versionMotor: null,
        actualizadoEn: "2026-10-21T23:59:59-03:00",
      }),
    ).toBe("afectado");
  });

  it("deja como verificar un registro posterior a 0.28.0 si no tiene sello de motor", () => {
    expect(
      resolverEstadoMotorGuardado({
        versionMotor: null,
        actualizadoEn: "2026-10-22T00:00:00-03:00",
      }),
    ).toBe("verificar");
  });

  it("reconoce la versión actual y no inventa estado si no hay documento", () => {
    const version = MOTOR_VERSION_ACTUAL_POR_HERRAMIENTA["gas-proyecto"];
    expect(version).toBe("renouard-bp@0.31.0");
    expect(
      resolverEstadoMotorGuardado({
        versionMotor: version,
        actualizadoEn: "2026-10-22T00:00:00-03:00",
      }),
    ).toBe("vigente");
    expect(resolverEstadoMotorGuardado(null)).toBe("sin_resultado");
  });
});
