/**
 * TESTS DE CABLEADO — afirman las CONEXIONES, no las funciones.
 *
 * ── Por qué existe este archivo ─────────────────────────────────────────────
 * El resto de la suite prueba que cada pieza calcula bien. Ninguna prueba que
 * las piezas estén enchufadas entre sí. Y ése resultó ser el modo de falla real
 * de este proyecto: código escrito, probado y nunca conectado, que falla en
 * silencio porque nada revienta.
 *
 * Casos reales encontrados en el repositorio, todos del mismo tipo:
 *
 *   · `notificarVacacionesAprobadas` existía, estaba exportada y no la llamaba
 *     nadie. El trabajador nunca supo que le aprobaron sus vacaciones.
 *   · Un `@ts-nocheck` inyectado por un script apagó el chequeo de tipos en
 *     `signInvoice.ts`; `xml-crypto` cambió de API en la v6 y la firma de
 *     facturas electrónicas dejó de funcionar sin que nada avisara.
 *   · Dos rutas de servidor usaban el SDK de CLIENTE de Firebase, que fuera del
 *     navegador no escribe nada y no lanza error.
 *   · El campo `ultimaVacacion` se leía para decidir una alerta legal y no lo
 *     escribía ningún archivo del proyecto.
 *
 * Cada regla de abajo corresponde a uno de esos incidentes. No son buenas
 * prácticas genéricas: son cicatrices.
 *
 * ── Cómo se usan las listas de excepciones ──────────────────────────────────
 * Cada regla lleva una lista explícita de lo que hoy la incumple. Sirve de
 * trinquete: el número puede bajar, nunca subir en silencio. Para agregar algo
 * hay que editar este archivo y escribir por qué — que es exactamente la
 * conversación que no ocurrió cuando se introdujeron los defectos de arriba.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const RAIZ = process.cwd();
const SRC = join(RAIZ, "src");

/** Ruta de este mismo archivo, en formato POSIX — se excluye de todos los escaneos. */
const ESTE_ARCHIVO = "src/__tests__/cableado.test.ts";

/** Lista recursiva de archivos fuente, con rutas relativas y separador `/`. */
function archivosFuente(desde: string = SRC): string[] {
  const salida: string[] = [];
  const recorrer = (dir: string) => {
    for (const entrada of readdirSync(dir)) {
      const completa = join(dir, entrada);
      if (statSync(completa).isDirectory()) {
        if (entrada === "node_modules" || entrada === ".next") continue;
        recorrer(completa);
      } else if (/\.(ts|tsx)$/.test(entrada)) {
        salida.push(relative(RAIZ, completa).split(sep).join("/"));
      }
    }
  };
  recorrer(desde);
  return salida.filter((f) => f !== ESTE_ARCHIVO);
}

const leer = (rutaRelativa: string) =>
  readFileSync(join(RAIZ, rutaRelativa), "utf8");

/** Líneas que no son comentario de línea ni continuación de bloque. */
function lineasDeCodigo(contenido: string): { n: number; texto: string }[] {
  const salida: { n: number; texto: string }[] = [];
  let enBloque = false;
  contenido.split("\n").forEach((linea, i) => {
    const t = linea.trim();
    if (enBloque) {
      if (t.includes("*/")) enBloque = false;
      return;
    }
    if (t.startsWith("/*")) {
      if (!t.includes("*/")) enBloque = true;
      return;
    }
    if (t.startsWith("//") || t.startsWith("*")) return;
    salida.push({ n: i + 1, texto: linea });
  });
  return salida;
}

const TODOS = archivosFuente();
const RUTAS_API = TODOS.filter((f) => f.startsWith("src/app/api/"));

// ─────────────────────────────────────────────────────────────────────────────

