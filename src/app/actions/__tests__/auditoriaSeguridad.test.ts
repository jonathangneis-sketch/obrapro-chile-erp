import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  updateUser: vi.fn(async () => undefined),
  verificarRevocado: vi.fn(),
  assertAccesoProyecto: vi.fn(),
  docGet: vi.fn(),
  docSet: vi.fn(async () => undefined),
  docUpdate: vi.fn<(data: Record<string, unknown>) => Promise<void>>(async () => undefined),
  colAdd: vi.fn(async () => ({ id: "nuevo-1" })),
  colGet: vi.fn(async () => ({ empty: true, docs: [] })),
  runTransaction: vi.fn(async () => undefined),
  batchCommit: vi.fn(async () => undefined),
  syncMercadoPublico: vi.fn(async () => ({
    nuevas: 1,
    actualizadas: 0,
    sinCambios: 0,
    errores: [],
    deadLetters: [],
  })),
  ingestarTanda: vi.fn(async () => ({
    ok: true,
    nuevos: 0,
    estado: {
      cursorDias: 30,
      diasObjetivo: 365,
      revisadas: 0,
      guardadas: 0,
      descartes: {},
      fallosDeRed: 0,
      completo: false,
    },
  })),
  registrarCambioPrecio: vi.fn(async () => "hist-1"),
  obtenerHistorialPrecios: vi.fn(async () => []),
  crearAdicional: vi.fn(async () => "ad-1"),
  cambiarEstadoAdicional: vi.fn(async () => undefined),
}));

vi.mock("@/lib/firebaseAdmin", () => {
  const crearColeccion = (): Record<string, unknown> => ({
    add: mocks.colAdd,
    get: mocks.colGet,
    where() {
      return this;
    },
    limit() {
      return this;
    },
    doc: () => ({
      id: "doc-1",
      get: mocks.docGet,
      set: mocks.docSet,
      update: mocks.docUpdate,
      collection: crearColeccion,
    }),
  });

  return {
    adminAuth: () => ({
      verifyIdToken: mocks.verifyIdToken,
      updateUser: mocks.updateUser,
    }),
    adminDb: () => ({
      collection: crearColeccion,
      runTransaction: mocks.runTransaction,
      batch: () => ({ set: vi.fn(), commit: mocks.batchCommit }),
    }),
  };
});

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "TS" },
}));

vi.mock("@/lib/auth/verificacionRevocada", () => ({
  verificarTokenConRevocacion: mocks.verificarRevocado,
}));

vi.mock("@/lib/auth/assertAccesoProyecto", () => ({
  assertAccesoProyecto: mocks.assertAccesoProyecto,
}));

vi.mock("@/lib/services/mercadoPublicoSyncService", () => ({
  syncMercadoPublico: mocks.syncMercadoPublico,
  getTicketForOrg: vi.fn(async () => null),
}));

vi.mock("@/lib/services/historicoLicitacionesService", () => ({
  ingestarTanda: mocks.ingestarTanda,
  leerEstadoIngesta: vi.fn(async () => undefined),
  leerHistorico: vi.fn(async () => []),
}));

vi.mock("@/lib/repositories/TrazabilidadPreciosRepository", () => ({
  trazabilidadPreciosRepository: {
    registrarCambioPrecio: mocks.registrarCambioPrecio,
    obtenerHistorialPrecios: mocks.obtenerHistorialPrecios,
    crearAdicional: mocks.crearAdicional,
    cambiarEstadoAdicional: mocks.cambiarEstadoAdicional,
    obtenerAdicionales: vi.fn(async () => []),
  },
}));

import { crearQRTokenAction } from "../asistenciaActions";
import { createCPHSRegistroAction, saveActaPDFAction } from "../cphsActions";
import {
  devolverRetencionEdpAction,
  generarFacturaDesdeEdpAction,
} from "../edpFacturacionActions";
import {
  ingestarHistoricoMercado,
  obtenerHistoricoMercado,
} from "../historicoLicitaciones";
import { updateEstadoDenunciaAction } from "../leyKarinActions";
import {
  getLicitaciones,
  pasarAEjecucionE2E,
  sincronizarMercadoPublico,
} from "../licitaciones";
import { getAnalisisBases, getSeguimientos, upsertSeguimiento } from "../licitacionesSeguimiento";
import { createWorkspaceAction } from "../onboardingActions";
import { updateUserProfileAction } from "../profileActions";
import {
  cambiarEstadoAdicionalAction,
  crearAdicionalAction,
  obtenerHistorialPreciosAction,
  registrarCambioPrecioAction,
} from "../trazabilidadPreciosActions";

const TOKEN_PORTAL = {
  uid: "trab-uid-1",
  portal: true,
  portalOrgId: "org_1",
  trabajadorId: "t1",
  email_verified: true,
};

