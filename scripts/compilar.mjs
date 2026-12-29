/**
 * `npm run build` con tope de memoria.
 *
 * Vercel compila con 8 GB. Con un tope más alto, Node retrasa la limpieza y el
 * proceso principal más el de webpack pasaban de ese límite (out_of_memory, 8 y
 * 29-dic-2026). Con 4 GB por proceso la compilación completa termina.
 */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const TOPE = "--max-old-space-size=4096";
const otras = (process.env.NODE_OPTIONS ?? "").replace(/--max[-_]old[-_]space[-_]size=\d+/g, "").trim();
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");

const r = spawnSync(process.execPath, [next, "build", "--webpack", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, NODE_OPTIONS: `${otras} ${TOPE}`.trim() },
});
process.exit(r.status ?? 1);
