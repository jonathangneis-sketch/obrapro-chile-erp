/**
 * Registro de las fuentes ObraPro en react-pdf. Idempotente: se puede llamar
 * en cada generación. Las fuentes vienen incrustadas en base64 (ver
 * scripts/generar-recursos-pdf.mjs), así que funciona igual en el servidor
 * y en el navegador sin depender de archivos ni URLs.
 */
import { Font } from "@react-pdf/renderer";
import {
  FUENTE_SORA_700,
  FUENTE_SORA_800,
  FUENTE_INTER_400,
  FUENTE_INTER_600,
  FUENTE_INTER_700,
  FUENTE_MONO_400,
  FUENTE_MONO_700,
} from "./recursos.generated";
import { FUENTE } from "./tokens";

let registradas = false;

export function registrarFuentesObraPro(): void {
  if (registradas) return;
  Font.register({
    family: FUENTE.titulo,
    fonts: [
      { src: FUENTE_SORA_700, fontWeight: 700 },
      { src: FUENTE_SORA_800, fontWeight: 800 },
    ],
  });
  Font.register({
    family: FUENTE.texto,
    fonts: [
      { src: FUENTE_INTER_400, fontWeight: 400 },
      { src: FUENTE_INTER_600, fontWeight: 600 },
      { src: FUENTE_INTER_700, fontWeight: 700 },
    ],
  });
  Font.register({
    family: FUENTE.mono,
    fonts: [
      { src: FUENTE_MONO_400, fontWeight: 400 },
      { src: FUENTE_MONO_700, fontWeight: 700 },
    ],
  });
  // Sin guiones de corte: react-pdf parte palabras en inglés y un RUT o un
  // monto partido en dos líneas es ilegible.
  Font.registerHyphenationCallback((palabra) => [palabra]);
  registradas = true;
}
