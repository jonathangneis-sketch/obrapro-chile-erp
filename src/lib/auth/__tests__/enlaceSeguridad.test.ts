/**
 * Enlaces firmados del correo «¿Fuiste tú?» (`enlaceSeguridad.ts`).
 *
 * El enlace «No fui yo» protege la cuenta SIN iniciar sesión, así que tiene que
 * ser imposible de fabricar o reutilizar fuera de plazo. Estas pruebas fijan:
 *  - ida y vuelta del token con el mismo secreto;
 *  - cualquier cambio en la carga o en la firma → motivo «firma»;
 *  - vencimiento exacto a las 72 horas → «vencido»;
 *  - entradas mal formadas → «formato»;
 *  - sin secreto no hay enlace (`null`) y la verificación dice «sin_secreto»;
 *  - de dónde sale el secreto (variable propia, clave de Firebase suelta o
 *    dentro del JSON del service account) y que un secreto no valida otro.
 */
import { createHash, createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  crearTokenSeguridad,
  secretoEnlacesSeguridad,
  verificarTokenSeguridad,
  VIGENCIA_SEGUNDOS,
} from "../enlaceSeguridad";

const VARIABLES = ["ENLACES_SEGURIDAD_SECRETO", "FIREBASE_PRIVATE_KEY", "FIREBASE_ADMIN_SDK_KEY"] as const;
let respaldo: Record<string, string | undefined> = {};

const SECRETO_LARGO = "s".repeat(40);
const CLAVE_FIREBASE = "-----BEGIN PRIVATE KEY-----\nclave-de-prueba\n-----END PRIVATE KEY-----\n";
const DATOS = { uid: "uid-ana", avisoId: "aviso-123" };
const AHORA = new Date("2026-12-01T12:00:00Z");

beforeEach(() => {
  respaldo = {};
  for (const v of VARIABLES) {
    respaldo[v] = process.env[v];
    delete process.env[v];
  }
});

afterEach(() => {
  for (const v of VARIABLES) {
    if (respaldo[v] === undefined) delete process.env[v];
    else process.env[v] = respaldo[v];
  }
});

/** Reemplaza la carga del token por otra (re-codificada) manteniendo la firma original. */
function conCargaAlterada(token: string, cambio: Record<string, unknown>): string {
  const [cuerpo, firma] = token.split(".");
  const carga = JSON.parse(Buffer.from(cuerpo, "base64url").toString("utf8")) as Record<string, unknown>;
  const nueva = Buffer.from(JSON.stringify({ ...carga, ...cambio }), "utf8").toString("base64url");
  return `${nueva}.${firma}`;
}

describe("crearTokenSeguridad / verificarTokenSeguridad — ida y vuelta", () => {
  beforeEach(() => {
    process.env.ENLACES_SEGURIDAD_SECRETO = SECRETO_LARGO;
  });

  it("un token recién creado se verifica y devuelve el uid, el aviso y el vencimiento", () => {
    const token = crearTokenSeguridad(DATOS, AHORA);
    expect(typeof token).toBe("string");
    const r = verificarTokenSeguridad(token, AHORA);
    expect(r).toEqual({
      ok: true,
      datos: DATOS,
      venceEn: new Date(AHORA.getTime() + VIGENCIA_SEGUNDOS * 1000),
    });
  });

  it("el token tiene dos partes base64url separadas por un punto", () => {
    const token = crearTokenSeguridad(DATOS, AHORA) ?? "";
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  });

  it("sin uid o sin avisoId no se crea token", () => {
    expect(crearTokenSeguridad({ uid: "", avisoId: "a" }, AHORA)).toBeNull();
    expect(crearTokenSeguridad({ uid: "u", avisoId: "" }, AHORA)).toBeNull();
  });

  it("la vigencia es de 72 horas", () => {
    expect(VIGENCIA_SEGUNDOS).toBe(72 * 60 * 60);
  });
});

