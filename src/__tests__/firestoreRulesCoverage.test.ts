import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "fs";
import path from "path";

/**
 * Test de COBERTURA de firestore.rules (no de lógica).
 *
 * Por qué existe, además de firestore.rules.test.ts:
 * ---------------------------------------------------
 * `firestore.rules.test.ts` verifica que las reglas FUNCIONAN (multi-tenancy,
 * anti org-hopping, roles). Corre contra el emulador y prueba la lógica con
 * un puñado de colecciones de ejemplo.
 *
 * Pero la regla de colecciones planas depende de una WHITELIST literal
 * (`esColeccionPlanaConTenancy`). Si alguien agrega una colección nueva al
 * código y olvida agregarla a esa lista, Firestore rechaza silenciosamente
 * toda lectura y escritura EN PRODUCCIÓN — y ningún test lo detecta, porque
 * la lógica sigue siendo correcta para las colecciones que sí están.
 *
 * Eso pasó de verdad (jul-2026): once colecciones nuevas de Legal, CRM,
 * Activos, Empresa, Tratos y Tesorería quedaron fuera de la whitelist. Los
 * 343 tests pasaban en verde mientras esos módulos habrían fallado por
 * completo al desplegar.
 *
 * Este test cierra ese hueco: escanea el código real en busca de colecciones
 * raíz y exige que cada una esté cubierta por una regla. Es un test puro
 * (lee archivos, no necesita emulador), así que corre con `npm run test`.
 */

const REPO_ROOT = path.resolve(__dirname, "../..");
const RULES_PATH = path.join(REPO_ROOT, "firestore.rules");
const SCAN_DIRS = [
  path.join(REPO_ROOT, "src/lib/repositories"),
  path.join(REPO_ROOT, "src/lib/services"),
];

/**
 * Colecciones raíz con su propio bloque `match` en firestore.rules, por lo
 * que NO necesitan estar en la whitelist de colecciones planas.
 */
const CON_REGLA_PROPIA = new Set([
  "organizaciones",
  "usuarios",
  "users",
  "proyectos",
  "tramites_dom",
  "empresas",
  "alertas",
  "obras",
  "qr_tokens",
  "configuracion_economica",
  // Colecciones sensibles (ago-2026): carveadas fuera de
  // esColeccionPlanaConTenancy() a su propio bloque match que exige además
  // tieneRolAplicacion() — ver esColeccionSensibleConRol() en firestore.rules.
  "liquidaciones_sueldo",
  "rrhh_periodos_cerrados",
  "rrhh_lre_exports",
  "contratos_trabajo",
  "finiquitos",
  "finanzas_facturacion",
  "finanzas_cuentas_bancarias",
  "finanzas_movimientos_bancarios",
  "finanzas_presupuestos",
  "cuentas_por_cobrar",
  "finanzas_notas_dte",
  // nov-2026: la ficha del trabajador (sueldo, AFP, datos bancarios) sale de
  // la tenencia simple y se exige además tieneRolAplicacion().
  "trabajadores",
  // dic-2026 (H7/H8): datos de personal y asistencia salen de tenencia simple
  // a esColeccionSensibleConRol() con control por rolAplicacion.
  "vacaciones",
  "rrhh_tratos",
  "rrhh_produccion",
  "documentos_empresa",
  "asistencia_diaria",
  "rrhh_seguridad",
  // Segunda pasada RBAC (ago-2026): CRM, Legal/DOM/ITO, Empresa, Activos y
  // Configuración — mismo mecanismo, ver rolesPermitidos() en firestore.rules.
  "crm_clientes",
  "crm_contratos",
  "crm_postventa",
  "crm_propuestas",
  "crm_oportunidades",
  "legal_auditorias",
  "legal_contratos",
  "legal_garantias",
  "legal_juicios",
  "legal_normativas",
  "expediente_docs",
  "permisos_dom",
  "recepciones_dom",
  "ito_informes",
  "empresa_actas_directorio",
  "empresa_auditorias_internas",
  "empresa_objetivos",
  "activos_inventario",
  "activos_maquinaria",
  "activos_traslados",
  "mantenciones",
  "configuracion_parametros",
  "configuracion_usuarios",
  // `logs` es la bitácora que lee HealthCheckService para saber si los
  // workers (alerta, nómina, LRE) siguen corriendo. Tiene su propio bloque
  // match /logs/{logId} de solo lectura: únicamente el Admin SDK escribe,
  // porque son registros de ejecución server-side y no datos del cliente.
  "logs",
]);

