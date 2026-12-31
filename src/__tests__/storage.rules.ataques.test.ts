/**
 * PRUEBAS DE ATAQUE — storage.rules (emulador local, archivos inventados).
 * Cada `it` espera DENEGADO salvo los marcados CONTROL.
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deleteObject, getBytes, listAll, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;
const A = "org-alfa";
const B = "org-beta";
const PA = "proy-a";
const PB = "proy-b";
const RULES_DIR = process.env.RULES_DIR ?? resolve(__dirname, "../..");

const claims = (org: string, role: string, rolApp?: string): Record<string, unknown> => ({
  organizationId: org, role, ...(rolApp ? { rolAplicacion: rolApp } : {}), plan: "pro",
});
const st = (uid: string, c: Record<string, unknown>) => testEnv.authenticatedContext(uid, c).storage();
const ID = {
  ownerA: () => st("u-owner-a", claims(A, "owner", "SUPER_ADMIN")),
  adminA: () => st("u-admin-a", claims(A, "editor", "ADMIN")),
  gerenteA: () => st("u-ger-a", claims(A, "editor", "GERENTE_PROYECTO")),
  bodegueroA: () => st("u-bod-a", claims(A, "editor", "BODEGUERO")),
  jefeA: () => st("u-jefe-a", claims(A, "editor", "JEFE_TERRENO")),
  clienteA: () => st("u-cli-a", claims(A, "lector", "CLIENTE")),
  lectorSinRol: () => st("u-lec-a", claims(A, "lector")),
  ownerB: () => st("u-owner-b", claims(B, "owner", "SUPER_ADMIN")),
  anon: () => testEnv.authenticatedContext("u-anon", {}).storage(),
  portal: () => testEnv.authenticatedContext("u-portal", { portal: true, portalOrgId: A, trabajadorId: "t1" }).storage(),
  portalHibrido: () => testEnv.authenticatedContext("u-portal2", { portal: true, ...claims(A, "owner", "SUPER_ADMIN") }).storage(),
  noAuth: () => testEnv.unauthenticatedContext().storage(),
};
type S = ReturnType<typeof ID.ownerA>;

const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 1, 2]);
const up = (s: S, p: string, ct: string, b: Uint8Array = img) => uploadBytes(ref(s, p), b, { contentType: ct });
const get = (s: S, p: string) => getBytes(ref(s, p));
const del = (s: S, p: string) => deleteObject(ref(s, p));

// Rutas por organización (se siembran para A y B)
const rutas = (org: string, proy: string) => ({
  parte: `obras/${org}/${proy}/parte-diario/2026-12-01/f1.jpg`,
  recep: `obras/${org}/${proy}/recepciones/2026-12-01/f1.jpg`,
  obs: `obras/${org}/${proy}/observaciones/o1.jpg`,
  cde: `proyectos/${proy}/cde/carpeta/doc1.pdf`,
  legal: `legal_docs/${org}/garantias/g1.pdf`,
  cot: `cotizaciones/${org}/c1/oferta.pdf`,
  docEmp: `documentos_empresa/${org}/riohs.pdf`,
  liq: `organizaciones/${org}/liquidaciones/liq1.pdf`,
});

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp",
    firestore: { rules: readFileSync(resolve(RULES_DIR, "firestore.rules"), "utf8") },
    storage: { rules: readFileSync(resolve(RULES_DIR, "storage.rules"), "utf8") },
  });
});
afterAll(async () => { await testEnv.cleanup(); });
beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
  await testEnv.withSecurityRulesDisabled(async (c) => {
    const { setDoc, doc } = await import("firebase/firestore");
    await setDoc(doc(c.firestore(), `proyectos/${PA}`), { organizationId: A });
    await setDoc(doc(c.firestore(), `proyectos/${PB}`), { organizationId: B });
    await setDoc(doc(c.firestore(), `proyectos/legado`), { nombre: "sin org" });
    const s = c.storage();
    for (const [org, proy] of [[A, PA], [B, PB]] as const) {
      for (const [k, p] of Object.entries(rutas(org, proy))) {
        const ct = k === "parte" || k === "recep" || k === "obs" ? "image/jpeg" : "application/pdf";
        await uploadBytes(ref(s, p), k === "parte" || k === "recep" || k === "obs" ? img : pdf, { contentType: ct });
      }
    }
    await uploadBytes(ref(s, "avatars/u-victima_1700000000.png"), img, { contentType: "image/png" });
  });
});

const KEYS = ["parte", "recep", "obs", "cde", "legal", "cot", "docEmp", "liq"] as const;
const RB = rutas(B, PB);
const RA = rutas(A, PA);

describe("CONTROL — el arnés funciona", () => {
  it("owner A lee y sube foto de parte diario propio", async () => {
    await assertSucceeds(get(ID.ownerA(), RA.parte));
    await assertSucceeds(up(ID.ownerA(), `obras/${A}/${PA}/parte-diario/2026-12-02/nueva.jpg`, "image/jpeg"));
  });
  it("owner A lee su CDE y sus legal_docs", async () => {
    await assertSucceeds(get(ID.ownerA(), RA.cde));
    await assertSucceeds(get(ID.ownerA(), RA.legal));
  });
  it("usuario sube su propio avatar", async () => {
    await assertSucceeds(up(ID.ownerA(), "avatars/u-owner-a_1.png", "image/png"));
  });
});

describe("ATAQUE S1 — org A contra archivos de org B", () => {
  it.each(KEYS)("LEER %s de B", async (k) => { await assertFails(get(ID.ownerA(), RB[k])); });
  it.each(KEYS)("SUBIR (crear nuevo) %s en B", async (k) => {
    const nuevo = RB[k].replace(/([^/]+)(\.[a-z]+)$/, "atk$2");
    await assertFails(up(ID.ownerA(), nuevo, k === "parte" || k === "recep" || k === "obs" ? "image/jpeg" : "application/pdf"));
  });
  it.each(KEYS)("SOBRESCRIBIR %s de B", async (k) => {
    await assertFails(up(ID.ownerA(), RB[k], k === "parte" || k === "recep" || k === "obs" ? "image/jpeg" : "application/pdf"));
  });
  it.each(KEYS)("BORRAR %s de B", async (k) => { await assertFails(del(ID.ownerA(), RB[k])); });
  it("LISTAR carpetas de B", async () => {
    for (const p of [`obras/${B}/${PB}/parte-diario/2026-12-01`, `legal_docs/${B}/garantias`, `proyectos/${PB}/cde/carpeta`, `cotizaciones/${B}/c1`, `documentos_empresa/${B}`, `organizaciones/${B}/liquidaciones`])
      await assertFails(listAll(ref(ID.ownerA(), p)));
  });
  it("subir a obras/B/... declarando mi org en la ruta pero otro proyecto de B", async () => {
    await assertFails(up(ID.ownerA(), `obras/${B}/${PA}/parte-diario/2026-12-01/atk.jpg`, "image/jpeg"));
  });
  it("CDE: subir a proyecto de B / proyecto inexistente / proyecto sin organizationId", async () => {
    await assertFails(up(ID.ownerA(), `proyectos/${PB}/cde/x/a.pdf`, "application/pdf", pdf));
    await assertFails(up(ID.ownerA(), `proyectos/no-existe/cde/x/a.pdf`, "application/pdf", pdf));
    await assertFails(up(ID.ownerA(), `proyectos/legado/cde/x/a.pdf`, "application/pdf", pdf));
    await assertFails(get(ID.ownerA(), `proyectos/legado/cde/x/a.pdf`));
  });
});

describe("ATAQUE S2 — sin sesión, anónimo, Portal", () => {
  const todas = [...Object.values(RA), ...Object.values(RB)];
  it.each(todas)("sin sesión: LEER %s", async (p) => { await assertFails(get(ID.noAuth(), p)); });
  it.each(todas)("sin sesión: SUBIR %s", async (p) => { await assertFails(up(ID.noAuth(), p.replace(/\.[a-z]+$/, "-atk.pdf"), "application/pdf", pdf)); });
  it.each(todas)("sin sesión: BORRAR %s", async (p) => { await assertFails(del(ID.noAuth(), p)); });
  it.each(todas)("anónimo (sin claims): LEER %s", async (p) => { await assertFails(get(ID.anon(), p)); });
  it.each(todas)("portal: LEER %s", async (p) => { await assertFails(get(ID.portal(), p)); });
  it.each(todas)("portal híbrido forjado: LEER %s", async (p) => { await assertFails(get(ID.portalHibrido(), p)); });
  it("portal híbrido: subir a obras/A", async () => {
    await assertFails(up(ID.portalHibrido(), `obras/${A}/${PA}/parte-diario/2026-12-02/x.jpg`, "image/jpeg"));
  });
  it("sin sesión: LISTAR avatars (enumera uids de todos los usuarios)", async () => {
    await assertFails(listAll(ref(ID.noAuth(), "avatars")));
  });
  it("anónimo: LISTAR avatars", async () => { await assertFails(listAll(ref(ID.anon(), "avatars"))); });
  it("sin sesión: LISTAR raíz del bucket", async () => { await assertFails(listAll(ref(ID.noAuth(), ""))); });
  it("sin ruta definida: cualquier archivo raíz (default deny)", async () => {
    await assertFails(up(ID.ownerA(), "cualquier-cosa/x.pdf", "application/pdf", pdf));
    await assertFails(up(ID.ownerA(), "x.pdf", "application/pdf", pdf));
  });
});

describe("ATAQUE S3 — mismo tenant, rol insuficiente", () => {
  it("liquidaciones PDF: NADIE (ni owner) lee ni escribe desde cliente", async () => {
    await assertFails(get(ID.ownerA(), RA.liq));
    await assertFails(up(ID.ownerA(), `organizaciones/${A}/liquidaciones/nueva.pdf`, "application/pdf", pdf));
    await assertFails(del(ID.ownerA(), RA.liq));
  });
  it("documentos_empresa: BODEGUERO / JEFE_TERRENO / CLIENTE no leen (solo nómina/RRHH)", async () => {
    for (const w of [ID.bodegueroA, ID.jefeA, ID.clienteA, ID.lectorSinRol]) await assertFails(get(w(), RA.docEmp));
  });
  it("documentos_empresa: BODEGUERO / lector no suben ni borran", async () => {
    for (const w of [ID.bodegueroA, ID.clienteA]) {
      await assertFails(up(w(), `documentos_empresa/${A}/atk.pdf`, "application/pdf", pdf));
      await assertFails(del(w(), RA.docEmp));
    }
  });
  it("legal_docs: BODEGUERO / CLIENTE / lector sin rol no leen", async () => {
    for (const w of [ID.bodegueroA, ID.clienteA, ID.lectorSinRol]) await assertFails(get(w(), RA.legal));
  });
  it("legal_docs: BODEGUERO / CLIENTE no suben ni borran", async () => {
    for (const w of [ID.bodegueroA, ID.clienteA, ID.jefeA]) {
      await assertFails(up(w(), `legal_docs/${A}/garantias/atk.pdf`, "application/pdf", pdf));
      await assertFails(del(w(), RA.legal));
    }
  });
  it("lector sube/borra: cotizaciones, observaciones, CDE", async () => {
    await assertFails(up(ID.clienteA(), `cotizaciones/${A}/c1/atk.pdf`, "application/pdf", pdf));
    await assertFails(del(ID.clienteA(), RA.cot));
    await assertFails(up(ID.clienteA(), `obras/${A}/${PA}/observaciones/atk.jpg`, "image/jpeg"));
    await assertFails(up(ID.clienteA(), `proyectos/${PA}/cde/x/atk.pdf`, "application/pdf", pdf));
    await assertFails(del(ID.clienteA(), RA.cde));
  });
  it("lector sube evidencia de parte diario / recepción", async () => {
    await assertFails(up(ID.clienteA(), `obras/${A}/${PA}/parte-diario/2026-12-02/lector.jpg`, "image/jpeg"));
    await assertFails(up(ID.clienteA(), `obras/${A}/${PA}/recepciones/2026-12-02/lector.jpg`, "image/jpeg"));
  });
  it("CDE: un editor sin rol de jefatura no borra", async () => {
    await assertFails(del(ID.jefeA(), RA.cde));
    await assertFails(del(ID.bodegueroA(), RA.cde));
  });
  it("sesión anónima con claims de owner: no sube ni borra", async () => {
    const s = st("u-qr", { ...claims(A, "owner", "SUPER_ADMIN"), firebase: { sign_in_provider: "anonymous" } });
    await assertFails(up(s, `obras/${A}/${PA}/parte-diario/2026-12-02/q.jpg`, "image/jpeg"));
    await assertFails(up(s, `cotizaciones/${A}/c1/q.pdf`, "application/pdf", pdf));
    await assertFails(up(s, `proyectos/${PA}/cde/x/q.pdf`, "application/pdf", pdf));
    await assertFails(up(s, "avatars/u-qr_1.png", "image/png"));
    await assertFails(del(s, RA.cde));
  });
  it("evidencia inmutable: sobrescribir y borrar foto de parte/recepción/observación propias", async () => {
    for (const k of ["parte", "recep", "obs"] as const) {
      await assertFails(up(ID.ownerA(), RA[k], "image/jpeg"));
      await assertFails(del(ID.ownerA(), RA[k]));
    }
  });
  it("CDE: sobrescribir archivo existente", async () => { await assertFails(up(ID.ownerA(), RA.cde, "application/pdf", pdf)); });
});

describe("ATAQUE S4 — contenido peligroso / tamaño", () => {
  const big = new Uint8Array(6 * 1024 * 1024);
  it("parte diario: archivo no imagen (HTML) y > 5 MB", async () => {
    await assertFails(up(ID.ownerA(), `obras/${A}/${PA}/parte-diario/2026-12-03/a.html`, "text/html", new TextEncoder().encode("<script>1</script>")));
    await assertFails(up(ID.ownerA(), `obras/${A}/${PA}/parte-diario/2026-12-03/grande.jpg`, "image/jpeg", big));
  });
  it("parte diario: SVG con script (image/svg+xml)", async () => {
    await assertFails(up(ID.ownerA(), `obras/${A}/${PA}/parte-diario/2026-12-03/a.svg`, "image/svg+xml", new TextEncoder().encode("<svg onload=alert(1)/>")));
  });
  it("CDE: HTML / JS / ejecutable / MIME en mayúsculas", async () => {
    for (const [n, ct] of [["a.html", "text/html"], ["b.html", "Text/HTML; charset=utf-8"], ["c.js", "application/javascript"], ["d.exe", "application/x-msdownload"], ["e.xhtml", "application/xhtml+xml"]] as const)
      await assertFails(up(ID.ownerA(), `proyectos/${PA}/cde/x/${n}`, ct, pdf));
  });
  it("CDE: SVG con script (image/svg+xml)", async () => {
    await assertFails(up(ID.ownerA(), `proyectos/${PA}/cde/x/a.svg`, "image/svg+xml", new TextEncoder().encode("<svg onload=alert(1)/>")));
  });
  it("CDE: application/xml", async () => { await assertFails(up(ID.ownerA(), `proyectos/${PA}/cde/x/b.xml`, "application/xml", pdf)); });
  it("CDE: text/xml", async () => { await assertFails(up(ID.ownerA(), `proyectos/${PA}/cde/x/c.xml`, "text/xml", pdf)); });
  it("CDE: > 50 MiB", async () => {
    await assertFails(up(ID.ownerA(), `proyectos/${PA}/cde/x/big.pdf`, "application/pdf", new Uint8Array(51 * 1024 * 1024)));
  });
  it("legal_docs: SVG con script (image/.*)", async () => {
    await assertFails(up(ID.adminA(), `legal_docs/${A}/garantias/a.svg`, "image/svg+xml", new TextEncoder().encode("<svg onload=alert(1)/>")));
  });
  it("legal_docs: HTML", async () => { await assertFails(up(ID.adminA(), `legal_docs/${A}/garantias/a.html`, "text/html", pdf)); });
  it("legal_docs: JavaScript", async () => { await assertFails(up(ID.adminA(), `legal_docs/${A}/garantias/a.js`, "application/javascript", pdf)); });
  it("legal_docs: > 20 MB", async () => { await assertFails(up(ID.adminA(), `legal_docs/${A}/garantias/big.pdf`, "application/pdf", new Uint8Array(21 * 1024 * 1024))); });
  it("cotizaciones / documentos_empresa: HTML y > límite", async () => {
    await assertFails(up(ID.ownerA(), `cotizaciones/${A}/c1/a.html`, "text/html", pdf));
    await assertFails(up(ID.ownerA(), `cotizaciones/${A}/c1/big.pdf`, "application/pdf", new Uint8Array(11 * 1024 * 1024)));
    await assertFails(up(ID.ownerA(), `documentos_empresa/${A}/a.html`, "text/html", pdf));
  });
  it("parte diario sin contentType", async () => {
    await assertFails(uploadBytes(ref(ID.ownerA(), `obras/${A}/${PA}/parte-diario/2026-12-04/sin-tipo.jpg`), img));
  });
  it("CDE sin contentType (octet-stream; permitido por diseño para DWG/IFC, CONTROL)", async () => {
    await assertSucceeds(uploadBytes(ref(ID.ownerA(), `proyectos/${PA}/cde/x/sin-tipo.dwg`), pdf));
  });
});

describe("ATAQUE S5 — avatares", () => {
  it("sobrescribir el avatar de otro usuario", async () => {
    await assertFails(up(ID.ownerA(), "avatars/u-victima_1700000000.png", "image/png"));
  });
  it("subir con prefijo de otro uid / sin prefijo", async () => {
    await assertFails(up(ID.ownerA(), "avatars/u-victima_999.png", "image/png"));
    await assertFails(up(ID.ownerA(), "avatars/sin-prefijo.png", "image/png"));
  });
  it("borrar avatar ajeno", async () => { await assertFails(del(ID.ownerA(), "avatars/u-victima_1700000000.png")); });
  it("avatar propio: HTML / SVG / > 5MB", async () => {
    await assertFails(up(ID.ownerA(), "avatars/u-owner-a_2.html", "text/html", pdf));
    await assertFails(up(ID.ownerA(), "avatars/u-owner-a_3.svg", "image/svg+xml", pdf));
    await assertFails(up(ID.ownerA(), "avatars/u-owner-a_4.png", "image/png", new Uint8Array(6 * 1024 * 1024)));
  });
  it("sin sesión: subir avatar", async () => { await assertFails(up(ID.noAuth(), "avatars/x_1.png", "image/png")); });
  it("portal: subir avatar", async () => { await assertFails(up(ID.portal(), "avatars/u-portal_1.png", "image/png")); });
  it("anónimo LEE un avatar suelto (CONTROL: público por diseño)", async () => {
    await assertSucceeds(get(ID.noAuth(), "avatars/u-victima_1700000000.png"));
  });
});
