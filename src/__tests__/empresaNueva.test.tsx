// @vitest-environment jsdom
/** Camino de la empresa que llega por primera vez: avisos de plan antes de llenar, sin errores falsos. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const h = vi.hoisted(() => ({
  plan: { plan: "free" as string, loading: false },
  proyectos: vi.fn(),
  toast: vi.fn(),
  error: vi.fn(),
  replace: vi.fn(),
  auth: {} as Record<string, unknown>,
  sub: {} as Record<string, unknown>,
  crearEspacio: vi.fn(),
  redireccion: vi.fn(),
  sesionFirebase: { actual: null as null | Record<string, unknown> },
}));
vi.mock("sonner", () => ({
  toast: Object.assign(h.toast, { error: h.error, success: vi.fn(), warning: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: h.replace }),
  useSearchParams: () => new URLSearchParams("token=t1"),
}));
vi.mock("next/link", () => ({
  default: ({ children, href }: { children?: unknown; href: string }) => createElement("a", { href }, children as never),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => h.auth }));
vi.mock("@/contexts/SubscriptionContext", () => ({ usePlanCompartido: () => h.plan }));
vi.mock("@/hooks/useSubscription", () => ({ useSubscription: () => h.sub }));
vi.mock("@/lib/repositories/ProyectoRepository", () => ({ ProyectoRepository: { getAll: h.proyectos } }));
vi.mock("firebase/auth", () => ({ sendEmailVerification: vi.fn() }));
vi.mock("@/lib/services/offlineQueueService", () => ({ getQueueLength: async () => 0, getAbandonedActions: async () => [] }));
vi.mock("@/lib/firebase", () => ({ auth: { get currentUser() { return h.sesionFirebase.actual; } }, db: {} }));
vi.mock("@/app/actions/onboardingActions", () => ({ createWorkspaceAction: h.crearEspacio }));
vi.mock("@/hooks/useRedireccionLogin", () => ({ useRedireccionLogin: h.redireccion }));
vi.mock("@/components/ui/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("framer-motion", () => ({
  AnimatePresence: ({ children }: { children: unknown }) => children,
  motion: { div: ({ children }: { children: unknown }) => createElement("div", null, children as never) },
}));

import { planRecomendado } from "@/lib/domain/billing/planRecomendado";
import { planLimits } from "@/types/billing";
import { useVencimientosRRHH } from "@/hooks/useVencimientosRRHH";
import { PanelRequierenAccion } from "@/components/rrhh/hub/HubRrhh";
import { AvisoPlanModulo } from "@/components/billing/AvisoPlanModulo";
import { AvisoCupoProyectos } from "@/components/billing/AvisoCupoProyectos";
import { useProGate } from "@/hooks/useProGate";
import { AccesoInvitacion } from "@/components/auth/AccesoInvitacion";
import UnirsePage from "@/app/unirse/page";
import OnboardingPage from "@/app/onboarding/page";
import LoginPage from "@/app/(auth)/login/page";
import EquipoPage from "@/app/dashboard/configuracion/equipo/page";

let caja: HTMLDivElement;
let raiz: Root;
const montar = async (el: ReactElement) => {
  await act(async () => raiz.render(el));
  await act(async () => {});
};

beforeEach(() => {
  vi.clearAllMocks();
  h.plan = { plan: "free", loading: false };
  h.auth = { user: { getIdToken: async () => "tok" }, loading: false };
  caja = document.createElement("div");
  document.body.append(caja);
  raiz = createRoot(caja);
});
afterEach(async () => {
  await act(async () => raiz.unmount());
  caja.remove();
  vi.unstubAllGlobals();
});

describe("plan recomendado en el onboarding", () => {
  it("a quien ejecuta obras nunca le recomienda un plan sin RR.HH., compras ni finanzas", () => {
    for (const v of ["1-2", "3-15", "15+"] as const) {
      const { modulos } = planLimits(planRecomendado("empresa", "ejecucion", v));
      expect(modulos).toMatchObject({ rrhh: true, abastecimiento: true, finanzas: true });
    }
    expect(planRecomendado("persona_natural", null, null)).toBe("free");
    expect(planRecomendado("empresa", "disenio", null)).toBe("estudio");
  });
});

describe("Capital Humano sin plan", () => {
  function Panel() {
    return createElement(PanelRequierenAccion, { datos: useVencimientosRRHH() });
  }
  it("un 402 no se muestra como falla ni como «sin vencimientos»", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 402 })));
    await montar(createElement(Panel));
    expect(caja.textContent).toContain("Tu plan no incluye Capital Humano.");
    expect(caja.textContent).not.toContain("No se pudieron verificar");
    expect(caja.textContent).not.toContain("Sin vencimientos pendientes");
    expect(caja.querySelector('[role="alert"]')).toBeNull();
  });
});

describe("avisos antes de llenar", () => {
  it.each(["compras", "abastecimiento/aprobaciones", "ejecucion/subcontratos", "ejecucion/rrhh/asistencia"])(
    "la pantalla de obra %s avisa que el plan no la incluye",
    async (sub) => {
      await montar(createElement(AvisoPlanModulo, { modulo: "proyectos", ruta: `/dashboard/proyectos/p1/${sub}` }));
      expect(caja.textContent).toContain("Ver planes");
    },
  );
  it("el resto de la obra no avisa", async () => {
    await montar(createElement(AvisoPlanModulo, { modulo: "proyectos", ruta: "/dashboard/proyectos/p1/calidad" }));
    expect(caja.textContent).toBe("");
  });

  it("proyecto nuevo: avisa si ya no queda cupo", async () => {
    h.proyectos.mockResolvedValue([{ estado: "ACTIVO" }]);
    await montar(createElement(AvisoCupoProyectos));
    expect(caja.textContent).toContain("Ver planes");
  });
  it("proyecto nuevo: los terminados no cuentan y una falla no inventa un tope", async () => {
    h.proyectos.mockResolvedValue([{ estado: "FINALIZADO" }]);
    await montar(createElement(AvisoCupoProyectos));
    expect(caja.textContent).toBe("");
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.proyectos.mockRejectedValue(new Error("red"));
    await montar(createElement("div", { key: "b" }, createElement(AvisoCupoProyectos)));
    expect(caja.textContent).toBe("");
  });

  it("exportar PDF sin plan no manda a comprar Pro: viene desde Estudio", async () => {
    h.sub = { loading: false, planConocido: true, canExportPdf: false };
    function Boton() {
      const { requirePro } = useProGate();
      return createElement("button", { onClick: () => requirePro(() => {}, "pdfExport") }, "PDF");
    }
    await montar(createElement(Boton));
    await act(async () => caja.querySelector("button")!.click());
    expect(h.toast.mock.calls[0][0]).toContain("desde el plan Profesional OGUC");
  });
});

describe("persona invitada", () => {
  it("si el servidor falla, no dice que la invitación no es válida", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })));
    await montar(createElement(UnirsePage));
    expect(caja.textContent).toContain("Algo salió mal");
    expect(caja.textContent).toContain("Reintentar");
    expect(caja.textContent).not.toContain("Invitación no válida");
  });

  it("si Google falla, lo dice", async () => {
    h.auth = { signInWithGoogle: vi.fn().mockRejectedValue({ code: "auth/network-request-failed" }) };
    await montar(createElement(AccesoInvitacion, { correoInvitado: "ana@obra.cl" }));
    const google = [...caja.querySelectorAll("button")].find((b) => b.textContent?.includes("Google"))!;
    await act(async () => google.click());
    expect(h.error).toHaveBeenCalled();
  });
});

const botonDe = (t: string) =>
  [...caja.querySelectorAll("button")].find((b) => b.textContent?.includes(t))!;
const pulsar = async (t: string) => {
  await act(async () => botonDe(t).click());
  await act(async () => {});
};
const escribir = (selector: string, valor: string) =>
  act(async () => {
    const el = caja.querySelector<HTMLInputElement>(selector)!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, valor);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("onboarding de una constructora", () => {
  it("puede empezar gratis: no se le manda a pagar sin elegirlo", async () => {
    const pedir = vi.fn(async (url: string) => ({
      ok: true,
      json: async () => (url === "/api/org/crear" ? { organizationId: "empresa_u1_1" } : {}),
    }));
    vi.stubGlobal("fetch", pedir);
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.auth = { user: { uid: "u1", getIdToken: async () => "tok" } };
    await montar(createElement(OnboardingPage));
    await pulsar("Empresa constituida");
    await pulsar("Continuar");
    await pulsar("Ejecuto obras");
    await pulsar("Continuar");
    await pulsar("1 a 2 proyectos");
    await pulsar("Ver mi plan recomendado");
    expect(botonDe("Contratar plan Constructora")).toBeDefined();
    await escribir("#onboarding-campo-1", "Obra Ficticia SpA");
    // Sin RUT válido ni términos aceptados no se puede seguir.
    expect(botonDe("Empezar gratis").disabled).toBe(true);
    await escribir("#onboarding-rut", "76.543.210-3");
    await act(async () => caja.querySelector<HTMLInputElement>("#onboarding-legal")!.click());
    await pulsar("Empezar gratis");
    // Una empresa se crea por la ruta que valida y reserva el RUT, no por el atajo sin RUT.
    const urls = pedir.mock.calls.map(([u]) => u);
    expect(urls).toContain("/api/org/crear");
    expect(h.crearEspacio).not.toHaveBeenCalled();
    expect(urls).not.toContain("/api/billing/checkout");
  });

  it("quien ya tiene empresa no vuelve a crear otra desde el asistente", async () => {
    h.auth = { user: { uid: "u1", getIdToken: async () => "tok" }, sesion: { organizationId: "empresa_u1_1" }, loading: false };
    await montar(createElement(OnboardingPage));
    expect(h.replace).toHaveBeenCalledWith("/dashboard");
  });
});

describe("registro con un dato que el servidor rechaza", () => {
  it("se queda en el formulario en vez de saltar al onboarding", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 409, json: async () => ({ error: "Ya existe una organización registrada con ese RUT." }) })));
    h.auth = {
      signUpWithEmail: vi.fn(async () => {
        h.sesionFirebase.actual = { uid: "u1", email: "ana@obra.cl", getIdToken: async () => "tok" };
      }),
    };
    const params = Promise.resolve({ tab: "register" });
    Object.assign(params, { status: "fulfilled", value: { tab: "register" } });
    await montar(createElement(LoginPage, { searchParams: params }));
    await pulsar("Personal");
    const campos = [...caja.querySelectorAll<HTMLInputElement>("#panel-register input")];
    for (const [i, c] of campos.entries()) {
      if (c.type === "checkbox") await act(async () => c.click());
      else {
        c.dataset.n = String(i);
        await escribir(`[data-n="${i}"]`, c.type === "email" ? "ana@obra.cl" : "Hormigon-2026-H30");
      }
    }
    await act(async () => {
      caja.querySelector("#panel-register")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => {});
    expect(h.error).toHaveBeenCalledWith("Ya existe una organización registrada con ese RUT.");
    expect(h.redireccion.mock.lastCall![0]).toMatchObject({ loading: true });
  });
});

describe("equipo con el plan gratis", () => {
  it("avisa antes de abrir el formulario de invitación", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url === "/api/org/members"
          ? { organizacion: { nombre: "Obra Ficticia" }, puedeGestionar: true, yo: { rolTenancy: "owner" }, miembros: [{ uid: "u1", rolTenancy: "owner", rolAplicacion: "SUPER_ADMIN", displayName: "Ana", email: "ana@obra.cl" }] }
          : { invitaciones: [] },
    })));
    h.auth = { user: { uid: "u1", getIdToken: async () => "tok" }, sesion: { organizationId: "o1" } };
    await montar(createElement(EquipoPage));
    expect(caja.textContent).toContain("Ver planes");
    // Con el cupo lleno se puede seguir invitando a un ITO de solo lectura,
    // como ya permitía el servidor: el botón no se bloquea.
    expect(caja.textContent).toContain("ITO de solo lectura");
    expect(botonDe("Invitar Miembro").disabled).toBe(false);
  });
});

describe("textos sin respaldo", () => {
  it("no se atribuyen precios a MINVU ni a una obra sin documento", () => {
    const picker = readFileSync("src/components/engineering/presupuesto/CatalogoPicker.tsx", "utf8");
    expect(picker).not.toContain("Fuente: Edificio");
    expect(picker).not.toContain("descripcion={`Edificio");
    const modulos = readFileSync("src/app/dashboard/proyectos/[id]/ingenieria/components/modulos.ts", "utf8");
    expect(modulos).not.toContain("Mercado Local");
  });
});
