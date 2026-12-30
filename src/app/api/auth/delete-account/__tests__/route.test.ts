import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Solo bordes: Firebase Admin (Auth y un Firestore falso en memoria), limitador y
// el aviso de fallas. La bitácora, el repositorio de roles y la política de
// retención legal corren de verdad.
const m = vi.hoisted(() => ({
  verificar: vi.fn(),
  borrarUsuario: vi.fn(),
  limite: vi.fn(),
  avisar: vi.fn(),
  /** Bitácora ordenada de lo que ocurre en el Firestore falso. */
  eventos: [] as string[],
  /** Colecciones cuya consulta debe fallar (para probar el borrado incompleto). */
  fallaConsulta: new Set<string>(),
}));

type Datos = Record<string, unknown>;
const store = new Map<string, Datos>();
let autoId = 0;

const hijos = (col: string) => {
  const prefijo = `${col}/`;
  return [...store.keys()].filter((k) => k.startsWith(prefijo) && !k.slice(prefijo.length).includes("/"));
};

const referencia = (ruta: string) => ({
  ruta,
  id: ruta.slice(ruta.lastIndexOf("/") + 1),
  get: async () => ({ exists: store.has(ruta), data: () => store.get(ruta) }),
  update: async (cambios: Datos) => {
    m.eventos.push(`actualizar:${ruta}`);
    const actual = { ...(store.get(ruta) ?? {}) };
    for (const [clave, valor] of Object.entries(cambios)) {
      if (clave.startsWith("members.")) {
        const miembros = { ...((actual.members ?? {}) as Record<string, string>) };
        delete miembros[clave.slice("members.".length)];
        actual.members = miembros;
      } else {
        actual[clave] = valor;
      }
    }
    store.set(ruta, actual);
  },
  delete: async () => {
    m.eventos.push(`borrar:${ruta}`);
    store.delete(ruta);
  },
});

vi.mock("@/lib/firebaseAdmin", () => ({
  adminAuth: () => ({ verifyIdToken: m.verificar, deleteUser: m.borrarUsuario }),
  adminDb: () => ({
    collection: (col: string) => ({
      doc: (id: string) => referencia(`${col}/${id}`),
      add: async (datos: Datos) => {
        m.eventos.push(`agregar:${col}:${String(datos.accion)}`);
        store.set(`${col}/auto${autoId++}`, datos);
      },
      where: (campo: string, op: string, valor: unknown) => ({
        limit: (n: number) => ({
          get: async () => {
            if (m.fallaConsulta.has(col)) throw new Error("secreto-interno: consulta rota");
            if (op !== "==") throw new Error(`operador no soportado por el Firestore falso: ${op}`);
            const claves = hijos(col)
              .filter((k) => store.get(k)?.[campo] === valor)
              .slice(0, n);
            const docs = claves.map((k) => ({ id: k.slice(k.lastIndexOf("/") + 1), ref: referencia(k) }));
            return { empty: docs.length === 0, size: docs.length, docs };
          },
        }),
      }),
    }),
    batch: () => {
      const pendientes: { ruta: string }[] = [];
      return {
        delete: (ref: { ruta: string }) => {
          pendientes.push(ref);
        },
        commit: async () => {
          for (const { ruta } of pendientes) {
            m.eventos.push(`borrar:${ruta}`);
            store.delete(ruta);
          }
        },
      };
    },
    recursiveDelete: async (ref: { ruta: string }) => {
      m.eventos.push(`recursivo:${ref.ruta}`);
      store.delete(ref.ruta);
    },
    // Transacción mínima: lo justo para liberar el reclamo del RUT.
    runTransaction: async <T,>(fn: (tx: unknown) => Promise<T>) =>
      fn({
        get: (ref: ReturnType<typeof referencia>) => ref.get(),
        delete: (ref: { ruta: string }) => {
          m.eventos.push(`borrar:${ref.ruta}`);
          store.delete(ref.ruta);
        },
      }),
  }),
}));
vi.mock("@/lib/infrastructure/rateLimiter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/infrastructure/rateLimiter")>()),
  checkRateLimit: m.limite,
}));
vi.mock("@/lib/services/avisoFallos", () => ({ avisarFalla: m.avisar }));

import { POST } from "../route";

/** `auth_time` del token: segundos desde epoch del último inicio de sesión. */
const ahoraS = () => Math.floor(Date.now() / 1000);

const llamar = (cuerpo: unknown = { idToken: "tok", confirmacion: "ELIMINAR" }) =>
  POST(
    new NextRequest("http://localhost/api/auth/delete-account", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-forwarded-for": "9.9.9.9" },
      body: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    }),
  );

