/**
 * Recorrido completo de un registro con firma sobre Firestore en memoria y el
 * PDF real. Solo se simulan el correo, la sesión del panel y el límite por IP.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearDbMemoria, type DbMemoria } from "@/lib/testing/dbMemoria";

const h = vi.hoisted(() => ({
  mem: null as DbMemoria | null,
  sesion: { uid: "u1", organizationId: "orgA", rolAplicacion: "JEFE_TERRENO", role: "editor", email: "jefe@a.cl" },
  correo: vi.fn(),
  tope: vi.fn(),
}));
vi.mock("@/lib/firebaseAdmin", () => ({
  adminDb: () => h.mem!.db,
  adminAuth: () => ({ getUser: async () => ({ displayName: "Jefa Obra" }) }),
}));
vi.mock("@/lib/auth/apiSession", () => ({
  verificarSesionStaff: async (_r: Request, roles: readonly string[]) =>
    roles.includes(h.sesion.rolAplicacion)
      ? { ok: true, sesion: h.sesion }
      : { ok: false, status: 403, error: "Tu rol no tiene permiso para esta operación." },
}));
vi.mock("@/lib/security/rateLimit", () => ({ checkRateLimitAsync: h.tope, rateLimitHeaders: () => ({}) }));
vi.mock("@/lib/services/auditLogService", () => ({ registrarAuditoria: vi.fn(async () => undefined) }));
vi.mock("@/lib/services/email/transporteResend", () => ({ enviarPorResend: h.correo, remitente: () => "x@obrapro.cl" }));

import * as registros from "@/app/api/prevencion/registros/route";
import * as detalle from "@/app/api/prevencion/registros/[id]/route";
import * as rutaQr from "@/app/api/prevencion/registros/[id]/qr/route";
import * as rutaNegativa from "@/app/api/prevencion/registros/[id]/negativa/route";
import * as rutaCerrar from "@/app/api/prevencion/registros/[id]/cerrar/route";
import * as rutaCompletar from "@/app/api/prevencion/registros/[id]/completar/route";
import * as rutaAnular from "@/app/api/prevencion/registros/[id]/anular/route";
import * as rutaDocumento from "@/app/api/prevencion/registros/[id]/documento/route";
import * as rutaPdf from "@/app/api/prevencion/registros/[id]/pdf/route";
import * as firma from "@/app/api/firma/[token]/route";
import * as identificar from "@/app/api/firma/[token]/identificar/route";
import * as documento from "@/app/api/firma/[token]/documento/route";
import * as verificar from "@/app/api/verificar-registro/[id]/route";
import { formatearCodigoVerificacion } from "@/lib/domain/hr/liquidacionVerificacion";
import type { SesionFirma } from "@/lib/domain/prevencion/firma/tipos";
import { calcularDv } from "@/lib/rut";
import { sha256 } from "../firmaSesionService";

const ANA = "12.345.678-5";
const BETO = "15.000.000-9";
const CARLA = "16.000.000-7";
/** RUT válidos inventados, para llenar un registro. */
const RUTS = Array.from({ length: 101 }, (_, i) => `${20_000_001 + i}-${calcularDv(20_000_001 + i)}`);
const TRAZO = [[[100, 100], [300, 250], [500, 100], [700, 260]]];
const url = "http://x/api";
const json = (cuerpo: unknown) => new Request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
const conId = (id: string) => ({ params: Promise.resolve({ id }) });
const conToken = (token: string) => ({ params: Promise.resolve({ token }) });
const leer = (id: string) => h.mem!.docs.get(`sesiones_firma/${id}`) as unknown as SesionFirma;

const base = {
  proyectoId: "obra1", tipo: "charla", titulo: "Trabajo en altura", contenido: "Usa siempre el arnés.", relator: "Jefa Obra",
  lugar: "Piso 3", duracionMin: 10, fecha: "2026-12-30", horasVigencia: 4, tarea: { id: "t1", nombre: "Tabiquería" },
  trabajadorIds: ["ana", "beto"], externos: [], epp: [],
};

