/**
 * PROCESADOR DE DTE — lo que se fija acá es que RECHACE, no que emita.
 *
 * El defecto que motivó estos tests no era un cálculo equivocado: era que el
 * procesador devolvía `{ ok: true }` y escribía "✅ FACTURA PROCESADA Y FIRMADA
 * CORRECTAMENTE" sin haber firmado ni enviado nada. Por eso lo que se prueba
 * es el camino de rechazo: cada precondición que falta tiene que producir un
 * `ok: false` con una razón concreta, y ninguna debe terminar en éxito.
 *
 * Firestore, Secret Manager y el SII se sustituyen por dobles en memoria: acá
 * no se prueba la integración con el SII (eso solo se valida en su ambiente de
 * certificación), se prueba que el módulo no mienta cuando no puede emitir.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Dobles ───────────────────────────────────────────────────────────────────

const h = vi.hoisted(() => {
  const facturas = new Map<string, Record<string, unknown>>();
  let secretos: Record<string, string> = {};

  const docRef = (ruta: string) => ({
    get: async () => ({
      exists: facturas.has(ruta),
      data: () => facturas.get(ruta),
    }),
    set: async (campos: Record<string, unknown>, opts?: { merge?: boolean }) => {
      const previo = opts?.merge ? (facturas.get(ruta) ?? {}) : {};
      facturas.set(ruta, { ...previo, ...campos });
    },
  });

  return {
    facturas,
    get secretos() { return secretos; },
    set secretos(v: Record<string, string>) { secretos = v; },
    docRef,
    firmar: vi.fn(async () => "<DTE firmado/>"),
    enviarSii: vi.fn(async () => ({
      ok: true,
      result: { receptionResponse: { trackId: "TRK-REAL-1" } },
    })),
  };
});

vi.mock("@google-cloud/firestore", () => ({
  Firestore: class {
    collection(c: string) {
      const nivel = (prefijo: string) => ({
        doc: (id: string) => ({
          collection: (sub: string) => nivel(`${prefijo}/${id}/${sub}`),
          ...h.docRef(`${prefijo}/${id}`),
        }),
      });
      return nivel(c);
    }
  },
}));

vi.mock("@google-cloud/secret-manager", () => ({
  SecretManagerServiceClient: class {
    async accessSecretVersion({ name }: { name: string }) {
      const clave = Object.keys(h.secretos).find((k) => name.includes(k));
      if (!clave) throw new Error("secret not found");
      return [{ payload: { data: Buffer.from(h.secretos[clave]) } }];
    }
  },
}));

vi.mock("../signInvoice", () => ({ signInvoiceXml: (...a: unknown[]) => h.firmar(...(a as [])) }));
vi.mock("../callSii", () => ({ callSiiApi: (...a: unknown[]) => h.enviarSii(...(a as [])) }));

import { processInvoiceTask } from "../invoiceProcessor";

// ── Datos base ───────────────────────────────────────────────────────────────

const RUTA = "tenants/org-1/invoices/inv-1";

const DTE_COMPLETO = {
  tipo_dte: 33,
  folio: 101,
  emisor_rut: "76.543.210-K",
  emisor_razon: "Constructora Alfa SpA",
  receptor_rut: "77.111.222-3",
  monto_neto: 1000000,
  iva: 190000,
  monto_total: 1190000,
};

const CERTIFICADOS = { "sii_p12_base64": "YmFzZTY0", "sii_p12_password": "clave" };

const tarea = { tenantId: "org-1", invoiceId: "inv-1" };

beforeEach(() => {
  h.facturas.clear();
  h.facturas.set(RUTA, { status: "PENDIENTE", ...DTE_COMPLETO });
  h.secretos = { ...CERTIFICADOS };
  h.firmar.mockClear();
  h.enviarSii.mockClear();
  process.env.SII_HOMOLOG_ENDPOINT = "https://palena.sii.cl/DTEWS/RecepcionDTE";
  delete process.env.SII_PROD_ENDPOINT;
});

// ── Rechazos ─────────────────────────────────────────────────────────────────

describe("rechaza cuando no puede emitir", () => {
  it("factura inexistente", async () => {
    h.facturas.clear();
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("invoice_not_found");
  });

  it("faltan campos obligatorios del DTE", async () => {
    // El payload que arma /api/v1/finance/invoices hoy no trae folio ni emisor.
    h.facturas.set(RUTA, { status: "PENDIENTE", tipo_dte: 33, receptor_rut: "77.111.222-3" });
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("missing_dte_fields");
    expect(r.detalle).toMatch(/folio/);
    expect(h.firmar).not.toHaveBeenCalled();
  });

  it("no hay endpoint del SII configurado", async () => {
    delete process.env.SII_HOMOLOG_ENDPOINT;
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("sii_not_configured");
  });

  it("un endpoint de ejemplo no cuenta como configuración", async () => {
    // Apuntar a un placeholder devolvería errores de red que se confundirían
    // con caídas reales del SII.
    process.env.SII_HOMOLOG_ENDPOINT = "https://sii.example/homolog";
    const r = await processInvoiceTask(tarea);
    expect(r.reason).toBe("sii_not_configured");
  });

  it("el tenant no tiene certificado digital", async () => {
    h.secretos = {};
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("missing_certificate");
    expect(h.firmar).not.toHaveBeenCalled();
  });

  it("la firma falla — antes esto se sustituía por un XML falso", async () => {
    h.firmar.mockRejectedValueOnce(new Error("P12 inválido"));
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("signing_failed");
    expect(h.enviarSii).not.toHaveBeenCalled();
  });

  it("el SII rechaza el documento", async () => {
    h.enviarSii.mockResolvedValueOnce({ ok: false, result: { error: "RUT no autorizado" } } as never);
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("sii_rejected");
  });

  it("cada rechazo queda registrado en la factura, no solo en la respuesta", async () => {
    h.secretos = {};
    await processInvoiceTask(tarea);
    const guardada = h.facturas.get(RUTA)!;
    expect(guardada.status).toBe("ERROR");
    expect(guardada.errorRazon).toBe("missing_certificate");
    expect(String(guardada.errorDetalle)).toContain("certificado");
  });
});

// ── Emisión correcta ─────────────────────────────────────────────────────────

describe("emite solo cuando todo está en orden", () => {
  it("firma, envía y guarda el trackId real que devolvió el SII", async () => {
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(true);
    expect(r.trackId).toBe("TRK-REAL-1");
    expect(h.firmar).toHaveBeenCalledOnce();
    expect(h.enviarSii).toHaveBeenCalledOnce();

    const guardada = h.facturas.get(RUTA)!;
    expect(guardada.status).toBe("ENVIADA");
    expect(guardada.siiTrackId).toBe("TRK-REAL-1");
    expect(guardada.sentAt).toBeDefined();
  });

  it("el XML que se envía es el que devolvió el firmador", async () => {
    await processInvoiceTask(tarea);
    expect(h.enviarSii).toHaveBeenCalledWith("<DTE firmado/>", expect.objectContaining({
      siiEndpoint: "https://palena.sii.cl/DTEWS/RecepcionDTE",
    }));
  });
});

// ── Idempotencia ─────────────────────────────────────────────────────────────

describe("idempotencia frente a los reintentos de Cloud Tasks", () => {
  it("no reprocesa una factura ya enviada", async () => {
    h.facturas.set(RUTA, { status: "ENVIADA", ...DTE_COMPLETO });
    const r = await processInvoiceTask(tarea);
    expect(r.ok).toBe(true);
    expect(r.reason).toBe("already_processed");
    // Lo importante: no se vuelve a enviar al SII, que generaría un duplicado
    // tributario.
    expect(h.enviarSii).not.toHaveBeenCalled();
  });

  it("no reprocesa una que está en curso", async () => {
    h.facturas.set(RUTA, { status: "EN_PROCESO", ...DTE_COMPLETO });
    const r = await processInvoiceTask(tarea);
    expect(r.reason).toBe("already_processed");
    expect(h.firmar).not.toHaveBeenCalled();
  });

  it("un error transitorio del SII se relanza para que Cloud Tasks reintente", async () => {
    const transitorio = Object.assign(new Error("SII caído"), { transient: true });
    h.enviarSii.mockRejectedValueOnce(transitorio);
    await expect(processInvoiceTask(tarea)).rejects.toThrow("SII caído");
    // Queda EN_PROCESO para que el reintento la retome, no en ERROR.
    expect(h.facturas.get(RUTA)!.status).toBe("EN_PROCESO");
  });
});