/** Documentos de una colección plana con tenancy (clave `col/id`). */
const sembrar = (col: string, id: string, organizationId: string) =>
  store.set(`${col}/${id}`, { organizationId, nombre: `${col}-${id}` });

const hay = (ruta: string) => store.has(ruta);

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  store.clear();
  autoId = 0;
  m.eventos.length = 0;
  m.fallaConsulta.clear();
  m.limite.mockResolvedValue({ allowed: true, resetInMs: 0 });
  m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1", organizationId: "org1" });
  m.borrarUsuario.mockResolvedValue(undefined);
  m.avisar.mockResolvedValue(undefined);

  // org1: u1 es el único miembro. org2: otra empresa, con sus propios datos.
  store.set("organizaciones/org1", { nombre: "Uno", members: { u1: "owner" } });
  store.set("organizaciones/org2", { nombre: "Dos", members: { x1: "owner", x2: "editor" } });
  store.set("usuarios/u1", { organizationId: "org1" });
  store.set("users/u1", { nombre: "legado" });
  store.set("roles_miembros/org1_u1", { rolAplicacion: "SUPER_ADMIN" });
  for (const col of ["apus", "crm_clientes", "liquidaciones_sueldo", "contratos_trabajo", "trabajadores"]) {
    sembrar(col, "a", "org1");
    sembrar(col, "b", "org1");
    sembrar(col, "ajena", "org2");
  }
  sembrar("proyectos", "p1", "org1");
  sembrar("proyectos", "p2", "org2");
});

describe("POST /api/auth/delete-account — entrada y sesión", () => {
  it("límite de tasa excedido: 429 antes de leer el cuerpo ni el token", async () => {
    m.limite.mockResolvedValue({ allowed: false, resetInMs: 1000 });
    const res = await llamar();
    expect(res.status).toBe(429);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.borrarUsuario).not.toHaveBeenCalled();
  });

  it("el límite de tasa se aplica por IP", async () => {
    await llamar({});
    expect(m.limite.mock.calls[0][0]).toBe("delete-account:9.9.9.9");
  });

  it("cuerpo que no es JSON: 400 sin tocar nada", async () => {
    const res = await llamar("{no-es-json");
    expect(res.status).toBe(400);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.borrarUsuario).not.toHaveBeenCalled();
  });

  it("cuerpo JSON `null`: 400 (antes lanzaba TypeError sin capturar)", async () => {
    const res = await llamar("null");
    expect(res.status).toBe(400);
    expect(m.verificar).not.toHaveBeenCalled();
  });

  it("falta idToken: 400", async () => {
    const res = await llamar({ confirmacion: "ELIMINAR" });
    expect(res.status).toBe(400);
    expect(m.verificar).not.toHaveBeenCalled();
    expect(m.borrarUsuario).not.toHaveBeenCalled();
  });

  it.each([[undefined], [""], ["eliminar"], ["ELIMINAR "], ["SI"], [true]])(
    "confirmación explícita %j distinta de ELIMINAR: 400 y no se borra nada",
    async (confirmacion) => {
      const res = await llamar({ idToken: "tok", confirmacion });
      expect(res.status).toBe(400);
      expect(m.verificar).not.toHaveBeenCalled();
      expect(m.borrarUsuario).not.toHaveBeenCalled();
      expect(m.eventos).toEqual([]);
    },
  );

  it("token inválido o revocado: 401 sin filtrar el motivo y sin borrar nada", async () => {
    m.verificar.mockRejectedValue(new Error("auth/id-token-revoked detalle-interno"));
    const res = await llamar();
    expect(res.status).toBe(401);
    expect(JSON.stringify(await res.json())).not.toContain("detalle-interno");
    expect(m.borrarUsuario).not.toHaveBeenCalled();
    expect(m.eventos).toEqual([]);
  });

  it("acción irreversible: el token se verifica con checkRevoked = true", async () => {
    await llamar({ idToken: "mi-token", confirmacion: "ELIMINAR" });
    expect(m.verificar).toHaveBeenCalledWith("mi-token", true);
  });
});

