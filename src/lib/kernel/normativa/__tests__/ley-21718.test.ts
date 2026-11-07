import { describe, it, expect } from "vitest";
import {
  isDiaHabil,
  sumarDiasHabiles,
  LEY_21718_PLAZOS_DIAS,
  PLAZOS_SIN_VERIFICAR,
  SILENCIO_ADMINISTRATIVO_TIPO,
  UNIDAD_PLAZOS_LGUC,
} from "@/lib/kernel/normativa/ley-21718";

describe("Ley 21.718 - Plazos y Días Hábiles", () => {
  it("debe identificar correctamente fines de semana", () => {
    // 2026-06-13 es Sábado, 2026-06-14 es Domingo
    expect(isDiaHabil(new Date("2026-06-13T12:00:00"))).toBe(false);
    expect(isDiaHabil(new Date("2026-06-14T12:00:00"))).toBe(false);
    // 2026-06-15 es Lunes
    expect(isDiaHabil(new Date("2026-06-15T12:00:00"))).toBe(true);
  });

  it("debe identificar feriados fijos chilenos", () => {
    // 18 de septiembre
    expect(isDiaHabil(new Date("2026-09-18T12:00:00"))).toBe(false);
    // 19 de septiembre
    expect(isDiaHabil(new Date("2026-09-19T12:00:00"))).toBe(false);
    // 25 de diciembre
    expect(isDiaHabil(new Date("2026-12-25T12:00:00"))).toBe(false);
    // 1 de enero
    expect(isDiaHabil(new Date("2026-01-01T12:00:00"))).toBe(false);
  });

  it("debe sumar días hábiles saltando fines de semana y feriados", () => {
    const inicio = new Date("2026-09-16T12:00:00"); // Miércoles 16 de Sep 2026
    // Sumar 3 días hábiles
    // Jueves 17: +1 (Total 1)
    // Viernes 18: Feriado
    // Sábado 19: Fin de semana + Feriado
    // Domingo 20: Fin de semana
    // Lunes 21: +1 (Total 2)
    // Martes 22: +1 (Total 3) -> Límite
    const limite = sumarDiasHabiles(inicio, 3);

    expect(limite.getDate()).toBe(22);
    expect(limite.getMonth()).toBe(8); // Septiembre es 8 en 0-index
  });

  it("los plazos del art. 118 LGUC son días corridos y el silencio es negativo (DDU 525)", () => {
    expect(UNIDAD_PLAZOS_LGUC).toBe("DIAS_CORRIDOS");
    expect(SILENCIO_ADMINISTRATIVO_TIPO).toBe("NEGATIVO");
  });

  it("plazos verificados: 30/60 días, mitad con revisor independiente, recepción 30, anteproyecto 15", () => {
    expect(LEY_21718_PLAZOS_DIAS.PERMISO_EDIFICACION).toBe(30);
    expect(LEY_21718_PLAZOS_DIAS.PERMISO_EDIFICACION_CARGA_ALTA).toBe(60);
    expect(LEY_21718_PLAZOS_DIAS.PERMISO_EDIFICACION_RI).toBe(15);
    expect(LEY_21718_PLAZOS_DIAS.PERMISO_EDIFICACION_CARGA_ALTA_RI).toBe(30);
    expect(LEY_21718_PLAZOS_DIAS.RECEPCION_FINAL).toBe(30);
    expect(LEY_21718_PLAZOS_DIAS.ANTEPROYECTO).toBe(15);
  });

  it("los plazos sin fuente oficial quedan marcados como sin verificar", () => {
    expect([...PLAZOS_SIN_VERIFICAR].sort()).toEqual([
      "CERTIFICADO_INFORMACIONES_PREVIAS",
      "PERMISO_DEMOLICION",
      "RECEPCION_PARCIAL",
      "RESPUESTA_OBSERVACIONES_SOLICITANTE",
      "REVISION_RESPUESTA_OBSERVACIONES",
    ]);
    expect(PLAZOS_SIN_VERIFICAR.has("PERMISO_EDIFICACION")).toBe(false);
  });
});
