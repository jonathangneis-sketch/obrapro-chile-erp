import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => ({
  fb: { storage: {} as unknown, db: {} as unknown },
  task: null as null | {
    on: (ev: string, prog: (s: unknown) => void, err: (e: unknown) => void, done: () => Promise<void>) => void;
    snapshot: { ref: unknown };
  },
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  deleteObject: vi.fn(),
  getDownloadURL: vi.fn(),
  onSnapshot: vi.fn(),
  where: vi.fn((c: string, op: string, v: string) => ({ c, op, v })),
  authFetch: vi.fn(),
}));

vi.mock("@/lib/utils/authFetch", () => ({
  authFetch: h.authFetch,
  mensajeDeError: async (res: Response, porDefecto: string) => {
    try {
      const j = (await res.json()) as { error?: string };
      return j?.error || porDefecto;
    } catch {
      return porDefecto;
    }
  },
}));

vi.mock("@/lib/firebase", () => ({
  get db() {
    return h.fb.db;
  },
}));
vi.mock("@/lib/firebaseStorage", () => ({
  get storage() {
    return h.fb.storage;
  },
}));
vi.mock("firebase/storage", () => ({
  ref: (_s: unknown, path: string) => ({ _path: path }),
  uploadBytesResumable: () => h.task,
  getDownloadURL: h.getDownloadURL,
  deleteObject: h.deleteObject,
}));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, path: string) => ({ _path: path }),
  doc: (_db: unknown, path: string, id: string) => ({ _path: `${path}/${id}` }),
  query: (c: unknown, w: unknown) => ({ c, w }),
  where: h.where,
  orderBy: vi.fn(),
  setDoc: h.setDoc,
  deleteDoc: h.deleteDoc,
  onSnapshot: h.onSnapshot,
}));

import { cdeService } from "../cdeService";

const archivo = (name = "plano.pdf", type = "application/pdf", size = 1.5 * 1024 * 1024) => ({ name, type, size }) as unknown as File;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  h.fb.storage = {};
  h.fb.db = {};
  h.getDownloadURL.mockResolvedValue("https://dl/plano.pdf");
  h.setDoc.mockResolvedValue(undefined);
  h.deleteObject.mockResolvedValue(undefined);
  h.deleteDoc.mockResolvedValue(undefined);
});

function tareaQue(modo: "ok" | "error", progreso?: { bytesTransferred: number; totalBytes: number }) {
  h.task = {
    snapshot: { ref: { _path: "ref" } },
    on: (_ev, prog, err, done) => {
      if (progreso) prog(progreso);
      if (modo === "error") err(new Error("cuota excedida"));
      else void done();
    },
  };
}

describe("uploadDocument", () => {
  it("sin Firebase inicializado falla con mensaje claro", async () => {
    h.fb.storage = null;
    await expect(cdeService.uploadDocument("p1", "carpeta1", archivo())).rejects.toThrow("Firebase no inicializado");
  });

  it("sube a la ruta del proyecto, deja el documento Pendiente y guarda su metadata", async () => {
    tareaQue("ok");
    const r = await cdeService.uploadDocument("p1", "carpeta1", archivo());
    expect(r).toMatchObject({
      folderId: "carpeta1",
      nombre: "plano.pdf",
      tipo: "PDF",
      estado: "Pendiente",
      tamanio: "1.5 MB",
      storagePath: expect.stringMatching(/^proyectos\/p1\/cde\/carpeta1\/[^/]+_plano\.pdf$/),
    });
    // Ya no se guarda una URL de descarga con token permanente.
    expect(r).not.toHaveProperty("storageUrl");
    expect(h.getDownloadURL).not.toHaveBeenCalled();
    expect(r.storagePath).toBe(`proyectos/p1/cde/carpeta1/${r.id}_plano.pdf`);
    expect(r.fecha).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(h.setDoc).toHaveBeenCalledWith({ _path: `proyectos/p1/cde_documentos/${r.id}` }, r);
  });

  it("la fecha de subida es la de Chile, no la UTC", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-15T02:30:00Z")); // 23:30 del 14 en Chile
    try {
      tareaQue("ok");
      const r = await cdeService.uploadDocument("p1", "carpeta1", archivo());
      expect(r.fecha).toBe("2026-11-14");
    } finally {
      vi.useRealTimers();
    }
  });

  it("informa el avance en porcentaje", async () => {
    tareaQue("ok", { bytesTransferred: 25, totalBytes: 100 });
    const progreso = vi.fn();
    await cdeService.uploadDocument("p1", "c", archivo(), progreso);
    expect(progreso).toHaveBeenCalledWith(25);
  });

  it("tipo sin subtipo MIME usa lo que haya; vacío → FILE", async () => {
    tareaQue("ok");
    expect((await cdeService.uploadDocument("p1", "c", archivo("x.dwg", "image/vnd.dwg"))).tipo).toBe("VND.DWG");
    tareaQue("ok");
    expect((await cdeService.uploadDocument("p1", "c", archivo("x", ""))).tipo).toBe("FILE");
  });

  it("si la subida falla rechaza con el error y no escribe metadata", async () => {
    tareaQue("error");
    await expect(cdeService.uploadDocument("p1", "c", archivo())).rejects.toThrow("cuota excedida");
    expect(h.setDoc).not.toHaveBeenCalled();
  });

  it("si falla al guardar la metadata, rechaza (no queda como subido)", async () => {
    tareaQue("ok");
    h.setDoc.mockRejectedValue(new Error("permission-denied"));
    await expect(cdeService.uploadDocument("p1", "c", archivo())).rejects.toThrow("permission-denied");
  });
});

