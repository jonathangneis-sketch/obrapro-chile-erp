import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SinEmpresa } from "../SinEmpresa";

describe("SinEmpresa", () => {
  it("quien no tiene empresa va al registro, no a crear una obra que no se puede guardar", () => {
    const html = renderToStaticMarkup(createElement(SinEmpresa, { esInvitado: false }));
    expect(html).toContain('href="/onboarding"');
    expect(html).not.toContain("/dashboard/proyectos/nuevo");
  });
  it("el recorrido de invitado no cambia", () => {
    expect(renderToStaticMarkup(createElement(SinEmpresa, { esInvitado: true }))).toContain('href="/dashboard/proyectos/nuevo"');
  });
});