const ITEM_HISTORIAL = {
  partidaId: "part-1",
  codigoPartida: "01.01",
  precioAnterior: 10000,
  precioNuevo: 12000,
  motivo: "Reajuste cemento",
  fecha: "2026-12-07",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.docGet.mockResolvedValue({
    exists: true,
    data: () => ({
      organizationId: "org_1",
      organizacionId: "org_1",
    }),
  });
});

describe("auditoría Server Actions — aislamiento de cuentas del Portal del Trabajador", () => {
  it("rechaza cuentas portal en asistencia, onboarding, perfil, CPHS y Ley Karin", async () => {
    mocks.verifyIdToken.mockResolvedValue(TOKEN_PORTAL);

    await expect(
      crearQRTokenAction("tok", {
        organizationId: "org_trab-uid-1",
        proyectoId: "p1",
        proyectoNombre: "Obra",
        geocerca: { lat: -33.4, lng: -70.6, radioMetros: 100 },
      }),
    ).rejects.toThrow(/portal/i);

    await expect(
      createWorkspaceAction("tok", {
        nombreOrg: "Empresa Ajena",
        actor: "empresa",
        rol: "ejecucion",
        volumen: "1-2",
        planKey: "pro",
      }),
    ).rejects.toThrow();
    expect(mocks.batchCommit).not.toHaveBeenCalled();

    await expect(
      updateUserProfileAction("tok", { displayName: "Intruso" }),
    ).rejects.toThrow(/No se pudo actualizar el perfil/);
    expect(mocks.updateUser).not.toHaveBeenCalled();

    await expect(createCPHSRegistroAction("tok", {})).rejects.toThrow(/portal/i);
    await expect(
      updateEstadoDenunciaAction("tok", "den-1", "en_investigacion"),
    ).rejects.toThrow(/portal/i);

    expect(mocks.docSet).not.toHaveBeenCalled();
    expect(mocks.colAdd).not.toHaveBeenCalled();
    expect(mocks.docUpdate).not.toHaveBeenCalled();
  });

  it("rechaza cuentas portal en licitaciones, histórico, seguimiento y trazabilidad de precios", async () => {
    mocks.verifyIdToken.mockResolvedValue(TOKEN_PORTAL);
    mocks.verificarRevocado.mockResolvedValue(TOKEN_PORTAL);

    expect((await getLicitaciones("tok")).success).toBe(false);
    expect((await sincronizarMercadoPublico("tok")).success).toBe(false);
    expect(
      (
        await pasarAEjecucionE2E({
          idToken: "tok",
          licitacionId: "lic-1",
          objeto: "Obra",
          monto: 1000,
        })
      ).success,
    ).toBe(false);
    expect((await obtenerHistoricoMercado("tok")).success).toBe(false);
    expect((await ingestarHistoricoMercado("tok")).success).toBe(false);
    expect((await getSeguimientos("tok")).success).toBe(false);
    expect(
      (
        await upsertSeguimiento({
          idToken: "tok",
          licitacionId: "lic-1",
          datos: { notasInternas: "x" },
        })
      ).success,
    ).toBe(false);
    expect(
      (await registrarCambioPrecioAction("tok", "pres-1", ITEM_HISTORIAL))
        .success,
    ).toBe(false);

    expect(mocks.syncMercadoPublico).not.toHaveBeenCalled();
    expect(mocks.ingestarTanda).not.toHaveBeenCalled();
    expect(mocks.registrarCambioPrecio).not.toHaveBeenCalled();
  });
});

describe("auditoría Server Actions — licitaciones no admite sesiones anónimas", () => {
  it("una sesión de invitado no lee, sincroniza, adjudica ni guarda", async () => {
    const anonimo = {
      uid: "u-anon",
      organizationId: "org_u-anon",
      role: "owner",
      rolAplicacion: "SUPER_ADMIN",
      firebase: { sign_in_provider: "anonymous" },
    };
    mocks.verifyIdToken.mockResolvedValue(anonimo);
    mocks.verificarRevocado.mockResolvedValue(anonimo);

    expect((await getLicitaciones("tok")).success).toBe(false);
    expect((await sincronizarMercadoPublico("tok")).success).toBe(false);
    const ejec = await pasarAEjecucionE2E({ idToken: "tok", licitacionId: "lic-1", objeto: "Obra", monto: 1000 });
    expect(ejec.success).toBe(false);
    expect((await obtenerHistoricoMercado("tok")).success).toBe(false);
    expect((await ingestarHistoricoMercado("tok")).success).toBe(false);
    expect((await getSeguimientos("tok")).success).toBe(false);
    expect((await getAnalisisBases("tok")).success).toBe(false);
    const up = await upsertSeguimiento({ idToken: "tok", licitacionId: "lic-1", datos: { notasInternas: "x" } });
    expect(up.success).toBe(false);

    expect(mocks.syncMercadoPublico).not.toHaveBeenCalled();
    expect(mocks.ingestarTanda).not.toHaveBeenCalled();
    expect(mocks.runTransaction).not.toHaveBeenCalled();
    expect(mocks.docSet).not.toHaveBeenCalled();
    expect(mocks.colGet).not.toHaveBeenCalled();
  });
});