describe("verificarTokenSeguridad — manipulación", () => {
  beforeEach(() => {
    process.env.ENLACES_SEGURIDAD_SECRETO = SECRETO_LARGO;
  });

  it("cambiar el uid de la carga invalida la firma", () => {
    const token = crearTokenSeguridad(DATOS, AHORA) ?? "";
    const r = verificarTokenSeguridad(conCargaAlterada(token, { u: "uid-atacante" }), AHORA);
    expect(r).toEqual({ ok: false, motivo: "firma" });
  });

  it("alargar el vencimiento de la carga invalida la firma", () => {
    const token = crearTokenSeguridad(DATOS, AHORA) ?? "";
    const r = verificarTokenSeguridad(conCargaAlterada(token, { e: 9_999_999_999 }), AHORA);
    expect(r).toEqual({ ok: false, motivo: "firma" });
  });

  it("cambiar un carácter de la firma da motivo «firma»", () => {
    const token = crearTokenSeguridad(DATOS, AHORA) ?? "";
    const [cuerpo, firma] = token.split(".");
    const ultimo = firma.slice(-1) === "A" ? "B" : "A";
    const r = verificarTokenSeguridad(`${cuerpo}.${firma.slice(0, -1)}${ultimo}`, AHORA);
    expect(r).toEqual({ ok: false, motivo: "firma" });
  });

  it("una firma de otro largo da motivo «firma» (sin lanzar en timingSafeEqual)", () => {
    const token = crearTokenSeguridad(DATOS, AHORA) ?? "";
    const [cuerpo, firma] = token.split(".");
    expect(verificarTokenSeguridad(`${cuerpo}.${firma}xyz`, AHORA)).toEqual({ ok: false, motivo: "firma" });
    expect(verificarTokenSeguridad(`${cuerpo}.abc`, AHORA)).toEqual({ ok: false, motivo: "firma" });
  });

  it("un token firmado con un secreto no vale con otro", () => {
    const token = crearTokenSeguridad(DATOS, AHORA);
    process.env.ENLACES_SEGURIDAD_SECRETO = "otro-secreto-".padEnd(40, "x");
    expect(verificarTokenSeguridad(token, AHORA)).toEqual({ ok: false, motivo: "firma" });
  });

  it("con secretos explícitos por parámetro: firmado con A no valida con B", () => {
    const a = Buffer.alloc(32, 1);
    const b = Buffer.alloc(32, 2);
    const token = crearTokenSeguridad(DATOS, AHORA, a);
    expect(verificarTokenSeguridad(token, AHORA, a).ok).toBe(true);
    expect(verificarTokenSeguridad(token, AHORA, b)).toEqual({ ok: false, motivo: "firma" });
  });
});

describe("verificarTokenSeguridad — vencimiento", () => {
  beforeEach(() => {
    process.env.ENLACES_SEGURIDAD_SECRETO = SECRETO_LARGO;
  });

  it("sigue vigente un segundo antes de las 72 horas", () => {
    const token = crearTokenSeguridad(DATOS, AHORA);
    const casi = new Date(AHORA.getTime() + (VIGENCIA_SEGUNDOS - 1) * 1000);
    expect(verificarTokenSeguridad(token, casi).ok).toBe(true);
  });

  it("vence justo a las 72 horas", () => {
    const token = crearTokenSeguridad(DATOS, AHORA);
    const justo = new Date(AHORA.getTime() + VIGENCIA_SEGUNDOS * 1000);
    expect(verificarTokenSeguridad(token, justo)).toEqual({ ok: false, motivo: "vencido" });
  });

  it("vencido después de las 72 horas", () => {
    const token = crearTokenSeguridad(DATOS, AHORA);
    const despues = new Date(AHORA.getTime() + (VIGENCIA_SEGUNDOS + 3600) * 1000);
    expect(verificarTokenSeguridad(token, despues)).toEqual({ ok: false, motivo: "vencido" });
  });
});

describe("verificarTokenSeguridad — formato", () => {
  beforeEach(() => {
    process.env.ENLACES_SEGURIDAD_SECRETO = SECRETO_LARGO;
  });

  it.each([
    ["sin punto", "abcdef"],
    ["tres partes", "a.b.c"],
    ["cuerpo vacío", ".firma"],
    ["firma vacía", "cuerpo."],
    ["cadena vacía", ""],
  ])("rechaza el token %s", (_n, token) => {
    expect(verificarTokenSeguridad(token, AHORA)).toEqual({ ok: false, motivo: "formato" });
  });

  it.each([
    ["número", 123],
    ["null", null],
    ["undefined", undefined],
    ["objeto", { t: "x" }],
  ])("rechaza un valor que no es texto (%s)", (_n, valor) => {
    expect(verificarTokenSeguridad(valor, AHORA)).toEqual({ ok: false, motivo: "formato" });
  });

  it("rechaza un token de más de 600 caracteres", () => {
    expect(verificarTokenSeguridad(`${"a".repeat(300)}.${"b".repeat(301)}`, AHORA)).toEqual({
      ok: false,
      motivo: "formato",
    });
  });

  it("una carga bien firmada pero con versión desconocida da «formato»", () => {
    const secreto = secretoEnlacesSeguridad();
    expect(secreto).not.toBeNull();
    const cuerpo = Buffer.from(JSON.stringify({ v: 2, u: "u", a: "a", e: 9_999_999_999 })).toString("base64url");
    const firma = createHmac("sha256", secreto ?? Buffer.alloc(0)).update(cuerpo).digest("base64url");
    expect(verificarTokenSeguridad(`${cuerpo}.${firma}`, AHORA)).toEqual({ ok: false, motivo: "formato" });
  });

  it("una carga bien firmada que no es JSON da «formato»", () => {
    const secreto = secretoEnlacesSeguridad() ?? Buffer.alloc(0);
    const cuerpo = Buffer.from("esto no es json").toString("base64url");
    const firma = createHmac("sha256", secreto).update(cuerpo).digest("base64url");
    expect(verificarTokenSeguridad(`${cuerpo}.${firma}`, AHORA)).toEqual({ ok: false, motivo: "formato" });
  });
});

