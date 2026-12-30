import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const h = vi.hoisted(() => ({
  fb: { isFirebaseReady: true, currentUser: null as null | { uid: string; getIdToken: () => Promise<string> } },
  docs: {} as Record<string, unknown>,
  getDocError: false,
  queryDocs: [] as { id: string; data: () => unknown }[],
  queryError: false,
  setDoc: vi.fn(),
  cache: new Map<string, unknown>(),
}));

vi.mock("@/lib/firebase", () => ({
  db: {},
  get isFirebaseReady() {
    return h.fb.isFirebaseReady;
  },
  get auth() {
    return { currentUser: h.fb.currentUser };
  },
}));
vi.mock("firebase/firestore", () => ({
  doc: (_db: unknown, ...segs: string[]) => ({ _path: segs.join("/") }),
  collection: (_db: unknown, name: string) => ({ _path: name }),
  query: (c: unknown, w: unknown) => ({ c, w }),
  where: (campo: string, op: string, v: unknown) => ({ campo, op, v }),
  getDoc: async (ref: { _path: string }) => {
    if (h.getDocError) throw new Error("red");
    const d = h.docs[ref._path];
    return { exists: () => d !== undefined, data: () => d };
  },
  getDocs: async () => {
    if (h.queryError) throw new Error("denegado");
    return { docs: h.queryDocs };
  },
  setDoc: h.setDoc,
  serverTimestamp: () => "TS",
}));
vi.mock("@/lib/utils/storage", () => ({
  safeGetItem: (k: string, def: unknown) => (h.cache.has(k) ? h.cache.get(k) : def),
  safeSetItem: (k: string, v: unknown) => void h.cache.set(k, v),
}));

import { organizacionService } from "../organizacionService";

const user = (over: Record<string, unknown> = {}) => ({ uid: "u1", displayName: "Ana Pérez", isAnonymous: false, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  h.fb.isFirebaseReady = true;
  h.fb.currentUser = null;
  h.getDocError = false;
  h.queryError = false;
  h.queryDocs = [];
  h.cache.clear();
  for (const k of Object.keys(h.docs)) delete h.docs[k];
});
afterEach(() => vi.unstubAllGlobals());

describe("asegurarOrgPersonal", () => {
  it("devuelve la sesión del dueño de su organización personal", async () => {
    const s = await organizacionService.asegurarOrgPersonal(user());
    expect(s).toMatchObject({ uid: "u1", organizationId: "org_u1", rolTenancy: "owner", rolAplicacion: "SUPER_ADMIN" });
  });

  it("crea el documento solo si no existe (idempotente en cada login)", async () => {
    await organizacionService.asegurarOrgPersonal(user());
    expect(h.setDoc).toHaveBeenCalledTimes(1);
    expect(h.setDoc.mock.calls[0][0]._path).toBe("organizaciones/org_u1");
    expect(h.setDoc.mock.calls[0][1]).toMatchObject({ tipo: "personal", nombre: "Ana Pérez (Personal)", members: { u1: "owner" } });

    h.setDoc.mockClear();
    h.docs["organizaciones/org_u1"] = { id: "org_u1", nombre: "Ya existía" };
    await organizacionService.asegurarOrgPersonal(user());
    expect(h.setDoc).not.toHaveBeenCalled();
    expect((h.cache.get("obrapro_org_u1") as { nombre: string }).nombre).toBe("Ya existía");
  });

  it("sin nombre usa «Mi Espacio Personal»", async () => {
    await organizacionService.asegurarOrgPersonal(user({ displayName: null }));
    expect(h.setDoc.mock.calls[0][1].nombre).toBe("Mi Espacio Personal");
  });

  it("modo demo e invitados anónimos: organización efímera local, sin escribir en Firestore", async () => {
    h.fb.isFirebaseReady = false;
    await organizacionService.asegurarOrgPersonal(user());
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(h.cache.has("obrapro_org_u1")).toBe(true);

    h.fb.isFirebaseReady = true;
    const s = await organizacionService.asegurarOrgPersonal(user({ uid: "anon1", isAnonymous: true }));
    expect(h.setDoc).not.toHaveBeenCalled();
    expect((h.cache.get("obrapro_org_anon1") as { esInvitado?: boolean }).esInvitado).toBe(true);
    expect(s.organizationId).toBe("org_anon1");
  });

  it("si Firestore falla no bloquea el ingreso: sigue con la sesión local y avisa", async () => {
    h.getDocError = true;
    const s = await organizacionService.asegurarOrgPersonal(user());
    expect(s.organizationId).toBe("org_u1");
    expect(console.warn).toHaveBeenCalled();
  });
});

describe("obtener", () => {
  it("devuelve la organización (la del claim, no derivada del uid) y la deja en caché", async () => {
    h.docs["organizaciones/empresa_x"] = { id: "empresa_x", nombre: "Constructora X" };
    expect((await organizacionService.obtener("empresa_x"))?.nombre).toBe("Constructora X");
    expect(h.cache.has("obrapro_org_empresa_x")).toBe(true);
  });

  it("no existe → null; error de red → la última copia local; demo → solo la copia local", async () => {
    expect(await organizacionService.obtener("nada")).toBeNull();
    h.cache.set("obrapro_org_o1", { id: "o1", nombre: "Local" });
    h.getDocError = true;
    expect((await organizacionService.obtener("o1"))?.nombre).toBe("Local");
    h.getDocError = false;
    h.fb.isFirebaseReady = false;
    expect((await organizacionService.obtener("o1"))?.nombre).toBe("Local");
    expect(await organizacionService.obtener("otra")).toBeNull();
  });
});

