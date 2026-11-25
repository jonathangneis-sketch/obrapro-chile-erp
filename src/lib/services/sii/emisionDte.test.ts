/**
 * Tests del orquestador de emisión: idempotencia, estados y persistencia, con un
 * proveedor SIMULADO y un store en memoria (sin red, sin Firestore, sin credenciales).
 */
import { describe, expect, it } from "vitest";
import {
  COL_FACTURAS,
  COL_NOTAS,
  LEASE_EMISION_MS,
  emitirFactura,
  emitirNota,
  obtenerPdfDTE,
  refrescarEstadoDTE,
  type ArchivosDTE,
  type DepsEmision,
  type EmisionStore,
  type SolicitudFactura,
} from "./emisionDte";
import { ProveedorSimulado } from "./proveedores/simulado";
import {
  DteConflictoError,
  DtePersistenciaError,
  DteSolicitudInvalidaError,
  ProveedorDTEError,
} from "./proveedores/errores";
import { PERFIL_ORG, RECEPTOR_ENTRADA } from "./proveedores/fixtures.test-util";
import type { DocumentoDTE, ProveedorDTE } from "./proveedores/tipos";

type Doc = Record<string, unknown>;
const ORG = "org_A";

function crearStore(opts: { fallarActualizarTrasEmitir?: boolean } = {}) {
  const docs = new Map<string, Doc>();
  const archivos = new Map<string, ArchivosDTE>();
  const k = (c: string, id: string) => `${c}/${id}`;
  let bloqueoActualizar = false;
  const store: EmisionStore = {
    async leer(c, id) {
      const d = docs.get(k(c, id));
      return d ? { ...d } : null;
    },
    async transaccion(c, id, fn) {
      const actual = docs.get(k(c, id)) ?? null;
      const { escribir, resultado } = fn(actual ? { ...actual } : null);
      if (escribir?.modo === "crear") {
        if (actual) throw new Error("already exists");
        docs.set(k(c, id), { ...escribir.datos });
      } else if (escribir?.modo === "merge") {
        docs.set(k(c, id), { ...(actual ?? {}), ...escribir.datos });
      }
      return resultado;
    },
    async actualizar(c, id, parche) {
      if (bloqueoActualizar && "folioDTE" in parche) throw new Error("firestore caído");
      docs.set(k(c, id), { ...(docs.get(k(c, id)) ?? {}), ...parche });
    },
    async eliminar(c, id) {
      docs.delete(k(c, id));
    },
    async guardarArchivos(c, id, a) {
      archivos.set(k(c, id), { ...(archivos.get(k(c, id)) ?? {}), ...a });
    },
    async leerArchivos(c, id) {
      return archivos.get(k(c, id)) ?? null;
    },
    async leerPerfil(org) {
      return org === ORG ? { ...PERFIL_ORG } : null;
    },
  };
  return {
    store,
    docs,
    archivos,
    bloquearActualizacionDeFolio: (v: boolean) => {
      bloqueoActualizar = v;
    },
    opts,
  };
}

function entorno(proveedor?: ProveedorDTE, folios = [1001, 1002, 1003]) {
  const s = crearStore();
  const prov = proveedor ?? new ProveedorSimulado({ folios, pdfBase64: "JVBERi0xLjQK" });
  let ahora = Date.parse("2026-10-01T15:00:00Z");
  const auditorias: unknown[] = [];
  const deps: DepsEmision = {
    store: s.store,
    proveedor: prov,
    ahora: () => new Date(ahora),
    hoy: () => "2026-10-01",
    auditar: async (e) => void auditorias.push(e),
  };
  return { ...s, prov: prov as ProveedorSimulado, deps, auditorias, avanzar: (ms: number) => (ahora += ms) };
}

const facturaNueva = (clave = "clave-form-0001", extra: Partial<SolicitudFactura & { datos: unknown }> = {}): SolicitudFactura =>
  ({
    documento: "factura",
    organizationId: ORG,
    uid: "uid1",
    claveIdempotencia: clave,
    datos: {
      entidad: "HOSTY SPA",
      monto: 119_000,
      afecta: true,
      fechaVencimiento: "2026-10-31",
      receptor: { ...RECEPTOR_ENTRADA },
    },
    ...extra,
  }) as SolicitudFactura;

