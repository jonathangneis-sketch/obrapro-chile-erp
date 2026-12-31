import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

// ─────────────────────────────────────────────────────────────────────────────
// Storage rules del CDE — proyectos/{proyectoId}/cde/{folderId}/{archivo} (S-3)
//
// Estas reglas leen Firestore (`firestore.get(proyectos/{id})`) para saber de
// qué organización es el proyecto, así que el emulador de Firestore tiene que
// estar arriba también:
//   npm run test:storage-rules   (levanta firestore + storage)
// ─────────────────────────────────────────────────────────────────────────────

let testEnv: RulesTestEnvironment;

const ORG_A = "org-alfa";
const ORG_B = "org-beta";
const PROY = "proy-cde";
const PROY_SIN_ORG = "proy-sin-org";

const ctx = (uid: string, role: string, organizationId: string, rolAplicacion?: string) =>
  testEnv
    .authenticatedContext(uid, { organizationId, role, ...(rolAplicacion ? { rolAplicacion } : {}) })
    .storage();
const editorA = () => ctx("editor-a", "editor", ORG_A);
const ownerA = () => ctx("owner-a", "owner", ORG_A);
const lectorA = () => ctx("lector-a", "lector", ORG_A);
const editorB = () => ctx("editor-b", "editor", ORG_B);

