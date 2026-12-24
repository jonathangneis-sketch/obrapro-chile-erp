/**
 * Recorrido de introducción: cuándo arranca, dónde se dibuja la tarjeta, dónde
 * se guarda, y el contrato `data-recorrido` con el shell.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  ANCHO_MOVIL_PX,
  calcularPosicion,
  conHolgura,
  debeIniciarAutomaticamente,
  estadoMasReciente,
  normalizarEstado,
  recortarAVista,
  siguienteDisponible,
  type EstadoRecorrido,
} from "@/lib/recorrido/logica";
import {
  ANCLAS_RECORRIDO,
  ATRIBUTO_RECORRIDO,
  PASOS_RECORRIDO,
  VERSION_RECORRIDO,
} from "@/lib/recorrido/pasos";
import {
  claveLocalRecorrido,
  crearRecorridoService,
} from "@/lib/recorrido/recorridoService";

vi.mock("@/lib/firebase", () => ({ db: {}, isFirebaseReady: false }));

const visto = (
  version: number,
  resultado: "completado" | "omitido" = "completado",
  fecha = "2026-10-24T10:00:00.000Z",
): EstadoRecorrido => ({
  version,
  resultado,
  fecha,
});

describe("debeIniciarAutomaticamente", () => {
  const op = { version: 2, navegadorAutomatizado: false };
  it("arranca en la primera visita", () =>
    expect(debeIniciarAutomaticamente(null, op)).toBe(true));
  it("no arranca si ya lo completó u omitió en esta versión", () => {
    expect(debeIniciarAutomaticamente(visto(2), op)).toBe(false);
    expect(debeIniciarAutomaticamente(visto(2, "omitido"), op)).toBe(false);
  });
  it("vuelve a arrancar cuando sube la versión del recorrido", () =>
    expect(debeIniciarAutomaticamente(visto(1), op)).toBe(true));
  it("nunca arranca solo en un navegador automatizado", () =>
    expect(
      debeIniciarAutomaticamente(null, {
        version: 2,
        navegadorAutomatizado: true,
      }),
    ).toBe(false));
});

describe("estado guardado", () => {
  it("normaliza y descarta datos corruptos", () => {
    expect(normalizarEstado(visto(1))).toEqual(visto(1));
    expect(normalizarEstado(null)).toBeNull();
    expect(
      normalizarEstado({ version: "1", resultado: "completado", fecha: "x" }),
    ).toBeNull();
    expect(
      normalizarEstado({ version: 1, resultado: "visto", fecha: "x" }),
    ).toBeNull();
  });
  it("se queda con la versión más alta y, a igual versión, con la fecha más reciente", () => {
    expect(estadoMasReciente(visto(1), visto(2))).toEqual(visto(2));
    expect(
      estadoMasReciente(
        visto(1, "omitido", "2026-01-01"),
        visto(1, "completado", "2026-02-01"),
      )?.resultado,
    ).toBe("completado");
    expect(estadoMasReciente(null, visto(1))).toEqual(visto(1));
    expect(estadoMasReciente(null, null)).toBeNull();
  });
});

describe("calcularPosicion", () => {
  const vista = { ancho: 1440, alto: 900 };
  const tarjeta = { ancho: 360, alto: 220 };

  it("sin objetivo, centrada", () =>
    expect(calcularPosicion(null, vista, tarjeta)).toEqual({ modo: "centro" }));

  it("prefiere debajo del objetivo cuando cabe", () => {
    const p = calcularPosicion(
      { top: 10, left: 500, width: 400, height: 40 },
      vista,
      tarjeta,
    );
    expect(p).toMatchObject({ modo: "flotante", lado: "abajo", top: 62 });
  });

  it("va arriba si abajo no cabe", () => {
    const p = calcularPosicion(
      { top: 800, left: 500, width: 100, height: 40 },
      vista,
      tarjeta,
    );
    expect(p).toMatchObject({
      modo: "flotante",
      lado: "arriba",
      top: 800 - 12 - 220,
    });
  });

  it("menú lateral alto: a la derecha", () => {
    const p = calcularPosicion(
      { top: 60, left: 0, width: 270, height: 800 },
      vista,
      tarjeta,
    );
    expect(p).toMatchObject({ modo: "flotante", lado: "derecha", left: 282 });
  });

  it("nunca se sale de la pantalla", () => {
    const p = calcularPosicion(
      { top: 20, left: 1400, width: 40, height: 30 },
      vista,
      tarjeta,
    );
    if (p.modo !== "flotante") throw new Error("esperaba flotante");
    expect(p.left + tarjeta.ancho).toBeLessThanOrEqual(vista.ancho - 16);
    expect(p.left).toBeGreaterThanOrEqual(16);
  });

  it("en el celular es una hoja en el borde opuesto al objetivo", () => {
    const movil = { ancho: ANCHO_MOVIL_PX - 1, alto: 800 };
    expect(
      calcularPosicion(
        { top: 740, left: 0, width: 375, height: 60 },
        movil,
        tarjeta,
      ),
    ).toMatchObject({ modo: "hoja", borde: "arriba" });
    expect(
      calcularPosicion(
        { top: 10, left: 0, width: 375, height: 50 },
        movil,
        tarjeta,
      ),
    ).toMatchObject({ modo: "hoja", borde: "abajo" });
  });

  it("el resalte se recorta a la pantalla para que el marco no quede cortado", () => {
    expect(
      recortarAVista(
        { top: -6, left: -6, width: 290, height: 820 },
        { ancho: 1440, alto: 800 },
      ),
    ).toEqual({
      top: 2,
      left: 2,
      width: 282,
      height: 796,
    });
  });

  it("conHolgura agranda el resalte en ambos lados", () =>
    expect(
      conHolgura({ top: 10, left: 10, width: 100, height: 20 }, 6),
    ).toEqual({ top: 4, left: 4, width: 112, height: 32 }));
});

describe("siguienteDisponible", () => {
  const disp = (set: number[]) => (i: number) => set.includes(i);
  it("salta los pasos no disponibles", () =>
    expect(siguienteDisponible(0, 1, 7, disp([0, 3, 6]))).toBe(3));
  it("retrocede", () =>
    expect(siguienteDisponible(6, -1, 7, disp([0, 3, 6]))).toBe(3));
  it("null al final", () =>
    expect(siguienteDisponible(6, 1, 7, disp([0, 3, 6]))).toBeNull());
});

describe("pasos", () => {
  it("empieza con bienvenida centrada y termina con un cierre centrado", () => {
    expect(PASOS_RECORRIDO[0]).toMatchObject({
      id: "bienvenida",
      siNoEsta: "centrar",
    });
    expect(PASOS_RECORRIDO[0].objetivo).toBeUndefined();
    expect(PASOS_RECORRIDO.at(-1)).toMatchObject({
      id: "final",
      siNoEsta: "centrar",
    });
  });
  it("ids únicos, textos breves y sin marca de IA", () => {
    expect(new Set(PASOS_RECORRIDO.map((p) => p.id)).size).toBe(
      PASOS_RECORRIDO.length,
    );
    for (const p of PASOS_RECORRIDO) {
      expect(p.texto.length).toBeLessThanOrEqual(200);
      expect(`${p.titulo} ${p.texto}`).not.toMatch(
        /claude|gemini|chatgpt|copilot|antigravity|\bIA\b/i,
      );
    }
  });
  it("cada selector usa un ancla declarada", () => {
    const anclas = new Set<string>(ANCLAS_RECORRIDO);
    for (const p of PASOS_RECORRIDO) {
      for (const s of p.objetivo ?? []) {
        const m = s.match(new RegExp(`\\[${ATRIBUTO_RECORRIDO}="([^"]+)"\\]`));
        expect(m && anclas.has(m[1])).toBe(true);
      }
    }
  });
  it("el shell expone todas las anclas (si alguien las borra, este test falla)", () => {
    const leer = (f: string) =>
      readFileSync(join(process.cwd(), "src/components/kernel", f), "utf8");
    const shell =
      leer("Sidebar.tsx") +
      leer("BarraInferiorMovil.tsx") +
      leer("CommandCenter.tsx");
    for (const a of ANCLAS_RECORRIDO)
      expect(shell).toContain(`${ATRIBUTO_RECORRIDO}="${a}"`);
    expect(leer("DashboardShell.tsx")).toContain("<RecorridoIntro />");
    expect(leer("Sidebar.tsx")).toContain("<BotonRecorridoIntro");
    expect(
      readFileSync(
        join(process.cwd(), "src/components/ui/CookieNotice.tsx"),
        "utf8",
      ),
    ).toContain("data-bloquea-recorrido");
  });
  it("versión positiva", () => expect(VERSION_RECORRIDO).toBeGreaterThan(0));
});

describe("recorridoService", () => {
  function memoria() {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      m,
    };
  }

  it("guarda en local y en remoto", async () => {
    const alm = memoria();
    const escribirRemoto = vi.fn().mockResolvedValue(undefined);
    const s = crearRecorridoService({
      leerRemoto: vi.fn(),
      escribirRemoto,
      almacenamiento: alm,
    });
    await s.guardar("u1", visto(1));
    expect(JSON.parse(alm.m.get(claveLocalRecorrido("u1"))!)).toEqual(visto(1));
    expect(escribirRemoto).toHaveBeenCalledWith("u1", visto(1));
  });

  it("si el remoto falla, igual queda guardado en local y no lanza", async () => {
    const alm = memoria();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = crearRecorridoService({
      leerRemoto: vi.fn().mockRejectedValue(new Error("sin red")),
      escribirRemoto: vi.fn().mockRejectedValue(new Error("permiso")),
      almacenamiento: alm,
    });
    await expect(s.guardar("u1", visto(1))).resolves.toBeUndefined();
    await expect(s.cargar("u1")).resolves.toEqual(visto(1));
    warn.mockRestore();
  });

  it("el estado remoto más nuevo gana y se copia a local (otro dispositivo)", async () => {
    const alm = memoria();
    alm.setItem(claveLocalRecorrido("u1"), JSON.stringify(visto(1)));
    const s = crearRecorridoService({
      leerRemoto: vi.fn().mockResolvedValue(visto(2)),
      escribirRemoto: vi.fn(),
      almacenamiento: alm,
    });
    await expect(s.cargar("u1")).resolves.toEqual(visto(2));
    expect(JSON.parse(alm.m.get(claveLocalRecorrido("u1"))!)).toEqual(visto(2));
  });

  it("sin almacenamiento disponible (navegación privada) sigue funcionando", async () => {
    const s = crearRecorridoService({
      leerRemoto: vi.fn().mockResolvedValue(null),
      escribirRemoto: vi.fn(),
      almacenamiento: null,
    });
    await expect(s.cargar("u1")).resolves.toBeNull();
  });
});