async function crear(cambios: Record<string, unknown> = {}, pdf?: Uint8Array) {
  const form = new FormData();
  form.set("datos", JSON.stringify({ ...base, ...cambios }));
  if (pdf) form.set("documento", new File([pdf as BlobPart], "reglamento.pdf", { type: "application/pdf" }));
  const res = await registros.POST(new Request(url, { method: "POST", body: form }));
  const cuerpo = (await res.json()) as { id: string; error?: string };
  return { res, id: cuerpo.id, error: cuerpo.error, token: cuerpo.id ? leer(cuerpo.id).token : "" };
}
const firmarComo = (token: string, rut: string, extra: Record<string, unknown> = {}) =>
  firma.POST(json({ rut, leyo: true, acepta: true, trazo: TRAZO, ...extra }), conToken(token));
const cerrar = (id: string, motivoFaltantes = "") => rutaCerrar.POST(json({ confirmaPresencia: true, motivoFaltantes }), conId(id));
const codigoDe = (id: string) => formatearCodigoVerificacion(leer(id).cierre!.contenidoHash);
const verificarCon = async (id: string, codigo: string) =>
  (await verificar.GET(new Request(`http://x/api?c=${codigo}`), conId(id))).json();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-30T15:00:00Z") });
  h.sesion = { uid: "u1", organizationId: "orgA", rolAplicacion: "JEFE_TERRENO", role: "editor", email: "jefe@a.cl" };
  h.tope.mockReset().mockResolvedValue({ allowed: true });
  h.correo.mockReset().mockResolvedValue({ ok: true, messageId: "m1" });
  h.mem = crearDbMemoria({
    "organizaciones/orgA": { razonSocial: "Constructora A SpA", rut: "76.000.000-0" },
    "proyectos/obra1": { organizationId: "orgA", nombre: "Obra Uno" },
    "proyectos/obraB": { organizationId: "orgB", nombre: "Obra ajena" },
    "trabajadores/ana": { organizationId: "orgA", nombres: "Ana", apellidos: "Soto", rut: ANA, estado: "activo", emailPersonal: "ana@correo.cl", sueldoBase: 900000 },
    "trabajadores/beto": { organizationId: "orgA", nombres: "Beto", apellidos: "Rojas", rut: BETO, estado: "activo" },
    "trabajadores/ajeno": { organizationId: "orgB", nombres: "Otro", apellidos: "Ajeno", rut: CARLA, estado: "activo" },
    "proyectos/obra1/bodega/casco": { nombre: "Casco", unidad: "un", stockActual: 5, precioUnitarioRef: 1000 },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("firma por QR", () => {
  it("firma completa: guarda hora del servidor, consentimiento y trazo, y sella un PDF verificable", async () => {
    const { id, token, error } = await crear();
    expect(error).toBeUndefined();
    expect((await firmarComo(token, ANA)).status).toBe(201);
    expect((await firmarComo(token, "15000000-9")).status).toBe(201);
    expect(h.mem!.docs.get(`sesiones_firma/${id}/firmas/123456785`)).toMatchObject({
      nombre: "Ana Soto", en: "2026-12-30T15:00:00.000Z", consentimiento: "2026-12-30", fueraDeCuadrilla: false, trabajadorId: "ana",
    });
    expect((await cerrar(id)).status).toBe(200);

    const s = leer(id);
    expect(s.estado).toBe("cerrada");
    expect(s.cierre).toMatchObject({ totalFirmas: 2, totalNegativas: 0, faltantes: [], porNombre: "Jefa Obra" });
    const pdf = Buffer.from(await (await rutaPdf.GET(new Request(url), conId(id))).arrayBuffer());
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(sha256(pdf)).toBe(s.cierre!.pdf.sha256);
    const v = await verificarCon(id, codigoDe(id));
    expect(v).toMatchObject({ encontrado: true, valido: true, integro: true });
    expect(v.registro.firmas).toHaveLength(2);
  }, 30_000);

  it("la segunda firma de la misma persona se rechaza y queda la primera", async () => {
    const { id, token } = await crear();
    await firmarComo(token, ANA);
    const antes = structuredClone(h.mem!.docs.get(`sesiones_firma/${id}/firmas/123456785`));
    vi.setSystemTime(new Date("2026-12-30T15:10:00Z"));
    const res = await firmarComo(token, "12345678-5", { trazo: [[[0, 0], [900, 300]]] });
    expect(res.status).toBe(409);
    expect(h.mem!.docs.get(`sesiones_firma/${id}/firmas/123456785`)).toEqual(antes);
  });

  it("un QR vencido no deja leer, identificarse ni firmar; uno renovado sí, y el viejo muere", async () => {
    const { id, token } = await crear();
    vi.setSystemTime(new Date("2026-12-30T19:00:01Z"));
    expect((await firma.GET(new Request(url), conToken(token))).status).toBe(410);
    expect((await identificar.POST(json({ rut: ANA }), conToken(token))).status).toBe(410);
    expect((await firmarComo(token, ANA)).status).toBe(410);
    expect((await rutaQr.POST(json({ horas: 1 }), conId(id))).status).toBe(200);
    expect((await firmarComo(token, ANA)).status).toBe(404);
    expect((await firmarComo(leer(id).token, ANA)).status).toBe(201);
  });

  it("negativa: en terreno exige motivo y testigo; después la persona puede cambiar de opinión y quedan las dos", async () => {
    const { id, token } = await crear();
    expect((await rutaNegativa.POST(json({ rut: ANA, motivo: "No está de acuerdo" }), conId(id))).status).toBe(422);
    expect((await rutaNegativa.POST(json({ rut: ANA, motivo: "No está de acuerdo", testigo: "Luis" }), conId(id))).status).toBe(201);
    expect(h.mem!.docs.get(`sesiones_firma/${id}/firmas/no-123456785`)).toMatchObject({ clase: "negativa", testigo: "Luis", registradaPor: "u1", trazo: "" });
    expect((await firmarComo(token, ANA)).status).toBe(201);
    expect((await firma.POST(json({ rut: BETO, negativa: true }), conToken(token))).status).toBe(201);
    expect((await firma.POST(json({ rut: ANA, negativa: true }), conToken(token))).status).toBe(409);
  });

  it("quien no está en la cuadrilla firma con su nombre y queda marcado", async () => {
    const { id, token } = await crear();
    expect((await firmarComo(token, CARLA)).status).toBe(422);
    expect((await firmarComo(token, CARLA, { nombre: "Carla Díaz", empresa: "Sub SpA" })).status).toBe(201);
    expect(h.mem!.docs.get(`sesiones_firma/${id}/firmas/160000007`)).toMatchObject({ fueraDeCuadrilla: true, empresa: "Sub SpA", trabajadorId: null });
  });

  it("no acepta firmar sin leer, sin aceptar, con RUT malo o con una rayita", async () => {
    const { id, token } = await crear();
    for (const mal of [{ leyo: false }, { acepta: false }, { acepta: "true" }, { rut: "12.345.678-9" }, { trazo: [] }, { trazo: [[[1, 1], [2, 2]]] }, { trazo: [[["x", 1]]] }, { correo: "a@b.cl, c@d.cl" }])
      expect((await firmarComo(token, ANA, mal)).status, JSON.stringify(mal)).toBe(422);
    expect([...h.mem!.docs.keys()].filter((k) => k.startsWith(`sesiones_firma/${id}/firmas`))).toEqual([]);
  });
});

describe("cierre", () => {
  it("con faltantes exige el motivo y los deja escritos; sin firmas no cierra; sin confirmar presencia tampoco", async () => {
    const { id, token } = await crear();
    expect((await cerrar(id)).status).toBe(409);
    await firmarComo(token, ANA);
    expect((await rutaCerrar.POST(json({ motivoFaltantes: "Licencia médica" }), conId(id))).status).toBe(422);
    expect((await cerrar(id)).status).toBe(409);
    expect(leer(id).estado).toBe("abierta");
    expect((await cerrar(id, "Beto está con licencia")).status).toBe(200);
    expect(leer(id).cierre).toMatchObject({ motivoFaltantes: "Beto está con licencia", faltantes: [{ nombre: "Beto Rojas" }] });
  }, 30_000);

  it("cerrado no admite firmas, negativas, QR nuevo, anulación ni segundo cierre", async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    await cerrar(id);
    const sellado = structuredClone(leer(id));
    expect((await firmarComo(token, BETO)).status).toBe(410);
    expect((await rutaNegativa.POST(json({ rut: BETO, motivo: "x", testigo: "y" }), conId(id))).status).toBe(410);
    expect((await rutaQr.POST(json({ horas: 1 }), conId(id))).status).toBe(409);
    expect((await rutaAnular.POST(json({ motivo: "me equivoqué" }), conId(id))).status).toBe(409);
    expect((await cerrar(id)).status).toBe(409);
    expect(leer(id)).toEqual(sellado);
  }, 30_000);

  it("si el servidor se cortó cerrando, se puede repetir pasados dos minutos y no antes", async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    Object.assign(h.mem!.docs.get(`sesiones_firma/${id}`)!, { estado: "cerrando", intento: { id: "viejo", en: "2026-12-30T15:00:00.000Z" } });
    expect((await cerrar(id)).status).toBe(409);
    vi.setSystemTime(new Date("2026-12-30T15:02:01Z"));
    expect((await cerrar(id)).status).toBe(200);
  }, 30_000);

  it("anular exige motivo y conserva lo firmado", async () => {
    const { id, token } = await crear();
    await firmarComo(token, ANA);
    expect((await rutaAnular.POST(json({ motivo: "" }), conId(id))).status).toBe(422);
    expect((await rutaAnular.POST(json({ motivo: "Tema equivocado" }), conId(id))).status).toBe(200);
    expect(leer(id)).toMatchObject({ estado: "anulada", anulacion: { motivo: "Tema equivocado" } });
    expect(h.mem!.docs.has(`sesiones_firma/${id}/firmas/123456785`)).toBe(true);
    expect((await firmarComo(token, BETO)).status).toBe(410);
  });
});

