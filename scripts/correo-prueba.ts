/**
 * Envía UNA liquidación de ejemplo (datos ficticios, sin PDF real) al correo que
 * indiques, para comprobar de punta a punta que Resend, el dominio remitente y
 * la plantilla funcionan ANTES de enviar la nómina real.
 *
 *   npm run correo:prueba -- tu.correo@dominio.cl
 *
 * Lee `RESEND_API_KEY` y `RESEND_FROM_EMAIL` de `.env.local`. No toca Firestore
 * ni ninguna liquidación real.
 */
import * as dotenv from "dotenv";
import * as path from "path";
import { enviarEmailLiquidacion } from "../src/lib/services/email/liquidacion";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function main() {
  const destino = process.argv[2]?.trim();
  if (!destino || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destino)) {
    console.error("Uso: npm run correo:prueba -- correo@dominio.cl");
    process.exit(1);
  }
  if (!process.env.RESEND_API_KEY || process.env.RESEND_API_KEY === "PENDIENTE") {
    console.error("Falta RESEND_API_KEY en .env.local: no se puede enviar.");
    process.exit(1);
  }

  console.log(`Remitente: ${process.env.RESEND_FROM_EMAIL ?? "(por defecto) ObraPro RRHH <rrhh@obrapro.cl>"}`);
  console.log(`Destino:   ${destino}`);

  const r = await enviarEmailLiquidacion({
    destinatario: destino,
    trabajadorNombre: "Trabajador de Prueba",
    organizacionNombre: "Empresa de Prueba SpA",
    periodo: new Date().toISOString().slice(0, 7),
    liquidoFormateado: "$1.000.000",
    portalUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://obrapro.cl"}/portal`,
    codigoVerificacion: "PRUEBA-0000",
    nombreArchivoPdf: "Liquidacion_PRUEBA.pdf",
  });

  if (r.ok) {
    console.log(`✔ Enviado (id ${r.messageId ?? "?"}). Revisa la bandeja y la carpeta de spam.`);
    return;
  }
  console.error(`✖ No se pudo enviar: ${r.error}`);
  console.error(
    "  Causas típicas: dominio del remitente sin verificar en Resend, RESEND_FROM_EMAIL con un dominio distinto, o clave inválida.",
  );
  process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