describe("emitirFactura — flujo feliz", () => {
  it("crea la factura, emite y persiste folio, estado, trackId y url del PDF", async () => {
    const e = entorno();
    const r = await emitirFactura(facturaNueva(), e.deps);

    expect(r).toMatchObject({ documento: "factura", folio: 1001, tipo: 33, estado: "pendiente", yaEmitido: false, total: 119_000, ajusteRedondeo: 0 });
    expect(r.trackId).toBe("track-1001");
    expect(r.urlPdf).toContain("/api/integraciones/sii-dte/pdf?documento=factura&id=");

    const doc = e.docs.get(`${COL_FACTURAS}/${r.id}`)!;
    expect(doc).toMatchObject({
      organizationId: ORG,
      numeroFactura: "1001",
      folioDTE: 1001,
      estadoDTE: "pendiente",
      trackIdDTE: "track-1001",
      tipoDTE: 33,
      proveedorDTE: "simulado",
      ambienteDTE: "sandbox",
      tipo: "Emitida (Venta)",
      monto: 119_000,
      estado: "Pendiente",
      fechaEmision: "2026-10-01",
    });
    expect(doc.urlPdfDTE).toBe(r.urlPdf);
    expect(doc.receptorDTE).toMatchObject({ rut: "76430498-5" });
    expect(e.archivos.get(`${COL_FACTURAS}/${r.id}`)?.pdfBase64).toBe("JVBERi0xLjQK");
    expect(e.auditorias).toHaveLength(1);
  });

  it("el emisor sale del perfil de la organización (no del cliente)", async () => {
    const e = entorno();
    await emitirFactura(facturaNueva(), e.deps);
    const enviado = e.prov.llamadasEmitir[0] as DocumentoDTE;
    expect(enviado.emisor.rut).toBe("76795561-8");
    expect(enviado.emisor.razonSocial).toBe("CONSTRUCTORA DEMO SPA");
    expect(enviado.fecha).toBe("2026-10-01"); // hoy, no la que tecleó el usuario
  });

  it("perfil incompleto → 400 sin crear nada ni llamar al proveedor", async () => {
    const e = entorno();
    e.store.leerPerfil = async () => ({ rut: "76.795.561-8" });
    await expect(emitirFactura(facturaNueva(), e.deps)).rejects.toBeInstanceOf(DteSolicitudInvalidaError);
    expect(e.docs.size).toBe(0);
    expect(e.prov.llamadasEmitir).toHaveLength(0);
  });

  it("RUT de receptor inválido → 400 sin crear nada", async () => {
    const e = entorno();
    const s = facturaNueva();
    (s.datos as { receptor: { rut: string } }).receptor.rut = "76.430.498-0";
    await expect(emitirFactura(s, e.deps)).rejects.toThrow(/RUT del cliente/);
    expect(e.docs.size).toBe(0);
  });

  it("monto con redondeo imposible: el total del DTE manda y se informa el ajuste", async () => {
    const e = entorno();
    const s = facturaNueva();
    (s.datos as { monto: number }).monto = 3;
    const r = await emitirFactura(s, e.deps);
    expect(Math.abs(r.ajusteRedondeo)).toBe(1);
    expect(e.docs.get(`${COL_FACTURAS}/${r.id}`)?.monto).toBe(r.total);
  });
});

describe("emitirFactura — fallas secundarias tras emitir", () => {
  it("si la auditoría falla, la emisión sigue y se avisa (no se traga en silencio)", async () => {
    const e = entorno();
    const avisos: { origen: string; titulo: string; gravedad?: string }[] = [];
    e.deps.auditar = async () => {
      throw new Error("auditoría caída");
    };
    e.deps.avisarFalla = async (f) => void avisos.push(f);
    const r = await emitirFactura(facturaNueva(), e.deps);
    expect(r.folio).toBe(1001);
    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ origen: "dte", gravedad: "aviso" });
    expect(avisos[0].titulo).toMatch(/auditoría/);
  });

  it("si no se pueden guardar el PDF/XML, la emisión sigue y se avisa", async () => {
    const e = entorno();
    const avisos: { titulo: string }[] = [];
    e.deps.store.guardarArchivos = async () => {
      throw new Error("sin espacio");
    };
    e.deps.avisarFalla = async (f) => void avisos.push(f);
    const r = await emitirFactura(facturaNueva(), e.deps);
    expect(r.folio).toBe(1001);
    expect(avisos).toHaveLength(1);
    expect(avisos[0].titulo).toMatch(/PDF/);
  });

  it("sin avisarFalla inyectado (tests, entornos sin correo) no se rompe nada", async () => {
    const e = entorno();
    e.deps.auditar = async () => {
      throw new Error("auditoría caída");
    };
    await expect(emitirFactura(facturaNueva(), e.deps)).resolves.toMatchObject({ folio: 1001 });
  });
});