describe("verificación", () => {
  const sellar = async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    await cerrar(id);
    return id;
  };

  it("un PDF alterado en un byte no coincide, y si cambia lo guardado se rechaza la descarga", async () => {
    const id = await sellar();
    const pdf = Buffer.from(await (await rutaPdf.GET(new Request(url), conId(id))).arrayBuffer());
    pdf[pdf.length >> 1] ^= 1;
    const v = await verificarCon(id, codigoDe(id));
    expect(sha256(pdf)).not.toBe(v.registro.pdfSha256);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    h.mem!.docs.set(`sesiones_firma/${id}/archivos/sellado-${leer(id).cierre!.pdf.archivo}-0`, { n: 0, bytes: pdf });
    expect((await rutaPdf.GET(new Request(url), conId(id))).status).toBe(500);
  }, 30_000);

  it.each([
    ["el contenido", (id: string) => Object.assign(h.mem!.docs.get(`sesiones_firma/${id}`)!, { contenido: "Otra cosa" })],
    ["la hora de una firma", (id: string) => Object.assign(h.mem!.docs.get(`sesiones_firma/${id}/firmas/123456785`)!, { en: "2026-12-29T15:00:00.000Z" })],
    ["una firma borrada", (id: string) => h.mem!.docs.delete(`sesiones_firma/${id}/firmas/123456785`)],
    ["una firma agregada", (id: string) => h.mem!.docs.set(`sesiones_firma/${id}/firmas/150000009`, { ...h.mem!.docs.get(`sesiones_firma/${id}/firmas/123456785`), id: "150000009", rut: "150000009" })],
  ])("detecta cambios en la base después del cierre: %s", async (_n, alterar) => {
    const id = await sellar();
    alterar(id);
    expect(await verificarCon(id, codigoDe(id))).toMatchObject({ valido: true, integro: false });
  }, 30_000);

  it("sin el código no entrega datos, y con él enmascara el RUT y no muestra nombres", async () => {
    const id = await sellar();
    expect(await verificarCon(id, "")).toEqual({ encontrado: true, valido: false });
    expect(await verificarCon(id, "AAAA-AAAA-AAAA-AAAA")).toEqual({ encontrado: true, valido: false });
    const v = await verificarCon(id, codigoDe(id).toLowerCase().replaceAll("-", " "));
    expect(v.registro.firmas[0].rut).toBe("••.•••.678-5");
    expect(JSON.stringify(v)).not.toMatch(/Ana|Soto|12\.345|123456785|correo\.cl/);
  }, 30_000);

  it("un registro abierto no se puede verificar", async () => {
    const { id } = await crear();
    expect(await verificarCon(id, "x")).toEqual({ encontrado: false });
  });
});

