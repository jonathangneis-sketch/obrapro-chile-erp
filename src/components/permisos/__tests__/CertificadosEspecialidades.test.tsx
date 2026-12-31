// @vitest-environment jsdom
/** Certificados de especialidades: guardado sin esperar señal, rechazo visible y datos de sesión. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  emitir: null as null | ((s: unknown) => void),
  fallar: null as null | ((e: unknown) => void),
  toast: vi.fn(),
  rolTenancy: "owner",
  rolApp: "ADMIN",
  user: { uid: "u1" },
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => ({ ruta: p.join("/") }),
  doc: (c: { ruta: string }, id = "nuevo-id") => ({ ruta: `${c.ruta}/${id}` }),
  setDoc: h.setDoc,
  deleteDoc: h.deleteDoc,
  onSnapshot: (_c: unknown, _o: unknown, ok: (s: unknown) => void, mal: (e: unknown) => void) => {
    h.emitir = ok;
    h.fallar = mal;
    return () => {};
  },
}));
vi.mock("sonner", () => ({ toast: { error: h.toast } }));
vi.mock("@/hooks/usePartidasProyecto", () => ({
  usePartidasProyecto: () => ({ partidas: [{ id: "pt1", codigo: "7.1", descripcion: "Instalación eléctrica" }], loading: false, error: null }),
}));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    user: h.user,
    loading: false,
    sesion: { organizationId: "org-1", rolAplicacion: h.rolApp, rolTenancy: h.rolTenancy },
  }),
}));

import { CertificadosEspecialidades } from "../CertificadosEspecialidades";
import TarjetaTramite from "../TarjetaTramite";

const snap = (docs: Record<string, unknown>[], fromCache = false) => ({
  metadata: { fromCache },
  docs: docs.map(({ id, pendiente, ...datos }) => ({
    id,
    data: () => datos,
    metadata: { hasPendingWrites: pendiente === true },
  })),
});
let el: HTMLElement;
let root: Root;
beforeEach(async () => {
  h.setDoc.mockReset();
  h.toast.mockReset();
  h.rolTenancy = "owner";
  h.rolApp = "ADMIN";
  el = document.createElement("div");
  document.body.appendChild(el);
});
afterEach(() => {
  act(() => root.unmount());
  el.remove();
});
const montar = async () =>
  act(async () => {
    root = createRoot(el);
    root.render(<CertificadosEspecialidades proyectoId="p1" />);
  });
const boton = (t: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === t)!;
const escribir = async (id: string, valor: string) =>
  act(async () => {
    const i = document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
    const proto = i instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(i, valor);
    i.dispatchEvent(new Event(i instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });

describe("CertificadosEspecialidades", () => {
  it("guarda en la obra con datos de sesión y cierra sin esperar al servidor", async () => {
    h.setDoc.mockReturnValue(new Promise(() => {})); // sin señal: nunca responde
    await montar();
    await act(async () => h.emitir!(snap([])));
    await act(async () => boton("Agregar certificado").click());
    await escribir("cert-tipo", "TE1");
    await escribir("cert-numero", " 000123 ");
    await escribir("cert-partida", "pt1");
    await act(async () => boton("Guardar").click());

    const [ref, datos] = h.setDoc.mock.calls[0];
    expect(ref.ruta).toBe("proyectos/p1/certificados_obra/nuevo-id");
    expect(datos).toMatchObject({
      tipo: "TE1",
      especialidad: "Electricidad",
      numero: "000123",
      partidaId: "pt1",
      partidaNombre: "7.1 · Instalación eléctrica",
      organizationId: "org-1",
      creadoPor: "u1",
    });
    expect(datos).not.toHaveProperty("fechaVencimiento");
    expect(Object.values(datos)).not.toContain(undefined);
    expect(document.getElementById("cert-tipo")).toBeNull();
  });

  it("si el servidor rechaza, avisa", async () => {
    h.setDoc.mockRejectedValue(new Error("permission-denied"));
    await montar();
    await act(async () => h.emitir!(snap([])));
    await act(async () => boton("Agregar certificado").click());
    await escribir("cert-tipo", "TC6");
    await act(async () => boton("Guardar").click());
    expect(h.toast).toHaveBeenCalledTimes(1);
  });

  it("marca lo pendiente de enviar y muestra el estado derivado", async () => {
    await montar();
    await act(async () =>
      h.emitir!(snap([{ id: "c1", tipo: "TE1", especialidad: "Electricidad", numero: "1", fechaEmision: "2020-01-01", fechaVencimiento: "2020-02-01", pendiente: true }])),
    );
    expect(el.textContent).toContain("Pendiente de enviar");
    expect(el.textContent).toContain("Vencido");
    expect(el.textContent).toContain("no tramita ni emite");
  });

  it("no afirma «sin certificados» con una copia local vacía ni con error", async () => {
    await montar();
    await act(async () => h.emitir!(snap([], true)));
    expect(el.textContent).not.toContain("Sin certificados registrados");
    await act(async () => h.fallar!(new Error("x")));
    expect(el.textContent).toContain("No se pudieron cargar");
  });

  it("un lector no puede agregar", async () => {
    h.rolTenancy = "lector";
    await montar();
    expect(boton("Agregar certificado")).toBeUndefined();
  });
});

it("el trámite permite escribir su vencimiento (lo usa el aviso de plazos del inicio)", async () => {
  const onActualizar = vi.fn();
  await act(async () => {
    root = createRoot(el);
    root.render(
      <TarjetaTramite
        abierto
        onToggle={() => {}}
        onEliminar={() => {}}
        onActualizar={onActualizar}
        tramite={{ id: "t1", nombre: "Otro trámite", entidad: "DOM", estado: "pendiente", fechaIngreso: "", fechaVencimiento: "", numero: "", notas: "", proyectoId: "p1" }}
      />,
    );
  });
  await escribir("tramite-t1-vencimiento", "2027-01-05");
  expect(onActualizar).toHaveBeenCalledWith("t1", "fechaVencimiento", "2027-01-05");
});

describe("borrado de certificados según el rol", () => {
  const botonEliminar = () =>
    [...el.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Eliminar");
  const uno = (creadoPor: string) => ({
    id: "c1", tipo: "TE1", especialidad: "Eléctrica", creadoPor, creadoEn: "2026-12-01", actualizadoEn: "2026-12-01",
    proyectoId: "p1", organizationId: "org-1",
  });

  it.each([
    ["JEFE_TERRENO", "otro", false],
    ["JEFE_TERRENO", "u1", true],
    ["GERENTE_PROYECTO", "otro", true],
  ])("%s con certificado creado por %s: ofrece eliminar = %s", async (rol, autor, esperado) => {
    h.rolApp = rol;
    await montar();
    act(() => h.emitir!(snap([uno(autor)])));
    expect(el.textContent).toContain("TE1");
    expect(botonEliminar() !== undefined).toBe(esperado);
  });
});
