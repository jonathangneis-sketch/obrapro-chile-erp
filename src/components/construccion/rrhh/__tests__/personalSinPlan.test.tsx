// @vitest-environment jsdom
/**
 * Directorio y matriz de asistencia de la obra: una lista que no se pudo leer
 * nunca se muestra como «no hay personal». Datos inventados.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  listarDotacion: vi.fn(),
  toast: { success: vi.fn(), error: vi.fn() },
  auth: { user: { uid: "u1" }, sesion: { organizationId: "org1" } },
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h.auth }));
vi.mock("@/lib/services/dotacionClient", () => ({ listarDotacion: h.listarDotacion }));
vi.mock("@/lib/services/rrhhDocumentosApplicationService", () => ({
  rrhhDocumentosApplicationService: {},
}));
vi.mock("@/lib/utils/firestoreTimestamp", () => ({ timestampDesdeFecha: vi.fn() }));
vi.mock("@/lib/repositories/RRHHRepo", () => ({
  RRHHRepository: class {
    getAsistenciaMensual = async () => null;
  },
}));

import {
  boton,
  desmontarTodo,
  montarPantalla,
  texto,
} from "@/components/engineering/sso/__tests__/domMinimo";
import { ErrorConsultaApi } from "@/lib/utils/errorConsultaApi";
import { DirectorioPersonalView } from "../DirectorioPersonalView";
import { MatrizAsistenciaView } from "../MatrizAsistenciaView";

const AVISO = "La lista de trabajadores viene con Capital Humano";
const VACIOS = /No hay personal asignado|No hay trabajadores asignados/;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  desmontarTodo();
  vi.restoreAllMocks();
});

describe.each([
  ["Directorio", DirectorioPersonalView],
  ["Matriz", MatrizAsistenciaView],
])("%s de la obra", (_nombre, Vista) => {
  it("plan sin Capital Humano: lo explica, sin aviso de falla ni «no hay»", async () => {
    h.listarDotacion.mockRejectedValue(new ErrorConsultaApi("x", 402));
    await montarPantalla(<Vista projectId="p1" />);
    await vi.waitFor(() => expect(texto()).toContain(AVISO));
    expect(texto()).not.toMatch(VACIOS);
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(boton("Fichar trabajador")).toBeNull();
    expect(boton("Guardar")?.disabled ?? true).toBe(true);
  });

  it("falla real: dice que no se pudo cargar, no «no hay»", async () => {
    h.listarDotacion.mockRejectedValue(new ErrorConsultaApi("x", 500));
    await montarPantalla(<Vista projectId="p1" />);
    await vi.waitFor(() => expect(texto()).toContain("No se pudo cargar"));
    expect(texto()).not.toMatch(VACIOS);
    expect(texto()).not.toContain(AVISO);
    expect(h.toast.error).toHaveBeenCalled();
  });

  it("sin trabajadores de verdad sigue diciendo que no hay", async () => {
    h.listarDotacion.mockResolvedValue([]);
    await montarPantalla(<Vista projectId="p1" />);
    await vi.waitFor(() => expect(texto()).toMatch(VACIOS));
  });
});
