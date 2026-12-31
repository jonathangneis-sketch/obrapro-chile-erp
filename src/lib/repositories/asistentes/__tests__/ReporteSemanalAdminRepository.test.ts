/**
 * Repositorio del Reporte del domingo contra un Firestore Admin SIMULADO en
 * memoria (colecciones, where/orderBy/select/limit, create, transacciones).
 * Verifica nombres de campo, el mapeo de fechas (Timestamps), que las fotos
 * embebidas del parte diario no viajen enteras, y la persistencia del reporte.
 * No reemplaza una prueba contra el emulador real de Firestore.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const { almacen, fallar } = vi.hoisted(() => ({ almacen: new Map<string, Map<string, unknown>>(), fallar: new Set<string>() }));

/** Clon profundo que conserva funciones (los Timestamps simulados llevan `toDate`). */
function clonar<T>(v: T): T {
  if (Array.isArray(v)) return v.map(clonar) as unknown as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as Doc).map(([k, x]) => [k, clonar(x)])) as T;
  return v;
}
function lecturaCampo(obj: unknown, ruta: string): unknown {
  return ruta.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Doc)[k] : undefined), obj);
}
function proyectar(data: Doc, campos: string[] | null): Doc {
  if (!campos) return clonar(data);
  const out: Doc = {};
  for (const c of campos) {
    const v = lecturaCampo(data, c);
    if (v === undefined) continue;
    const partes = c.split(".");
    let cursor = out;
    partes.slice(0, -1).forEach((k) => {
      cursor[k] = (cursor[k] as Doc) ?? {};
      cursor = cursor[k] as Doc;
    });
    cursor[partes[partes.length - 1]] = clonar(v);
  }
  return out;
}

function coleccion(ruta: string) {
  const filas = () => almacen.get(ruta) ?? new Map<string, unknown>();
  const snapDoc = (id: string, data: Doc | undefined, campos: string[] | null = null) => ({
    id,
    exists: data !== undefined,
    data: () => (data === undefined ? undefined : proyectar(data, campos)),
  });
  const consulta = (filtros: [string, string, unknown][], orden: [string, string] | null, campos: string[] | null, tope: number | null) => ({
    where: (c: string, op: string, v: unknown) => consulta([...filtros, [c, op, v]], orden, campos, tope),
    select: (...cs: string[]) => consulta(filtros, orden, cs, tope),
    orderBy: (c: string, dir = "asc") => consulta(filtros, [c, dir], campos, tope),
    limit: (n: number) => consulta(filtros, orden, campos, n),
    async get() {
      if (fallar.has(ruta)) throw new Error(`fallo simulado en ${ruta}`);
      let docs = [...filas().entries()].filter(([, d]) =>
        filtros.every(([c, op, v]) => {
          const x = lecturaCampo(d, c) as string | number;
          return op === "==" ? x === v : op === ">=" ? x >= (v as string | number) : op === "<=" ? x <= (v as string | number) : false;
        }),
      );
      if (orden) {
        const [c, dir] = orden;
        docs = docs.sort(([, a], [, b]) => (String(lecturaCampo(a, c)) < String(lecturaCampo(b, c)) ? -1 : 1) * (dir === "desc" ? -1 : 1));
      }
      if (tope !== null) docs = docs.slice(0, tope);
      return { docs: docs.map(([id, d]) => snapDoc(id, d as Doc, campos)) };
    },
  });
  return {
    ...consulta([], null, null, null),
    doc: (id: string) => ({
      path: `${ruta}/${id}`,
      async get() {
        if (fallar.has(ruta)) throw new Error(`fallo simulado en ${ruta}`);
        return snapDoc(id, filas().get(id) as Doc | undefined);
      },
      collection: (sub: string) => coleccion(`${ruta}/${id}/${sub}`),
      async set(d: unknown) {
        almacen.set(ruta, (almacen.get(ruta) ?? new Map()).set(id, clonar(d)));
      },
      async create(d: unknown) {
        if (filas().has(id)) throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
        almacen.set(ruta, (almacen.get(ruta) ?? new Map()).set(id, clonar(d)));
      },
      __ruta: ruta,
      __id: id,
    }),
  };
}

vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => ({
    collection: (r: string) => coleccion(r),
    async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      return fn({
        get: (ref: { get: () => Promise<unknown> }) => ref.get(),
        set: (ref: { set: (d: unknown) => Promise<void> }, d: unknown) => ref.set(d),
        create: (ref: { create: (d: unknown) => Promise<void> }, d: unknown) => ref.create(d),
      });
    },
  }),
}));
vi.mock("@/lib/services/planService", () => ({ getActivePlan: vi.fn() }));

import { fechaCalendarioDeGantt, type ReporteSemanalDoc } from "@/lib/domain/asistentes/reporteSemanal";
import { armarCifras } from "@/lib/domain/asistentes/reporteSemanal";
import { entradaCompleta } from "@/lib/domain/asistentes/reporteSemanal/__tests__/fixtures";
import { getActivePlan } from "@/lib/services/planService";
import { acortarFoto, leerNombreOrganizacion, leerOrganizacion, listarObrasActivasConIA, reporteSemanalFuentesRepository, reporteSemanalRepository } from "../ReporteSemanalAdminRepository";

const poner = (ruta: string, id: string, data: Doc) => almacen.set(ruta, (almacen.get(ruta) ?? new Map()).set(id, data));
const ts = (iso: string) => ({ toDate: () => new Date(iso) });
const SEMANA = { inicio: "2026-10-12", fin: "2026-10-18" };
const DATA_URL = "data:image/jpeg;base64," + "A".repeat(500_000);

function sembrar() {
  poner("proyectos", "obra-1", { organizationId: "org-1", nombre: "Edificio Los Alerces" });
  poner("proyectos", "ajena", { organizationId: "org-2", nombre: "Ajena" });
  poner("proyectos/obra-1/presupuesto_partidas", "pA", { codigo: "A.1", descripcion: "Hormigón", unidad: "m3", cantidad: 100, precioUnitario: 6000, subtotal: 600000, avancePct: 50, cantidadEjecutada: 50 });
  poner("proyectos/obra-1/presupuesto_partidas", "pB", { descripcion: "Moldaje", cantidad: 200, precioUnitario: 2000, subtotal: 400000 });
  poner("proyectos/obra-1/herramientas", "programacion", {
    data: {
      tareas: [{ tareaId: "T1", partidaId: "pA", inicioEstimado: ts("2026-10-05T03:00:00Z"), terminoEstimado: ts("2026-10-12T00:00:00Z"), duracionDias: 7, avanceReal: 10 }],
      curvaS: [
        { fecha: ts("2026-10-04T03:00:00Z"), avancePct: 20 },
        { fecha: ts("2026-10-18T03:00:00Z"), avancePct: 45 },
        { fecha: "basura", avancePct: "x" },
      ],
    },
  });
  poner("proyectos/obra-1/partes_diarios", "2026-10-05", { fecha: "2026-10-05", avance: [{ partidaId: "pA", nombre: "Hormigón", unidad: "m3", cantidadHoy: 10 }], clima: { fotosUrls: [DATA_URL] } });
  poner("proyectos/obra-1/partes_diarios", "2026-10-13", {
    fecha: "2026-10-13",
    avance: [{ partidaId: "pB", nombre: "Moldaje", unidad: "m2", cantidadHoy: 10 }],
    clima: { condicion: "sol", fotosUrls: [DATA_URL, "blob:https://app/x", "https://storage/f1.jpg"], novedades: [{ texto: "x" }] },
  });
  poner("proyectos/obra-1/plan_semanal", "k1", { estado: "TERMINADA", fechaFinPropuesta: "2026-10-14" });
  poner("proyectos/obra-1/plan_semanal", "k2", { estado: "EN_CURSO", fechaFinPropuesta: "2026-10-17" });
  poner("rdis", "r1", { organizationId: "org-1", proyectoId: "obra-1", estado: "Abierta", fechaEmision: "2026-10-13" });
  poner("rdis", "r2", { organizationId: "org-2", proyectoId: "obra-1", estado: "Abierta", fechaEmision: "2026-10-13" }); // otra organización
  poner("rdis", "r3", { organizationId: "org-1", proyectoId: "otra-obra", estado: "Abierta" });
  poner("no_conformidades", "n1", { organizationId: "org-1", proyectoId: "obra-1", estado: "pendiente", creadoEn: ts("2026-10-14T15:00:00Z") });
  poner("proyectos/obra-1/no_conformidades", "n2", { estado: "cerrada", fecha: "2026-10-01" });
  // Uno guardado por la pantalla antigua y uno anulado, que no se cuenta.
  poner("proyectos/obra-1/herramientas", "sso", { data: { accidentes: [{ id: "acc-1", fecha: "2026-10-15", tipo: "leve", diasPerdidos: 3, descripcion: "Corte", resuelto: false }] } });
  poner("accidentes_obra", "a2", { organizationId: "org-1", proyectoId: "obra-1", fecha: "2026-10-15", tipo: "grave", diasPerdidos: 9, resuelto: false, anulado: { en: "x", motivo: "x" } });
}

