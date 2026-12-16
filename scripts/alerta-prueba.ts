/**
 * Manda UNA alerta de prueba por el mismo camino que las fallas reales
 * (`avisarFalla`): queda en la colección `alertas_sistema` y llega por correo a
 * `ALERTAS_EMAIL`. Sirve para confirmar de punta a punta que, si algo falla de
 * verdad, alguien se entera (EST-03).
 *
 *   npx tsx scripts/alerta-prueba.ts --enviar
 *
 * Sin `--enviar` solo dice qué haría. Lee `.env.local` (Firebase Admin,
 * `ALERTAS_EMAIL` y el correo: SMTP_* o RESEND_*). Ver docs/OPERACION.md.
 */
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function main() {
  if (!process.argv.includes("--enviar")) {
    console.log("Simulación: con --enviar se registra una alerta de prueba y se manda el correo a ALERTAS_EMAIL.");
    return;
  }
  if (!process.env.ALERTAS_EMAIL || process.env.ALERTAS_EMAIL === "PENDIENTE") {
    console.error("Falta ALERTAS_EMAIL: sin ella los avisos de fallas no llegan a nadie.");
    process.exit(1);
  }
  const { avisarFalla } = await import("../src/lib/services/avisoFallos");
  const r = await avisarFalla({
    origen: "prueba-alertas",
    // Clave distinta cada vez: si no, el aviso se deduplica por origen y por día.
    claveExtra: String(Date.now()),
    titulo: "Alerta de PRUEBA: si lees esto, los avisos de fallas funcionan",
    detalle: ["Mensaje enviado a propósito con scripts/alerta-prueba.ts. No hay ninguna falla real."],
    gravedad: "aviso",
  });
  console.log(r.correoEnviado ? "Correo enviado. Revisa la bandeja (y la carpeta de spam)." : "La alerta quedó registrada pero el correo NO salió: revisa la configuración de correo.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
