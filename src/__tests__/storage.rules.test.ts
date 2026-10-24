import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deleteObject, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, describe, it } from "vitest";

let testEnv: RulesTestEnvironment;
const ORG = "org-rdo";
const PROJECT = "obra-rdo";
const context = () =>
  testEnv.authenticatedContext("miembro", { organizationId: ORG }).storage();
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

  it("prohíbe que un cliente cree un PDF archivado", async () => {
    await assertFails(
      uploadBytes(ref(context(), pdfPath), new Uint8Array([37, 80, 68, 70]), {
        contentType: "application/pdf",
      }),
    );
  });
});
