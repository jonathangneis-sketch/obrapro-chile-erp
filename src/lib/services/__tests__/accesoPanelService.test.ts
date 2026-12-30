import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * Pruebas del aviso «¿Fuiste tú?» con una base de datos en memoria que imita
 * `create()` (falla si el id ya existe), que es lo que evita los duplicados.
 */
const h = vi.hoisted(() => {
  const accesos = new Map<string, Record<string, unknown>>();
  const equipos = new Map<string, Record<string, unknown>>();
  const avisos = new Map<string, Record<string, unknown>>();
  return {
    accesos,
    equipos,
    avisos,
    previos: [] as Array<{ userAgent: string | null }>,
    fallarLectura: false,
    cupo: true,
    enviar: vi.fn(),
    token: vi.fn(),
  };
});

vi.mock("@/lib/repositories/AccesoPanelRepository", () => ({
  accesoPanelRepository: {
    listarPorUsuario: async (uid: string) => [
      ...h.previos,
      ...[...h.accesos.values()].filter((a) => a.uid === uid),
    ],
    registrarUnaVez: async (id: string, a: Record<string, unknown>) => {
      if (h.accesos.has(id)) return false;
      h.accesos.set(id, a);
      return true;
    },
  },
}));

vi.mock("@/lib/repositories/SeguridadCuentaRepository", () => ({
  seguridadCuentaRepository: {
    existeDispositivo: async (uid: string, id: string) => {
      if (h.fallarLectura) throw new Error("firestore caído");
      return h.equipos.has(`${uid}_${id}`);
    },
    tieneDispositivos: async (uid: string) => [...h.equipos.values()].some((e) => e.uid === uid),
    crearDispositivo: async (d: Record<string, unknown>) => {
      const id = `${d.uid}_${d.dispositivoId}`;
      if (h.equipos.has(id)) return false;
      h.equipos.set(id, d);
      return true;
    },
    tocarDispositivo: async (uid: string, id: string, fecha: string) => {
      const e = h.equipos.get(`${uid}_${id}`);
      if (e) e.ultimaVez = fecha;
    },
    crearAviso: async (id: string, a: Record<string, unknown>) => {
      if (h.avisos.has(id)) return false;
      h.avisos.set(id, a);
      return true;
    },
    organizacion: async () => ({ nombre: "Constructora Andes SpA", members: {} }),
  },
}));

vi.mock("@/lib/services/email/transporteResend", () => ({
  enviarPorResend: (...a: unknown[]) => h.enviar(...a),
  remitente: (preferida?: string, def = "OBRA PRO <no-reply@obrapro.cl>") => preferida ?? def,
}));

vi.mock("@/lib/infrastructure/rateLimiter", () => ({
  checkRateLimit: async () => ({ allowed: h.cupo, remaining: 0, resetInMs: 0 }),
}));

vi.mock("@/lib/auth/enlaceSeguridad", () => ({
  crearTokenSeguridad: (...a: unknown[]) => h.token(...a),
}));

vi.mock("@/lib/utils/appOrigin", () => ({
  origenPublicoApp: () => "https://app.obrapro.test",
  resolverAppOrigin: () => "https://app.obrapro.test",
}));

import { registrarAccesoPanel, idAvisoInicioSesion, FIN_TRANSICION } from "../accesoPanelService";

const CHROME_130 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const CHROME_131 = CHROME_130.replace("130.0.0.0", "131.0.0.0");
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const AHORA = new Date("2026-11-18T02:30:00Z"); // en Chile todavía es martes 17-nov, 23:30
const AUTH_TIME = Math.floor(AHORA.getTime() / 1000);

const datos = (over: Record<string, unknown> = {}) => ({
  uid: "u1",
  email: "ana@empresa.cl" as string | null,
  ip: "190.1.2.3" as string | null,
  userAgent: CHROME_130 as string | null,
  proveedor: "password" as string | null,
  authTime: AUTH_TIME as number | null,
  emailVerificado: true,
  organizationId: "org1" as string | null,
  ubicacion: "Santiago, Chile" as string | null,
  dispositivoId: null as string | null,
  ahora: AHORA,
  ...over,
});

/** Deja a «u1» con un equipo ya registrado (la cookie `conocida`). */
function conEquipoConocido(id = "a".repeat(32)) {
  h.equipos.set(`u1_${id}`, { uid: "u1", dispositivoId: id, familia: "computador|windows|chrome" });
  return id;
}