beforeEach(() => {
  almacen.clear();
  fallar.clear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  sembrar();
});

describe("reporteSemanalFuentesRepository.leer", () => {
  const leer = (extra: { organizationId?: string; proyectoId?: string; semana?: typeof SEMANA | undefined } = { semana: SEMANA }) =>
    reporteSemanalFuentesRepository.leer({ organizationId: "org-1", proyectoId: "obra-1", ...extra });

  it("un proyecto de otra organización o inexistente devuelve null (no filtra datos)", async () => {
    expect(await leer({ proyectoId: "ajena" })).toBeNull();
    expect(await leer({ proyectoId: "no-existe" })).toBeNull();
    expect(await leer({ organizationId: "org-2" })).toBeNull();
  });

  it("lee partidas y Gantt con fechas de Chile; lo programado sale de las tareas enlazadas a partidas", async () => {
    const f = (await leer())!;
    expect(f.proyectoNombre).toBe("Edificio Los Alerces");
    expect(f.partidas.map((p) => [p.id, p.avancePct, p.cantidadEjecutada, p.codigo])).toEqual([
      ["pA", 50, 50, "A.1"],
      ["pB", undefined, undefined, undefined],
    ]);
    expect(f.tareas).toEqual([{ tareaId: "T1", partidaId: "pA", inicio: "2026-10-05", termino: "2026-10-12", duracionDias: 7, avanceReal: 10 }]);
    // Solo pA tiene tarea; la curva guardada (pesada por días) ya no se usa.
    expect(f.idsProgramadas).toEqual(["pA"]);
    expect(f.curvaProgramada[0]).toEqual({ fecha: "2026-10-04", avancePct: 0 });
    expect(f.curvaProgramada.at(-1)).toEqual({ fecha: "2026-10-12", avancePct: 100 });
  });

  it("sin Carta Gantt: tareas null y curva vacía (el reporte lo dirá)", async () => {
    almacen.get("proyectos/obra-1/herramientas")!.clear();
    const f = (await leer())!;
    expect(f.tareas).toBeNull();
    expect(f.curvaProgramada).toEqual([]);
  });

  it("el avance se lee de TODOS los partes, pero las fotos solo de los días de la semana", async () => {
    const f = (await leer())!;
    expect(f.partes.map((p) => p.fecha).sort()).toEqual(["2026-10-05", "2026-10-13"]);
    const fuera = f.partes.find((p) => p.fecha === "2026-10-05")!;
    expect(fuera.avance[0].cantidadHoy).toBe(10);
    expect(fuera.fotosUrls).toEqual([]);
    const dentro = f.partes.find((p) => p.fecha === "2026-10-13")!;
    expect(dentro.fotosUrls).toEqual(["data:", "blob:", "https://storage/f1.jpg"]);
  });

  it("las fotos embebidas no viajan enteras (cuentan como foto pero pesan 5 caracteres)", async () => {
    const f = (await leer())!;
    expect(JSON.stringify(f.partes).length).toBeLessThan(2_000);
    expect(acortarFoto(DATA_URL)).toBe("data:");
    expect(acortarFoto("https://storage/f.jpg")).toBe("https://storage/f.jpg");
    expect(acortarFoto("https://" + "a".repeat(3000))).toBe("https");
  });

  it("sin `semana` no lee fotos", async () => {
    const f = (await leer({ semana: undefined }))!;
    expect(f.partes.every((p) => p.fotosUrls.length === 0)).toBe(true);
  });

  it("plan semanal, RDI (de su obra y organización), NCR (raíz + obra) y accidentes", async () => {
    const f = (await leer())!;
    expect(f.tarjetas).toEqual([
      { id: "k1", estado: "TERMINADA", fin: "2026-10-14" },
      { id: "k2", estado: "EN_CURSO", fin: "2026-10-17" },
    ]);
    expect(f.incidencias.rdi).toEqual([{ estado: "Abierta", fecha: "2026-10-13" }]);
    expect(f.incidencias.ncr).toEqual([
      { estado: "pendiente", fecha: "2026-10-14" },
      { estado: "cerrada", fecha: "2026-10-01" },
    ]);
    expect(f.incidencias.sso).toEqual([{ fecha: "2026-10-15", tipo: "leve", diasPerdidos: 3, resuelto: false }]);
  });

  it("una fuente que falla cae como «sin datos» (null), no como cero, y no tumba el reporte", async () => {
    fallar.add("rdis");
    fallar.add("proyectos/obra-1/plan_semanal");
    fallar.add("accidentes_obra");
    const f = (await leer())!;
    expect(f.incidencias.rdi).toBeNull();
    expect(f.incidencias.sso).toBeNull();
    expect(f.tarjetas).toBeNull();
    expect(f.incidencias.ncr).not.toBeNull();
  });

  it("si ambas fuentes de NCR fallan, NCR es null", async () => {
    fallar.add("no_conformidades");
    fallar.add("proyectos/obra-1/no_conformidades");
    expect((await leer())!.incidencias.ncr).toBeNull();
  });

  it("la fecha del Gantt guardada como medianoche UTC no se corre un día", () => {
    expect(fechaCalendarioDeGantt(ts("2026-10-12T00:00:00Z"))).toBe("2026-10-12");
    expect(fechaCalendarioDeGantt(ts("2026-10-12T03:00:00Z"))).toBe("2026-10-12");
  });
});