describe("privacidad y aislamiento", () => {
  it("el QR no entrega la lista: solo confirma a la persona que escribió su RUT", async () => {
    const { token } = await crear();
    const publico = await (await firma.GET(new Request(url), conToken(token))).text();
    expect(publico).not.toMatch(/Ana|Beto|12345678|esperados|orgA|obra1/);
    expect(await (await identificar.POST(json({ rut: ANA }), conToken(token))).json()).toEqual({ enLista: true, nombre: "Ana Soto", firmoEn: null });
    expect(await (await identificar.POST(json({ rut: CARLA }), conToken(token))).json()).toEqual({ enLista: false, nombre: null, firmoEn: null });
  });

  it("otra empresa no ve, cierra, anula ni descarga el registro", async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    h.sesion = { ...h.sesion, uid: "u2", organizationId: "orgB", rolAplicacion: "SUPER_ADMIN" };
    expect((await detalle.GET(new Request(url), conId(id))).status).toBe(404);
    expect((await cerrar(id)).status).toBe(404);
    expect((await rutaAnular.POST(json({ motivo: "sabotaje" }), conId(id))).status).toBe(404);
    expect((await rutaQr.POST(json({ horas: 1 }), conId(id))).status).toBe(404);
    expect((await rutaPdf.GET(new Request(url), conId(id))).status).toBe(404);
    expect((await rutaCompletar.POST(json({}), conId(id))).status).toBe(404);
    expect(await (await registros.GET(new Request("http://x/api?proyectoId=obra1"))).json()).toEqual({ registros: [] });
    expect(leer(id).estado).toBe("abierta");
  });

  it("no se crea en la obra ni con trabajadores de otra empresa", async () => {
    expect((await crear({ proyectoId: "obraB" })).res.status).toBe(404);
    expect((await crear({ trabajadorIds: ["ana", "ajeno"] })).res.status).toBe(422);
  });

  it.each(["ITO", "CLIENTE", "SUBCONTRATISTA", "BODEGUERO", ""])("el rol «%s» no entra", async (rol) => {
    h.sesion = { ...h.sesion, rolAplicacion: rol };
    expect((await crear()).res.status).toBe(403);
    expect((await registros.GET(new Request("http://x/api?proyectoId=obra1"))).status).toBe(403);
  });

  it("el detalle del panel no trae trazo, IP, teléfono ni correo", async () => {
    const { id, token } = await crear();
    await firmarComo(token, ANA, { correo: "otro@correo.cl" });
    const cuerpo = await (await detalle.GET(new Request(url), conId(id))).text();
    expect(cuerpo).not.toMatch(/"trazo"|"ip"|"dispositivo"|otro@correo/);
  });

  it("el tope por IP corta antes de consultar", async () => {
    const { token } = await crear();
    h.tope.mockResolvedValue({ allowed: false });
    const consultas = h.mem!.consultas.length;
    expect((await firmarComo(token, ANA)).status).toBe(429);
    expect((await identificar.POST(json({ rut: ANA }), conToken(token))).status).toBe(429);
    expect(h.mem!.consultas.length).toBe(consultas);
  });
});

