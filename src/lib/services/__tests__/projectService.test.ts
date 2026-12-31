import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  listByOrganization: vi.fn(),
  listByUserId: vi.fn(),
  docs: {} as Record<string, unknown>,
  getDocError: null as unknown,
  setDocError: null as unknown,
  setDoc: vi.fn(),
  batchSet: vi.fn(),
  batchCommit: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {}, auth: { currentUser: { uid: "u1" } } }));
vi.mock("@/lib/repositories/ProjectRepository", () => ({
  ProjectRepository: class {
    listByOrganization = (...a: unknown[]) => h.listByOrganization(...a);
    listByUserId = (...a: unknown[]) => h.listByUserId(...a);
  },
}));
vi.mock("firebase/firestore", () => ({
  doc: (...args: unknown[]) => {
    const first = args[0] as { _path?: string };
    if (first && typeof first === "object" && "_path" in first) return { _path: `${first._path}/auto` };
    return { _path: (args.slice(1) as string[]).join("/") };
  },
  collection: (_db: unknown, ruta: string) => ({ _path: ruta }),
  getDoc: async (ref: { _path: string }) => {
    if (h.getDocError) throw h.getDocError;
    const d = h.docs[ref._path];
    return { id: ref._path.split("/").pop(), exists: () => d !== undefined, data: () => d };
  },
  setDoc: async (ref: { _path: string }, data: unknown, opts: unknown) => {
    if (h.setDocError) throw h.setDocError;
    h.setDoc(ref._path, data, opts);
  },
  writeBatch: () => ({ set: h.batchSet, commit: h.batchCommit }),
  serverTimestamp: () => "TS",
}));

import { projectService } from "../projectService";

const proy = (id: string, extra: Record<string, unknown> = {}) => ({ id, nombre: `Obra ${id}`, organizationId: "org1", ...extra });