describe("reporteSemanalRepository", () => {
  function doc(clave: string, extra: Partial<ReporteSemanalDoc> = {}): ReporteSemanalDoc {
    const cifras = armarCifras({ ...entradaCompleta(), generadoEn: new Date("2026-10-18T22:00:00Z") });
    return {
      clave,
      proyectoId: "obra-1",
      organizationId: "org-1",
      semana: cifras.semana,
      estado: "borrador",
      origen: "cron",
      version: 1,
      cifras,
      cifrasHash: "h",
      resumen: { texto: "t", puntosAtencion: [], origen: "plantilla", editado: false, iaNoUsada: null },
      trazabilidad: { modelo: null, versionPrompt: null, creadoPor: "cron", creadoEn: "x", entradasHash: "y" },
      envios: [],
      creadoEn: "x",
      actualizadoEn: "x",
      ...extra,
    };
  }

  it("crear solo crea una vez (el cron concurrente no pisa)", async () => {
    expect(await reporteSemanalRepository.crear(doc("2026-W42"))).toBe(true);
    expect(await reporteSemanalRepository.crear(doc("2026-W42", { resumen: { texto: "otro", puntosAtencion: [], origen: "plantilla", editado: false, iaNoUsada: null } }))).toBe(false);
    expect((await reporteSemanalRepository.leer("obra-1", "2026-W42"))!.resumen.texto).toBe("t");
  });

  it("guarda sin valores `undefined` (Firestore los rechaza)", async () => {
    const d = doc("2026-W42");
    (d as unknown as Doc).revisadoPor = undefined;
    d.cifras = { ...d.cifras, indicadores: { ...d.cifras.indicadores, spiSemanal: null } };
    await reporteSemanalRepository.crear(d);
    const guardado = almacen.get("proyectos/obra-1/asistente_reportes")!.get("2026-W42") as Doc;
    expect("revisadoPor" in guardado).toBe(false);
  });

  it("listar: más reciente primero, sin el documento _config y con tope", async () => {
    for (const c of ["2026-W40", "2026-W42", "2026-W41"]) await reporteSemanalRepository.crear(doc(c));
    await reporteSemanalRepository.guardarConfig("obra-1", { envioHabilitado: false, envioAutomatico: false, destinatarios: [], actualizadoPor: null, actualizadoEn: null, habilitadoPor: null, habilitadoEn: null, automaticoPor: null, automaticoEn: null });
    expect((await reporteSemanalRepository.listar("obra-1", 10)).map((d) => d.clave)).toEqual(["2026-W42", "2026-W41", "2026-W40"]);
    expect((await reporteSemanalRepository.listar("obra-1", 2)).map((d) => d.clave)).toEqual(["2026-W42", "2026-W41"]);
  });

  it("leer rechaza claves que no son una semana (no se puede leer _config ni rutas arbitrarias)", async () => {
    await reporteSemanalRepository.guardarConfig("obra-1", { envioHabilitado: true, envioAutomatico: false, destinatarios: ["a@b.cl"], actualizadoPor: "u", actualizadoEn: "x", habilitadoPor: "u", habilitadoEn: "x", automaticoPor: null, automaticoEn: null });
    expect(await reporteSemanalRepository.leer("obra-1", "_config")).toBeNull();
    expect(await reporteSemanalRepository.leer("obra-1", "../x")).toBeNull();
    expect((await reporteSemanalRepository.leerConfig("obra-1"))?.destinatarios).toEqual(["a@b.cl"]);
  });

  it("reemplazar y modificar pasan por transacción; modificar de algo inexistente falla con no_existe", async () => {
    await reporteSemanalRepository.crear(doc("2026-W42"));
    const r = await reporteSemanalRepository.reemplazar("obra-1", "2026-W42", (p) => ({ ...p!, version: p!.version + 1 }));
    expect(r.version).toBe(2);
    const m = await reporteSemanalRepository.modificar("obra-1", "2026-W42", (d) => ({ ...d, estado: "revisado" }));
    expect(m.estado).toBe("revisado");
    await expect(reporteSemanalRepository.modificar("obra-1", "2026-W01", (d) => d)).rejects.toMatchObject({ codigo: "no_existe" });
    const nuevo = await reporteSemanalRepository.reemplazar("obra-1", "2026-W30", (p) => doc("2026-W30", { version: (p?.version ?? 0) + 1 }));
    expect(nuevo.version).toBe(1);
  });
});

