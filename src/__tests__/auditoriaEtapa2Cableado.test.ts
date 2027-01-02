/**
 * Auditoría etapa 2 (ene-2027) — cableado de los arreglos que viven en
 * pantallas. La lógica se prueba en sus módulos; aquí se fija que cada
 * pantalla o ruta USE esa lógica (el modo de falla de este proyecto es código
 * correcto que nadie llama). Ver src/__tests__/cableado.test.ts.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const leer = (ruta: string) => readFileSync(join(process.cwd(), ruta), "utf8");

describe("RRHH", () => {
  it("cierre masivo: horas extra aprobadas y asignación familiar de la ficha", () => {
    const f = leer("src/app/dashboard/rrhh/liquidaciones/page.tsx");
    expect(f).toContain("horasExtraAprobadasPorTrabajador(organizationId, filtroPeriodo)");
    expect(f).not.toMatch(/horasExtras:\s*0,/);
    expect(f).toContain("asignacionFamiliar: t.asignacionFamiliar");
    expect(f).toContain("asignacionFamiliarParaLiquidacion(");
  });

  it("liquidación individual: la asignación familiar se recalcula y avisa el decreto pendiente", () => {
    const f = leer("src/components/rrhh/LiquidacionFormModal.tsx");
    expect(f).toContain("asignacionFamiliar: t.asignacionFamiliar");
    expect(f).toContain("avisoAsignacionFamiliar(");
    expect(f).toContain("id.startsWith(ID_ITEM_ASIGNACION_FAMILIAR)");
  });

  it("A-2: el libro de asistencia solo lista activos o con licencia", () => {
    expect(leer("src/app/dashboard/rrhh/asistencia/page.tsx")).toContain("setTrabajadores(dotacionParaAsistencia(trab))");
  });

  it("A-4: Previred estima con la tasa de mutual del perfil de la empresa", () => {
    const f = leer("src/app/dashboard/rrhh/previred-mutual/page.tsx");
    expect(f).toContain("organizacionRepository");
    expect(f).toContain("parametrosEmpleadorDesdePerfil(");
    expect(f).toContain("setTasaMutualAdicional(empleador.tasaMutualAdicional)");
  });

  it("A-5: la ruta y el cron de Ley Karin descuentan los feriados nacionales", () => {
    for (const ruta of ["src/app/api/rrhh/ley-karin/route.ts", "src/app/api/cron/plazos-legales/route.ts"]) {
      expect(leer(ruta), ruta).toContain("calcularPlazoLeyKarin(fecha, estado, hoy, FERIADOS_PLAZOS_LEGALES)");
    }
  });

  it("A-6 y A-7: asistencia y cumpleaños no se tragan los errores", () => {
    for (const ruta of [
      "src/components/rrhh/asistencia/TabReporteGlobal.tsx",
      "src/components/rrhh/asistencia/TabCargaDiaria.tsx",
    ]) {
      expect(leer(ruta), ruta).not.toMatch(/\.catch\(\(\)\s*=>\s*\{\s*\}\)/);
    }
    const cumple = leer("src/app/dashboard/rrhh/cumpleanos/page.tsx");
    expect(cumple).toContain("No se pudo cargar la nómina");
  });
});

describe("Apoyo", () => {
  it("2: el centro de activos distingue falla de carga de cero", () => {
    const f = leer("src/app/dashboard/activos/page.tsx");
    expect(f).toContain("setFuentesFallidas(fallidas)");
    expect(f).toContain('sinMaquinaria ? "—"');
  });

  it("3: la propuesta desde el embudo se precarga con IVA", () => {
    expect(leer("src/app/dashboard/crm/propuestas/page.tsx")).toContain("totalConIvaDesdeNetoOportunidad(");
  });

  it("5 y 10: subcontratos y reportes usan la misma regla de F30", () => {
    const sub = leer("src/app/dashboard/abastecimiento/subcontratos/page.tsx");
    expect(sub).toContain("f30SubcontratoAlDia(s)");
    expect(sub).not.toContain("Firma Pendiente");
    expect(sub).not.toContain("estados de pago (EDP)");
    const rep = leer("src/app/dashboard/reportes/dashboard/page.tsx");
    expect(rep).toContain("f30SubcontratoAlDia");
    expect(rep).toContain("Subcontratos con F30 al día");
  });

  it("6: el Kardex lee el historial y usa la etiqueta del tipo", () => {
    const f = leer("src/app/dashboard/abastecimiento/bodega-central/page.tsx");
    expect(f).toContain("getMovimientos(proyectoId, undefined, KARDEX_MAX_MOVIMIENTOS)");
    expect(f).toContain("filasKardex(");
  });

  it("7: guías y valorizado muestran la falla de lectura", () => {
    for (const ruta of [
      "src/app/dashboard/abastecimiento/guias/page.tsx",
      "src/app/dashboard/abastecimiento/valorizado/page.tsx",
    ]) {
      const f = leer(ruta);
      expect(f, ruta).toContain("loading, error } = useBodega(proyectoId)");
      expect(f, ruta).toContain('sinProyecto || error ? "—"');
    }
  });

  it("8: el centro del CRM no muestra ceros mientras carga o con error", () => {
    const f = leer("src/app/dashboard/crm/page.tsx");
    expect(f).toContain("const sinDatos = loading || error");
    expect(f).toContain("Aprobadas sobre propuestas resueltas");
    expect(f).toContain("esEnviadaVigente(p, hoy)");
  });

  it("12: reportes muestra «—» sin avance registrado", () => {
    expect(leer("src/app/dashboard/reportes/dashboard/page.tsx")).toContain('avance === null ? "—"');
  });
});

describe("Prevención", () => {
  it("indicadores con accidentes del período y matriz IPER con seguimiento", () => {
    const f = leer("src/app/dashboard/proyectos/[id]/sso/page.tsx");
    expect(f).toContain("accidentesDelPeriodo(");
    expect(f).toContain("cargando: cargandoEstado");
    const iper = leer("src/components/engineering/sso/IperTab.tsx");
    expect(iper).toContain('key: "plazo" as const');
    expect(iper).toContain('key: "fechaRevision" as const');
    expect(iper).toContain('key: "riesgoResidual" as const');
    expect(iper).toContain("detalleSeguimientoIPER(");
  });
});