describe("emitirFactura — idempotencia (no emitir dos veces)", () => {
  it("repetir la misma solicitud devuelve lo ya emitido SIN llamar de nuevo al proveedor", async () => {
    const e = entorno();
    const a = await emitirFactura(facturaNueva(), e.deps);
    const b = await emitirFactura(facturaNueva(), e.deps);
    expect(b).toMatchObject({ id: a.id, folio: a.folio, yaEmitido: true });
    expect(e.prov.llamadasEmitir).toHaveLength(1);
    expect(e.docs.size).toBe(1);
  });

  it("claves distintas → documentos distintos", async () => {
    const e = entorno();
    const a = await emitirFactura(facturaNueva("clave-form-0001"), e.deps);
    const b = await emitirFactura(facturaNueva("clave-form-0002"), e.deps);
    expect(a.id).not.toBe(b.id);
    expect(b.folio).toBe(1002);
  });

  it("doble clic simultáneo: solo una llega al proveedor, la otra recibe conflicto 'en curso'", async () => {
    let liberar!: () => void;
    const compuerta = new Promise<void>((r) => (liberar = r));
    const sim = new ProveedorSimulado({ folios: [2001, 2002] });
    const lento: ProveedorDTE = {
      id: "simulado",
      ambiente: "sandbox",
      emitir: async (d) => {
        await compuerta;
        return sim.emitir(d);
      },
      consultarEstado: () => sim.consultarEstado(),
      obtenerPDF: () => sim.obtenerPDF(),
      probarConexion: () => sim.probarConexion(),
    };
    const e = entorno(lento);
    const p1 = emitirFactura(facturaNueva(), e.deps);
    const p2 = emitirFactura(facturaNueva(), e.deps).catch((x) => x);
    const r2 = await p2;
    expect(r2).toBeInstanceOf(DteConflictoError);
    liberar();
    const r1 = await p1;
    expect(r1.folio).toBe(2001);
    expect(sim.llamadasEmitir).toHaveLength(1);
  });

  it("un documento registrado manualmente (sin estadoDTE) no se puede emitir por encima", async () => {
    const e = entorno();
    e.docs.set(`${COL_FACTURAS}/manual1`, { organizationId: ORG, numeroFactura: "55", estado: "Pendiente", monto: 1000 });
    await expect(
      emitirFactura({ documento: "factura", organizationId: ORG, uid: "u", facturaId: "manual1" }, e.deps),
    ).rejects.toBeInstanceOf(DteConflictoError);
    expect(e.prov.llamadasEmitir).toHaveLength(0);
  });

  it("un borrador de EDP creado por ObraPro (origen edp, sin estadoDTE) sí se puede emitir", async () => {
    const e = entorno();
    e.docs.set(`${COL_FACTURAS}/dte_edp_proy1_edp1`, {
      organizationId: ORG,
      projectId: "proy1",
      edpId: "edp1",
      numeroFactura: "EDP-1",
      entidad: "HOSTY SPA",
      tipo: "Emitida",
      monto: 11_900_000,
      fechaEmision: "2026-10-01",
      fechaVencimiento: "2026-10-31",
      estado: "Pendiente",
      tipoDTE: 33,
      origen: "edp",
      receptorDTE: { ...RECEPTOR_ENTRADA, razonSocial: "HOSTY SPA" },
    });

    const r = await emitirFactura(
      { documento: "factura", organizationId: ORG, uid: "u", facturaId: "dte_edp_proy1_edp1" },
      e.deps,
    );

    expect(r).toMatchObject({ folio: 1001, tipo: 33, estado: "pendiente", yaEmitido: false });
    expect(e.prov.llamadasEmitir).toHaveLength(1);
    expect(e.docs.get(`${COL_FACTURAS}/dte_edp_proy1_edp1`)).toMatchObject({
      estadoDTE: "pendiente",
      folioDTE: 1001,
      numeroFactura: "1001",
      origen: "edp",
    });
  });

  it("no se puede tocar una factura de otra organización (no se revela que existe)", async () => {
    const e = entorno();
    e.docs.set(`${COL_FACTURAS}/ajena`, { organizationId: "org_B", estadoDTE: "emitiendo", folioDTE: 1 });
    await expect(
      emitirFactura({ documento: "factura", organizationId: ORG, uid: "u", facturaId: "ajena" }, e.deps),
    ).rejects.toThrow(/No se encontró/);
  });

  it("una factura RECHAZADA por el SII no se re-emite automáticamente", async () => {
    const e = entorno();
    const a = await emitirFactura(facturaNueva(), e.deps);
    e.docs.set(`${COL_FACTURAS}/${a.id}`, { ...e.docs.get(`${COL_FACTURAS}/${a.id}`)!, estadoDTE: "rechazado" });
    const b = await emitirFactura(facturaNueva(), e.deps);
    expect(b.yaEmitido).toBe(true);
    expect(b.estado).toBe("rechazado");
    expect(e.prov.llamadasEmitir).toHaveLength(1);
  });
});

