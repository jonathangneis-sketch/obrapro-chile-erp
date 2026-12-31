/**
 * public/sw.js — comportamiento offline y con red lenta, ejecutado en un
 * entorno simulado (caches, fetch, self). El archivo es JavaScript a mano;
 * este test es la única red de seguridad que tiene.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

type Handler = (e: Record<string, unknown>) => void;

class CacheFalsa {
  m = new Map<string, Response>();
  async put(req: Request | string, res: Response) {
    this.m.set(typeof req === "string" ? req : req.url, res);
  }
  async add(url: string) {
    const r = await (globalThis as unknown as { __fetch: (u: string) => Promise<Response> }).__fetch(url);
    if (!r.ok) throw new Error("fallo " + url);
    this.m.set(new URL(url, ORIGEN).href, r);
  }
  async match(req: Request | string) {
    const k = typeof req === "string" ? new URL(req, ORIGEN).href : req.url;
    return this.m.get(k)?.clone();
  }
  async keys() {
    return [...this.m.keys()].map((k) => new Request(k));
  }
  async delete(req: Request | string) {
    return this.m.delete(typeof req === "string" ? req : req.url);
  }
}

const ORIGEN = "https://app.obrapro.cl";
let handlers: Record<string, Handler>;
let almacen: Map<string, CacheFalsa>;
let fetchFalso: (u: string) => Promise<Response>;

function cargarSW(esperaMs = 40, href?: string) {
  handlers = {};
  almacen = new Map();
  const caches = {
    open: async (n: string) => {
      if (!almacen.has(n)) almacen.set(n, new CacheFalsa());
      return almacen.get(n)!;
    },
    keys: async () => [...almacen.keys()],
    delete: async (n: string) => almacen.delete(n),
    match: async (req: Request | string) => {
      for (const c of almacen.values()) {
        const r = await c.match(req);
        if (r) return r;
      }
      return undefined;
    },
  };
  const self = {
    location: { origin: ORIGEN, href },
    addEventListener: (t: string, h: Handler) => (handlers[t] = h),
    skipWaiting: async () => undefined,
    clients: { claim: async () => undefined, matchAll: async () => [] },
    registration: { navigationPreload: { enable: async () => undefined } },
  };
  (globalThis as unknown as { __fetch: unknown }).__fetch = (u: string) => fetchFalso(new URL(u, ORIGEN).href);
  const codigo = readFileSync(resolve(__dirname, "../../../../public/sw.js"), "utf8").replace(
    "const ESPERA_RED_MS = 3500;",
    `const ESPERA_RED_MS = ${esperaMs};`,
  );
  new Function("self", "caches", "fetch", codigo)(self, caches, (r: Request | string) =>
    fetchFalso(typeof r === "string" ? new URL(r, ORIGEN).href : r.url),
  );
}

async function despachar(tipo: string, extra: Record<string, unknown> = {}) {
  const esperas: Promise<unknown>[] = [];
  let respuesta: Promise<Response> | undefined;
  handlers[tipo]({
    ...extra,
    waitUntil: (p: Promise<unknown>) => esperas.push(p),
    respondWith: (p: Promise<Response>) => (respuesta = p),
  });
  const r = respuesta ? await respuesta : undefined;
  await Promise.allSettled(esperas);
  return r;
}

const nav = (ruta: string) => ({
  request: Object.defineProperty(new Request(ORIGEN + ruta), "mode", { value: "navigate" }),
});
/** Respuesta como la de un fetch del mismo origen en el navegador (type «basic»). */
const html = (t: string, status = 200) =>
  Object.defineProperty(new Response(t, { status, headers: { "Content-Type": "text/html" } }), "type", {
    value: "basic",
  });
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("service worker (public/sw.js)", () => {
  beforeEach(() => {
    fetchFalso = async () => html("ok");
    cargarSW();
  });

  it("precache tolerante: si un icono falla, offline.html igual queda guardado", async () => {
    fetchFalso = async (u) => (u.endsWith("/icon-512.png") ? html("", 500) : html(u));
    await despachar("install");
    const c = almacen.get("obrapro-estatico-v3")!;
    expect(await c.match("/offline.html")).toBeDefined();
    expect(await c.match("/icon-512.png")).toBeUndefined();
  });

  it("activar borra cachés de versiones anteriores", async () => {
    almacen.set("oprapro-paginas-v1", new CacheFalsa());
    almacen.set("obrapro-paginas-v2", new CacheFalsa());
    almacen.set("obrapro-paginas-v3", new CacheFalsa());
    await despachar("activate");
    expect([...almacen.keys()]).toEqual(["obrapro-paginas-v3"]);
  });

  it("registrado con ?v=<commit>: guarda las pantallas en una caché de esa versión y borra la de la anterior", async () => {
    cargarSW(40, `${ORIGEN}/sw.js?v=bbbbbbbbbbbb1234`);
    almacen.set("obrapro-paginas-v3", new CacheFalsa());
    almacen.set("obrapro-paginas-v3-aaaaaaaaaaaa", new CacheFalsa());
    almacen.set("obrapro-estatico-v3", new CacheFalsa());
    await despachar("activate");
    expect([...almacen.keys()].sort()).toEqual(["obrapro-estatico-v3"]);
    await despachar("fetch", nav("/dashboard"));
    expect(almacen.has("obrapro-paginas-v3-bbbbbbbbbbbb")).toBe(true);
  });

  it("un ?v= que no es un commit se ignora: usa la caché de siempre", async () => {
    cargarSW(40, `${ORIGEN}/sw.js?v=../../x`);
    await despachar("fetch", nav("/dashboard"));
    expect(almacen.has("obrapro-paginas-v3")).toBe(true);
    expect([...almacen.keys()].some((k) => k.includes(".."))).toBe(false);
  });

  it("sin red y sin copia: sirve offline.html", async () => {
    fetchFalso = async (u) => html(u.endsWith("/offline.html") ? "OFFLINE" : "x");
    await despachar("install");
    fetchFalso = async () => {
      throw new TypeError("Failed to fetch");
    };
    const r = await despachar("fetch", nav("/dashboard"));
    expect(await r!.text()).toBe("OFFLINE");
  });

  it("sin red, sin copia y sin offline.html: respuesta 503 legible, no un error del navegador", async () => {
    fetchFalso = async () => {
      throw new TypeError("Failed to fetch");
    };
    const r = await despachar("fetch", nav("/dashboard"));
    expect(r!.status).toBe(503);
    expect(await r!.text()).toContain("Sin conexión");
  });

  it("red lenta: pasado el tope sirve la copia guardada y la red actualiza la copia después", async () => {
    await despachar("fetch", nav("/dashboard/proyectos")); // primera visita guarda «ok»
    fetchFalso = async () => {
      await dormir(150);
      return html("nuevo");
    };
    const t0 = Date.now();
    const r = await despachar("fetch", nav("/dashboard/proyectos"));
    expect(await r!.text()).toBe("ok");
    expect(Date.now() - t0).toBeGreaterThanOrEqual(140); // despachar espera el waitUntil
    const copia = await almacen.get("obrapro-paginas-v3")!.match(ORIGEN + "/dashboard/proyectos");
    expect(await copia!.text()).toBe("nuevo");
  });

  it("red lenta sin copia: espera la red (no muestra offline mientras la red responde)", async () => {
    fetchFalso = async () => {
      await dormir(100);
      return html("tarde");
    };
    const r = await despachar("fetch", nav("/nueva"));
    expect(await r!.text()).toBe("tarde");
  });

  it("no guarda una redirección (p. ej. a /login) como la página pedida", async () => {
    fetchFalso = async () => {
      const r = html("login");
      Object.defineProperty(r, "redirected", { value: true });
      return r;
    };
    await despachar("fetch", nav("/dashboard/finanzas"));
    expect(await almacen.get("obrapro-paginas-v3")?.match(ORIGEN + "/dashboard/finanzas")).toBeUndefined();
  });

  it("API y datos personales: no intercepta", async () => {
    const r = await despachar("fetch", { request: new Request(ORIGEN + "/api/proyectos") });
    expect(r).toBeUndefined();
  });

  it("al cerrar sesión borra las páginas guardadas", async () => {
    await despachar("fetch", nav("/dashboard"));
    expect(almacen.has("obrapro-paginas-v3")).toBe(true);
    await despachar("message", { data: { type: "OBRAPRO_LIMPIAR_PAGINAS" } });
    expect(almacen.has("obrapro-paginas-v3")).toBe(false);
  });

  it("activos públicos: sin red se sirven desde la copia", async () => {
    await despachar("fetch", { request: new Request(ORIGEN + "/marca/logo.svg") });
    fetchFalso = async () => {
      throw new TypeError("offline");
    };
    const r = await despachar("fetch", { request: new Request(ORIGEN + "/marca/logo.svg") });
    expect(await r!.text()).toBe("ok");
  });

  it("la caché de páginas tiene tope: no crece sin límite", async () => {
    for (let i = 0; i < 45; i++) await despachar("fetch", nav(`/p${i}`));
    expect((await almacen.get("obrapro-paginas-v3")!.keys()).length).toBe(40);
  });

  describe("pantallas guardadas de antemano (OBRAPRO_PRECALENTAR)", () => {
    const js = (t: string) =>
      Object.defineProperty(new Response(t, { status: 200 }), "type", { value: "basic" });

    it("guarda el HTML de la pantalla y los JS/CSS que carga, y luego abre sin señal", async () => {
      const pedidos: string[] = [];
      fetchFalso = async (u) => {
        pedidos.push(u);
        if (u.endsWith("/dashboard/proyectos"))
          return html('<script src="/_next/static/chunks/app-1a2b.js"></script><link href="/_next/static/css/x9.css">');
        return js("contenido de " + u);
      };
      await despachar("message", { data: { type: "OBRAPRO_PRECALENTAR", rutas: ["/dashboard/proyectos"] } });
      const estatico = almacen.get("obrapro-estatico-v3")!;
      expect(await estatico.match(ORIGEN + "/_next/static/chunks/app-1a2b.js")).toBeDefined();
      expect(await estatico.match(ORIGEN + "/_next/static/css/x9.css")).toBeDefined();

      fetchFalso = async () => {
        throw new TypeError("Failed to fetch");
      };
      const r = await despachar("fetch", nav("/dashboard/proyectos"));
      expect(await r!.text()).toContain("app-1a2b.js");
    });

    it("rechaza rutas ajenas al panel, con trucos o de la API", async () => {
      const pedidos: string[] = [];
      fetchFalso = async (u) => {
        pedidos.push(u);
        return html("x");
      };
      await despachar("message", {
        data: {
          type: "OBRAPRO_PRECALENTAR",
          rutas: ["/api/finanzas", "//otro.sitio/dashboard", "/dashboard/../api/x", "https://otro.sitio/dashboard", "/dashboard?x=1"],
        },
      });
      expect(pedidos).toEqual([]);
    });

    it("no guarda una pantalla redirigida (sin sesión el servidor manda a /login)", async () => {
      fetchFalso = async () => {
        const r = html('<script src="/_next/static/chunks/login.js"></script>');
        Object.defineProperty(r, "redirected", { value: true });
        return r;
      };
      await despachar("message", { data: { type: "OBRAPRO_PRECALENTAR", rutas: ["/dashboard"] } });
      expect(await almacen.get("obrapro-paginas-v3")?.match(ORIGEN + "/dashboard")).toBeUndefined();
      expect(await almacen.get("obrapro-estatico-v3")?.match(ORIGEN + "/_next/static/chunks/login.js")).toBeUndefined();
    });

    it("ignora mensajes de otro origen", async () => {
      const pedidos: string[] = [];
      fetchFalso = async (u) => {
        pedidos.push(u);
        return html("x");
      };
      await despachar("message", {
        origin: "https://otro.sitio",
        data: { type: "OBRAPRO_PRECALENTAR", rutas: ["/dashboard"] },
      });
      expect(pedidos).toEqual([]);
    });
  });
});
