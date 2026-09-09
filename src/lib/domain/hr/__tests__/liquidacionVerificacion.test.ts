/**
 * VERIFICACIÓN DE INTEGRIDAD DE LA LIQUIDACIÓN — cobertura de un módulo que no
 * tenía ninguna.
 *
 * POR QUÉ IMPORTA QUE ESTÉ PROBADO
 * --------------------------------
 * Este módulo decide QUÉ se sella de una liquidación de sueldo. El sello es lo
 * que permite, meses después, demostrar ante la Dirección del Trabajo o ante un
 * tribunal que el documento entregado al trabajador no fue alterado.
 *
 * Un defecto acá no rompe nada visible: el PDF sale igual, el código de
 * verificación se imprime igual, y el sistema sigue funcionando. Solo se
 * descubre el día que hay que probar que un monto no se tocó — y ese día ya no
 * se puede arreglar. Era uno de los cuatro módulos de dominio sin tests.
 *
 * QUÉ SE FIJA ACÁ
 * ---------------
 * Dos propiedades que el módulo promete en su documentación y que ningún test
 * estaba verificando:
 *
 *   1. DETERMINISMO — los mismos datos producen siempre el mismo payload, sin
 *      importar en qué orden se construyó el objeto. Si esto se rompe, todos
 *      los hashes históricos dejan de validar en silencio.
 *   2. SENSIBILIDAD — cualquier campo con efecto económico o legal cambia el
 *      payload; los campos de workflow, no. Si un monto dejara de entrar al
 *      payload, se podría alterar sin romper el sello: el sello pasaría a
 *      mentir, que es peor que no tenerlo.
 */
import { describe, it, expect } from "vitest";
import {
  construirPayloadCanonico,
  formatearCodigoVerificacion,
  hashesCoinciden,
} from "../liquidacionVerificacion";
import type { LiquidacionSueldo } from "../remuneracionesTypes";

/** Liquidación de referencia: un jornal de obra con horas extra, contrato indefinido. */
function liquidacion(sobrescribir: Partial<LiquidacionSueldo> = {}): LiquidacionSueldo {
  return {
    id: "liq-2026-06-001",
    organizationId: "org-obrapro",
    trabajadorId: "trab-001",
    trabajadorRut: "11.111.111-1",
    trabajadorNombre: "Juan Pérez Soto",
    periodo: "2026-06",
    tipoContrato: "indefinido",
    sueldoBase: 650000,
    horasExtrasMonto: 48750,
    gratificacionLegal: 174688,
    totalImponible: 873438,
    asignacionMovilizacion: 40000,
    asignacionColacion: 55000,
    viaticos: 0,
    totalNoImponible: 95000,
    totalHaberes: 968438,
    descuentoAFP: { institucion: "Habitat", porcentaje: 11.27, monto: 98436 },
    descuentoSalud: { institucion: "Fonasa", porcentaje: 7, monto: 61141 },
    descuentoSeguroCesantia: 5241,
    impuestoUnico: 0,
    otrosDescuentos: 0,
    totalDescuentos: 164818,
    alcanceLiquido: 803620,
    estado: "borrador",
    generadaEn: "2026-06-30T12:00:00.000Z",
    ...sobrescribir,
  };
}

/** Extrae el valor de una clave del payload `k=v|k=v|...`. */
function campo(payload: string, clave: string): string | undefined {
  return payload
    .split("|")
    .find((par) => par.startsWith(`${clave}=`))
    ?.slice(clave.length + 1);
}

