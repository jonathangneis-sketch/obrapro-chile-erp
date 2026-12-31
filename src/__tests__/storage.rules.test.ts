import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deleteObject, getBytes, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;
const ORG = "org-rdo";
const PROJECT = "obra-rdo";
const context = () =>
  testEnv.authenticatedContext("miembro", { organizationId: ORG, role: "editor" }).storage();
const photoPath = `obras/${ORG}/${PROJECT}/parte-diario/2026-10-23/foto.jpg`;
const pdfPath = `obras/${ORG}/${PROJECT}/parte-diario/2026-10-23/RDO-00001.pdf`;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: "estudios-mvp-storage",
    storage: {
      rules: readFileSync(resolve(__dirname, "../../storage.rules"), "utf8"),
    },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

describe("Storage rules del RDO", () => {
  it("permite al miembro crear fotos y prohíbe reemplazarlas o borrarlas", async () => {
    const photo = ref(context(), photoPath);
    await assertSucceeds(
      uploadBytes(photo, new Uint8Array([1, 2, 3]), {
        contentType: "image/jpeg",
      }),
    );
    await assertFails(
      uploadBytes(photo, new Uint8Array([4, 5, 6]), {
        contentType: "image/jpeg",
      }),
    );
    await assertFails(deleteObject(photo));
  });

  it("A6: la misma foto subida de nuevo con un nombre ÚNICO (como hace el cliente) SÍ se acepta; el nombre repetido sigue denegado", async () => {
    const dir = `obras/${ORG}/${PROJECT}/parte-diario/2026-10-24`;
    const img = new Uint8Array([1, 2, 3]);
    await assertSucceeds(uploadBytes(ref(context(), `${dir}/f1-m1abc123.jpg`), img, { contentType: "image/jpeg" }));
    await assertSucceeds(uploadBytes(ref(context(), `${dir}/f1-m1xyz789.jpg`), img, { contentType: "image/jpeg" }));
    await assertFails(uploadBytes(ref(context(), `${dir}/f1-m1abc123.jpg`), img, { contentType: "image/jpeg" }));
  });

  it("un lector o una sesión anónima NO suben fotos de parte ni de recepción", async () => {
    const lector = testEnv
      .authenticatedContext("cliente", { organizationId: ORG, role: "lector", rolAplicacion: "CLIENTE" })
      .storage();
    const anonimo = testEnv
      .authenticatedContext("qr", { organizationId: ORG, role: "owner", firebase: { sign_in_provider: "anonymous" } })
      .storage();
    for (const s of [lector, anonimo]) {
      for (const carpeta of ["parte-diario", "recepciones"]) {
        await assertFails(
          uploadBytes(ref(s, `obras/${ORG}/${PROJECT}/${carpeta}/2026-10-25/x.jpg`), new Uint8Array([1]), {
            contentType: "image/jpeg",
          }),
        );
      }
    }
  });

  it("prohíbe que un cliente cree un PDF archivado", async () => {
    await assertFails(
      uploadBytes(ref(context(), pdfPath), new Uint8Array([37, 80, 68, 70]), {
        contentType: "application/pdf",
      }),
    );
  });
});

describe("H2 — fotos de Levantar observación (obras/{org}/{proy}/observaciones/{file})", () => {
  const ctxEditor = () =>
    testEnv
      .authenticatedContext("jefe", { organizationId: ORG, role: "editor", rolAplicacion: "JEFE_TERRENO" })
      .storage();
  const ctxLector = () =>
    testEnv
      .authenticatedContext("cliente", { organizationId: ORG, role: "lector", rolAplicacion: "CLIENTE" })
      .storage();
  const ctxOtraOrg = () =>
    testEnv
      .authenticatedContext("otro", { organizationId: "org-otra", role: "editor", rolAplicacion: "ADMIN" })
      .storage();
  const obsPath = `obras/${ORG}/${PROJECT}/observaciones/obs-1.jpg`;

  it("PERMITE a un editor de la org subir y leer la foto de una observación; prohíbe sobrescribir o borrar", async () => {
    const r = ref(ctxEditor(), obsPath);
    await assertSucceeds(uploadBytes(r, new Uint8Array([1, 2, 3]), { contentType: "image/jpeg" }));
    await assertSucceeds(getBytes(r));
    await assertFails(uploadBytes(r, new Uint8Array([4, 5, 6]), { contentType: "image/jpeg" }));
    await assertFails(deleteObject(r));
  });

  it("RECHAZA subida de lector, de otra org o con archivo que no sea imagen", async () => {
    const p2 = `obras/${ORG}/${PROJECT}/observaciones/obs-2.jpg`;
    await assertFails(uploadBytes(ref(ctxLector(), p2), new Uint8Array([1, 2]), { contentType: "image/jpeg" }));
    await assertFails(uploadBytes(ref(ctxOtraOrg(), p2), new Uint8Array([1, 2]), { contentType: "image/jpeg" }));
    await assertFails(
      uploadBytes(ref(ctxEditor(), `obras/${ORG}/${PROJECT}/observaciones/obs-3.html`), new Uint8Array([60]), {
        contentType: "text/html",
      }),
    );
  });
});

