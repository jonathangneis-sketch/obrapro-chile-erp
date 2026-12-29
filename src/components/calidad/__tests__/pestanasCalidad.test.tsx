// @vitest-environment jsdom
/** Pantalla Calidad completa con las pestañas reales; solo se simula Firestore. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  tab: null as string | null,
  rol: "editor",
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  crearNC: vi.fn(),
  emitir: new Map<string, (docs: Record<string, unknown>[], desdeCache?: boolean) => void>(),
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
  user: { uid: "u1", displayName: "Ana Prueba" },
}));
vi.mock("next/navigation", () => ({ useParams: () => ({ id: "p1" }), useSearchParams: () => new URLSearchParams(h.tab ? { tab: h.tab } : {}) }));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ user: h.user, loading: false, sesion: { organizationId: "org1", rolTenancy: h.rol, rolAplicacion: "ADMIN" } }),
}));
vi.mock("@/lib/services/noConformidadesService", () => ({
  noConformidadesService: { suscribir: () => () => {}, crear: h.crearNC },
}));
vi.mock("@/lib/services/presupuestoMaestroService", () => ({
  presupuestoMaestroService: { listPartidas: async () => [{ id: "pa1", codigo: "1.3", descripcion: "Losa", unidad: "m3", cantidad: 80 }] },
}));
vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => ({ ruta: p.join("/") }),
  doc: (c: { ruta: string }, id = "nuevo1") => ({ ruta: `${c.ruta}/${id}`, id }),
  setDoc: h.setDoc,
  updateDoc: h.updateDoc,
  getDocs: vi.fn(),
  deleteField: () => null,
  onSnapshot: (c: { ruta: string }, _o: unknown, ok: (s: unknown) => void) => {
    h.emitir.set(c.ruta.split("/").at(-1)!, (docs, desdeCache = false) =>
      ok({
        metadata: { fromCache: desdeCache },
        docs: docs.map(({ _pendiente, id, ...d }) => ({ id, data: () => d, metadata: { hasPendingWrites: !!_pendiente } })),
      }),
    );
    return () => {};
  },
}));

import CalidadPage from "@/app/dashboard/proyectos/[id]/calidad/page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let raiz: Root | null = null;

const texto = () => document.body.textContent ?? "";
const boton = (nombre: string) => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === nombre);
  if (!b) throw new Error(`No está el botón «${nombre}»`);
  return b;
};
const clic = (nombre: string) => act(async () => boton(nombre).click());
const escribir = (id: string, valor: string) =>
  act(async () => {
    const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!.call(el, valor);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
const abrir = async (tab: string | null, coleccion?: string, docs: Record<string, unknown>[] = [], desdeCache = false) => {
  h.tab = tab;
  const el = document.body.appendChild(document.createElement("div"));
  await act(async () => {
    raiz = createRoot(el);
    raiz.render(<CalidadPage />);
  });
  if (coleccion) await act(async () => h.emitir.get(coleccion)!(docs, desdeCache));
};

const BASE = { proyectoId: "p1", organizationId: "org1", creadoPor: "u1", creadoEn: "2026-01-10T12:00:00Z", actualizadoEn: "2026-01-10T12:00:00Z", partidaId: "pa1", partidaCodigo: "1.3", partidaNombre: "Losa" };
const CAMION = {
  ...BASE, id: "h1", fecha: "2026-01-10", hora: "09:00", ubicacion: "Piso 2", proveedor: "Proveedor Uno", guia: "123", tipoHormigon: "Según guía",
  volumenM3: 7.5, recepcion: "aceptado", responsable: "Jefe",
  probetas: { a: { id: "a", codigo: "P-1", edadDias: 7, resistenciaEspecificada: 25, resistenciaObtenida: 20, fechaResultado: "2026-01-17" } },
};
const PROTOCOLO = { ...BASE, id: "x1", tipo: "moldaje", ubicacion: "Muro", fecha: "2026-01-10", puntos: [{ id: "1", texto: "Limpio", resultado: "conforme" }] };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  h.rol = "editor";
  h.setDoc.mockReturnValue(new Promise(() => {}));
  h.updateDoc.mockReturnValue(new Promise(() => {}));
});
afterEach(() => {
  act(() => raiz?.unmount());
  raiz = null;
  document.body.innerHTML = "";
});

describe("pestañas de Calidad", () => {
  it("abre en No conformidades y deja pasar a las otras dos", async () => {
    await abrir(null);
    expect(document.querySelector("h1")?.textContent).toBe("No conformidades");
    await clic("Hormigones");
    expect(document.querySelector("h1")?.textContent).toBe("Hormigones");
    await clic("Protocolos");
    expect(document.querySelector("h1")?.textContent).toBe("Protocolos");
  });
  it("sin señal y sin datos en el equipo no afirma que la obra no tiene registros", async () => {
    await abrir("hormigones", "hormigonados", [], true);
    expect(texto()).toContain("Sin camiones guardados en este equipo");
    expect(texto()).not.toContain("Sin camiones registrados");
  });
  it("un usuario de solo lectura no ve botones de registro", async () => {
    h.rol = "lector";
    await abrir("hormigones", "hormigonados", [CAMION]);
    expect(texto()).toContain("Guía 123");
    expect(texto()).not.toContain("Registrar camión");
  });
});

describe("hormigones", () => {
  it("compara m³ aceptados con lo cubicado y marca lo pendiente de enviar", async () => {
    await abrir("hormigones", "hormigonados", [{ ...CAMION, _pendiente: true }]);
    expect(texto()).toContain("7,5 de 80 m³ cubicados");
    expect(texto()).toContain("Pendiente de enviar");
  });

  it("registra un camión sin señal: cierra el formulario sin esperar al servidor", async () => {
    await abrir("hormigones", "hormigonados", []);
    await clic("Registrar camión");
    await clic("Guardar");
    expect(h.setDoc).not.toHaveBeenCalled();
    expect(texto()).toContain("Elige la partida.");
    await escribir("h-partida", "pa1");
    for (const [id, v] of [["h-ubic", "Piso 2"], ["h-prov", "Proveedor Uno"], ["h-guia", "77"], ["h-tipo", "Según guía"], ["h-vol", "7,5"], ["h-resp", "Jefe"]])
      await escribir(id, v);
    await clic("Aceptado");
    await clic("Guardar");
    expect(h.setDoc.mock.calls[0][1]).toMatchObject({ guia: "77", volumenM3: 7.5, partidaId: "pa1", partidaNombre: "Losa", organizationId: "org1" });
    expect(document.getElementById("h-guia")).toBeNull();
  });

  it("si el servidor rechaza, lo dice con el nombre del registro y sin texto técnico", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let rechazar!: (e: unknown) => void;
    h.updateDoc.mockReturnValue(new Promise((_, r) => (rechazar = r)));
    await abrir("hormigones", "hormigonados", [CAMION]);
    await clic("Abrir");
    await clic("Corregir datos");
    await clic("Guardar");
    await act(async () => rechazar(Object.assign(new Error("PERMISSION_DENIED @ L713"), { code: "permission-denied" })));
    const mensaje = String(h.toast.error.mock.calls[0][0]);
    expect(mensaje).toContain("No se guardó «Hormigón guía 123»");
    expect(mensaje).not.toContain("PERMISSION_DENIED");
  });

  it("probeta bajo lo especificado: NC precargada y su número queda en la probeta", async () => {
    h.crearNC.mockResolvedValue({ id: "n1", numero: "NC-003" });
    await abrir("hormigones", "hormigonados", [CAMION]);
    await clic("Abrir");
    expect(texto()).toContain("No reemplaza la evaluación estadística");
    await clic("Crear no conformidad");
    expect((document.getElementById("nc-desc") as HTMLTextAreaElement).value).toContain("20 MPa a 7 días, menor que los 25 MPa");
    await escribir("nc-grav", "mayor");
    await escribir("nc-resp", "Jefe");
    await escribir("nc-fcomp", "2099-01-01");
    await clic("Registrar");
    expect(h.crearNC.mock.calls[0][1]).toMatchObject({ origen: "ensayo", gravedad: "mayor" });
    expect(h.updateDoc.mock.calls[0][1]).toMatchObject({ "noConformidades.a": "NC-003" });
  });

  it("con la NC ya creada no ofrece crear otra", async () => {
    await abrir("hormigones", "hormigonados", [{ ...CAMION, noConformidades: { a: "NC-003" } }]);
    await clic("Abrir");
    expect(texto()).toContain("No conformidad NC-003");
    expect(texto()).not.toContain("Crear no conformidad");
  });
});

describe("protocolos", () => {
  it("aprobar pide confirmación y guarda quién aprobó", async () => {
    await abrir("protocolos", "protocolos_calidad", [PROTOCOLO]);
    await clic("Revisar");
    await clic("Aprobar");
    expect(h.updateDoc).not.toHaveBeenCalled();
    await clic("Sí, aprobar");
    expect(h.updateDoc.mock.calls[0][1]).toMatchObject({ aprobadoPor: "u1", aprobadoPorNombre: "Ana Prueba" });
  });
  it("aprobado se abre solo para leer", async () => {
    await abrir("protocolos", "protocolos_calidad", [{ ...PROTOCOLO, aprobadoPor: "u9", aprobadoPorNombre: "Luis Prueba", aprobadoEn: "2026-01-10T12:00:00Z" }]);
    await clic("Ver");
    expect(texto()).toContain("Por Luis Prueba");
    expect(document.querySelector('[role="dialog"] input, [role="dialog"] textarea')).toBeNull();
    expect(texto()).not.toContain("Aprobar");
  });
  it("si otra persona lo aprueba mientras está abierto, deja de ser editable", async () => {
    await abrir("protocolos", "protocolos_calidad", [PROTOCOLO]);
    await clic("Revisar");
    await act(async () => h.emitir.get("protocolos_calidad")!([{ ...PROTOCOLO, aprobadoPor: "u9", aprobadoEn: "2026-01-10T12:00:00Z" }]));
    expect(document.querySelector('[role="dialog"] textarea')).toBeNull();
  });
  it("el ejemplo se ofrece como editable y agrega puntos sin borrar los escritos", async () => {
    await abrir("protocolos", "protocolos_calidad", []);
    await clic("Nuevo protocolo");
    await escribir("p-tipo", "enfierradura");
    await clic("Agregar punto");
    expect(texto()).toContain("Ejemplo editable, ajusta a tus especificaciones");
    await escribir("p-copiar", "ejemplo");
    expect(document.querySelectorAll('ol[aria-label="Puntos a revisar"] > li').length).toBe(6);
  });
  it("punto no conforme: guarda el protocolo y abre la NC precargada", async () => {
    await abrir("protocolos", "protocolos_calidad", [PROTOCOLO]);
    await clic("Revisar");
    await clic("No conforme");
    await clic("Guardar y crear no conformidad");
    expect(h.updateDoc.mock.calls[0][1].puntos[0]).toMatchObject({ resultado: "no_conforme" });
    expect((document.getElementById("nc-desc") as HTMLTextAreaElement).value).toContain("punto no conforme «Limpio»");
  });
});
