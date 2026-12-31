import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const leer = (ruta: string) =>
  existsSync(resolve(process.cwd(), ruta)) ? readFileSync(resolve(process.cwd(), ruta), "utf-8") : "";
const lineas = (ruta: string) => leer(ruta).split(/\r?\n/);

describe("plantilla de variables y archivos que se suben a Vercel", () => {
  it(".env.example declara las variables de seguridad y correo, sin valor", () => {
    const plantilla = lineas(".env.example");
    for (const nombre of [
      "ENLACES_SEGURIDAD_SECRETO",
      "OPERADORES_PLATAFORMA",
      "CORREO_RESPONDER_A",
      "RESEND_FROM_SEGURIDAD",
      "DIAS_PRUEBA_GRATIS",
    ]) {
      expect(plantilla, nombre).toContain(`${nombre}=`);
    }
  });

  it(".vercelignore deja fuera los .env y nada que la compilación necesite", () => {
    const reglas = lineas(".vercelignore").filter((l) => l && !l.startsWith("#"));
    expect(reglas).toContain(".env*");
    for (const necesario of ["src", "public", "scripts", "package.json", "package-lock.json", "next.config.ts", "tsconfig"]) {
      expect(reglas.some((r) => r.replace(/^\//, "").startsWith(necesario)), necesario).toBe(false);
    }
  });
});
