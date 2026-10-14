import { describe, expect, it } from "vitest";
import { calcularLookahead } from "../lookaheadEngine";
import { construirTarjetasSeguimiento, idTarjetaSeguimiento } from "../tarjetas";
import { SalidaResumenSchema, cifrasNoRespaldadas, construirDatosResumen } from "../resumenIA";
import type { ActividadEntrada, RequerimientoEntrada } from "../tipos";

const HOY = "2026-10-14";
const AHORA = new Date("2026-10-14T15:00:00Z");

const act = (id: string, inicio: string | null, fin: string | null, extra: Partial<ActividadEntrada> = {}): ActividadEntrada => ({
  id,
  nombre: `Actividad ${id}`,
  inicio,
  fin,
  avance: 0,
  predecesoras: [],
  partidaId: null,
  responsable: null,
  ...extra,
});

const req = (extra: Partial<RequerimientoEntrada> = {}): RequerimientoEntrada => ({
  id: "oc:1:p1",
  origen: "orden_compra",
  numero: "OC-1",
  partidaId: "p1",
  estado: "en_camino",
  descripcion: "Cemento",
  fechaComprometida: "2026-10-25",
  responsable: "Proveedor Acme",
  ...extra,
});

function escenario() {
  return calcularLookahead({
    hoy: HOY,
    actividades: [
      act("A", "2026-10-20", "2026-10-23", { partidaId: "p1" }),
      act("B", "2026-10-13", "2026-10-16"),
      act("C", null, null),
    ],
    requerimientos: [req()],
  });
}

describe("construirTarjetasSeguimiento", () => {
  it("crea una tarjeta por restricción elegida, sin vincular a la actividad del Gantt", () => {
    const r = escenario();
    const a = r.actividades.find((x) => x.id === "A")!;
    const rest = a.restricciones[0];
    const { tarjetas, omitidas } = construirTarjetasSeguimiento(r, [{ actividadId: "A", restriccionId: rest.id }], AHORA);
    expect(omitidas).toEqual([]);
    expect(tarjetas).toHaveLength(1);
    const t = tarjetas[0];
    expect(t).toMatchObject({
      tareaGanttId: "sin-vincular",
      estado: "POR_HACER",
      cuadrilla: "Proveedor Acme",
      fechaInicioPropuesta: HOY,
      fechaFinPropuesta: "2026-10-20", // debe estar libre antes del inicio de la actividad
      porcentajeAvance: 0,
      origen: { asistente: "lookahead", actividadId: "A", restriccionId: rest.id, tipo: "material" },
    });
    expect(t.nombreTarea).toBe("Liberar: Actividad A");
    expect(t.descripcion).toContain("Compromiso de liberación: 25-10-2026");
    expect(t.descripcion).toContain("Proveedor Acme");
    expect(t.restricciones[0]).toContain("OC OC-1");
    expect(t.creadoEn).toBe(AHORA.toISOString());
  });

  it("el id es determinístico: la misma restricción da la misma tarjeta (idempotente)", () => {
    const r = escenario();
    const sel = [{ actividadId: "A", restriccionId: r.actividades.find((x) => x.id === "A")!.restricciones[0].id }];
    const id1 = construirTarjetasSeguimiento(r, sel, AHORA).tarjetas[0].id;
    const id2 = construirTarjetasSeguimiento(escenario(), sel, new Date()).tarjetas[0].id;
    expect(id1).toBe(id2);
    expect(id1).toMatch(/^lh-[0-9a-f]{16}$/);
    expect(idTarjetaSeguimiento("a")).not.toBe(idTarjetaSeguimiento("b"));
  });

  it("sin responsable usa «Sin cuadrilla»; sin inicio usa la fecha de liberación; sin nada usa hoy", () => {
    const r = calcularLookahead({
      hoy: HOY,
      actividades: [act("S", null, null)],
    });
    const rest = r.actividades[0].restricciones[0];
    const { tarjetas } = construirTarjetasSeguimiento(r, [{ actividadId: "S", restriccionId: rest.id }], AHORA);
    expect(tarjetas[0].cuadrilla).toBe("Sin cuadrilla");
    expect(tarjetas[0].fechaFinPropuesta).toBe(HOY);
    expect(tarjetas[0].descripcion).toContain("sin responsable asignado");
  });

  it("si el inicio ya pasó, la fecha límite es hoy (no una fecha pasada)", () => {
    const r = calcularLookahead({
      hoy: HOY,
      actividades: [act("A", "2026-10-13", "2026-10-16", { partidaId: "p1" })],
      requerimientos: [req({ estado: "por_aprobar", fechaComprometida: null })],
    });
    const rest = r.actividades[0].restricciones[0];
    const { tarjetas } = construirTarjetasSeguimiento(r, [{ actividadId: "A", restriccionId: rest.id }], AHORA);
    expect(tarjetas[0].fechaFinPropuesta).toBe(HOY);
  });

  it("omite restricciones inexistentes, de otra actividad o que ya tienen tarjeta; no duplica en la misma solicitud", () => {
    const base = escenario();
    const rest = base.actividades.find((x) => x.id === "A")!.restricciones[0];
    const conSeguimiento = calcularLookahead({
      hoy: HOY,
      actividades: [act("A", "2026-10-20", "2026-10-23", { partidaId: "p1" })],
      requerimientos: [req()],
      seguimiento: { [rest.id]: "tarjeta-previa" },
    });
    const r1 = construirTarjetasSeguimiento(conSeguimiento, [{ actividadId: "A", restriccionId: rest.id }], AHORA);
    expect(r1.tarjetas).toEqual([]);
    expect(r1.omitidas).toEqual([{ restriccionId: rest.id, motivo: "ya_tiene_tarjeta" }]);

    const r2 = construirTarjetasSeguimiento(base, [{ actividadId: "A", restriccionId: "no-existe" }, { actividadId: "OTRA", restriccionId: rest.id }], AHORA);
    expect(r2.omitidas.map((o) => o.motivo)).toEqual(["no_existe", "no_existe"]);

    const r3 = construirTarjetasSeguimiento(base, [{ actividadId: "A", restriccionId: rest.id }, { actividadId: "A", restriccionId: rest.id }], AHORA);
    expect(r3.tarjetas).toHaveLength(1);
  });

  it("recorta textos muy largos", () => {
    const largo = "X".repeat(500);
    const r = calcularLookahead({
      hoy: HOY,
      actividades: [act("A", "2026-10-20", "2026-10-23", { partidaId: "p1", nombre: largo })],
      requerimientos: [req({ descripcion: largo, estado: "por_aprobar", fechaComprometida: null })],
    });
    const rest = r.actividades[0].restricciones[0];
    const t = construirTarjetasSeguimiento(r, [{ actividadId: "A", restriccionId: rest.id }], AHORA).tarjetas[0];
    expect(t.nombreTarea.length).toBeLessThanOrEqual(120);
    expect(t.descripcion.length).toBeLessThanOrEqual(900);
    expect(t.restricciones[0].length).toBeLessThanOrEqual(300);
  });
});