describe("documento adjunto", () => {
  it("guarda y devuelve el mismo PDF aunque ocupe varias partes; rechaza lo que no es PDF", async () => {
    const pdf = new Uint8Array(2_000_000).fill(7);
    pdf.set(new TextEncoder().encode("%PDF-1.7"));
    const { id, token } = await crear({ tipo: "reglamento", contenido: "" }, pdf);
    expect(leer(id).documento).toMatchObject({ partes: 3, sha256: sha256(Buffer.from(pdf)) });
    const vuelta = Buffer.from(await (await documento.GET(new Request(url), conToken(token))).arrayBuffer());
    expect(vuelta.equals(Buffer.from(pdf))).toBe(true);
    // Después de cerrar el QR ya no lo entrega, pero el panel y el correo sí.
    await firmarComo(token, ANA);
    await cerrar(id, "Beto de vacaciones");
    expect((await documento.GET(new Request(url), conToken(token))).status).toBe(410);
    expect(Buffer.from(await (await rutaDocumento.GET(new Request(url), conId(id))).arrayBuffer()).equals(Buffer.from(pdf))).toBe(true);
    await rutaCompletar.POST(json({}), conId(id));
    expect(h.correo.mock.calls[0][0].attachments.map((a: { filename: string }) => a.filename)).toEqual(["constancia-2026-12-30.pdf", "reglamento.pdf"]);
    expect(await verificarCon(id, codigoDe(id))).toMatchObject({ integro: true });
    h.mem!.docs.delete(`sesiones_firma/${id}/archivos/documento-1`);
    expect(await verificarCon(id, codigoDe(id))).toMatchObject({ integro: false });
    expect((await crear({}, new TextEncoder().encode("<html>"))).res.status).toBe(422);
    expect((await crear({ contenido: "" })).res.status).toBe(422);
  }, 30_000);
});

