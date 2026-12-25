/**
 * /api/portal/ley-karin: GET entrega el canal interno de la empresa de la
 * sesión; POST (canal autenticado) valida y guarda en la colección canónica.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { dbFalsa } from "@/lib/portal/perfil/__tests__/dbFalsa";

const { verificarSesionPortal, checkRateLimit, estado, notificar, notificarCampana } = vi.hoisted(
  () => ({
    verificarSesionPortal: vi.fn(),
    checkRateLimit: vi.fn(),
    estado: { db: null as unknown },
    notificar: vi.fn(),
    notificarCampana: vi.fn(),
  }),
);

vi.mock("@/lib/auth/apiSession", () => ({ verificarSesionPortal }));
vi.mock("@/lib/infrastructure/rateLimiter", () => ({ checkRateLimit }));
vi.mock("@/lib/firebaseAdmin", () => ({ adminDb: () => estado.db }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "SERVER_TS" },
}));
vi.mock("@/lib/services/email/leyKarin", () => ({
  notificarDenunciaKarinRecibida: notificar,
  etiquetaTipoDenuncia: (tipo: string) => tipo,
}));

vi.mock("@/lib/services/notificaciones/notificar", () => ({ notificar: notificarCampana }));

import { GET, POST } from "../route";

const SESION = {
  ok: true,
  sesion: { uid: "u1", organizationId: "orgA", trabajadorId: "trab1" },
};
const get = (query = "") =>
  GET(
    new NextRequest(`http://localhost/api/portal/ley-karin${query}`, {
      headers: { Authorization: "Bearer t" },
    }),
  );
const post = (body: unknown) =>
  POST(
    new NextRequest("http://localhost/api/portal/ley-karin", {
      method: "POST",
      headers: {
        Authorization: "Bearer t",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );

let fake: ReturnType<typeof dbFalsa>;

beforeEach(() => {
  vi.clearAllMocks();
  verificarSesionPortal.mockResolvedValue(SESION);
  checkRateLimit.mockResolvedValue({ allowed: true });
  notificar.mockResolvedValue({ ok: true });
  notificarCampana.mockResolvedValue({ creada: true });
  fake = dbFalsa({
    trabajadores: {
      trab1: {
        organizationId: "orgA",
        nombres: "Ana",
        apellidos: "Soto",
        rut: "12.345.678-5",
        emailEmpresa: "ana@alfa.cl",
      },
    },
    denuncias_karin: {
      den1: {
        organizationId: "orgA",
        denuncianteId: "trab1",
        tokenSeguimiento: "KARIN-2026-ABCDE12345",
        tipo: "acoso_laboral",
        estadoPublico: "recibida",
        fechaDenuncia: "2026-10-15T10:00:00Z",
      },
      den2: {
        organizationId: "orgB",
        denuncianteId: "otro",
        tokenSeguimiento: "KARIN-2026-EXTERNO99",
        tipo: "acoso_sexual",
        estadoPublico: "en_investigacion",
      },
    },
  });
  estado.db = fake.db;
});

describe("GET /api/portal/ley-karin", () => {
  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    expect((await get()).status).toBe(401);
  });

  it("entrega el canal interno con la organización de la sesión y sus denuncias propias", async () => {
    const r = await get();
    expect(r.headers.get("Cache-Control")).toContain("no-store");
    const data = await r.json();
    expect(data.canalInternoUrl).toBe("/denuncia-karin?org=orgA");
    expect(data.misDenuncias).toHaveLength(1);
    expect(data.misDenuncias[0].tokenSeguimiento).toBe("KARIN-2026-ABCDE12345");
  });

  it("consulta denuncia por token de seguimiento válido", async () => {
    const r = await get("?token=KARIN-2026-ABCDE12345");
    const data = await r.json();
    expect(data.ok).toBe(true);
    expect(data.consulta).toMatchObject({
      tokenSeguimiento: "KARIN-2026-ABCDE12345",
      estadoPublico: "recibida",
      tipo: "acoso_laboral",
    });
  });

  it("rechaza formato de código inválido", async () => {
    const r = await get("?token=invalido");
    const data = await r.json();
    expect(data.consulta).toBeNull();
    expect(data.error).toContain("Formato de código inválido");
  });

  it("no encuentra token inexistente o de otra organización (aislamiento)", async () => {
    const r1 = await get("?token=KARIN-2026-NOEXISTE01");
    expect((await r1.json()).noEncontrado).toBe(true);

    const r2 = await get("?token=KARIN-2026-EXTERNO99");
    expect((await r2.json()).noEncontrado).toBe(true);
  });
});

describe("POST /api/portal/ley-karin", () => {
  const base = {
    tipo: "acoso_laboral",
    descripcion: "  Me gritan todos los días  ",
  };

  it("exige sesión del portal", async () => {
    verificarSesionPortal.mockResolvedValue({
      ok: false,
      status: 401,
      error: "Token de sesión requerido.",
    });
    expect((await post(base)).status).toBe(401);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("valida descripción y tipo", async () => {
    expect(
      (await post({ tipo: "acoso_laboral", descripcion: "   " })).status,
    ).toBe(400);
    expect((await post({ tipo: "acoso_laboral", descripcion: 5 })).status).toBe(
      400,
    );
    expect((await post({ tipo: "otro", descripcion: "x" })).status).toBe(400);
    expect(fake.escrituras).toHaveLength(0);
  });

  it("frena el exceso de envíos", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });
    expect((await post(base)).status).toBe(429);
  });

  it("anónima por defecto: no guarda quién denuncia", async () => {
    const r = await post(base);
    expect(r.status).toBe(200);
    const { tokenSeguimiento } = await r.json();
    expect(tokenSeguimiento).toMatch(/^KARIN-\d{4}-[0-9A-F]{10}$/);
    const [e] = fake.escrituras;
    expect(e.col).toBe("denuncias_karin");
    expect(e.data).toMatchObject({
      organizationId: "orgA",
      anonima: true,
      denuncianteId: null,
      descripcion: "Me gritan todos los días",
    });
    expect(JSON.stringify(e.data)).not.toContain("12.345.678-5");
    expect(JSON.stringify(e.data)).not.toContain("trab1");
  });

  it("con anonima:false guarda al trabajador de la sesión, no uno del cuerpo", async () => {
    await post({
      ...base,
      anonima: false,
      denuncianteId: "trab2",
      organizationId: "orgB",
    });
    const [e] = fake.escrituras;
    expect(e.data).toMatchObject({
      organizationId: "orgA",
      anonima: false,
      denuncianteId: "trab1",
      denuncianteRut: "12.345.678-5",
    });
  });

  /**
   * La Ley 21.719 da 3 días hábiles para accionar. Si la denuncia entra por el
   * portal y nadie recibe el aviso, ese plazo corre en silencio.
   */
  it("avisa a RR.HH. en el mismo instante en que registra la denuncia", async () => {
    fake = dbFalsa({
      trabajadores: {
        trab1: {
          organizationId: "orgA",
          nombres: "Ana",
          apellidos: "Soto",
          rut: "12.345.678-5",
        },
      },
      organizaciones: {
        orgA: { razonSocial: "Constructora Alfa", emailRrhh: "rrhh@alfa.cl" },
      },
    });
    estado.db = fake.db;

    const r = await post(base);
    expect(r.status).toBe(200);
    const { tokenSeguimiento } = await r.json();

    expect(notificar).toHaveBeenCalledTimes(1);
    const aviso = notificar.mock.calls[0][0];
    expect(aviso.destinatario).toBe("rrhh@alfa.cl");
    expect(aviso.empresaNombre).toBe("Constructora Alfa");
    expect(aviso.tokenSeguimiento).toBe(tokenSeguimiento);
    expect(aviso.anonima).toBe(true);
    expect(aviso.panelUrl).toContain("/dashboard/rrhh/ley-karin");
  });

  it("si el aviso a RR.HH. falla, la denuncia igual queda registrada", async () => {
    fake = dbFalsa({
      trabajadores: {
        trab1: {
          organizationId: "orgA",
          nombres: "Ana",
          apellidos: "Soto",
          rut: "12.345.678-5",
        },
      },
      organizaciones: {
        orgA: { razonSocial: "Constructora Alfa", emailRrhh: "rrhh@alfa.cl" },
      },
    });
    estado.db = fake.db;
    notificar.mockRejectedValue(new Error("sin conexión"));

    const r = await post(base);
    expect(r.status).toBe(200);
    expect(fake.escrituras.some((e) => e.col === "denuncias_karin")).toBe(true);
  });

  describe("aviso en la campana", () => {
    const sembrar = () => {
      fake = dbFalsa({
        trabajadores: {
          trab1: {
            organizationId: "orgA",
            nombres: "Ana",
            apellidos: "Soto",
            rut: "12.345.678-5",
            emailEmpresa: "ana@alfa.cl",
          },
        },
        organizaciones: { orgA: { razonSocial: "Constructora Alfa", emailRrhh: "rrhh@alfa.cl" } },
      });
      estado.db = fake.db;
    };
    const DATOS = ["Ana", "Soto", "12.345.678-5", "ana@alfa.cl", "Zulema Perez", "me gritan en la bodega"];
    const cuerpo = {
      tipo: "acoso_laboral",
      anonima: false,
      denunciadoNombre: "Zulema Perez",
      descripcion: "me gritan en la bodega",
    };

    it("crea la notificación para SUPER_ADMIN / ADMIN / RRHH con el enlace de Ley Karin, sin datos personales", async () => {
      sembrar();
      const r = await post({ ...cuerpo, organizationId: "orgB" });
      expect(r.status).toBe(200);
      expect(notificarCampana).toHaveBeenCalledTimes(1);
      const n = notificarCampana.mock.calls[0][0];
      expect(n.organizationId).toBe("orgA");
      expect(n.audiencia).toEqual({ roles: ["SUPER_ADMIN", "ADMIN", "RRHH"] });
      expect(n.enlace).toBe("/dashboard/rrhh/ley-karin");
      expect(n.titulo).toBe("Nueva denuncia Ley Karin recibida");
      const serializado = JSON.stringify(n);
      for (const dato of DATOS) expect(serializado).not.toContain(dato);
      const { tokenSeguimiento } = await r.json();
      expect(serializado).not.toContain(tokenSeguimiento);
    });

    it("la clave de idempotencia sale del id de la denuncia y es estable", async () => {
      sembrar();
      await post(cuerpo);
      await post(cuerpo);
      const claves = notificarCampana.mock.calls.map((c) => c[0].claveUnica);
      expect(claves).toEqual(["denuncia_karin_recibida:orgA:nuevo1", "denuncia_karin_recibida:orgA:nuevo1"]);
    });

    it("si la campana falla la denuncia queda guardada, responde 200 y el log no trae datos personales", async () => {
      sembrar();
      const errores = vi.spyOn(console, "error").mockImplementation(() => {});
      notificarCampana.mockRejectedValue(
        Object.assign(new Error("fallo con Ana Soto 12.345.678-5 ana@alfa.cl"), { code: "unavailable" }),
      );
      const r = await post(cuerpo);
      expect(r.status).toBe(200);
      expect((await r.json()).ok).toBe(true);
      expect(fake.escrituras.some((e) => e.col === "denuncias_karin")).toBe(true);
      const log = JSON.stringify(errores.mock.calls);
      expect(log).toContain("unavailable");
      for (const dato of [...DATOS, "fallo con"]) expect(log).not.toContain(dato);
      errores.mockRestore();
    });
  });
});
