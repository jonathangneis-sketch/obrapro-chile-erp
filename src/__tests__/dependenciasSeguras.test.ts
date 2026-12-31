/**
 * Versiones mínimas por aviso de seguridad. Mira `package-lock.json`, así que
 * también cubre las copias transitivas: si una actualización o un `npm install`
 * vuelve a traer una versión con aviso conocido, esta prueba falla.
 */
import { describe, expect, it } from "vitest";
import lock from "../../package-lock.json";

/** paquete → primera versión sin el aviso. */
const MINIMOS: Record<string, string> = {
  jspdf: "4.2.1",
  "@grpc/grpc-js": "1.14.6",
  "node-forge": "1.4.7",
  vite: "6.4.6",
  vitest: "4.1.11",
  tinypool: "2.1.2",
  parse5: "8.1.1",
  "basic-ftp": "6.2.4",
  ws: "8.23.4",
  unzipper: "0.12.5",
  uuid: "11.1.1",
  "es-toolkit": "1.53.1",
  "postcss-selector-parser": "7.1.8",
  "@isaacs/nonrecursive-glob-match": "1.1.11",
  papaparse: "5.7.1",
  resend: "6.1.2",
};

function menorQue(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split("-")[0].split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
  return false;
}

const paquetes = Object.entries(
  lock.packages as Record<string, { version?: string }>,
);

describe("dependencias sin fallas conocidas", () => {
  it.each(Object.entries(MINIMOS))("%s >= %s", (nombre, minimo) => {
    const viejas = paquetes
      .filter(([ruta]) => ruta.endsWith(`node_modules/${nombre}`))
      .filter(([, p]) => p.version && menorQue(p.version, minimo))
      .map(([ruta, p]) => `${ruta}@${p.version}`);
    expect(viejas).toEqual([]);
  });
});