describe("sin secreto en el servidor", () => {
  it("crearTokenSeguridad devuelve null", () => {
    expect(secretoEnlacesSeguridad()).toBeNull();
    expect(crearTokenSeguridad(DATOS, AHORA)).toBeNull();
  });

  it("verificarTokenSeguridad responde «sin_secreto» aunque el token parezca válido", () => {
    expect(verificarTokenSeguridad("abc.def", AHORA)).toEqual({ ok: false, motivo: "sin_secreto" });
  });

  it("un JSON del service account roto no cuenta como secreto", () => {
    process.env.FIREBASE_ADMIN_SDK_KEY = "{no es json";
    expect(secretoEnlacesSeguridad()).toBeNull();
  });

  it("un JSON del service account sin private_key no cuenta como secreto", () => {
    process.env.FIREBASE_ADMIN_SDK_KEY = JSON.stringify({ project_id: "p" });
    expect(secretoEnlacesSeguridad()).toBeNull();
  });
});

describe("secretoEnlacesSeguridad — de dónde sale la clave", () => {
  const derivadaDeFirebase = (clave: string) =>
    createHmac("sha256", "obrapro:enlaces-seguridad:v1").update(clave.trim()).digest();

  it("usa ENLACES_SEGURIDAD_SECRETO (≥ 32 caracteres) como sha256", () => {
    process.env.ENLACES_SEGURIDAD_SECRETO = SECRETO_LARGO;
    process.env.FIREBASE_PRIVATE_KEY = CLAVE_FIREBASE;
    const s = secretoEnlacesSeguridad();
    expect(s?.equals(createHash("sha256").update(SECRETO_LARGO).digest())).toBe(true);
    expect(s).toHaveLength(32);
  });

  it("sin variable propia, deriva de FIREBASE_PRIVATE_KEY (nunca la usa tal cual)", () => {
    process.env.FIREBASE_PRIVATE_KEY = CLAVE_FIREBASE;
    const s = secretoEnlacesSeguridad();
    expect(s?.equals(derivadaDeFirebase(CLAVE_FIREBASE))).toBe(true);
    expect(s?.toString("utf8")).not.toContain("clave-de-prueba");
  });

  it("sin clave suelta, deriva del private_key del JSON FIREBASE_ADMIN_SDK_KEY", () => {
    process.env.FIREBASE_ADMIN_SDK_KEY = JSON.stringify({ project_id: "p", private_key: CLAVE_FIREBASE });
    const s = secretoEnlacesSeguridad();
    expect(s?.equals(createHmac("sha256", "obrapro:enlaces-seguridad:v1").update(CLAVE_FIREBASE).digest())).toBe(true);
  });

  it("un ENLACES_SEGURIDAD_SECRETO corto (< 32) se ignora y se usa la clave de Firebase", () => {
    process.env.ENLACES_SEGURIDAD_SECRETO = "corto";
    process.env.FIREBASE_PRIVATE_KEY = CLAVE_FIREBASE;
    const s = secretoEnlacesSeguridad();
    expect(s?.equals(derivadaDeFirebase(CLAVE_FIREBASE))).toBe(true);
  });

  it("un ENLACES_SEGURIDAD_SECRETO corto y sin Firebase → sin secreto", () => {
    process.env.ENLACES_SEGURIDAD_SECRETO = "x".repeat(31);
    expect(secretoEnlacesSeguridad()).toBeNull();
  });

  it("un token firmado con la clave derivada de Firebase no vale con el secreto propio", () => {
    process.env.FIREBASE_PRIVATE_KEY = CLAVE_FIREBASE;
    const token = crearTokenSeguridad(DATOS, AHORA);
    expect(verificarTokenSeguridad(token, AHORA).ok).toBe(true);
    process.env.ENLACES_SEGURIDAD_SECRETO = SECRETO_LARGO;
    expect(verificarTokenSeguridad(token, AHORA)).toEqual({ ok: false, motivo: "firma" });
  });
});