describe("auditoría Server Actions — bloqueo de rol lector en escrituras", () => {
  it("bloquea a lector en sincronizarMercadoPublico e ingestarHistoricoMercado", async () => {
    mocks.verifyIdToken.mockResolvedValue({
      uid: "u-lec",
      organizationId: "org_1",
      role: "lector",
    });

    const sync = await sincronizarMercadoPublico("tok");
    expect(sync.success).toBe(false);
    expect(sync.error).toMatch(/solo lectura/i);

    const ing = await ingestarHistoricoMercado("tok", 90);
    expect(ing.success).toBe(false);
    expect(ing.error).toMatch(/solo lectura/i);

    expect(mocks.syncMercadoPublico).not.toHaveBeenCalled();
    expect(mocks.ingestarTanda).not.toHaveBeenCalled();
  });

  it("sincronizarMercadoPublico: un editor sin rol de licitaciones no gasta el ticket de la organización", async () => {
    mocks.verifyIdToken.mockResolvedValue({
      uid: "u-bod",
      organizationId: "org_1",
      role: "editor",
      rolAplicacion: "BODEGUERO",
    });
    const r = await sincronizarMercadoPublico("tok");
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/no gestiona licitaciones/i);
    expect(mocks.syncMercadoPublico).not.toHaveBeenCalled();
  });

  it("bloquea a lector en facturación/retención EDP aunque tenga rolAplicacion CONTADOR", async () => {
    mocks.assertAccesoProyecto.mockResolvedValue({
      uid: "u-lec",
      organizationId: "org_1",
      rolAplicacion: "CONTADOR",
      role: "lector",
    });

    const fac = await generarFacturaDesdeEdpAction("tok", "proy-1", "edp-1", {
      rut: "12.345.678-5",
      razonSocial: "Mandante SpA",
      giro: "Construcción",
      direccion: "Av. 1",
      comuna: "Santiago",
    });
    expect(fac.ok).toBe(false);
    expect(fac.error).toMatch(/solo lectura/i);

    const ret = await devolverRetencionEdpAction(
      "tok",
      "proy-1",
      "edp-1",
      "2026-12-07",
    );
    expect(ret.ok).toBe(false);
    expect(ret.error).toMatch(/solo lectura/i);
    expect(mocks.runTransaction).not.toHaveBeenCalled();
  });

  it("bloquea a lector en updateEstadoDenunciaAction aunque tenga rolAplicacion RRHH", async () => {
    mocks.verifyIdToken.mockResolvedValue({
      uid: "u-lec",
      organizationId: "org_1",
      rolAplicacion: "RRHH",
      role: "lector",
    });

    await expect(
      updateEstadoDenunciaAction("tok", "den-1", "medidas_resguardo", "Separar turnos"),
    ).rejects.toThrow(/solo lectura/i);
    expect(mocks.docUpdate).not.toHaveBeenCalled();
  });

  it("bloquea a lector y roles sin permiso en trazabilidad de precios y adicionales", async () => {
    mocks.verificarRevocado.mockResolvedValue({
      uid: "u-lec",
      organizationId: "org_1",
      rolAplicacion: "PRESUPUESTADOR",
      role: "lector",
      email_verified: true,
    });

    const cambioLector = await registrarCambioPrecioAction(
      "tok",
      "pres-1",
      ITEM_HISTORIAL,
    );
    expect(cambioLector.success).toBe(false);
    expect(cambioLector.error).toMatch(/solo lectura/i);

    mocks.verificarRevocado.mockResolvedValue({
      uid: "u-cli",
      organizationId: "org_1",
      rolAplicacion: "CLIENTE",
      role: "editor",
      email_verified: true,
    });

    const cambioCliente = await registrarCambioPrecioAction(
      "tok",
      "pres-1",
      ITEM_HISTORIAL,
    );
    expect(cambioCliente.success).toBe(false);
    expect(cambioCliente.error).toMatch(/No autorizado/i);

    const historialCliente = await obtenerHistorialPreciosAction("tok", "pres-1");
    expect(historialCliente.success).toBe(false);
    expect(historialCliente.error).toMatch(/No autorizado/i);

    mocks.assertAccesoProyecto.mockResolvedValue({
      uid: "u-lec",
      organizationId: "org_1",
      rolAplicacion: "ADMIN",
      role: "lector",
    });

    const crearAd = await crearAdicionalAction("tok", "proy-1", {
      numero: 1,
      descripcion: "Extra",
      montoNeto: 50000,
      fechaPactada: "2026-12-01",
      estado: "solicitado",
    });
    expect(crearAd.success).toBe(false);
    expect(crearAd.error).toMatch(/solo lectura/i);

    const cambiarAd = await cambiarEstadoAdicionalAction(
      "tok",
      "proy-1",
      "ad-1",
      "aprobado",
    );
    expect(cambiarAd.success).toBe(false);
    expect(cambiarAd.error).toMatch(/solo lectura/i);

    expect(mocks.registrarCambioPrecio).not.toHaveBeenCalled();
    expect(mocks.obtenerHistorialPrecios).not.toHaveBeenCalled();
    expect(mocks.crearAdicional).not.toHaveBeenCalled();
    expect(mocks.cambiarEstadoAdicional).not.toHaveBeenCalled();
  });

  it("permite a PRESUPUESTADOR editor registrar cambio de precio con uid del token", async () => {
    mocks.verificarRevocado.mockResolvedValue({
      uid: "u-pres",
      organizationId: "org_1",
      rolAplicacion: "PRESUPUESTADOR",
      role: "editor",
      email_verified: true,
    });

    const res = await registrarCambioPrecioAction("tok", "pres-1", ITEM_HISTORIAL);
    expect(res).toEqual({ success: true, id: "hist-1" });
    expect(mocks.registrarCambioPrecio).toHaveBeenCalledWith("pres-1", "org_1", {
      ...ITEM_HISTORIAL,
      usuarioId: "u-pres",
    });
  });
});