describe("después de sellar", () => {
  const entrega = async (stock: number) => {
    Object.assign(h.mem!.docs.get("proyectos/obra1/bodega/casco")!, { stockActual: stock });
    const { id, token } = await crear({ tipo: "entrega_epp", epp: [{ bodegaItemId: "casco", cantidadPorPersona: 2 }] });
    await firmarComo(token, ANA);
    await rutaNegativa.POST(json({ rut: BETO, motivo: "No quiso", testigo: "Luis" }), conId(id));
    await cerrar(id);
    return id;
  };
  const completar = async (id: string, reintentar = false) => (await rutaCompletar.POST(json({ reintentar }), conId(id))).json();
  const stock = () => h.mem!.docs.get("proyectos/obra1/bodega/casco")!.stockActual;

  it("descuenta de Bodega solo a quienes firmaron, una sola vez aunque se repita", async () => {
    // La memoria no aplica `FieldValue.increment`: se comprueba el movimiento, que sí trae el saldo.
    const id = await entrega(5);
    expect((await completar(id)).bodega).toEqual({ estado: "descontado" });
    const mov = `proyectos/obra1/movimientosBodega/epp-${id}-casco`;
    expect(h.mem!.docs.get(mov)).toMatchObject({ tipo: "SALIDA", cantidad: 2, stockAnterior: 5, stockResultante: 3 });
    const escrituras = h.mem!.escriturasEn("proyectos/obra1").length;
    Object.assign(h.mem!.docs.get(`sesiones_firma/${id}`)!.cierre as object, { bodega: { estado: "pendiente" } });
    await completar(id);
    expect(h.mem!.escriturasEn("proyectos/obra1").length).toBe(escrituras);
  }, 30_000);

  it("sin stock suficiente el registro sigue sellado y dice qué falta", async () => {
    const id = await entrega(1);
    const r = await completar(id);
    expect(r.bodega.estado).toBe("con_problemas");
    expect(r.bodega.detalle[0]).toMatch(/Casco: Stock insuficiente/);
    expect(leer(id).estado).toBe("cerrada");
    expect(stock()).toBe(1);
  }, 30_000);

  it("envía a cada persona solo su constancia, al correo de su ficha, y no repite", async () => {
    const { id, token } = await crear();
    await firmarComo(token, ANA, { correo: "intruso@correo.cl" });
    await firmarComo(token, BETO, { correo: "beto@correo.cl" });
    await firmarComo(token, CARLA, { nombre: "Carla Díaz", correo: "victima@correo.cl" });
    await cerrar(id);
    expect((await completar(id)).porEnviar).toBe(0);
    expect(h.correo.mock.calls.map((c) => c[0].to).sort()).toEqual(["ana@correo.cl", "beto@correo.cl"]);
    expect(h.mem!.docs.get(`sesiones_firma/${id}/firmas/160000007`)).toMatchObject({ copia: { estado: "sin_correo" } });
    await completar(id, true);
    expect(h.correo).toHaveBeenCalledTimes(2);
    // Enviar copias no rompe la huella.
    expect(await verificarCon(id, codigoDe(id))).toMatchObject({ integro: true });
  }, 30_000);

  it("un correo que falla se reintenta solo si se pide", async () => {
    h.correo.mockResolvedValue({ ok: false, error: "rechazado" });
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    await cerrar(id);
    await completar(id);
    await completar(id);
    expect(h.correo).toHaveBeenCalledTimes(1);
    h.correo.mockResolvedValue({ ok: true });
    expect(leer(id).porCompletar).toBe(true);
    vi.setSystemTime(new Date("2026-12-30T15:05:00Z"));
    await completar(id, true);
    expect(h.mem!.docs.get(`sesiones_firma/${id}/firmas/123456785`)).toMatchObject({ copia: { estado: "enviado" } });
    expect(leer(id).porCompletar).toBe(false);
  }, 30_000);

  it("el reintento recorre todas las fallidas, no solo la primera tanda, y termina", async () => {
    h.correo.mockResolvedValue({ ok: false, error: "x" });
    const { id, token } = await crear({ trabajadorIds: [], externos: RUTS.slice(0, 20).map((rut, i) => ({ rut, nombre: `Persona ${"ABCDEFGHIJKLMNOPQRST"[i]}`, empresa: "Sub" })) });
    for (const rut of RUTS.slice(0, 20)) await firmarComo(token, rut, { correo: `p${rut}@correo.cl` });
    await cerrar(id);
    while ((await completar(id)).porEnviar > 0);
    expect(h.correo).toHaveBeenCalledTimes(20);
    vi.setSystemTime(new Date("2026-12-30T15:05:00Z"));
    let r = await (await rutaCompletar.POST(json({ reintentar: true }), conId(id))).json();
    let vueltas = 1;
    while (r.porEnviar > 0 && vueltas++ < 10) r = await (await rutaCompletar.POST(json({ reintentar: true, desde: r.desde }), conId(id))).json();
    expect(h.correo).toHaveBeenCalledTimes(40);
  }, 60_000);
});