describe("listarWorkspacesDeUsuario", () => {
  it("modo demo: solo el espacio personal", async () => {
    h.fb.isFirebaseReady = false;
    const r = await organizacionService.listarWorkspacesDeUsuario("u1", "Ana");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: "org_u1", tipo: "personal", nombre: "Ana (Personal)" });
  });

  it("camino principal: lista del servidor con el token del usuario", async () => {
    h.fb.currentUser = { uid: "u1", getIdToken: async () => "TOK" };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        workspaces: [
          { id: "empresa_1", nombre: "Constructora Sur", tipo: "empresa", rut: "76.123.456-7", rol: "admin" },
          { id: "org_u1", nombre: "Ana (Personal)", tipo: "personal", rol: "owner" },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const r = await organizacionService.listarWorkspacesDeUsuario("u1", "Ana");
    expect(fetchMock).toHaveBeenCalledWith("/api/org/mis-organizaciones", { headers: { Authorization: "Bearer TOK" } });
    expect(r.map((o) => o.id)).toEqual(["empresa_1", "org_u1"]);
    expect(r[0]).toMatchObject({ rut: "76.123.456-7", members: { u1: "admin" } });
    expect(r[1]).not.toHaveProperty("rut");
  });

  it("si el servidor no responde cae a la consulta directa: personal primero y el resto alfabético", async () => {
    h.fb.currentUser = { uid: "u1", getIdToken: async () => "TOK" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    h.queryDocs = [
      { id: "empresa_z", data: () => ({ nombre: "Zeta", tipo: "empresa" }) },
      { id: "org_u1", data: () => ({ nombre: "Ana (Personal)", tipo: "personal" }) },
      { id: "empresa_a", data: () => ({ nombre: "Alfa", tipo: "empresa" }) },
    ];
    const r = await organizacionService.listarWorkspacesDeUsuario("u1", "Ana");
    expect(r.map((o) => o.id)).toEqual(["org_u1", "empresa_a", "empresa_z"]);
  });

  it("si en Firestore no figura la personal la agrega igual al principio", async () => {
    h.queryDocs = [{ id: "empresa_a", data: () => ({ nombre: "Alfa", tipo: "empresa" }) }];
    const r = await organizacionService.listarWorkspacesDeUsuario("u1", null);
    expect(r.map((o) => o.id)).toEqual(["org_u1", "empresa_a"]);
    expect(r[0].nombre).toBe("Mi Espacio Personal");
  });

  it("sin permisos o con error: nunca queda sin workspace (devuelve el personal)", async () => {
    h.queryError = true;
    const r = await organizacionService.listarWorkspacesDeUsuario("u1", "Ana");
    expect(r.map((o) => o.id)).toEqual(["org_u1"]);
  });

  it("el servidor responde vacío → consulta directa; si el usuario de la sesión es otro no se llama al servidor", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    h.fb.currentUser = { uid: "otro", getIdToken: async () => "T" };
    await organizacionService.listarWorkspacesDeUsuario("u1", "Ana");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("crearEmpresa", () => {
  it("crea la empresa por el servidor (RUT validado y único), nunca escribiendo Firestore desde el navegador", async () => {
    h.fb.currentUser = { uid: "u1", getIdToken: async () => "T" };
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, organizationId: "empresa_u1_1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const org = await organizacionService.crearEmpresa("u1", { nombre: "Obras Sur", rut: "76.123.456-0", giro: "Construcción" } as never);
    expect(fetchMock).toHaveBeenCalledWith("/api/org/crear", expect.objectContaining({ method: "POST" }));
    const cuerpo = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
    expect(cuerpo).toMatchObject({ tipoCuenta: "empresa", nombre: "Obras Sur", rut: "76123456-0" });
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(org).toMatchObject({ id: "empresa_u1_1", tipo: "empresa", members: { u1: "owner" }, rut: "76123456-0", giro: "Construcción" });
    expect(h.cache.has("obrapro_org_empresa_u1_1")).toBe(true);
  });

  it("sin RUT válido no llama al servidor", async () => {
    h.fb.currentUser = { uid: "u1", getIdToken: async () => "T" };
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(organizacionService.crearEmpresa("u1", { nombre: "Obras Sur" } as never)).rejects.toThrow(/RUT/);
    await expect(
      organizacionService.crearEmpresa("u1", { nombre: "Obras Sur", rut: "76.123.456-7" } as never),
    ).rejects.toThrow(/RUT/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("muestra el motivo del servidor (por ejemplo, RUT ya registrado)", async () => {
    h.fb.currentUser = { uid: "u1", getIdToken: async () => "T" };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "Ese RUT ya está registrado", codigo: "RUT_DUPLICADO" }), { status: 409 })),
    );
    await expect(
      organizacionService.crearEmpresa("u1", { nombre: "Obras Sur", rut: "76.123.456-0" } as never),
    ).rejects.toThrow("Ese RUT ya está registrado");
  });

  it("en modo demo solo queda en la copia local", async () => {
    h.fb.isFirebaseReady = false;
    const org = await organizacionService.crearEmpresa("u1", { nombre: "Obras Sur" } as never);
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(org).not.toHaveProperty("rut");
    expect(h.cache.has(`obrapro_org_${org.id}`)).toBe(true);
  });
});
