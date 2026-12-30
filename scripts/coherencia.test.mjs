import { describe, expect, it } from "vitest";
import { comparar, medir } from "./coherencia.mjs";

describe("medir coherencia del código", () => {
  it("detecta indicadores visuales y exceso de tamaño por archivo", () => {
    const result = medir([{
      path: "src/app/dashboard/demo/page.tsx",
      text: `${"\n".repeat(801)}<div>DEMO</div><div className="bg-blue-500 rounded-lg shadow-[0_2px_4px_black] transition-all" style={{ color: "#fff" }} />`,
    }]);
    expect(result.coloresHexEnTsx).toBe(1);
    expect(result.coloresTailwindEstaticos).toBe(1);
    expect(result.clasesRounded).toBe(1);
    expect(result.sombrasArbitrarias).toBe(1);
    expect(result.transitionAll).toBe(1);
    expect(result.tsxSobre800Lineas).toBe(1);
    expect(result.tsxSobre400Lineas).toBe(1);
    expect(result.pantallasConMarcadoresDemo).toBe(1);
  });

  it("reconoce páginas del dashboard con rutas de Windows y de Unix", () => {
    const texto = "<div>sin encabezado</div>";
    for (const path of ["src\\app\\dashboard\\demo\\page.tsx", "src/app/dashboard/demo/page.tsx"]) {
      expect(medir([{ path, text: texto }]).paginasDashboardSinEncabezado).toBe(1);
    }
  });

  it("detecta problemas de formato y capas", () => {
    const result = medir([{
      path: "src/components/Resumen.tsx",
      text: `import { collection } from "firebase/firestore";\nimport jsPDF from "jspdf";\nconst fecha = new Date().toLocaleDateString();\nconst n = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP" });\nconst x: any = {}; // eslint-disable-line`,
    }]);
    expect(result.importacionesFirestoreEnUi).toBe(1);
    expect(result.archivosImportanJsPdf).toBe(1);
    expect(result.importacionesJsPdfFueraCapaPdf).toBe(1);
    expect(result.fechasConToLocaleDateString).toBe(1);
    expect(result.formatosPesosNoCanonicos).toBe(1);
    expect(result.anyExplicitos).toBe(1);
    expect(result.eslintDisable).toBe(1);
  });

  it("mide modales, botones y tarjetas hechos a mano fuera del kit canónico", () => {
    const pantalla = `<div className="fixed inset-0 bg-black/50"><button className="px-3">x</button></div>
<B2BPanel className="p-6 grid gap-2" /><B2BPanel relleno="normal" />
<div className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-4" />`;
    const r = medir([
      { path: "src/components/rrhh/MiModal.tsx", text: pantalla },
      { path: "src/components/b2b/B2BModal.tsx", text: '<div className="fixed inset-0" /><button />' },
    ]);
    expect(r.modalesHechosAMano).toBe(1);
    expect(r.botonesCrudos).toBe(1);
    expect(r.panelesConRellenoSuelto).toBe(1);
    expect(r.tarjetasAMano).toBe(1);
  });

  it("cuenta alarmas que laten pero no los esqueletos de carga", () => {
    const r = medir([{
      path: "src/components/Avisos.tsx",
      text: `<span className="bg-[var(--status-error)] animate-pulse" />
<span className="animate-pulse text-[var(--status-warning)]" />
<div className="w-2 h-2 animate-bounce" /><i className="animate-ping" />
<div className="h-12 animate-pulse bg-[var(--bg-elevated)]" />`,
    }]);
    expect(r.alarmasQueLaten).toBe(4);
  });

  it("omite carpetas de pruebas y tokens al medir", () => {
    const result = medir([
      { path: "src/lib/__tests__/fixture.tsx", text: "#fff rounded-lg" },
      { path: "src/lib/tokens/colors.tsx", text: "#fff rounded-lg" },
      { path: "src/lib/Real.tsx", text: "import { Document } from '@react-pdf/renderer';" },
    ]);
    expect(result.coloresHexEnTsx).toBe(0);
    expect(result.clasesRounded).toBe(0);
    expect(result.archivosImportanReactPdf).toBe(1);
  });

  it("solo acepta reducciones y no permite borrar indicadores del baseline", () => {
    expect(comparar({ hex: 10, rounded: 20 }, { hex: 9, rounded: 20 })).toEqual({
      aumentos: [],
      indicadoresOmitidos: [],
    });
    expect(comparar({ hex: 10, rounded: 20 }, { hex: 11 })).toEqual({
      aumentos: ["hex"],
      indicadoresOmitidos: ["rounded"],
    });
  });
});