describe("POST /api/auth/delete-account — único miembro", () => {
  it("purga SOLO los datos de su organización y conserva los de otras", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("apus/a")).toBe(false);
    expect(hay("apus/b")).toBe(false);
    expect(hay("crm_clientes/a")).toBe(false);
    expect(hay("trabajadores/a")).toBe(false);
    // Otra organización, intacta.
    expect(hay("apus/ajena")).toBe(true);
    expect(hay("crm_clientes/ajena")).toBe(true);
    expect(hay("trabajadores/ajena")).toBe(true);
    expect(hay("organizaciones/org2")).toBe(true);
    expect(hay("proyectos/p2")).toBe(true);
  });

  it("conserva los documentos con retención legal e informa cuáles y por qué", async () => {
    const res = await llamar();
    const body = await res.json();
    expect(hay("liquidaciones_sueldo/a")).toBe(true);
    expect(hay("contratos_trabajo/b")).toBe(true);
    expect(body.ok).toBe(true);
    expect(body.datosOrganizacionEliminados).toBe(true);
    expect(body.documentosConservados.map((r: { coleccion: string }) => r.coleccion)).toEqual(
      expect.arrayContaining(["liquidaciones_sueldo", "contratos_trabajo", "finiquitos", "audit_logs"]),
    );
    expect(body.aviso).toContain("liquidaciones_sueldo");
  });

  it("los proyectos se borran con recursiveDelete (alcanza sus subcolecciones) y solo los propios", async () => {
    await llamar();
    expect(m.eventos).toContain("recursivo:proyectos/p1");
    expect(m.eventos).not.toContain("recursivo:proyectos/p2");
    expect(hay("proyectos/p1")).toBe(false);
  });

  it("purga más de un lote (BATCH_SIZE = 400) hasta vaciar la colección de la organización", async () => {
    for (let i = 0; i < 450; i++) sembrar("apus", `mucho${i}`, "org1");
    sembrar("apus", "ajena2", "org2");
    await llamar();
    const restantesOrg1 = [...store.entries()].filter(([k, v]) => k.startsWith("apus/") && v.organizationId === "org1");
    expect(restantesOrg1).toHaveLength(0);
    expect(hay("apus/ajena2")).toBe(true);
  });

  it("deja la organización sin miembros, marcada como dada de baja, y NO la borra", async () => {
    await llamar();
    expect(m.eventos.some((e) => e.startsWith("recursivo:organizaciones"))).toBe(false);
    const org = store.get("organizaciones/org1");
    expect(org).toMatchObject({ members: {}, eliminadaPor: "u1" });
    expect(typeof org?.eliminadaEn).toBe("string");
    expect(org?.conservaDocumentosLegales).toEqual(expect.arrayContaining(["liquidaciones_sueldo"]));
  });

  it("la bitácora se escribe ANTES de purgar y en la organización del token", async () => {
    await llamar();
    const iAuditoria = m.eventos.findIndex((e) => e === "agregar:organizaciones/org1/audit_log:datos_organizacion_purgados");
    const iPrimerBorrado = m.eventos.findIndex((e) => e.startsWith("borrar:apus/") || e.startsWith("recursivo:"));
    expect(iAuditoria).toBeGreaterThanOrEqual(0);
    expect(iPrimerBorrado).toBeGreaterThan(iAuditoria);
    const entrada = [...store.entries()].find(([k]) => k.startsWith("organizaciones/org1/audit_log/"))?.[1];
    expect(entrada).toMatchObject({ realizadoPor: "u1", entidadId: "org1", ipCliente: "9.9.9.9" });
  });

  it("borra su perfil (usuarios y users), su rol registrado y la cuenta de Firebase Auth", async () => {
    await llamar();
    expect(hay("usuarios/u1")).toBe(false);
    expect(hay("users/u1")).toBe(false);
    expect(hay("roles_miembros/org1_u1")).toBe(false);
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
    expect(m.avisar).not.toHaveBeenCalled();
  });

  it("el borrado de la cuenta de Auth ocurre al final, después de los datos", async () => {
    let datosYaBorrados = false;
    m.borrarUsuario.mockImplementation(async () => {
      datosYaBorrados = !hay("apus/a") && !hay("usuarios/u1") && !hay("users/u1");
    });
    await llamar();
    expect(datosYaBorrados).toBe(true);
  });
});