function listarArchivosTs(dir: string): string[] {
  let out: string[] = [];
  let entradas: string[];
  try {
    entradas = readdirSync(dir);
  } catch {
    return out;
  }
  for (const e of entradas) {
    const full = path.join(dir, e);
    if (statSync(full).isDirectory()) out = out.concat(listarArchivosTs(full));
    else if (e.endsWith(".ts") && !e.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

/** Extrae la whitelist literal de esColeccionPlanaConTenancy(). */
function extraerWhitelist(rules: string): Set<string> {
  const fn = rules.match(
    /function esColeccionPlanaConTenancy\([^)]*\)\s*\{([\s\S]*?)\}/,
  );
  if (!fn)
    throw new Error(
      "No se encontró esColeccionPlanaConTenancy en firestore.rules",
    );
  return new Set(Array.from(fn[1].matchAll(/'([a-z_]+)'/g)).map((m) => m[1]));
}

/**
 * Encuentra colecciones RAÍZ usadas en el código.
 * - `collection(db, "x")`        → colección plana
 * - `doc(db, "x", id)`           → documento de colección plana
 * Ignora rutas de subcolección (`collection(db, "x", id, "y")`), que se
 * cubren con los match anidados de las reglas.
 */
function extraerColeccionesRaiz(src: string): string[] {
  const encontradas: string[] = [];
  for (const m of src.matchAll(/collection\(\s*db\s*,\s*"([a-z_]+)"\s*\)/g)) {
    encontradas.push(m[1]);
  }
  for (const m of src.matchAll(
    /doc\(\s*db\s*,\s*"([a-z_]+)"\s*,\s*[^,()]+\s*\)/g,
  )) {
    encontradas.push(m[1]);
  }
  return encontradas;
}

describe("Cobertura de firestore.rules", () => {
  it("toda colección raíz usada en el código está cubierta por una regla", () => {
    const rules = readFileSync(RULES_PATH, "utf8");
    const whitelist = extraerWhitelist(rules);

    const usadas = new Map<string, string[]>();
    for (const dir of SCAN_DIRS) {
      for (const archivo of listarArchivosTs(dir)) {
        const src = readFileSync(archivo, "utf8");
        for (const col of extraerColeccionesRaiz(src)) {
          const rel = path.relative(REPO_ROOT, archivo).replace(/\\/g, "/");
          usadas.set(col, [...(usadas.get(col) ?? []), rel]);
        }
      }
    }

    expect(
      usadas.size,
      "El escáner no encontró ninguna colección — probablemente los regex quedaron obsoletos",
    ).toBeGreaterThan(10);

    const sinCobertura = [...usadas.entries()]
      .filter(([col]) => !whitelist.has(col) && !CON_REGLA_PROPIA.has(col))
      .map(
        ([col, archivos]) =>
          `  • "${col}" usada en: ${[...new Set(archivos)].join(", ")}`,
      );

    expect(
      sinCobertura,
      "Colecciones sin regla en firestore.rules — Firestore las rechazaría en producción.\n" +
        "Agrégalas a esColeccionPlanaConTenancy() o dales su propio bloque match:\n" +
        sinCobertura.join("\n") +
        "\n",
    ).toEqual([]);
  });

  it("la whitelist no tiene colecciones duplicadas", () => {
    const rules = readFileSync(RULES_PATH, "utf8");
    const fn = rules.match(
      /function esColeccionPlanaConTenancy\([^)]*\)\s*\{([\s\S]*?)\}/,
    );
    const todas = Array.from(fn![1].matchAll(/'([a-z_]+)'/g)).map((m) => m[1]);
    const duplicadas = todas.filter((c, i) => todas.indexOf(c) !== i);
    expect(
      duplicadas,
      `Entradas repetidas en la whitelist: ${duplicadas.join(", ")}`,
    ).toEqual([]);
  });
});