describe("emitirFactura — fallas del proveedor", () => {
  it("timeout (resultado incierto): queda 'emitiendo', NO se borra, y el reintento usa la MISMA clave y no duplica folio", async () => {
    const e = entorno();
    e.prov.perderRespuestaProximaEmision = true; // el proveedor emite pero la respuesta se pierde
    const err = await emitirFactura(facturaNueva(), e.deps).catch((x) => x);
    expect(err).toBeInstanceOf(ProveedorDTEError);
    expect(err.resultadoIncierto).toBe(true);

    const [id] = [...e.docs.keys()].map((x) => x.split("/")[1]);
    const enEspera = e.docs.get(`${COL_FACTURAS}/${id}`)!;
    expect(enEspera.estadoDTE).toBe("emitiendo");
    expect(enEspera.dteError).toMatch(/no respondió/);
    expect(enEspera.folioDTE).toBeUndefined();

    // Reintento inmediato (el reclamo se liberó) con la MISMA clave.
    const r = await emitirFactura({ documento: "factura", organizationId: ORG, uid: "uid1", facturaId: id }, e.deps);
    expect(r.folio).toBe(1001);
    expect(e.prov.llamadasEmitir).toHaveLength(2);
    expect(e.prov.llamadasEmitir[0].claveIdempotencia).toBe(e.prov.llamadasEmitir[1].claveIdempotencia);
    expect(e.prov.emitidos.size).toBe(1); // el proveedor emitió UNA sola vez
    expect(e.docs.get(`${COL_FACTURAS}/${id}`)).toMatchObject({ estadoDTE: "pendiente", numeroFactura: "1001" });
  });

  it("rechazo definitivo (422): la factura nueva se elimina, no queda fantasma", async () => {
    const e = entorno();
    e.prov.falloProximaEmision = new ProveedorDTEError("VALIDACION", "El proveedor rechazó el documento", { status: 422 });
    await expect(emitirFactura(facturaNueva(), e.deps)).rejects.toMatchObject({ codigo: "VALIDACION" });
    expect(e.docs.size).toBe(0);
  });

  it("401 (API key mala): se informa y no queda nada creado", async () => {
    const e = entorno();
    e.prov.falloProximaEmision = new ProveedorDTEError("AUTENTICACION", "El proveedor rechazó la API key", { status: 401 });
    await expect(emitirFactura(facturaNueva(), e.deps)).rejects.toMatchObject({ codigo: "AUTENTICACION" });
    expect(e.docs.size).toBe(0);
  });

  it("error inesperado se trata como incierto (no se borra nada)", async () => {
    const e = entorno({
      id: "simulado",
      ambiente: "sandbox",
      emitir: async () => {
        throw new Error("bug raro");
      },
      consultarEstado: async () => ({ estado: "pendiente" }),
      obtenerPDF: async () => ({ base64: "" }),
      probarConexion: async () => ({ ok: true, mensaje: "" }),
    });
    await expect(emitirFactura(facturaNueva(), e.deps)).rejects.toThrow("bug raro");
    expect([...e.docs.values()][0].estadoDTE).toBe("emitiendo");
  });

  it("emitió pero falló el guardado local → DtePersistenciaError con el folio (nunca silencioso)", async () => {
    const e = entorno();
    // La creación/reclamo funciona; falla solo la actualización con el folio.
    e.bloquearActualizacionDeFolio(true);
    const err = await emitirFactura(facturaNueva(), e.deps).catch((x) => x);
    expect(err).toBeInstanceOf(DtePersistenciaError);
    expect(err.folio).toBe(1001);
    expect(err.message).toContain("1001");
    expect(err.message).toMatch(/No lo emitas otra vez/);
  });

  it("un reclamo vencido (solicitud anterior murió) se retoma con la misma clave; uno vigente bloquea", async () => {
    const e = entorno();
    e.prov.perderRespuestaProximaEmision = true;
    await emitirFactura(facturaNueva(), e.deps).catch(() => undefined);
    const id = [...e.docs.keys()][0].split("/")[1];
    // Simula una solicitud viva que reclamó hace poco:
    e.docs.set(`${COL_FACTURAS}/${id}`, { ...e.docs.get(`${COL_FACTURAS}/${id}`)!, dteReclamadoEn: Date.parse("2026-10-01T15:00:00Z") });
    await expect(emitirFactura(facturaNueva(), e.deps)).rejects.toBeInstanceOf(DteConflictoError);
    e.avanzar(LEASE_EMISION_MS + 1);
    const r = await emitirFactura(facturaNueva(), e.deps);
    expect(r.folio).toBe(1001);
    expect(e.prov.emitidos.size).toBe(1);
  });
});