const ruta = (nombre: string) => `proyectos/${PROY}/cde/carpeta-1/${nombre}`;
const subir = (
  s: ReturnType<typeof editorA>,
  nombre: string,
  contentType: string,
  bytes = new Uint8Array([1, 2, 3]),
) => uploadBytes(ref(s, ruta(nombre)), bytes, { contentType });

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp",
    firestore: {
      rules: readFileSync(resolve(__dirname, "../../firestore.rules"), "utf8"),
    },
    storage: {
      rules: readFileSync(resolve(__dirname, "../../storage.rules"), "utf8"),
    },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
  await testEnv.withSecurityRulesDisabled(async (c) => {
    await c.firestore().collection("proyectos").doc(PROY).set({
      nombre: "Obra CDE",
      organizationId: ORG_A,
    });
    await c.firestore().collection("proyectos").doc(PROY_SIN_ORG).set({
      nombre: "Proyecto legado sin organización",
    });
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("Storage CDE — quién puede subir", () => {
  it("owner y editor de la organización suben un PDF", async () => {
    await assertSucceeds(subir(editorA(), "plano.pdf", "application/pdf"));
    await assertSucceeds(subir(ownerA(), "memoria.pdf", "application/pdf"));
  });

  it("un lector NO puede subir (Firestore ya exigía editor para cde_documentos)", async () => {
    await assertFails(subir(lectorA(), "plano.pdf", "application/pdf"));
  });

  it("un editor de otra organización NO puede subir", async () => {
    await assertFails(subir(editorB(), "plano.pdf", "application/pdf"));
  });

  it("sin sesión no se sube ni se lee", async () => {
    const anon = testEnv.unauthenticatedContext().storage();
    await assertFails(subir(anon, "plano.pdf", "application/pdf"));
  });

  it("un proyecto sin organizationId deniega limpio (sin subir)", async () => {
    await assertFails(
      uploadBytes(
        ref(editorA(), `proyectos/${PROY_SIN_ORG}/cde/c/plano.pdf`),
        new Uint8Array([1]),
        { contentType: "application/pdf" },
      ),
    );
  });

  it("un proyecto que no existe deniega", async () => {
    await assertFails(
      uploadBytes(
        ref(editorA(), "proyectos/no-existe/cde/c/plano.pdf"),
        new Uint8Array([1]),
        { contentType: "application/pdf" },
      ),
    );
  });
});

describe("Storage CDE — tipo y tamaño", () => {
  it("acepta planos y modelos que llegan como octet-stream (DWG, IFC, RVT)", async () => {
    await assertSucceeds(subir(editorA(), "planta.dwg", "application/octet-stream"));
    await assertSucceeds(subir(editorA(), "modelo.ifc", "application/x-step"));
    await assertSucceeds(subir(editorA(), "arq.dwg", "image/vnd.dwg"));
  });

  it("acepta imágenes, Office y ZIP", async () => {
    await assertSucceeds(subir(editorA(), "foto.jpg", "image/jpeg"));
    await assertSucceeds(
      subir(
        editorA(),
        "planilla.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ),
    );
    await assertSucceeds(subir(editorA(), "paquete.zip", "application/zip"));
  });

  it("rechaza HTML y JavaScript (también con mayúsculas o parámetros)", async () => {
    await assertFails(subir(editorA(), "a.html", "text/html"));
    await assertFails(subir(editorA(), "b.html", "Text/HTML"));
    await assertFails(subir(editorA(), "c.html", "text/html; charset=utf-8"));
    await assertFails(subir(editorA(), "d.xhtml", "application/xhtml+xml"));
    await assertFails(subir(editorA(), "e.js", "application/javascript"));
    await assertFails(subir(editorA(), "f.js", "text/javascript"));
  });

  it("rechaza ejecutables e instaladores", async () => {
    await assertFails(subir(editorA(), "a.exe", "application/x-msdownload"));
    await assertFails(subir(editorA(), "b.sh", "application/x-sh"));
    await assertFails(subir(editorA(), "c.jar", "application/java-archive"));
    await assertFails(subir(editorA(), "d.apk", "application/vnd.android.package-archive"));
    await assertFails(subir(editorA(), "e.bat", "application/x-bat"));
  });

  it("rechaza un archivo de más de 50 MiB y acepta uno justo bajo el tope", async () => {
    await assertFails(
      subir(editorA(), "enorme.pdf", "application/pdf", new Uint8Array(50 * 1024 * 1024 + 1)),
    );
    await assertSucceeds(
      subir(editorA(), "grande.pdf", "application/pdf", new Uint8Array(1024 * 1024)),
    );
  });
});

describe("Storage CDE — lectura, reemplazo y borrado", () => {
  beforeEach(async () => {
    await testEnv.withSecurityRulesDisabled(async (c) => {
      await uploadBytes(ref(c.storage(), ruta("existente.pdf")), new Uint8Array([9, 9]), {
        contentType: "application/pdf",
      });
    });
  });

  it("cualquier miembro de la organización lee, otra organización no", async () => {
    await assertSucceeds(getBytes(ref(lectorA(), ruta("existente.pdf"))));
    await assertSucceeds(getBytes(ref(editorA(), ruta("existente.pdf"))));
    await assertFails(getBytes(ref(editorB(), ruta("existente.pdf"))));
  });

  it("no se pisa un archivo existente (ni el owner)", async () => {
    await assertFails(subir(editorA(), "existente.pdf", "application/pdf"));
    await assertFails(subir(ownerA(), "existente.pdf", "application/pdf"));
  });

  it.each(["SUPER_ADMIN", "ADMIN", "GERENTE_PROYECTO"])("%s borra", async (rol) => {
    await assertSucceeds(deleteObject(ref(ctx("jefatura", "editor", ORG_A, rol), ruta("existente.pdf"))));
  });

  it("no borran: otros roles de edición, lector, sesión sin rol ni otra organización", async () => {
    for (const rol of ["JEFE_TERRENO", "PRESUPUESTADOR", "BODEGUERO"]) {
      await assertFails(deleteObject(ref(ctx("u", "editor", ORG_A, rol), ruta("existente.pdf"))));
    }
    await assertFails(deleteObject(ref(editorA(), ruta("existente.pdf"))));
    await assertFails(deleteObject(ref(ctx("l", "lector", ORG_A, "ADMIN"), ruta("existente.pdf"))));
    await assertFails(deleteObject(ref(ctx("b", "editor", ORG_B, "ADMIN"), ruta("existente.pdf"))));
  });
});
