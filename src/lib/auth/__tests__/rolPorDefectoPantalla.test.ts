import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DEFAULT_POR_TENANCY, resolverRolAplicacion } from "../rolesOrg";

it("un editor antiguo sin rol guardado es Jefe de Terreno en el servidor y en la pantalla", () => {
  expect(resolverRolAplicacion("editor", undefined)).toBe("JEFE_TERRENO");
  expect(DEFAULT_POR_TENANCY.editor).toBe("JEFE_TERRENO");
  // La pantalla usa la misma tabla; antes tenía su propia regla y decía ADMIN.
  const contexto = readFileSync("src/contexts/AuthContext.tsx", "utf8");
  expect(contexto).toContain("return DEFAULT_POR_TENANCY[rolTenancy]");
  expect(contexto).not.toMatch(/return "ADMIN"/);
});