describe("construirPayloadCanonico — determinismo", () => {
  it("produce el mismo string en dos ejecuciones sobre los mismos datos", () => {
    expect(construirPayloadCanonico(liquidacion())).toBe(
      construirPayloadCanonico(liquidacion()),
    );
  });

  it("no depende del orden en que se armó el objeto", () => {
    // Este es el motivo por el que el módulo usa una lista explícita de campos
    // y no `Object.keys`: el orden de inserción cambiaría el string y, con él,
    // todos los hashes ya emitidos.
    const base = liquidacion();
    const reordenada = Object.fromEntries(
      Object.entries(base).reverse(),
    ) as unknown as LiquidacionSueldo;
    expect(construirPayloadCanonico(reordenada)).toBe(construirPayloadCanonico(base));
  });

  it("empieza con la versión del formato, para poder migrar sin romper sellos viejos", () => {
    expect(construirPayloadCanonico(liquidacion())).toMatch(/^v=1\|/);
  });

  it("redondea los montos al peso: la coma flotante no cambia el sello", () => {
    // 650000.0000001 y 650000 son el mismo pago. Si el hash cambiara por eso,
    // una liquidación válida se marcaría como adulterada.
    const conRuido = liquidacion({ sueldoBase: 650000.0000001 });
    expect(construirPayloadCanonico(conRuido)).toBe(construirPayloadCanonico(liquidacion()));
  });

  it("trata un monto opcional ausente igual que un cero explícito", () => {
    const sinViaticos = liquidacion({ viaticos: undefined });
    const conCero = liquidacion({ viaticos: 0 });
    expect(construirPayloadCanonico(sinViaticos)).toBe(construirPayloadCanonico(conCero));
  });

  it("fija el porcentaje previsional a cuatro decimales", () => {
    // El porcentaje de AFP es el dato que multiplica el sueldo: se sella con
    // precisión fija para que 11.27 y 11.2700 no produzcan sellos distintos.
    const p = construirPayloadCanonico(liquidacion());
    expect(campo(p, "afpPorcentaje")).toBe("11.2700");
    expect(campo(p, "saludPorcentaje")).toBe("7.0000");
  });
});

describe("construirPayloadCanonico — sensibilidad a lo que tiene efecto legal", () => {
  const base = construirPayloadCanonico(liquidacion());

  const cambia = (parche: Partial<LiquidacionSueldo>) =>
    construirPayloadCanonico(liquidacion(parche)) !== base;

  it("cambia si se altera cualquier monto del cálculo", () => {
    expect(cambia({ sueldoBase: 650001 })).toBe(true);
    expect(cambia({ horasExtrasMonto: 0 })).toBe(true);
    expect(cambia({ gratificacionLegal: 174689 })).toBe(true);
    expect(cambia({ totalImponible: 873439 })).toBe(true);
    expect(cambia({ totalNoImponible: 95001 })).toBe(true);
    expect(cambia({ totalHaberes: 968439 })).toBe(true);
    expect(cambia({ totalDescuentos: 164819 })).toBe(true);
  });

  it("cambia si se altera el líquido a pagar", () => {
    // El campo que más importa: es lo que el trabajador efectivamente recibe.
    expect(cambia({ alcanceLiquido: 803621 })).toBe(true);
  });

  it("cambia si se alteran los descuentos previsionales", () => {
    expect(cambia({ descuentoAFP: { institucion: "Habitat", porcentaje: 11.27, monto: 1 } })).toBe(true);
    expect(cambia({ descuentoAFP: { institucion: "Cuprum", porcentaje: 11.27, monto: 98436 } })).toBe(true);
    expect(cambia({ descuentoAFP: { institucion: "Habitat", porcentaje: 11.44, monto: 98436 } })).toBe(true);
    expect(cambia({ descuentoSalud: { institucion: "Colmena", porcentaje: 7, monto: 61141 } })).toBe(true);
    expect(cambia({ descuentoSeguroCesantia: 0 })).toBe(true);
    expect(cambia({ impuestoUnico: 12000 })).toBe(true);
    expect(cambia({ otrosDescuentos: 50000 })).toBe(true);
  });

  it("cambia si se altera la identidad del trabajador o del periodo", () => {
    expect(cambia({ trabajadorRut: "22.222.222-2" })).toBe(true);
    expect(cambia({ trabajadorNombre: "Otro Nombre" })).toBe(true);
    expect(cambia({ trabajadorId: "trab-999" })).toBe(true);
    expect(cambia({ periodo: "2026-07" })).toBe(true);
    expect(cambia({ id: "liq-otra" })).toBe(true);
  });

  it("cambia si se altera la organización — el sello es por inquilino", () => {
    expect(cambia({ organizationId: "org-ajena" })).toBe(true);
  });

  it("cambia si se altera el tipo de contrato", () => {
    // Determina la tasa de cesantía del trabajador (Ley 19.728): tiene efecto
    // económico directo, así que entra al sello.
    expect(cambia({ tipoContrato: "plazo_fijo" })).toBe(true);
  });
});