describe("no se apaga el compilador", () => {
  /**
   * `@ts-nocheck` desactiva TypeScript en todo el archivo. Fue la causa directa
   * de que la firma de facturas electrónicas quedara rota en silencio.
   *
   * Queda uno solo, heredado y acotado:
   *   · unify_users.ts — script de migración de un solo uso, no entra al build.
   *
   * `invoiceProcessor.advanced.ts` salió de esta lista en sep-2026: era una
   * segunda implementación del pipeline de facturación, sin llamadores, que
   * simulaba firmar y enviar al SII y devolvía éxito. Se reemplazó por un stub
   * que lanza excepción, con el chequeo de tipos encendido.
   */
  const HEREDADOS = ["src/scripts/migrations/unify_users.ts"];

  const conNoCheck = TODOS.filter((f) =>
    /^\s*(\/\/|\/\*)\s*@ts-nocheck/m.test(leer(f)),
  );

  it("ningún archivo nuevo desactiva el chequeo de tipos", () => {
    expect(conNoCheck.filter((f) => !HEREDADOS.includes(f))).toEqual([]);
  });

  it("la lista de excepciones heredadas no crece", () => {
    expect(conNoCheck.length).toBeLessThanOrEqual(HEREDADOS.length);
  });
});

describe("el servidor no usa el SDK de cliente de Firebase", () => {
  /**
   * El SDK de cliente (`firebase/firestore`) depende del navegador y de las
   * reglas de seguridad. En una ruta de servidor no escribe y no lanza error:
   * la petición responde 200 y no pasa nada. Ocurrió dos veces —entrega de EPP
   * y aprobación de vacaciones— y en ambas el síntoma fue "guardé y no quedó
   * guardado". El servidor usa siempre `firebase-admin`.
   */
  it("ninguna ruta de API importa firebase/firestore ni @/lib/firebase", () => {
    const infractoras = RUTAS_API.filter((f) => {
      const codigo = lineasDeCodigo(leer(f))
        .map((l) => l.texto)
        .join("\n");
      return /from\s+["'](firebase\/firestore|@\/lib\/firebase)["']/.test(
        codigo,
      );
    });
    expect(infractoras).toEqual([]);
  });
});

