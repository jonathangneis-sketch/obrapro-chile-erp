import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Regresión: los formularios de ingreso y registro deben declarar `method=post`.
 *
 * Sin el atributo, un submit antes de que React hidrate (o si la hidratación
 * falla) usa GET y deja correo y contraseña en la barra de direcciones, en el
 * historial y en los logs del servidor. El handler `onSubmit` sigue haciendo
 * el login real; `method` es la red de seguridad del HTML.
 */
describe("formularios de autenticación", () => {
  it("login y registro usan POST, nunca GET", () => {
    const ruta = join(process.cwd(), "src", "app", "(auth)", "login", "page.tsx");
    const fuente = readFileSync(ruta, "utf-8");
    const formularios = fuente.match(/<form\b[\s\S]*?>/g) ?? [];

    expect(formularios).toHaveLength(2);
    for (const formulario of formularios) {
      expect(formulario).toContain('method="post"');
      expect(formulario).not.toContain('method="get"');
    }
  });
});
