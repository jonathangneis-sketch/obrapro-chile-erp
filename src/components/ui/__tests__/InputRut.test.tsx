/**
 * InputRut — humo de render (servidor, sin DOM).
 *
 * La lógica de formato y validación vive en `@/lib/rut` y se prueba aparte.
 * Aquí se fija lo que el componente promete en el marcado: alturas táctiles,
 * `inputMode` de texto (para la K), `autocomplete="username"` y que el aviso
 * de dígito verificador incorrecto aparezca sólo cuando corresponde.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { InputRut } from "@/components/ui/InputRut";

function render(props: Partial<React.ComponentProps<typeof InputRut>> = {}) {
  return renderToStaticMarkup(
    <InputRut
      id="rut"
      value=""
      onChange={() => {}}
      aria-label="RUT"
      {...props}
    />,
  );
}

describe("InputRut — marcado", () => {
  it("en variante panel mide al menos 44 px y usa inputMode de texto", () => {
    const html = render({ variante: "panel" });
    expect(html).toContain("min-h-11");
    expect(html).toContain('inputMode="text"');
  });

  it("en variante portal mide 48 px (celular en obra)", () => {
    const html = render({ variante: "portal" });
    expect(html).toContain("min-h-12");
  });

  it("se autocompleta como usuario: el RUT es el identificador de acceso", () => {
    const html = render();
    expect(html).toContain('autoComplete="username"');
  });

  it("no muestra el aviso de error cuando el campo está vacío", () => {
    const html = render({ value: "" });
    expect(html).not.toContain("Dígito verificador incorrecto");
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("no muestra el aviso mientras se escribe (aunque aún no valide)", () => {
    // Sin `mostrarError`, un valor inválido sin salir del campo no alarma:
    // el `tocado` es estado de interacción y no aplica en el render servidor.
    const html = render({ value: "12.345.678-0" });
    expect(html).not.toContain("Dígito verificador incorrecto");
  });

  it("muestra el aviso cuando el padre lo fuerza y el valor no valida", () => {
    const html = render({ value: "12.345.678-0", mostrarError: true });
    expect(html).toContain("Dígito verificador incorrecto");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-describedby="rut-error"');
  });

  it("un RUT válido nunca muestra el aviso, ni forzado", () => {
    const html = render({ value: "12.345.678-5", mostrarError: true });
    expect(html).not.toContain("Dígito verificador incorrecto");
    expect(html).not.toContain('aria-invalid="true"');
  });
});
