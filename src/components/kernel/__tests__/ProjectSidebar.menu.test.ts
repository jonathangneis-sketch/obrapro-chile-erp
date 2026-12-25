import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NAV_SECTIONS } from "../ProjectSidebar";
import { ACCESOS_MAS_OBRA, ACCESOS_PRINCIPALES_OBRA } from "@/lib/proyectos/accesosObra";

const pagina = (ruta: string) =>
  join(process.cwd(), "src", "app", "dashboard", "proyectos", "[id]", ...ruta.split("/").filter(Boolean), "page.tsx");

describe("menú dentro de una obra", () => {
  const items = NAV_SECTIONS.flatMap((s) => s.items);

  it("cada entrada del menú lleva a una página que existe", () => {
    for (const i of items) expect(existsSync(pagina(i.suffix)), i.suffix).toBe(true);
  });

  it("enlaza Calidad (No Conformidades) y Documentación", () => {
    const calidad = items.find((i) => i.suffix === "/calidad");
    const documentacion = items.find((i) => i.suffix === "/documentacion");
    expect(calidad?.label).toBe("Calidad");
    expect(documentacion?.label).toBe("Documentación");
  });

  it("no repite entradas", () => {
    const s = items.map((i) => i.suffix);
    expect(new Set(s).size).toBe(s.length);
  });

  it("la ficha de obra también ofrece Calidad y Documentación (detrás de «Más»)", () => {
    const mas = ACCESOS_MAS_OBRA.map((a) => a.ruta);
    expect(mas).toContain("calidad");
    expect(mas).toContain("documentacion");
    expect(ACCESOS_PRINCIPALES_OBRA.map((a) => a.ruta)).not.toContain("calidad");
  });
});
