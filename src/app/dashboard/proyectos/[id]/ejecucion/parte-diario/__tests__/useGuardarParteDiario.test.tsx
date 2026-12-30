// @vitest-environment jsdom
/**
 * Regresión (QA reglas vs cliente, dic-2026, hallazgo A6): el SEGUNDO
 * «Guardar borrador» con fotos fallaba en Storage porque se volvía a subir la
 * misma foto a la misma ruta y storage.rules solo permite crear. Ahora, tras
 * subir una foto, el store guarda su ruta y suelta el archivo: el siguiente
 * guardado la referencia sin subirla otra vez.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  subir: vi.fn(),
  guardar: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), info: vi.fn(), error: h.toastError },
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { getIdToken: async () => "TOKEN" },
    sesion: { organizationId: "org1" },
  }),
}));
vi.mock("@/lib/services/storageService", () => ({ uploadParteDiarioFoto: h.subir }));
vi.mock("@/lib/services/parteDiarioService", () => ({ guardarParteDiario: h.guardar }));

import { useGuardarParteDiario } from "../useGuardarParteDiario";
import { useParteDiarioStore } from "../store";

function renderHook<T>(hook: () => T) {
  const result = { current: undefined as unknown as T };
  const el = document.createElement("div");
  let root: Root;
  function Probe() {
    result.current = hook();
    return null;
  }
  act(() => {
    root = createRoot(el);
    root.render(createElement(Probe));
  });
  return { result, unmount: () => act(() => root.unmount()) };
}

const archivo = { name: "obra.jpg", type: "image/jpeg" } as unknown as File;

beforeEach(() => {
  vi.clearAllMocks();
  act(() => {
    useParteDiarioStore.getState().reset();
    useParteDiarioStore.getState().agregarFoto({
      id: "f1",
      nombre: "obra.jpg",
      preview: "blob:x",
      tamanio: 10,
      file: archivo,
    });
  });
  let n = 0;
  h.subir.mockImplementation(async (_o: string, _p: string, _f: string, id: string) => ({
    ruta: `obras/org1/p1/parte-diario/2026-12-16/${id}-nueva${++n}.jpg`,
    bytes: 99,
    ancho: 10,
    alto: 20,
    tomadaEn: "2026-12-16T10:00:00.000Z",
    leyenda: "obra.jpg",
  }));
  h.guardar.mockResolvedValue("online");
  vi.stubGlobal("navigator", { onLine: true });
});
afterEach(() => vi.unstubAllGlobals());

const montar = () =>
  renderHook(() =>
    useGuardarParteDiario({ proyectoId: "p1", fechaStr: "2026-12-16", cerrado: false, setSaving: () => {} }),
  );

describe("useGuardarParteDiario — fotos y Storage de solo-crear", () => {
  it("primer guardado: sube la foto UNA vez y el parte referencia la ruta nueva", async () => {
    const { result } = montar();
    await act(async () => {
      await result.current.guardar();
    });
    expect(h.subir).toHaveBeenCalledTimes(1);
    const payload = h.guardar.mock.calls[0][2];
    expect(payload.clima.fotos).toHaveLength(1);
    expect(payload.clima.fotos[0].ruta).toBe("obras/org1/p1/parte-diario/2026-12-16/f1-nueva1.jpg");
  });

  it("segundo «Guardar borrador» en la misma sesión: NO vuelve a subir y conserva la misma ruta", async () => {
    const { result } = montar();
    await act(async () => {
      await result.current.guardar();
    });
    await act(async () => {
      await result.current.guardar();
    });
    expect(h.subir).toHaveBeenCalledTimes(1);
    expect(h.guardar).toHaveBeenCalledTimes(2);
    const segundo = h.guardar.mock.calls[1][2];
    expect(segundo.clima.fotos[0].ruta).toBe("obras/org1/p1/parte-diario/2026-12-16/f1-nueva1.jpg");
    expect(h.toastError).not.toHaveBeenCalled();
  });

  it("la foto queda marcada como subida en el store (ruta y sin archivo)", async () => {
    const { result } = montar();
    await act(async () => {
      await result.current.guardar();
    });
    const foto = useParteDiarioStore.getState().fotos[0];
    expect(foto.file).toBeUndefined();
    expect(foto.ruta).toBe("obras/org1/p1/parte-diario/2026-12-16/f1-nueva1.jpg");
    expect(foto.preview).toBe("blob:x");
  });

  it("si el guardado del parte falla tras subir, el reintento reutiliza la foto ya subida (no choca en Storage)", async () => {
    h.guardar.mockRejectedValueOnce(new Error("sin red"));
    const { result } = montar();
    await act(async () => {
      await result.current.guardar();
    });
    expect(h.toastError).toHaveBeenCalledTimes(1);
    await act(async () => {
      await result.current.guardar();
    });
    expect(h.subir).toHaveBeenCalledTimes(1);
    expect(h.guardar).toHaveBeenCalledTimes(2);
  });

  it("una foto agregada después del primer guardado sí se sube, y la anterior no", async () => {
    const { result } = montar();
    await act(async () => {
      await result.current.guardar();
    });
    act(() => {
      useParteDiarioStore.getState().agregarFoto({
        id: "f2",
        nombre: "otra.jpg",
        preview: "blob:y",
        tamanio: 5,
        file: archivo,
      });
    });
    await act(async () => {
      await result.current.guardar();
    });
    expect(h.subir).toHaveBeenCalledTimes(2);
    expect(h.subir.mock.calls[1][3]).toBe("f2");
    expect(h.guardar.mock.calls[1][2].clima.fotos).toHaveLength(2);
  });
});

describe("useGuardarParteDiario — resultado para «Cerrar»", () => {
  it("devuelve true solo cuando el servidor guardó; false si quedó en cola o falló", async () => {
    const { result } = montar();
    let r: boolean | undefined;
    await act(async () => {
      r = await result.current.guardar();
    });
    expect(r).toBe(true);

    h.guardar.mockResolvedValueOnce("queued");
    await act(async () => {
      r = await result.current.guardar();
    });
    expect(r).toBe(false);

    h.guardar.mockRejectedValueOnce(new Error("sin red"));
    await act(async () => {
      r = await result.current.guardar();
    });
    expect(r).toBe(false);
  });
});