describe("subscribeToDocuments", () => {
  it("sin Firestore devuelve una función vacía para desuscribirse", () => {
    h.fb.db = null;
    expect(typeof cdeService.subscribeToDocuments("p1", "c", vi.fn())()).toBe("undefined");
    expect(h.onSnapshot).not.toHaveBeenCalled();
  });

  it("filtra por carpeta y entrega los documentos del más reciente al más antiguo", () => {
    const unsub = vi.fn();
    h.onSnapshot.mockReturnValue(unsub);
    const cb = vi.fn();
    expect(cdeService.subscribeToDocuments("p1", "carpeta1", cb)).toBe(unsub);
    const [q, ok, fallo] = h.onSnapshot.mock.calls[0];
    expect(q.c._path).toBe("proyectos/p1/cde_documentos");
    expect(q.w).toEqual({ c: "folderId", op: "==", v: "carpeta1" });
    ok({
      docs: [
        { data: () => ({ id: "a", fecha: "2026-10-01" }) },
        { data: () => ({ id: "b", fecha: "2026-11-05" }) },
        { data: () => ({ id: "c", fecha: "2026-10-20" }) },
      ],
    });
    expect(cb.mock.calls[0][0].map((d: { id: string }) => d.id)).toEqual(["b", "c", "a"]);
    fallo(new Error("x"));
    expect(console.error).toHaveBeenCalled();
  });
});

describe("updateDocumentStatus", () => {
  it("cambia solo el estado, con merge", async () => {
    await cdeService.updateDocumentStatus("p1", "d1", "Aprobado");
    expect(h.setDoc).toHaveBeenCalledWith({ _path: "proyectos/p1/cde_documentos/d1" }, { estado: "Aprobado" }, { merge: true });
  });

  it("sin Firestore no hace nada", async () => {
    h.fb.db = null;
    await cdeService.updateDocumentStatus("p1", "d1", "Aprobado");
    expect(h.setDoc).not.toHaveBeenCalled();
  });
});

describe("deleteDocument", () => {
  it("borra el archivo de Storage (misma ruta con la que se subió) y luego el registro", async () => {
    await cdeService.deleteDocument("p1", "d1", "plano.pdf", "carpeta1");
    expect(h.deleteObject).toHaveBeenCalledWith({ _path: "proyectos/p1/cde/carpeta1/d1_plano.pdf" });
    expect(h.deleteDoc).toHaveBeenCalledWith({ _path: "proyectos/p1/cde_documentos/d1" });
  });

  it("si el archivo ya no estaba en Storage igual borra el registro (no queda huérfano)", async () => {
    h.deleteObject.mockRejectedValue(new Error("object-not-found"));
    await cdeService.deleteDocument("p1", "d1", "plano.pdf", "carpeta1");
    expect(console.warn).toHaveBeenCalled();
    expect(h.deleteDoc).toHaveBeenCalled();
  });

  it("sin Firebase no hace nada", async () => {
    h.fb.storage = null;
    await cdeService.deleteDocument("p1", "d1", "x", "c");
    expect(h.deleteObject).not.toHaveBeenCalled();
    expect(h.deleteDoc).not.toHaveBeenCalled();
  });
});

describe("enlaceDescarga", () => {
  it("pide el enlace firmado a la API con la sesión", async () => {
    h.authFetch.mockResolvedValue(new Response(JSON.stringify({ url: "https://firmada" }), { status: 200 }));
    await expect(cdeService.enlaceDescarga("p 1", "d/1")).resolves.toBe("https://firmada");
    expect(h.authFetch).toHaveBeenCalledWith("/api/proyectos/p%201/cde/d%2F1");
  });

  it("si la API responde error, lanza su mensaje", async () => {
    h.authFetch.mockResolvedValue(
      new Response(JSON.stringify({ error: "Documento no encontrado." }), { status: 404 }),
    );
    await expect(cdeService.enlaceDescarga("p1", "d1")).rejects.toThrow("Documento no encontrado.");
  });

  it("si la respuesta no trae enlace, lanza un mensaje claro", async () => {
    h.authFetch.mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    await expect(cdeService.enlaceDescarga("p1", "d1")).rejects.toThrow("No se pudo abrir el documento.");
  });
});