describe("POST /api/auth/delete-account — aislamiento entre organizaciones", () => {
  it("el uid sale del token: un `uid` u `organizationId` en el cuerpo no cambia a quién se borra", async () => {
    store.set("usuarios/x1", { organizationId: "org2" });
    store.set("users/x1", { nombre: "otro" });
    const res = await llamar({ idToken: "tok", confirmacion: "ELIMINAR", uid: "x1", organizationId: "org2" });
    expect(res.status).toBe(200);
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
    expect(m.borrarUsuario).not.toHaveBeenCalledWith("x1");
    expect(hay("usuarios/x1")).toBe(true);
    expect(hay("users/x1")).toBe(true);
    expect(hay("apus/ajena")).toBe(true);
    expect(store.get("organizaciones/org2")?.members).toEqual({ x1: "owner", x2: "editor" });
  });

  it("sin claim, la organización sale de usuarios/{uid} aunque el cuerpo nombre otra de la que SÍ es miembro", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1" });
    store.set("usuarios/u1", { organizationId: "org1" });
    store.set("organizaciones/org2", { nombre: "Dos", members: { x1: "owner", u1: "editor" } });
    const res = await llamar({ idToken: "tok", confirmacion: "ELIMINAR", organizationId: "org2" });
    expect(res.status).toBe(200);
    expect(hay("apus/a")).toBe(false);
    expect(hay("apus/ajena")).toBe(true);
    expect(store.get("organizaciones/org2")?.members).toEqual({ x1: "owner", u1: "editor" });
    expect(store.get("organizaciones/org1")?.members).toEqual({});
  });

  it("claim de una organización de la que ya NO es miembro: no purga ni audita esa organización", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1", organizationId: "org2" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("apus/ajena")).toBe(true);
    expect(hay("proyectos/p2")).toBe(true);
    expect(store.get("organizaciones/org2")?.members).toEqual({ x1: "owner", x2: "editor" });
    expect([...store.keys()].some((k) => k.startsWith("organizaciones/org2/audit_log"))).toBe(false);
    expect(m.eventos.some((e) => e.startsWith("actualizar:organizaciones/org2"))).toBe(false);
    // Su propia cuenta sí se borra.
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
  });

  it("sin claim, usuarios/{uid} apuntando a la organización de OTRO (lo escribe el propio usuario): no se toca esa organización", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1" });
    store.set("usuarios/u1", { organizationId: "org2" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("apus/ajena")).toBe(true);
    expect(hay("trabajadores/ajena")).toBe(true);
    expect(store.get("organizaciones/org2")?.members).toEqual({ x1: "owner", x2: "editor" });
    expect([...store.keys()].some((k) => k.startsWith("organizaciones/org2/audit_log"))).toBe(false);
    expect(m.eventos.some((e) => e.startsWith("actualizar:organizaciones/org2"))).toBe(false);
  });

  it("sin claim, usa la organización de usuarios/{uid} si es miembro", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1" });
    store.set("usuarios/u1", { organizationId: "org1" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("apus/a")).toBe(false);
    expect((await res.json()).datosOrganizacionEliminados).toBe(true);
  });

  it("organización del claim que no existe: no escribe nada en ella, pero borra su cuenta", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1", organizationId: "org-fantasma" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("organizaciones/org-fantasma")).toBe(false);
    expect(m.eventos.some((e) => e.includes("org-fantasma") && e.startsWith("actualizar"))).toBe(false);
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
  });

  it("sin organización: solo borra su perfil y su cuenta", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "u1" });
    store.set("usuarios/u1", {});
    const res = await llamar();
    expect(res.status).toBe(200);
    expect((await res.json()).datosOrganizacionEliminados).toBe(false);
    expect(hay("apus/a")).toBe(true);
    expect(hay("usuarios/u1")).toBe(false);
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
  });
});

describe("POST /api/auth/delete-account — organización compartida", () => {
  beforeEach(() => {
    store.set("organizaciones/org1", { nombre: "Uno", members: { u1: "editor", u2: "owner", u3: "lector" } });
  });

  it("no toca los datos compartidos: solo se retira a sí mismo de members", async () => {
    const res = await llamar();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.datosOrganizacionEliminados).toBe(false);
    expect(hay("apus/a")).toBe(true);
    expect(hay("trabajadores/b")).toBe(true);
    expect(hay("proyectos/p1")).toBe(true);
    expect(store.get("organizaciones/org1")?.members).toEqual({ u2: "owner", u3: "lector" });
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
  });

  it("deja constancia de que se retiró, en la organización del token", async () => {
    await llamar();
    expect(m.eventos).toContain("agregar:organizaciones/org1/audit_log:cuenta_eliminada_removido_de_org");
    const entrada = [...store.entries()].find(([k]) => k.startsWith("organizaciones/org1/audit_log/"))?.[1];
    expect(entrada).toMatchObject({ entidad: "membresia", entidadId: "u1", realizadoPor: "u1" });
  });

  it("un propietario único con más miembros no puede irse: 409 y no se borra nada", async () => {
    store.set("organizaciones/org1", { nombre: "Uno", members: { u1: "owner", u2: "editor" } });
    const res = await llamar();
    expect(res.status).toBe(409);
    expect(m.borrarUsuario).not.toHaveBeenCalled();
    expect(hay("usuarios/u1")).toBe(true);
    expect(hay("users/u1")).toBe(true);
    expect(store.get("organizaciones/org1")?.members).toEqual({ u1: "owner", u2: "editor" });
    expect(m.eventos).toEqual([]);
  });

  it("un propietario puede irse si queda otro propietario", async () => {
    store.set("organizaciones/org1", { nombre: "Uno", members: { u1: "owner", u2: "owner" } });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(store.get("organizaciones/org1")?.members).toEqual({ u2: "owner" });
  });
});