describe("auditoría Server Actions — saneamiento y errores sin filtrar e.message crudo", () => {
  it("saveActaPDFAction rechaza URL no https y hash vacío, y acepta https válido", async () => {
    mocks.verifyIdToken.mockResolvedValue({
      uid: "u1",
      organizationId: "org_1",
      role: "editor",
      rolAplicacion: "RRHH",
    });

    await expect(
      saveActaPDFAction("tok", "acta-1", "javascript:alert(1)", "abc123"),
    ).rejects.toThrow(/https/i);
    await expect(
      saveActaPDFAction("tok", "acta-1", "https://storage.googleapis.com/a.pdf", "   "),
    ).rejects.toThrow(/hash/i);
    expect(mocks.docUpdate).not.toHaveBeenCalled();

    await saveActaPDFAction(
      "tok",
      "acta-1",
      "https://storage.googleapis.com/a.pdf",
      "sha256-ok",
    );
    expect(mocks.docUpdate).toHaveBeenCalledWith({
      actaPdfUrl: "https://storage.googleapis.com/a.pdf",
      hashActa: "sha256-ok",
    });
  });

  it("updateEstadoDenunciaAction recorta medidasResguardo a 4000 caracteres", async () => {
    mocks.verifyIdToken.mockResolvedValue({
      uid: "u-rrhh",
      organizationId: "org_1",
      rolAplicacion: "RRHH",
      role: "editor",
    });

    const largo = "A".repeat(5000);
    await updateEstadoDenunciaAction("tok", "den-1", "medidas_resguardo", `  ${largo}  `);

    const llamado = mocks.docUpdate.mock.calls[0]?.[0];
    expect(llamado).toBeDefined();
    expect(typeof llamado?.medidasResguardo).toBe("string");
    expect((llamado?.medidasResguardo as string).length).toBe(4000);
    expect(llamado?.actualizadoPor).toBe("u-rrhh");
  });

  it("nunca filtra errores internos técnicos (FirebaseError / PERMISSION_DENIED) al navegador", async () => {
    mocks.verifyIdToken.mockResolvedValue({
      uid: "u1",
      organizationId: "org_1",
      role: "editor",
    });
    const errorTecnico = Object.assign(
      new Error("PERMISSION_DENIED: false for 'create' @ L713"),
      { name: "FirebaseError", code: "firestore/permission-denied" },
    );
    mocks.syncMercadoPublico.mockRejectedValueOnce(errorTecnico);
    mocks.ingestarTanda.mockRejectedValueOnce(errorTecnico);

    const rSync = await sincronizarMercadoPublico("tok");
    expect(rSync.success).toBe(false);
    expect(rSync.error).not.toMatch(/PERMISSION_DENIED|L713/i);

    const rIng = await ingestarHistoricoMercado("tok");
    expect(rIng.success).toBe(false);
    expect(rIng.error).not.toMatch(/PERMISSION_DENIED|L713/i);
  });
});