describe("construirDatosResumen", () => {
  it("entrega cifras ya calculadas, fechas formateadas y bloqueadas primero", () => {
    const d = construirDatosResumen(escenario());
    expect(d.ventana).toEqual({ desde: "12-10-2026", hasta: "08-11-2026", semanas: 4 });
    expect(d.totales).toMatchObject({ bloqueadas: 1, sinFecha: 1 });
    expect(d.actividadesConRestriccion[0]).toMatchObject({ nombre: "Actividad A", estado: "bloqueada" });
    expect(d.actividadesConRestriccion[0].restricciones[0]).toMatchObject({
      quienLibera: "Proveedor Acme",
      fechaLiberacion: "25-10-2026",
      llegaATiempo: false,
    });
    expect(d.semanas).toHaveLength(4);
    expect(d.fuentesSinDatos).toContain("Planos y RDI");
  });

  it("acota el tamaño: máx. 40 actividades y avisa cuántas quedaron fuera", () => {
    const muchas = Array.from({ length: 60 }, (_, i) => act(`X${i}`, "2026-10-20", "2026-10-22", { partidaId: `p${i}` }));
    const reqs = muchas.map((a, i) => req({ id: `r${i}`, partidaId: `p${i}`, estado: "por_aprobar", fechaComprometida: null }));
    const d = construirDatosResumen(calcularLookahead({ hoy: HOY, actividades: muchas, requerimientos: reqs }));
    expect(d.actividadesConRestriccion).toHaveLength(40);
    expect(d.actividadesOmitidasDeLaLista).toBe(20);
  });

  it("es determinista", () => {
    expect(JSON.stringify(construirDatosResumen(escenario()))).toBe(JSON.stringify(construirDatosResumen(escenario())));
  });
});

describe("cifrasNoRespaldadas (el modelo no puede agregar números)", () => {
  const datos = construirDatosResumen(escenario());

  it("acepta cifras y fechas que están en los datos", () => {
    expect(cifrasNoRespaldadas(["Hay 1 actividad bloqueada; la OC llega el 25-10-2026 y el lookahead cubre 4 semanas."], datos)).toEqual([]);
  });

  it("acepta ceros a la izquierda distintos (08 = 8)", () => {
    expect(cifrasNoRespaldadas(["Termina el 8 de noviembre"], datos)).toEqual([]);
  });

  it("detecta números inventados", () => {
    expect(cifrasNoRespaldadas(["Se perderán 37 días y 1.500 UF"], datos)).toEqual(["37", "1.500"]);
  });

  it("no repite el mismo número ajeno", () => {
    expect(cifrasNoRespaldadas(["99 y 99 otra vez 99"], datos)).toEqual(["99"]);
  });

  it("texto sin números no genera alertas", () => {
    expect(cifrasNoRespaldadas(["Sin cifras."], datos)).toEqual([]);
  });
});

describe("SalidaResumenSchema", () => {
  it("valida el formato esperado y rechaza lo demás", () => {
    expect(SalidaResumenSchema.safeParse({ resumen: "ok", accionesSugeridas: ["a"] }).success).toBe(true);
    expect(SalidaResumenSchema.safeParse({ resumen: "ok" }).success).toBe(false);
    expect(SalidaResumenSchema.safeParse({ resumen: "x".repeat(4000), accionesSugeridas: [] }).success).toBe(false);
    expect(SalidaResumenSchema.safeParse({ resumen: "ok", accionesSugeridas: Array(7).fill("a") }).success).toBe(false);
  });
});