describe("construirPayloadCanonico — inmunidad al workflow", () => {
  const base = construirPayloadCanonico(liquidacion());

  it("firmar la liquidación no invalida el sello del contenido", () => {
    // Es la decisión de diseño explícita del módulo: el trabajador firma el
    // documento que se le entregó; su firma no puede cambiar el hash de ese
    // documento, o el sello se auto-invalidaría al usarse.
    const firmada = liquidacion({
      estado: "emitida",
      firmadaEn: "2026-07-01T10:00:00.000Z",
      firmaIp: "190.1.1.1",
    });
    expect(construirPayloadCanonico(firmada)).toBe(base);
  });

  it("notificar o adjuntar el PDF tampoco lo invalida", () => {
    const emitida = liquidacion({
      notificadaEn: "2026-07-01T11:00:00.000Z",
      pdfStoragePath: "organizaciones/org-obrapro/liquidaciones/liq-2026-06-001.pdf",
      pdfHash: "a".repeat(64),
      emitidaEn: "2026-07-01T09:00:00.000Z",
    });
    expect(construirPayloadCanonico(emitida)).toBe(base);
  });
});

describe("formatearCodigoVerificacion", () => {
  const hash = "a1b2c3d4e5f60789" + "0".repeat(48); // 64 hex, como un SHA-256

  it("entrega cuatro grupos de cuatro, en mayúsculas", () => {
    expect(formatearCodigoVerificacion(hash)).toBe("A1B2-C3D4-E5F6-0789");
  });

  it("usa solo los primeros 16 hex, no el hash completo", () => {
    // Es un código para comparar A OJO entre el papel y la pantalla. La
    // comparación real se hace contra el hash entero almacenado.
    expect(formatearCodigoVerificacion(hash)).toHaveLength(19);
  });

  it("es estable: el mismo hash siempre da el mismo código", () => {
    expect(formatearCodigoVerificacion(hash)).toBe(formatearCodigoVerificacion(hash));
  });

  it("no revienta con una entrada más corta de lo esperado", () => {
    expect(formatearCodigoVerificacion("abc")).toBe("ABC");
    expect(formatearCodigoVerificacion("")).toBe("");
  });
});

describe("hashesCoinciden", () => {
  const h = "a".repeat(64);

  it("acepta dos hashes idénticos", () => {
    expect(hashesCoinciden(h, "a".repeat(64))).toBe(true);
  });

  it("rechaza si difiere aunque sea un carácter, esté donde esté", () => {
    expect(hashesCoinciden(h, "b" + "a".repeat(63))).toBe(false); // al inicio
    expect(hashesCoinciden(h, "a".repeat(63) + "b")).toBe(false); // al final
  });

  it("rechaza hashes de largo distinto", () => {
    expect(hashesCoinciden(h, "a".repeat(63))).toBe(false);
    expect(hashesCoinciden("", h)).toBe(false);
  });

  it("distingue mayúsculas de minúsculas", () => {
    // Los hashes se almacenan en hex minúscula. Comparar sin distinguir
    // escondería una discrepancia real de formato entre productor y verificador.
    expect(hashesCoinciden(h, "A".repeat(64))).toBe(false);
  });

  it("dos cadenas vacías coinciden", () => {
    expect(hashesCoinciden("", "")).toBe(true);
  });
});