describe("la organización sale del token, nunca del cliente", () => {
  /**
   * Si una ruta acepta `organizationId` desde el cuerpo o la query, cualquiera
   * puede pedir los datos de otra empresa cambiando un campo. El inquilino se
   * resuelve siempre desde el token verificado.
   */
  it("ninguna ruta de API lee organizationId de la petición", () => {
    const patron =
      /\b(body|payload|datos)\.(organizationId|orgId)\b|searchParams\.get\(\s*["'](organizationId|orgId)["']/;
    const infractoras = RUTAS_API.filter((f) =>
      lineasDeCodigo(leer(f)).some((l) => patron.test(l.texto)),
    );
    expect(infractoras).toEqual([]);
  });
});

describe("toda notificación tiene quien la dispare", () => {
  /**
   * Una función de notificación exportada y jamás llamada es el peor defecto de
   * este proyecto: no falla, no aparece en ningún log, y la persona que debía
   * recibir el aviso simplemente no lo recibe. Así estuvo
   * `notificarVacacionesAprobadas` hasta que se conectó.
   */
  const DIR_EMAIL = "src/lib/services/email/";

  /**
   * Vacía a propósito. `notificarDocumentoParaFirmar` era una función genérica
   * que nunca se conectó: sus dos casos reales ya tienen su propia función
   * cableada — el contrato usa `notificarContratoCreado` (POST
   * /api/rrhh/contratos/[id]/notificar) y el finiquito usa `notificarFiniquito`
   * (POST /api/rrhh/finiquitos/[id]/notificar). Mantener la genérica sin
   * llamador era código muerto con apariencia de pendiente. Si aparece una
   * notificación nueva sin hogar, el test vuelve a fallar y exige decidir.
   */
  const SIN_LLAMADOR_CONOCIDO: string[] = [];

  const exportadas = TODOS.filter((f) => f.startsWith(DIR_EMAIL)).flatMap((f) =>
    [
      ...leer(f).matchAll(/^export\s+(?:async\s+)?function\s+(notificar\w+)/gm),
    ].map((m) => m[1]),
  );

  const consumidores = TODOS.filter((f) => !f.startsWith(DIR_EMAIL))
    .map(leer)
    .join("\n");

  it("encuentra las notificaciones declaradas", () => {
    // Si este número cae a cero, el escaneo se rompió y las demás
    // aserciones estarían pasando por vacío.
    expect(exportadas.length).toBeGreaterThan(0);
  });

  it("cada notificación exportada se llama desde algún flujo", () => {
    const huerfanas = exportadas.filter(
      (fn) => !SIN_LLAMADOR_CONOCIDO.includes(fn) && !consumidores.includes(fn),
    );
    expect(huerfanas).toEqual([]);
  });

  it("la lista de notificaciones sin llamador no crece", () => {
    const huerfanas = exportadas.filter((fn) => !consumidores.includes(fn));
    expect(huerfanas.length).toBeLessThanOrEqual(SIN_LLAMADOR_CONOCIDO.length);
  });
});

describe("toda regla de negocio de RRHH tiene red", () => {
  /**
   * `src/lib/domain/hr` es donde vive el derecho laboral chileno codificado:
   * plazos con multa, cálculo de líquidos, costo de obra. Un módulo de dominio
   * sin test es una regla legal sin verificar.
   *
   * Cuatro módulos estuvieron sin cobertura hasta septiembre de 2026, incluidos
   * los plazos de Ley Karín y el sello de integridad de la liquidación. Esta
   * regla impide que vuelva a pasar sin que alguien lo note.
   */
  const SOLO_TIPOS = ["remuneracionesTypes"];

  const modulos = readdirSync(join(SRC, "lib/domain/hr"))
    .filter((f) => f.endsWith(".ts"))
    .map((f) => f.replace(/\.ts$/, ""))
    .filter((m) => !SOLO_TIPOS.includes(m));

  it("encuentra los módulos de dominio", () => {
    expect(modulos.length).toBeGreaterThan(10);
  });

  it("cada módulo de dominio tiene su archivo de tests", () => {
    const conTests = new Set(
      readdirSync(join(SRC, "lib/domain/hr/__tests__")).map((f) =>
        f.replace(/\.test\.ts$/, ""),
      ),
    );
    expect(modulos.filter((m) => !conTests.has(m))).toEqual([]);
  });
});

describe("la facturación electrónica no simula", () => {
  /**
   * `invoiceProcessor.ts` —el procesador que SÍ está conectado al endpoint vía
   * Cloud Tasks— tenía la firma del DTE y la llamada al SII comentadas y
   * reemplazadas por literales: un `<mock>Signed XML</mock>` y un
   * `{ ok: true, result: { trackId: "12345" } }`. Encima de eso, imprimía
   * "✅ FACTURA PROCESADA Y FIRMADA CORRECTAMENTE" y devolvía `{ ok: true }`.
   *
   * Un ERP que declara haber emitido un documento tributario que nunca emitió
   * es peor que uno que no factura: la empresa queda sin DTE, sin track ID y
   * con una venta que para el SII no existe — y sin ninguna señal de que algo
   * falló. Estas tres reglas fijan que el camino real esté enchufado.
   */
  const PROCESADOR = "src/workers/invoiceProcessor.ts";
  const WORKER = "src/workers/invoiceWorker.ts";

  const codigoDe = (ruta: string) =>
    lineasDeCodigo(leer(ruta))
      .map((l) => l.texto)
      .join("\n");

  it("el procesador invoca la firma y el envío reales", () => {
    const codigo = codigoDe(PROCESADOR);
    expect(codigo).toMatch(/signInvoiceXml\s*\(/);
    expect(codigo).toMatch(/callSiiApi\s*\(/);
  });

  it("no declara éxito con un XML ni un trackId simulados", () => {
    const codigo = codigoDe(PROCESADOR);
    expect(codigo).not.toMatch(/<mock>/i);
    expect(codigo).not.toMatch(/trackId:\s*["'`][\w-]+["'`]/);
    expect(codigo).not.toMatch(/MOCK_SECRET/);
  });

  it("el worker verifica la firma HMAC antes de emitir", () => {
    // Sin esto, cualquiera que conozca la URL de la Cloud Function puede
    // disparar la emisión de facturas a nombre de cualquier tenant.
    expect(codigoDe(WORKER)).toMatch(/verifyHmacHeader\s*\(/);
  });
});