describe("H9 — Storage: lector/rol no autorizado NO puede subir ni borrar contratos, documentos de empresa ni cotizaciones", () => {
  const ctxAdmin = () =>
    testEnv
      .authenticatedContext("admin", { organizationId: ORG, role: "editor", rolAplicacion: "ADMIN" })
      .storage();
  const ctxRrhh = () =>
    testEnv
      .authenticatedContext("rrhh", { organizationId: ORG, role: "editor", rolAplicacion: "RRHH" })
      .storage();
  const ctxBodeguero = () =>
    testEnv
      .authenticatedContext("bod", { organizationId: ORG, role: "editor", rolAplicacion: "BODEGUERO" })
      .storage();
  const ctxLectorIto = () =>
    testEnv
      .authenticatedContext("ito", { organizationId: ORG, role: "lector", rolAplicacion: "ITO" })
      .storage();
  const ctxLectorCliente = () =>
    testEnv
      .authenticatedContext("cli", { organizationId: ORG, role: "lector", rolAplicacion: "CLIENTE" })
      .storage();

  it("legal_docs: ADMIN sube y borra; ITO solo lee; lector/BODEGUERO NO suben ni borran", async () => {
    const p = `legal_docs/${ORG}/contratos/contrato-1.pdf`;
    await assertFails(uploadBytes(ref(ctxLectorIto(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertFails(uploadBytes(ref(ctxBodeguero(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertSucceeds(uploadBytes(ref(ctxAdmin(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertSucceeds(getBytes(ref(ctxLectorIto(), p)));
    await assertFails(getBytes(ref(ctxBodeguero(), p)));
    await assertFails(deleteObject(ref(ctxLectorIto(), p)));
    await assertSucceeds(deleteObject(ref(ctxAdmin(), p)));
  });

  it("documentos_empresa: RRHH/ADMIN suben, leen y borran; lector y BODEGUERO NO leen, suben ni borran", async () => {
    const p = `documentos_empresa/${ORG}/f30_1.pdf`;
    await assertFails(uploadBytes(ref(ctxLectorCliente(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertFails(uploadBytes(ref(ctxBodeguero(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertSucceeds(uploadBytes(ref(ctxRrhh(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertSucceeds(getBytes(ref(ctxAdmin(), p)));
    await assertFails(getBytes(ref(ctxLectorCliente(), p)));
    await assertFails(getBytes(ref(ctxBodeguero(), p)));
    await assertFails(deleteObject(ref(ctxLectorCliente(), p)));
    await assertSucceeds(deleteObject(ref(ctxRrhh(), p)));
  });

  it("cotizaciones: editor sube y borra; lector solo lee y NO sube ni borra", async () => {
    const p = `cotizaciones/${ORG}/cot-1/oferta.pdf`;
    await assertFails(uploadBytes(ref(ctxLectorCliente(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertSucceeds(uploadBytes(ref(ctxBodeguero(), p), new Uint8Array([1]), { contentType: "application/pdf" }));
    await assertSucceeds(getBytes(ref(ctxLectorCliente(), p)));
    await assertFails(deleteObject(ref(ctxLectorCliente(), p)));
    await assertSucceeds(deleteObject(ref(ctxBodeguero(), p)));
  });
});
