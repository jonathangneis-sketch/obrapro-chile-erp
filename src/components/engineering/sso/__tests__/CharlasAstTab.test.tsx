// @vitest-environment jsdom
/** Charlas y AST en pantalla. Datos inventados; sin Firestore real. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Ast, CharlaSeguridad } from "@/lib/domain/obra/prevencion";

const h = vi.hoisted(() => ({
  charlas: [] as unknown[],
  ast: [] as unknown[],
  guardarCharla: vi.fn(),
  guardarAst: vi.fn(),
  listarDotacion: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  auth: {
    user: { uid: "u1", displayName: "Jefe Prueba" },
    sesion: { organizationId: "org1", rolTenancy: "editor" },
  },
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h.auth }));
vi.mock("@/lib/services/dotacionClient", () => ({ listarDotacion: h.listarDotacion }));
vi.mock("@/lib/services/presupuestoMaestroService", () => ({
  presupuestoMaestroService: { listPartidas: async () => [{ id: "p1", codigo: "1.1", descripcion: "Moldaje" }] },
}));
vi.mock("@/lib/services/prevencionService", () => ({
  prevencionService: {
    suscribirCharlas: (_p: string, cb: (l: unknown[], c: boolean) => void) => (cb(h.charlas, false), () => {}),
    suscribirAst: (_p: string, cb: (l: unknown[], c: boolean) => void) => (cb(h.ast, false), () => {}),
    guardarCharla: h.guardarCharla,
    guardarAst: h.guardarAst,
  },
}));

import { ErrorConsultaApi } from "@/lib/utils/errorConsultaApi";
import CharlasAstTab from "../CharlasAstTab";
import { boton, campo, desmontarTodo, escribir, montarPantalla, texto, tocar } from "./domMinimo";

const iper = [
  { id: "i1", tarea: "Excavar", peligro: "Derrumbe", riesgo: "Atrapamiento", probabilidad: 3, consecuencia: 3, medidasControl: "Entibar", responsable: "", plazo: "", estado: "pendiente" },
] as const;
const montar = () => montarPantalla(<CharlasAstTab proyectoId="obra1" iperItems={[...iper]} />);

const charla = {
  id: "c1", fecha: "2026-01-05", hora: "08:00", tema: "Altura", relator: "R", duracionMin: 10, contenido: "",
  partidaId: null, partidaNombre: null, asistentes: [{ id: "t1", nombre: "Ana Uno" }], externos: [], dotacionTotal: 3,
  creadoEn: "2026-01-05T11:00:00Z", pendiente: true,
} as unknown as CharlaSeguridad;
const cerrado = {
  id: "a1", fecha: "2026-01-05", tarea: "Izar", responsable: "R", partidaId: null, partidaNombre: null,
  participantes: [{ id: "t1", nombre: "Ana Uno" }], externos: [], pasos: [{ paso: "a", peligro: "b", control: "c" }],
  estado: "cerrado", cerradoPorNombre: "Jefe Prueba", cerradoEn: "2026-01-05T15:00:00Z", creadoEn: "2026-01-05T11:00:00Z",
} as unknown as Ast;

beforeEach(() => {
  h.charlas = [];
  h.ast = [];
  h.auth.sesion.rolTenancy = "editor";
  h.listarDotacion.mockReset().mockResolvedValue([
    { id: "t1", nombres: "Ana", apellidos: "Uno", rut: "1-9", sueldoBase: 1 },
    { id: "t2", nombres: "Beto", apellidos: "Dos" },
    { id: "t3", nombres: "Caro", apellidos: "Tres" },
  ]);
  h.guardarCharla.mockReset().mockReturnValue({ id: "n", confirmacion: Promise.resolve() });
  h.guardarAst.mockReset().mockReturnValue({ id: "n", confirmacion: Promise.resolve() });
  Object.values(h.toast).forEach((f) => f.mockReset());
});
afterEach(desmontarTodo);

async function llenarCharla() {
  await escribir("Tema", "Trabajo en altura");
  await escribir("Relator", "Persona Uno");
  await escribir("Duración", "10");
}

describe("Charlas y AST", () => {
  it("registra una charla con dotación y muestra cuántos faltaron", async () => {
    await montar();
    await tocar("Registrar charla");
    await tocar(campo("Ana Uno"));
    expect(texto()).toContain("Faltaron 2 de 3 de la dotación.");
    await llenarCharla();
    await tocar("Guardar charla");
    const [obra, datos, autor] = h.guardarCharla.mock.calls[0];
    expect(obra).toBe("obra1");
    expect(datos.dotacionTotal).toBe(3);
    // Ni RUT ni sueldo, aunque la ficha los traiga.
    expect(datos.asistentes).toEqual([{ id: "t1", nombre: "Ana Uno" }]);
    expect(autor.organizationId).toBe("org1");
    expect(h.toast.success).toHaveBeenCalledWith("Charla guardada.");
    expect(boton("Guardar charla")).toBeNull();
  });

  it("no espera al servidor: sin confirmación el formulario igual se cierra y no dice «guardada»", async () => {
    h.guardarCharla.mockReturnValue({ id: "n", confirmacion: new Promise(() => {}) });
    await montar();
    await tocar("Registrar charla");
    await tocar(campo("Ana Uno"));
    await llenarCharla();
    await tocar("Guardar charla");
    expect(boton("Guardar charla")).toBeNull();
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it("si el servidor rechaza, avisa y el aviso no se borra solo", async () => {
    h.guardarCharla.mockImplementation(() => ({ id: "n", confirmacion: Promise.reject({ code: "permission-denied" }) }));
    await montar();
    await tocar("Registrar charla");
    await tocar(campo("Ana Uno"));
    await llenarCharla();
    await tocar("Guardar charla");
    expect(h.toast.error).toHaveBeenCalledWith(expect.stringContaining("No se guardó"), { duration: Infinity });
  });

  it("sin dotación deja escribir externos y no calcula faltas", async () => {
    h.listarDotacion.mockRejectedValue(new Error("sin señal"));
    await montar();
    await tocar("Registrar charla");
    expect(texto()).toContain("No se pudo leer la dotación");
    await tocar("Externo o subcontrato");
    await escribir("Nombre del externo 1", "Externo Uno");
    await escribir("Empresa del externo 1", "Sub SpA");
    await llenarCharla();
    await tocar("Guardar charla");
    expect(h.guardarCharla.mock.calls[0][1]).toMatchObject({
      dotacionTotal: null,
      externos: [{ nombre: "Externo Uno", empresa: "Sub SpA" }],
    });
  });

  it("plan sin Capital Humano: lo explica sin decir que falló y deja escribir a mano", async () => {
    h.listarDotacion.mockRejectedValue(new ErrorConsultaApi("x", 402));
    h.charlas = [charla];
    await montar();
    await tocar("Registrar charla");
    expect(texto()).toContain("La lista de trabajadores viene con Capital Humano");
    expect(texto()).not.toContain("No se pudo leer la dotación");
    // Las personas de registros anteriores siguen disponibles.
    expect(campo("Ana Uno")).toBeTruthy();
    await tocar("Externo o subcontrato");
    await escribir("Nombre del externo 1", "Externo Uno");
    await llenarCharla();
    await tocar("Guardar charla");
    expect(h.guardarCharla.mock.calls[0][1]).toMatchObject({ dotacionTotal: null });
  });

  it("muestra lo pendiente de enviar y las faltas de cada charla", async () => {
    h.charlas = [charla];
    await montar();
    expect(texto()).toContain("Pendiente de enviar");
    expect(texto()).toContain("Faltaron 2 de 3.");
  });

  it("AST: trae el riesgo desde la IPER y pide confirmar el cierre", async () => {
    await montar();
    await tocar("Nuevo AST");
    await tocar(campo("Beto Dos"));
    await escribir("Tarea a realizar", "Zanja");
    await escribir("Responsable", "Persona Dos");
    await escribir("Traer desde la matriz IPER", "i1");
    expect(campo("Control").value).toBe("Entibar");
    await tocar("Cerrar AST");
    expect(h.guardarAst).not.toHaveBeenCalled();
    await tocar("Confirmar cierre");
    expect(h.guardarAst.mock.calls[0][3]).toEqual({ actual: undefined, cerrar: true });
  });

  it("un AST cerrado muestra quién lo cerró, no se edita y se copia sin participantes", async () => {
    h.ast = [cerrado];
    await montar();
    expect(texto()).toContain("Cerrado por Jefe Prueba");
    expect(boton("Editar o cerrar")).toBeNull();
    await tocar("Copiar a hoy");
    await tocar("Guardar borrador");
    expect(h.guardarAst.mock.calls[0][1]).toMatchObject({ tarea: "Izar", participantes: [] });
    expect(h.guardarAst.mock.calls[0][3].actual).toBeUndefined();
  });

  it("un lector no ve acciones de escritura", async () => {
    h.auth.sesion.rolTenancy = "lector";
    h.charlas = [charla];
    await montar();
    expect(boton("Registrar charla")).toBeNull();
    expect(boton("Corregir")).toBeNull();
  });
});
