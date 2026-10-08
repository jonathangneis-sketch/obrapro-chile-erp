/**
 * Genera src/lib/pdf/marca/recursos.generated.ts a partir de las fuentes y el
 * logo de src/lib/pdf/marca/.
 *
 * Por qué se incrustan en base64 y no se leen como archivos: los PDF se
 * generan en dos lugares —en el servidor (rutas API en Vercel) y en el
 * navegador (certificados y reportes)—. Un archivo en disco no existe en el
 * navegador y una URL no siempre se puede leer desde la función de Vercel;
 * un módulo TypeScript funciona igual en ambos y solo se carga cuando se
 * genera un PDF (import diferido).
 *
 *   node scripts/generar-recursos-pdf.mjs
 */
import fs from "node:fs";
import path from "node:path";

const dir = path.resolve("src/lib/pdf/marca");
const fuentes = {
  SORA_700: "fuentes/sora-latin-700-normal.woff",
  SORA_800: "fuentes/sora-latin-800-normal.woff",
  INTER_400: "fuentes/inter-latin-400-normal.woff",
  INTER_600: "fuentes/inter-latin-600-normal.woff",
  INTER_700: "fuentes/inter-latin-700-normal.woff",
  MONO_400: "fuentes/jetbrains-mono-latin-400-normal.woff",
  MONO_700: "fuentes/jetbrains-mono-latin-700-normal.woff",
};

let out =
  
  "// ARCHIVO GENERADO por scripts/generar-recursos-pdf.mjs — no editar a mano.\n" +
  "// Fuentes SIL OFL 1.1 (ver fuentes/LICENCIAS.txt) y logo ObraPro para los PDF.\n\n";
for (const [nombre, rel] of Object.entries(fuentes)) {
  const b64 = fs.readFileSync(path.join(dir, rel)).toString("base64");
  out += `export const FUENTE_${nombre} = "data:font/woff;base64,${b64}";\n`;
}
fs.writeFileSync(path.join(dir, "recursos.generated.ts"), out);
console.log(`recursos.generated.ts: ${(out.length / 1024).toFixed(0)} KB`);

// El logo va en un archivo aparte: lo usan también los PDF hechos con jsPDF
// (memorias, presupuestos), que no necesitan cargar las fuentes.
const logo = fs.readFileSync(path.join(dir, "obrapro-logo-pdf.png")).toString("base64");
const outLogo =
  
  "// ARCHIVO GENERADO por scripts/generar-recursos-pdf.mjs — no editar a mano.\n\n" +
  `/** Logo ObraPro (negro, 640×128) para el pie de los documentos. */\nexport const LOGO_OBRAPRO_PNG = "data:image/png;base64,${logo}";\n`;
fs.writeFileSync(path.join(dir, "logoObraPro.generated.ts"), outLogo);
console.log(`logoObraPro.generated.ts: ${(outLogo.length / 1024).toFixed(0)} KB`);