describe("POST /api/auth/delete-account — fallas parciales y errores", () => {
  it("si una colección no se puede purgar: sigue con el resto, avisa como crítica y no filtra el error", async () => {
    m.fallaConsulta.add("crm_clientes");
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("apus/a")).toBe(false);
    expect(hay("crm_clientes/a")).toBe(true);
    expect(m.avisar).toHaveBeenCalledTimes(1);
    const aviso = m.avisar.mock.calls[0][0];
    expect(aviso.gravedad).toBe("critica");
    expect(aviso.origen).toBe("eliminar-cuenta");
    expect(aviso.detalle.join(" ")).toContain("colección crm_clientes");
    expect(JSON.stringify(await res.json())).not.toContain("secreto-interno");
    expect(m.borrarUsuario).toHaveBeenCalledWith("u1");
  });

  it("si falla borrar la cuenta de Auth: 500 genérico, sin e.message, informando lo ya borrado", async () => {
    m.borrarUsuario.mockRejectedValue(new Error("secreto-interno: auth caído"));
    const res = await llamar();
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toContain("secreto-interno");
    expect(body.datosOrganizacionEliminados).toBe(true);
  });
});

describe("POST /api/auth/delete-account — re-autenticación reciente (SEC-13)", () => {
  it("rechaza con 403 si el último inicio de sesión fue hace más de 5 minutos y no borra nada", async () => {
    m.verificar.mockResolvedValue({ uid: "u1", organizationId: "org1", auth_time: ahoraS() - 6 * 60 });
    m.eventos.length = 0;
    const res = await llamar();
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("REAUTENTICACION_REQUERIDA");
    expect(m.borrarUsuario).not.toHaveBeenCalled();
    expect(m.eventos.filter((e) => e.startsWith("borrar:") || e.startsWith("recursivo:"))).toHaveLength(0);
  });

  it("rechaza si el token no trae auth_time (falla cerrada)", async () => {
    m.verificar.mockResolvedValue({ uid: "u1", organizationId: "org1" });
    const res = await llamar();
    expect(res.status).toBe(403);
    expect(m.borrarUsuario).not.toHaveBeenCalled();
  });

  it("acepta un inicio de sesión de hace 1 minuto", async () => {
    m.verificar.mockResolvedValue({ uid: "u1", organizationId: "org1", auth_time: ahoraS() - 60 });
    const res = await llamar();
    expect(res.status).not.toBe(403);
  });
});

describe("POST /api/auth/delete-account — RUT de la empresa (30-dic-2026)", () => {
  it("único miembro: libera el reclamo del RUT para que la empresa pueda volver a registrarse", async () => {
    store.set("organizaciones/org1", { nombre: "Uno", rut: "76543210-3", members: { u1: "owner" } });
    store.set("rut_empresas/765432103", { rut: "76543210-3", organizationId: "org1" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("rut_empresas/765432103")).toBe(false);
  });

  it("nunca borra el reclamo si el RUT lo tiene otra organización", async () => {
    store.set("organizaciones/org1", { nombre: "Uno", rut: "76543210-3", members: { u1: "owner" } });
    store.set("rut_empresas/765432103", { rut: "76543210-3", organizationId: "org2" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("rut_empresas/765432103")).toBe(true);
  });

  it("organización compartida: el RUT sigue reclamado (la empresa sigue viva)", async () => {
    m.verificar.mockResolvedValue({ auth_time: ahoraS(), uid: "x2", organizationId: "org2" });
    store.set("organizaciones/org2", { nombre: "Dos", rut: "76543210-3", members: { x1: "owner", x2: "editor" } });
    store.set("rut_empresas/765432103", { rut: "76543210-3", organizationId: "org2" });
    const res = await llamar();
    expect(res.status).toBe(200);
    expect(hay("rut_empresas/765432103")).toBe(true);
  });
});