describe("emitirNota", () => {
  async function conFacturaEmitida() {
    const e = entorno(undefined, [3001, 3002, 3003]);
    const f = await emitirFactura(facturaNueva(), e.deps);
    return { e, f };
  }
  const notaBase = (facturaId: string, extra: Doc = {}): Doc => ({
    organizationId: ORG,
    ambito: "ventas",
    tipo: "nota_credito",
    motivo: "anulacion_total",
    folio: "PEND-X",
    fechaEmision: "2026-10-01",
    facturaReferenciaId: facturaId,
    facturaReferenciaFolio: "3001",
    facturaReferenciaFecha: "2026-10-01",
    montoNeto: 100_000,
    montoIva: 19_000,
    montoTotal: 119_000,
    glosa: "Anula factura 3001",
    estado: "emitida",
    ...extra,
  });

  it("NC con referencia al folio de la factura emitida: persiste folio, estado y trackId", async () => {
    const { e, f } = await conFacturaEmitida();
    e.docs.set(`${COL_NOTAS}/n1`, notaBase(f.id));
    const r = await emitirNota({ documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" }, e.deps);

    expect(r).toMatchObject({ documento: "nota", tipo: 61, folio: 3002, estado: "pendiente" });
    const enviado = e.prov.llamadasEmitir[1];
    expect(enviado.tipo).toBe(61);
    expect(enviado.referencia).toMatchObject({ tipoDocumento: 33, folio: 3001, codigo: 1, fecha: "2026-10-01" });
    expect(enviado.receptor.rut).toBe("76430498-5"); // receptor del snapshot de la factura
    expect(e.docs.get(`${COL_NOTAS}/n1`)).toMatchObject({
      folio: 3002,
      folioDTE: 3002,
      estadoDTE: "pendiente",
      trackIdDTE: "track-3002",
      tipoDTE: 61,
    });
  });

  it("idempotente: emitir dos veces la misma nota no duplica", async () => {
    const { e, f } = await conFacturaEmitida();
    e.docs.set(`${COL_NOTAS}/n1`, notaBase(f.id));
    const sol = { documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" } as const;
    const a = await emitirNota(sol, e.deps);
    const b = await emitirNota(sol, e.deps);
    expect(b).toMatchObject({ folio: a.folio, yaEmitido: true });
    expect(e.prov.llamadasEmitir).toHaveLength(2); // 1 factura + 1 nota
  });

  it("nota de COMPRA no se emite (la emite el proveedor)", async () => {
    const { e, f } = await conFacturaEmitida();
    e.docs.set(`${COL_NOTAS}/n1`, notaBase(f.id, { ambito: "compras" }));
    await expect(emitirNota({ documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" }, e.deps)).rejects.toThrow(/VENTA/);
  });

  it("nota anulada no se emite", async () => {
    const { e, f } = await conFacturaEmitida();
    e.docs.set(`${COL_NOTAS}/n1`, notaBase(f.id, { estado: "anulada" }));
    await expect(emitirNota({ documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" }, e.deps)).rejects.toThrow(/anulada/);
  });

  it("factura de origen sin DTE desde ObraPro → no se puede referenciar", async () => {
    const e = entorno();
    e.docs.set(`${COL_FACTURAS}/manual`, { organizationId: ORG, numeroFactura: "10", estado: "Pendiente", monto: 1190 });
    e.docs.set(`${COL_NOTAS}/n1`, notaBase("manual"));
    await expect(emitirNota({ documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" }, e.deps)).rejects.toThrow(
      /no fue emitida electrónicamente desde ObraPro/,
    );
    expect(e.prov.llamadasEmitir).toHaveLength(0);
  });

  it("rechazo definitivo del proveedor: la nota queda 'error' (la UI la anula) y sin folio", async () => {
    const { e, f } = await conFacturaEmitida();
    e.docs.set(`${COL_NOTAS}/n1`, notaBase(f.id));
    e.prov.falloProximaEmision = new ProveedorDTEError("VALIDACION", "rechazada", { status: 422 });
    await expect(emitirNota({ documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" }, e.deps)).rejects.toBeTruthy();
    expect(e.docs.get(`${COL_NOTAS}/n1`)).toMatchObject({ estadoDTE: "error", folio: "PEND-X" });
    expect(e.docs.get(`${COL_NOTAS}/n1`)?.folioDTE).toBeUndefined();
  });

  it("notas de otra organización no se pueden emitir", async () => {
    const { e, f } = await conFacturaEmitida();
    e.docs.set(`${COL_NOTAS}/n1`, notaBase(f.id, { organizationId: "org_B" }));
    await expect(emitirNota({ documento: "nota", organizationId: ORG, uid: "u", notaId: "n1" }, e.deps)).rejects.toThrow(/No se encontró/);
  });
});

describe("estado y PDF", () => {
  it("refrescarEstadoDTE: pendiente → aceptado se persiste; los finales no se vuelven a consultar", async () => {
    const e = entorno(new ProveedorSimulado({ folios: [1], estadoConsulta: { estado: "aceptado", estadoProveedor: "Aceptado" } }));
    const r = await emitirFactura(facturaNueva(), e.deps);
    const a = await refrescarEstadoDTE({ organizationId: ORG, documento: "factura", id: r.id }, e.deps);
    expect(a).toMatchObject({ estado: "aceptado", actualizado: true });
    expect(e.docs.get(`${COL_FACTURAS}/${r.id}`)).toMatchObject({ estadoDTE: "aceptado", dteEstadoProveedor: "Aceptado" });
    const b = await refrescarEstadoDTE({ organizationId: ORG, documento: "factura", id: r.id }, e.deps);
    expect(b.actualizado).toBe(false);
  });

  it("refrescar estado de un documento ajeno o sin DTE falla", async () => {
    const e = entorno();
    e.docs.set(`${COL_FACTURAS}/x`, { organizationId: "org_B", folioDTE: 1, estadoDTE: "pendiente" });
    await expect(refrescarEstadoDTE({ organizationId: ORG, documento: "factura", id: "x" }, e.deps)).rejects.toBeInstanceOf(
      DteSolicitudInvalidaError,
    );
  });

  it("obtenerPdfDTE sirve el PDF guardado al emitir y, si no hay, lo pide al proveedor", async () => {
    const e = entorno();
    const r = await emitirFactura(facturaNueva(), e.deps);
    expect((await obtenerPdfDTE({ organizationId: ORG, documento: "factura", id: r.id }, e.deps)).base64).toBe("JVBERi0xLjQK");
    e.archivos.clear();
    expect((await obtenerPdfDTE({ organizationId: ORG, documento: "factura", id: r.id }, e.deps)).base64).toBe("JVBERi0xLjQK");
    expect(e.archivos.get(`${COL_FACTURAS}/${r.id}`)?.pdfBase64).toBeDefined();
  });
});
