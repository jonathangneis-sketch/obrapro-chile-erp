// @vitest-environment jsdom
/**
 * Accesibilidad de los componentes compartidos (EST-15):
 * etiqueta <-> campo, textos en español para lectores de pantalla, foco
 * visible, estados de tabla y una guardia estática sobre pantallas críticas.
 */
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { execSync } from "node:child_process";
import ts from "typescript";
import { afterEach, describe, expect, it } from "vitest";
import { B2BField } from "@/components/b2b/B2BField";
import { B2BTable } from "@/components/b2b/B2BTable";
import { Dialog, DialogContent, DialogFooter } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { TablaResultados } from "@/components/ui/TablaResultados";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root | null = null;
function render(el: React.ReactElement) {
  const c = document.createElement("div");
  document.body.appendChild(c);
  raiz = createRoot(c);
  act(() => raiz!.render(el));
  return c;
}
afterEach(() => {
  act(() => raiz?.unmount());
  document.body.innerHTML = "";
});

const RAIZ = process.cwd();

describe("B2BField: etiqueta asociada al campo", () => {
  it("con id explícito, label.htmlFor apunta al input", () => {
    const c = render(
      <B2BField id="nombre" label="Nombre"><input /></B2BField>,
    );
    const input = c.querySelector("input")!;
    const label = c.querySelector("label")!;
    expect(input.id).toBe("nombre");
    expect(label.htmlFor).toBe("nombre");
  });

  it("sin id genera uno con useId y los enlaza igual; marca requerido e inválido", () => {
    const c = render(
      <B2BField label="RUT" required error="RUT inválido">
        <input />
      </B2BField>,
    );
    const input = c.querySelector("input")!;
    const label = c.querySelector("label")!;
    expect(input.id).not.toBe("");
    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(`${input.id}-error`);
    expect(document.getElementById(`${input.id}-error`)?.textContent).toBe("RUT inválido");
  });
});

describe("Textos de lector de pantalla en español", () => {
  it("DialogContent: el botón de cierre dice «Cerrar», no «Close»", async () => {
    render(
      createElement(
        Dialog,
        { open: true },
        createElement(DialogContent, null, createElement("p", null, "x")),
      ),
    );
    await act(async () => {});
    const sr = document.querySelector('[data-slot="dialog-close"] .sr-only');
    expect(sr?.textContent).toBe("Cerrar");
    expect(document.body.textContent).not.toContain("Close");
  });

  it("DialogFooter con showCloseButton usa «Cerrar»", async () => {
    render(
      createElement(
        Dialog,
        { open: true },
        createElement(
          DialogContent,
          { showCloseButton: false },
          createElement(DialogFooter, { showCloseButton: true }),
        ),
      ),
    );
    await act(async () => {});
    expect(document.body.textContent).toContain("Cerrar");
    expect(document.body.textContent).not.toContain("Close");
  });

  it("SheetContent: el botón de cierre dice «Cerrar»", async () => {
    render(
      createElement(
        Sheet,
        { open: true },
        createElement(SheetContent, null, createElement("p", null, "x")),
      ),
    );
    await act(async () => {});
    const sr = document.querySelector('[data-slot="sheet-close"] .sr-only');
    expect(sr?.textContent).toBe("Cerrar");
  });

  it("Toast: región en vivo y botón de cierre con nombre accesible", async () => {
    function Disparador() {
      const { toast } = useToast();
      return createElement("button", { onClick: () => toast("Guardado", "success") }, "ir");
    }
    const c = render(createElement(ToastProvider, null, createElement(Disparador)));
    await act(async () => {
      c.querySelector("button")!.click();
    });
    expect(c.querySelector('[role="status"][aria-live="polite"]')).not.toBeNull();
    expect(c.querySelector('button[aria-label="Cerrar aviso"]')).not.toBeNull();
  });
});

describe("Estados de tabla compartida", () => {
  it("B2BTable muestra carga, error y vacío en lugar de las filas", () => {
    const filas = createElement("p", null, "fila-real");
    const cargando = render(createElement(B2BTable, { cargando: true }, filas));
    expect(cargando.querySelector('[role="status"]')).not.toBeNull();
    expect(cargando.textContent).not.toContain("fila-real");
    act(() => raiz?.unmount());

    const conError = render(createElement(B2BTable, { error: "No se pudo cargar" }, filas));
    expect(conError.querySelector('[role="alert"]')?.textContent).toContain("No se pudo cargar");
    act(() => raiz?.unmount());

    const vacia = render(createElement(B2BTable, { vacio: true, tituloVacio: "Sin facturas" }, filas));
    expect(vacia.textContent).toContain("Sin facturas");
    expect(vacia.textContent).not.toContain("fila-real");
    act(() => raiz?.unmount());

    const normal = render(createElement(B2BTable, null, filas));
    expect(normal.textContent).toContain("fila-real");
  });

  it("TablaResultados sin filas no declara cumplimiento", () => {
    const c = render(createElement(TablaResultados, { resultados: [] }));
    expect(c.textContent).toContain("Sin resultados de verificación");
    expect(c.textContent).not.toContain("cumplen");
  });
});