beforeEach(() => {
  h.accesos.clear();
  h.equipos.clear();
  h.avisos.clear();
  h.previos = [];
  h.fallarLectura = false;
  h.cupo = true;
  h.enviar.mockReset().mockResolvedValue({ ok: true, intentos: 1 });
  h.token.mockReset().mockReturnValue("TOKEN.FIRMA");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("registrarAccesoPanel — cuándo avisa", () => {
  it("el primer ingreso de una cuenta nueva NO avisa (no hay con qué comparar), pero registra el equipo", async () => {
    const r = await registrarAccesoPanel(datos());
    expect(r.avisoEnviado).toBe(false);
    expect(h.enviar).not.toHaveBeenCalled();
    expect(r.dispositivoId).toMatch(/^[a-f0-9]{32}$/);
    expect(h.equipos.size).toBe(1);
    expect(h.accesos.size).toBe(1);
  });

  it("un navegador ya conocido (cookie) no avisa, aunque el navegador se haya actualizado", async () => {
    const id = conEquipoConocido();
    const r = await registrarAccesoPanel(datos({ dispositivoId: id, userAgent: CHROME_131 }));
    expect(r.avisoEnviado).toBe(false);
    expect(h.enviar).not.toHaveBeenCalled();
    expect(r.dispositivoId).toBe(id);
    expect(h.equipos.get(`u1_${id}`)?.ultimaVez).toBe(AHORA.toISOString());
  });

  it("un navegador nuevo avisa UNA vez con el correo «¿Fuiste tú?»", async () => {
    conEquipoConocido();
    const r = await registrarAccesoPanel(datos({ userAgent: IPHONE }));
    expect(r.avisoEnviado).toBe(true);
    expect(h.enviar).toHaveBeenCalledTimes(1);
    const [mensaje, contexto] = h.enviar.mock.calls[0];
    expect(mensaje.to).toBe("ana@empresa.cl");
    expect(mensaje.subject).toBe("¿Fuiste tú? Nuevo inicio de sesión en tu cuenta de OBRA PRO");
    expect(mensaje.text).toContain("Dispositivo: iPhone · Safari");
    expect(contexto).toMatchObject({
      evento: "inicio_sesion_nuevo",
      organizationId: "org1",
      claveIdempotencia: `inicio-sesion/${idAvisoInicioSesion("u1", AUTH_TIME, AHORA)}`,
    });
  });

  it("el correo lleva los datos reales: cuenta, organización, equipo legible, ubicación y hora de Chile", async () => {
    conEquipoConocido();
    await registrarAccesoPanel(datos());
    const { html, text } = h.enviar.mock.calls[0][0] as { html: string; text: string };
    expect(text).toContain("Cuenta: ana@empresa.cl");
    expect(text).toContain("Organización: Constructora Andes SpA");
    expect(text).toContain("Dispositivo: Computador Windows · Chrome");
    expect(text).toContain("Ubicación aproximada: Santiago, Chile");
    expect(text).toContain("Fecha y hora: Martes 17 de noviembre de 2026, 23:30 (hora de Chile)");
    // Ni la IP ni el user-agent crudo llegan al correo.
    expect(html).not.toContain("190.1.2.3");
    expect(html).not.toContain("AppleWebKit");
    expect(html).toContain("https://app.obrapro.test/seguridad/acceso?t=TOKEN.FIRMA");
    expect(html).toContain("https://app.obrapro.test/seguridad/acceso?respuesta=si");
  });

  it("renovar el token (mismo auth_time, misma cookie) no avisa de nuevo ni agrega otra fila", async () => {
    conEquipoConocido();
    const primero = await registrarAccesoPanel(datos());
    const accesosTrasPrimero = h.accesos.size;
    const renovacion = await registrarAccesoPanel(
      datos({ dispositivoId: primero.dispositivoId, ahora: new Date(AHORA.getTime() + 55 * 60_000) }),
    );
    expect(renovacion.avisoEnviado).toBe(false);
    expect(h.enviar).toHaveBeenCalledTimes(1);
    expect(h.accesos.size).toBe(accesosTrasPrimero);
  });

  it("dos pestañas que inician sesión a la vez mandan UN solo correo", async () => {
    conEquipoConocido();
    const [a, b] = await Promise.all([registrarAccesoPanel(datos()), registrarAccesoPanel(datos())]);
    expect([a.avisoEnviado, b.avisoEnviado].filter(Boolean)).toHaveLength(1);
    expect(h.enviar).toHaveBeenCalledTimes(1);
  });

  it("transición: sin equipos registrados, el mismo navegador de antes (otra versión) no avisa", async () => {
    h.previos = [{ userAgent: CHROME_130 }];
    const r = await registrarAccesoPanel(datos({ userAgent: CHROME_131 }));
    expect(r.avisoEnviado).toBe(false);
    expect(h.equipos.size).toBe(1);
  });

  it("transición: sin equipos registrados, un navegador distinto a los de antes sí avisa", async () => {
    h.previos = [{ userAgent: CHROME_130 }];
    const r = await registrarAccesoPanel(datos({ userAgent: IPHONE }));
    expect(r.avisoEnviado).toBe(true);
  });

  it("una cookie con formato inválido no se usa: se crea un identificador nuevo", async () => {
    conEquipoConocido();
    const r = await registrarAccesoPanel(datos({ dispositivoId: "../../hack" }));
    expect(r.dispositivoId).toMatch(/^[a-f0-9]{32}$/);
    expect(r.dispositivoId).not.toBe("../../hack");
  });

  it("sin correo en la cuenta no hay a quién avisar, pero el acceso se guarda", async () => {
    conEquipoConocido();
    const r = await registrarAccesoPanel(datos({ email: null }));
    expect(r.avisoEnviado).toBe(false);
    expect(h.enviar).not.toHaveBeenCalled();
    expect(h.accesos.size).toBe(1);
  });
});

describe("registrarAccesoPanel — sin falsas alarmas ni abuso", () => {
  it("una sesión que ya existía y solo renueva el token (auth_time de hace horas) registra el equipo en silencio", async () => {
    conEquipoConocido();
    const r = await registrarAccesoPanel(datos({ authTime: AUTH_TIME - 5 * 60 * 60 }));
    expect(r.avisoEnviado).toBe(false);
    expect(h.enviar).not.toHaveBeenCalled();
    expect(h.equipos.size).toBe(2);
  });

  it("sin auth_time no avisa (no se puede saber si fue un inicio de sesión)", async () => {
    conEquipoConocido();
    expect((await registrarAccesoPanel(datos({ authTime: null }))).avisoEnviado).toBe(false);
  });

  it("con el correo de la cuenta sin verificar no avisa", async () => {
    conEquipoConocido();
    expect((await registrarAccesoPanel(datos({ emailVerificado: false }))).avisoEnviado).toBe(false);
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("pasado el tope diario de avisos de la cuenta, no manda más", async () => {
    conEquipoConocido();
    h.cupo = false;
    expect((await registrarAccesoPanel(datos())).avisoEnviado).toBe(false);
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("después del fin de la transición, el mismo tipo de navegador ya no basta: avisa", async () => {
    const despues = new Date(FIN_TRANSICION.getTime() + 24 * 60 * 60_000);
    h.previos = [{ userAgent: CHROME_130 }];
    const r = await registrarAccesoPanel(
      datos({ userAgent: CHROME_131, ahora: despues, authTime: Math.floor(despues.getTime() / 1000) }),
    );
    expect(r.avisoEnviado).toBe(true);
  });
});

describe("registrarAccesoPanel — fallos (nunca deben tumbar un inicio de sesión)", () => {
  it("si no puede leer los equipos, no lanza ni avisa", async () => {
    h.fallarLectura = true;
    const r = await registrarAccesoPanel(datos({ dispositivoId: "d".repeat(32) }));
    expect(r).toEqual({ acceso: null, dispositivoId: "d".repeat(32), avisoEnviado: false });
    expect(h.enviar).not.toHaveBeenCalled();
  });

  it("si el correo no sale, el acceso se devuelve igual y avisoEnviado es false", async () => {
    conEquipoConocido();
    h.enviar.mockResolvedValue({ ok: false, motivo: "remitente_de_prueba", error: "x", intentos: 1, permanente: true });
    const r = await registrarAccesoPanel(datos());
    expect(r.acceso).not.toBeNull();
    expect(r.avisoEnviado).toBe(false);
  });

  it("sin secreto para firmar, «No fui yo» lleva a la página de seguridad de la cuenta", async () => {
    conEquipoConocido();
    h.token.mockReturnValue(null);
    await registrarAccesoPanel(datos());
    const { html } = h.enviar.mock.calls[0][0] as { html: string };
    expect(html).not.toContain("seguridad/acceso?t=");
    expect(html).toContain("https://app.obrapro.test/dashboard/configuracion/seguridad");
  });
});
