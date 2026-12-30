/**
 * Genera los íconos PNG de los correos (public/marca/correo/).
 *
 * Por qué PNG y no SVG: Gmail y Outlook no muestran SVG dentro de un correo.
 * Se dibujan al doble del tamaño en que se muestran (48 px para 24 px) para que
 * se vean nítidos en pantallas de alta densidad.
 *
 * Fuente: los trazos de lucide-react (licencia ISC), la misma familia de íconos
 * que usa la aplicación. Se vuelven a generar con:
 *
 *   node scripts/generar-iconos-correo.mjs
 *
 * También genera el logo sobre una placa blanca (`obrapro-email-placa.png`) que
 * se sigue leyendo cuando el cliente de correo está en modo oscuro.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const destino = path.join(raiz, "public", "marca", "correo");

/** nombre del archivo → [ícono de lucide, color del trazo] */
const ICONOS = {
  cuenta: ["user", "#1A1A18"],
  organizacion: ["building-2", "#1A1A18"],
  computador: ["laptop", "#1A1A18"],
  celular: ["smartphone", "#1A1A18"],
  tablet: ["tablet", "#1A1A18"],
  ubicacion: ["map-pin", "#1A1A18"],
  fecha: ["calendar-days", "#1A1A18"],
  escudo: ["shield-check", "#1A1A18"],
  candado: ["lock", "#1A1A18"],
  sesiones: ["history", "#1A1A18"],
  dispositivos: ["monitor-smartphone", "#1A1A18"],
  correo: ["mail", "#1A1A18"],
  alerta: ["triangle-alert", "#B45309"],
  campana: ["bell", "#1A1A18"],
  documento: ["file-text", "#1A1A18"],
  equipo: ["users", "#1A1A18"],
  llave: ["key-round", "#1A1A18"],
  listo: ["circle-check", "#15803D"],
};

const TAMANO = 48;

function aSvg(nodos, color) {
  const hijos = nodos
    .map(([etiqueta, atributos]) => {
      const attrs = Object.entries(atributos)
        .filter(([k]) => k !== "key")
        .map(([k, v]) => `${k}="${v}"`)
        .join(" ");
      return `<${etiqueta} ${attrs}/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${TAMANO}" height="${TAMANO}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${hijos}</svg>`;
}

/**
 * Variante «-c»: el ícono dentro de su círculo, todo en el mismo PNG (80 px,
 * se muestra a 40). Así el círculo no depende de `border-radius` (Outlook lo
 * ignora) y el ícono no desaparece cuando Gmail o Samsung invierten los colores
 * en modo oscuro: invierten el fondo de las celdas, pero no las imágenes.
 */
function aSvgEnCirculo(nodos, color, fondo) {
  const interior = aSvg(nodos, color)
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><circle cx="40" cy="40" r="40" fill="${fondo}"/><g transform="translate(22 22) scale(1.5)" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${interior}</g></svg>`;
}

await mkdir(destino, { recursive: true });

for (const [nombre, [icono, color]] of Object.entries(ICONOS)) {
  const modulo = pathToFileURL(
    path.join(raiz, "node_modules", "lucide-react", "dist", "esm", "icons", `${icono}.js`),
  ).href;
  // El módulo importa createLucideIcon (React); solo se usa el arreglo de trazos.
  const { __iconNode } = await import(modulo);
  const png = await sharp(Buffer.from(aSvg(__iconNode, color))).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(destino, `${nombre}.png`), png);
  const fondo = nombre === "alerta" ? "#FFFFFF" : "#F1F1EE";
  const pngC = await sharp(Buffer.from(aSvgEnCirculo(__iconNode, color, fondo))).png({ compressionLevel: 9 }).toBuffer();
  await writeFile(path.join(destino, `${nombre}-c.png`), pngC);
  console.log(`✓ ${nombre}.png (${png.length} bytes) y ${nombre}-c.png (${pngC.length} bytes)`);
}

// Logo sobre una placa blanca redondeada (`obrapro-email-placa.png`). En modo
// claro la placa no se nota sobre la tarjeta blanca; en modo oscuro (Gmail,
// Outlook) mantiene el logo negro legible sin depender de CSS.
const logo = await readFile(path.join(raiz, "public", "marca", "obrapro-email.png"));
const meta = await sharp(logo).metadata();
const margen = 24;
const ancho = (meta.width ?? 520) + margen * 2;
const alto = (meta.height ?? 104) + margen * 2;
const placa = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><rect width="${ancho}" height="${alto}" rx="${alto / 2}" fill="#FFFFFF"/></svg>`,
);
const conPlaca = await sharp(placa)
  .composite([{ input: logo, top: margen, left: margen }])
  .png({ compressionLevel: 9 })
  .toBuffer();
await writeFile(path.join(raiz, "public", "marca", "obrapro-email-placa.png"), conPlaca);
console.log(`✓ obrapro-email-placa.png ${ancho}x${alto} (${conPlaca.length} bytes)`);