describe("organización", () => {
  it("nombre: razón social, luego nombre, luego un texto neutro; organización inexistente → null", async () => {
    poner("organizaciones", "org-1", { razonSocial: "Constructora Demo SpA", nombre: "Demo", rut: "76.1" });
    poner("organizaciones", "org-3", { nombre: "Solo Nombre" });
    poner("organizaciones", "org-4", {});
    expect(await leerNombreOrganizacion("org-1")).toBe("Constructora Demo SpA");
    expect(await leerNombreOrganizacion("org-3")).toBe("Solo Nombre");
    expect(await leerNombreOrganizacion("org-4")).toBe("Tu organización");
    expect((await leerOrganizacion("org-1"))?.rut).toBe("76.1");
    expect(await leerOrganizacion("nada")).toBeNull();
  });
});

describe("listarObrasActivasConIA (obras que recorre el cron)", () => {
  it("solo organizaciones con suscripción activa y plan con IA, y solo obras en ejecución", async () => {
    poner("subscriptions", "org-1", { estado: "active", plan: "pro" });
    poner("subscriptions", "org-2", { estado: "active", plan: "estudio" }); // plan sin IA
    poner("subscriptions", "org-3", { estado: "canceled", plan: "pro" }); // no activa
    poner("proyectos", "o1a", { organizationId: "org-1", nombre: "En ejecución", estado: "En Ejecución" });
    poner("proyectos", "o1b", { organizationId: "org-1", nombre: "En estudio", estado: "estudio" });
    poner("proyectos", "o1c", { organizationId: "org-1", nombre: "Detenida", estado: "pausado" });
    poner("proyectos", "o2a", { organizationId: "org-2", nombre: "Otra org", estado: "ejecucion" });
    vi.mocked(getActivePlan).mockImplementation(async (org: string) => (org === "org-1" ? "pro" : "free"));

    const r = await listarObrasActivasConIA();
    expect(r).toEqual([{ organizationId: "org-1", plan: "pro", obras: [{ organizationId: "org-1", proyectoId: "o1a", nombre: "En ejecución" }] }]);
  });

  it("una organización sin obras en ejecución no aparece", async () => {
    poner("subscriptions", "org-1", { estado: "active", plan: "pro" });
    vi.mocked(getActivePlan).mockResolvedValue("pro");
    expect(await listarObrasActivasConIA()).toEqual([]);
  });
});
