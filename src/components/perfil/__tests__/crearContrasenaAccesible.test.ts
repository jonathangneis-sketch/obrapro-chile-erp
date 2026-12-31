/** El bloqueo solo actúa con contraseña: cualquier rol debe poder llegar a crearla. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { moduloDeRuta } from "@/lib/domain/rbac/permissions";

describe("crear contraseña (cuentas de Google)", () => {
  it("está en Mi perfil, que no exige ser administrador", () => {
    expect(moduloDeRuta("/dashboard/perfil")).toBe("publico");
    expect(readFileSync("src/app/dashboard/perfil/page.tsx", "utf8")).toContain("<CrearContrasenaCard />");
  });
});
