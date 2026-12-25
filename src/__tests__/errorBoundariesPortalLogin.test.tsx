// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

import PortalError from "@/app/portal/error";
import LoginError from "@/app/(auth)/login/error";

const falla = Object.assign(new Error("FirebaseError: coleccion trabajadores/abc permission-denied"), {
  digest: "dg-123",
});

describe.each([
  ["portal", PortalError],
  ["login", LoginError],
])("error.tsx de %s (EST-20)", (_nombre, Componente) => {
  const html = renderToStaticMarkup(<Componente error={falla} reset={() => {}} />);

  it("habla en español y ofrece reintentar", () => {
    expect(html).toContain("No pudimos cargar esta pantalla");
    expect(html).toContain("Reintentar");
    expect(html).toContain('role="alert"');
  });

  it("no muestra el mensaje técnico y sí el código de soporte", () => {
    expect(html).not.toContain("permission-denied");
    expect(html).not.toContain("trabajadores/abc");
    expect(html).toContain("dg-123");
  });
});