beforeEach(() => {
  vi.clearAllMocks();
  h.listByOrganization.mockResolvedValue([]);
  h.listByUserId.mockResolvedValue([]);
  h.getDocError = null;
  h.setDocError = null;
  h.batchCommit.mockResolvedValue(undefined);
  for (const k of Object.keys(h.docs)) delete h.docs[k];
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("listByOrganization (tenancy)", () => {
  it("sin organizationId no consulta nada: una query sin acotar está prohibida por las reglas", async () => {
    expect(await projectService.listByOrganization("")).toEqual([]);
    expect(h.listByOrganization).not.toHaveBeenCalled();
    expect(h.listByUserId).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it("devuelve los proyectos de la organización y no consulta el puente legado sin uid", async () => {
    h.listByOrganization.mockResolvedValue([proy("a"), proy("b")]);
    const r = await projectService.listByOrganization("org1");
    expect(r.map((p) => p.id)).toEqual(["a", "b"]);
    expect(h.listByOrganization).toHaveBeenCalledWith("org1");
    expect(h.listByUserId).not.toHaveBeenCalled();
  });

  it("el puente legado suma solo documentos sin organizationId y sin duplicar los ya migrados", async () => {
    h.listByOrganization.mockResolvedValue([proy("a"), proy("b")]);
    h.listByUserId.mockResolvedValue([
      proy("b", { organizationId: undefined, userId: "u1" }), // ya está migrado: no se repite
      { id: "c", nombre: "Obra c", organizationId: "", userId: "u1" }, // legado puro
      { id: "d", nombre: "Obra d", userId: "u1" } as never, // legado sin el campo
    ]);
    const r = await projectService.listByOrganization("org1", "u1");
    expect(r.map((p) => p.id)).toEqual(["a", "b", "c", "d"]);
    // el puente legado también va acotado por organización (las reglas lo exigen)
    expect(h.listByUserId).toHaveBeenCalledWith("u1", "org1");
  });

  it("un proyecto del mismo usuario que pertenece a OTRA organización no se cuela por el puente legado", async () => {
    h.listByOrganization.mockResolvedValue([proy("a")]);
    h.listByUserId.mockResolvedValue([proy("x", { organizationId: "otraOrg", userId: "u1" })]);
    const r = await projectService.listByOrganization("org1", "u1");
    expect(r.map((p) => p.id)).toEqual(["a"]);
  });

  it("si la consulta principal falla devuelve lista vacía y lo registra (no rompe la pantalla)", async () => {
    h.listByOrganization.mockRejectedValue(new Error("permission-denied"));
    expect(await projectService.listByOrganization("org1")).toEqual([]);
    expect(console.error).toHaveBeenCalled();
  });

  // Cada consulta maneja su propio error. Que falle solo el puente legado
  // (obsoleto, a eliminar en el «Paso 4») no debe vaciar el portafolio real de la
  // organización, que ya se había leído bien: se devuelve `propios` y se
  // registra el fallo del puente.
  it("si falla solo el puente legado, igual devuelve los proyectos de la organización", async () => {
    h.listByOrganization.mockResolvedValue([proy("a"), proy("b")]);
    h.listByUserId.mockRejectedValue(new Error("falta índice userId"));
    const r = await projectService.listByOrganization("org1", "u1");
    expect(r.map((p) => p.id)).toEqual(["a", "b"]);
    expect(console.error).toHaveBeenCalledTimes(1); // el fallo del puente queda registrado
  });

  it("si falla la consulta principal pero responde el puente, conserva los legados (sin los ya migrados) y registra el fallo", async () => {
    h.listByOrganization.mockRejectedValue(new Error("permission-denied"));
    h.listByUserId.mockResolvedValue([
      proy("m", { userId: "u1" }), // ya migrado: pertenece a la organización, no es legado
      { id: "c", nombre: "Obra c", userId: "u1" } as never, // legado puro
    ]);
    const r = await projectService.listByOrganization("org1", "u1");
    expect(r.map((p) => p.id)).toEqual(["c"]);
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it("si fallan las dos consultas devuelve lista vacía y registra cada fallo", async () => {
    h.listByOrganization.mockRejectedValue(new Error("permission-denied"));
    h.listByUserId.mockRejectedValue(new Error("falta índice userId"));
    expect(await projectService.listByOrganization("org1", "u1")).toEqual([]);
    expect(console.error).toHaveBeenCalledTimes(2);
  });
});

describe("listByUser (legado)", () => {
  it("sin userId no consulta", async () => {
    expect(await projectService.listByUser("")).toEqual([]);
    expect(h.listByUserId).not.toHaveBeenCalled();
  });

  it("con error devuelve vacío", async () => {
    h.listByUserId.mockRejectedValue(new Error("boom"));
    expect(await projectService.listByUser("u1")).toEqual([]);
  });

  it("con uid consulta por usuario", async () => {
    h.listByUserId.mockResolvedValue([proy("a")]);
    expect((await projectService.listByUser("u1")).map((p) => p.id)).toEqual(["a"]);
  });

  it("con organizationId la consulta por usuario va acotada por organización", async () => {
    h.listByUserId.mockResolvedValue([proy("a")]);
    await projectService.listByUser("u1", "org1");
    expect(h.listByUserId).toHaveBeenCalledWith("u1", "org1");
  });
});

describe("getProjectDetails", () => {
  it("devuelve el id del documento junto a sus datos", async () => {
    h.docs["proyectos/p1"] = { nombre: "Obra 1", organizationId: "org1" };
    expect(await projectService.getProjectDetails("p1")).toEqual({ id: "p1", nombre: "Obra 1", organizationId: "org1" });
  });

  it("proyecto inexistente → null", async () => {
    expect(await projectService.getProjectDetails("nada")).toBeNull();
  });

  it("un error de lectura (por ejemplo, permiso denegado) da null y se registra", async () => {
    h.getDocError = { code: "permission-denied" };
    expect(await projectService.getProjectDetails("p1")).toBeNull();
    expect(console.error).toHaveBeenCalled();
  });
});

describe("saveProjectDetails (campos protegidos por las reglas)", () => {
  it("elimina userId, organizationId, id y creadoEn del payload y sella actualizadoEn", async () => {
    const ok = await projectService.saveProjectDetails("p1", {
      nombre: "Nuevo nombre",
      userId: "intruso",
      organizationId: "otraOrg",
      id: "otro",
      creadoEn: "2020-01-01",
    } as never);
    expect(ok).toBe(true);
    expect(h.setDoc).toHaveBeenCalledTimes(1);
    const [ruta, datos, opts] = h.setDoc.mock.calls[0];
    expect(ruta).toBe("proyectos/p1");
    expect(datos).toEqual({ nombre: "Nuevo nombre", actualizadoEn: "TS" });
    expect(opts).toEqual({ merge: true });
  });

  it("no muta el objeto que recibe", async () => {
    const entrada = { nombre: "X", userId: "u1" };
    await projectService.saveProjectDetails("p1", entrada as never);
    expect(entrada).toEqual({ nombre: "X", userId: "u1" });
  });

  it("si Firestore falla, el error SÍ sube al llamador (guardar no puede fallar en silencio)", async () => {
    h.setDocError = new Error("permission-denied");
    await expect(projectService.saveProjectDetails("p1", { nombre: "X" })).rejects.toThrow("permission-denied");
  });
});

describe("saveGasData / saveThermalData", () => {
  it("cada especialidad escribe solo su propio campo versionado", async () => {
    await projectService.saveGasData("p1", { a: 1 });
    await projectService.saveThermalData("p1", { b: 2 });
    expect(h.setDoc.mock.calls[0]).toEqual(["proyectos/p1", { gas_v3: { a: 1 }, actualizadoEn: "TS" }, { merge: true }]);
    expect(h.setDoc.mock.calls[1]).toEqual(["proyectos/p1", { termico_v1: { b: 2 }, actualizadoEn: "TS" }, { merge: true }]);
  });

  it("propagan el error de escritura", async () => {
    h.setDocError = new Error("offline");
    await expect(projectService.saveGasData("p1", {})).rejects.toThrow("offline");
    await expect(projectService.saveThermalData("p1", {})).rejects.toThrow("offline");
  });
});

describe("saveProjectSnapshot (un solo batch con auditoría atómica)", () => {
  it("escribe las especialidades presentes y su auditoría en el mismo batch", async () => {
    const ok = await projectService.saveProjectSnapshot("p1", { electrico: { c: 1 }, gas: { g: 1 }, termico: null, geometrico: undefined });
    expect(ok).toBe(true);
    expect(h.batchSet).toHaveBeenCalledTimes(2);

    const [refProyecto, payload, opts] = h.batchSet.mock.calls[0];
    expect(refProyecto._path).toBe("proyectos/p1");
    expect(payload).toEqual({ actualizadoEn: "TS", electrico_v1: { c: 1 }, gas_v3: { g: 1 } });
    expect(opts).toEqual({ merge: true });

    const [refAuditoria, auditoria] = h.batchSet.mock.calls[1];
    expect(refAuditoria._path).toBe("proyectos/p1/audit_logs/auto");
    expect(auditoria).toEqual({ action: "PROJECT_SNAPSHOT", specialties: ["electrico", "gas"], userId: "u1", timestamp: "TS" });
    expect(h.batchCommit).toHaveBeenCalledTimes(1);
  });

  it("si el commit falla el error sube (no queda un snapshot a medias sin que nadie lo sepa)", async () => {
    h.batchCommit.mockRejectedValue(new Error("aborted"));
    await expect(projectService.saveProjectSnapshot("p1", { geometrico: { g: 1 } })).rejects.toThrow("aborted");
  });
});