describe("Foco visible", () => {
  it("globals.css define .foco-visible y .foco-visible-interno con el token de foco", () => {
    const css = readFileSync(join(RAIZ, "src/app/globals.css"), "utf8");
    expect(css).toMatch(/\.foco-visible:focus-visible\s*\{[^}]*var\(--border-focus\)/);
    expect(css).toMatch(/\.foco-visible-interno:focus-visible\s*\{[^}]*var\(--border-focus\)/);
  });

  it("todo outline-none lleva foco alternativo (salvo contenedores de diálogo y billing, de otro paquete)", () => {
    const salida = execSync(`grep -rn "outline-none" src --include=*.tsx --exclude-dir=__tests__ || true`, {
      cwd: RAIZ,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    });
    const PERMITIDOS = [
      "src/components/ui/dialog.tsx", // popup que recibe foco programático
      "src/components/b2b/B2BModal.tsx", // idem
      "src/components/kernel/CommandCenter.tsx:360", // panel contenedor
      "src/app/dashboard/billing/page.tsx", // pendiente en el paquete de cobros
    ];
    const sinFoco = salida
      .split("\n")
      .filter(Boolean)
      .filter((l) => !/focus|foco-visible/.test(l))
      .filter((l) => !PERMITIDOS.some((p) => l.startsWith(p)))
      .map((l) => l.slice(0, 90));
    expect(sinFoco).toEqual([]);
  });
});

/** Cuenta campos sin id, aria-label, aria-labelledby, title ni <label> que los envuelva. */
function camposSinEtiqueta(ruta: string): number {
  const texto = readFileSync(join(RAIZ, ruta), "utf8");
  const sf = ts.createSourceFile(ruta, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const CAMPOS = new Set(["input", "select", "textarea", "Input", "Textarea", "B2BInput", "B2BSelect", "InputRut"]);
  let n = 0;
  (function visitar(nodo: ts.Node, enLabel: boolean) {
    const esLabel = ts.isJsxElement(nodo) && /^(label|Label)$/.test(nodo.openingElement.tagName.getText(sf));
    const el = ts.isJsxSelfClosingElement(nodo) ? nodo : ts.isJsxOpeningElement(nodo) ? nodo : null;
    if (el && CAMPOS.has(el.tagName.getText(sf))) {
      const attrs = el.attributes.properties;
      const tiene = (k: string) => attrs.some((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === k);
      const tipo = attrs.find((a) => ts.isJsxAttribute(a) && a.name.getText(sf) === "type");
      const t = (tipo as ts.JsxAttribute | undefined)?.initializer?.getText(sf) ?? "";
      const ignorado = /hidden|submit|button|reset|image/.test(t);
      const ok =
        ignorado || enLabel || attrs.some((a) => ts.isJsxSpreadAttribute(a)) ||
        tiene("id") || tiene("aria-label") || tiene("aria-labelledby") || tiene("title");
      if (!ok) n++;
    }
    ts.forEachChild(nodo, (h) => visitar(h, enLabel || esLabel));
  })(sf, false);
  return n;
}

describe("Pantallas críticas: ningún campo sin etiqueta asociada", () => {
  const CRITICAS = [
    "src/app/(auth)/login/page.tsx",
    "src/app/onboarding/page.tsx",
    "src/app/dashboard/finanzas/facturacion/page.tsx",
    "src/app/dashboard/proyectos/nuevo/page.tsx",
    "src/components/rrhh/TrabajadorFormDrawer.tsx",
    "src/components/rrhh/ContratoFormModal.tsx",
    "src/components/rrhh/LiquidacionFormModal.tsx",
    "src/components/rrhh/FiniquitoFormModal.tsx",
    "src/components/rrhh/FiniquitoMasivoModal.tsx",
    "src/components/rrhh/AnexoContratoModal.tsx",
    "src/components/rrhh/asistencia/TabCargaDiaria.tsx",
    "src/components/portal/asistencia/MarcarAsistencia.tsx",
    "src/components/construccion/rrhh/DirectorioPersonalView.tsx",
  ];
  it.each(CRITICAS)("%s", (ruta) => {
    expect(camposSinEtiqueta(ruta)).toBe(0);
  });
});