describe("abuso y carreras", () => {
  it("un QR filtrado admite hasta 100 personas fuera de la lista, y la cuadrilla sigue pudiendo firmar", async () => {
    const { id, token } = await crear();
    for (const rut of RUTS.slice(0, 100)) expect((await firmarComo(token, rut, { nombre: "Persona Externa" })).status).toBe(201);
    expect((await firmarComo(token, RUTS[100], { nombre: "Persona Externa" })).status).toBe(409);
    expect((await firma.POST(json({ rut: RUTS[100], nombre: "Persona Externa", negativa: true }), conToken(token))).status).toBe(409);
    expect((await firmarComo(token, ANA)).status).toBe(201);
    expect((await cerrar(id, "Beto con licencia")).status).toBe(200);
  }, 60_000);

  it("un cierre cortado se puede anular pasados dos minutos", async () => {
    const { id } = await crear();
    Object.assign(h.mem!.docs.get(`sesiones_firma/${id}`)!, { estado: "cerrando", intento: { id: "v", en: "2026-12-30T15:00:00.000Z" } });
    expect((await rutaAnular.POST(json({ motivo: "Se cortó" }), conId(id))).status).toBe(409);
    vi.setSystemTime(new Date("2026-12-30T15:02:01Z"));
    expect((await rutaAnular.POST(json({ motivo: "Se cortó" }), conId(id))).status).toBe(200);
  });

  it("un cierre viejo que falla tarde no reabre lo que otro ya selló", async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    // Mientras el primero lee las firmas, otro intento cierra y sella.
    const col = h.mem!.db.collection;
    const sello = { estado: "cerrada", cierre: { pdf: { archivo: "otro" } }, intento: { id: "otro", en: "x" } };
    vi.spyOn(h.mem!.db, "collection").mockImplementation((ruta: string) => {
      if (ruta === "organizaciones") {
        Object.assign(h.mem!.docs.get(`sesiones_firma/${id}`)!, sello);
        throw new Error("Firestore caído");
      }
      return col(ruta);
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await cerrar(id)).status).toBe(500);
    expect(leer(id)).toMatchObject(sello);
  });

  it("si la respuesta del guardado se pierde, el cierre cuenta como hecho y no se reabre", async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    await firmarComo(token, ANA);
    const original = h.mem!.db.runTransaction.bind(h.mem!.db);
    let n = 0;
    vi.spyOn(h.mem!.db, "runTransaction").mockImplementation(async (fn) => {
      const r = await original(fn);
      if (++n === 2) throw new Error("UNAVAILABLE");
      return r as never;
    });
    expect((await cerrar(id)).status).toBe(200);
    expect(leer(id).estado).toBe("cerrada");
  }, 30_000);

  it("si alguien firmó con mi RUT puedo dejar escrito que no fui yo, y sale en la verificación", async () => {
    const { id, token } = await crear({ trabajadorIds: ["ana"] });
    expect((await firma.POST(json({ rut: ANA, desconoce: true }), conToken(token))).status).toBe(409);
    await firmarComo(token, ANA);
    expect(await (await identificar.POST(json({ rut: ANA }), conToken(token))).json()).toMatchObject({ firmoEn: "2026-12-30T15:00:00.000Z" });
    expect((await firma.POST(json({ rut: ANA, desconoce: true }), conToken(token))).status).toBe(201);
    expect((await firma.POST(json({ rut: ANA, desconoce: true }), conToken(token))).status).toBe(409);
    await cerrar(id);
    expect(leer(id).cierre).toMatchObject({ totalFirmas: 1, totalNegativas: 0, totalDesconocidas: 1 });
    expect(await verificarCon(id, codigoDe(id))).toMatchObject({ integro: true, registro: { desconocidas: 1 } });
  }, 30_000);

  it("un nombre con enlace, HTML o emoji no entra", async () => {
    const { token } = await crear();
    for (const nombre of ["GANASTE entra a http://x.cl", "<b>Ana</b>", "Ana 123", "👷", "  "])
      expect((await firmarComo(token, CARLA, { nombre })).status, nombre).toBe(422);
    expect((await firmarComo(token, CARLA, { nombre: "María-José O’Higgins Ñ.", empresa: "www.malo.cl" })).status).toBe(422);
    expect((await firmarComo(token, CARLA, { nombre: "María-José O’Higgins Ñ." })).status).toBe(201);
  });
});
