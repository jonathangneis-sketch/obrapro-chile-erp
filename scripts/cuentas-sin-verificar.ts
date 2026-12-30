/**
 * Cuenta las cuentas de correo y contraseña SIN correo confirmado (30-dic-2026).
 * SOLO LECTURA: no escribe nada en Auth ni en Firestore.
 *
 * Para qué: las reglas de Firestore pasan a exigir correo confirmado
 * (`correoConfirmado()` en firestore.rules), igual que ya lo hacían el servidor
 * y el panel. Antes de desplegarlas conviene saber cuántas cuentas sin confirmar
 * tienen una organización y entraron en los últimos 90 días: esas personas ya
 * hoy ven el aviso "verifica tu correo" en el panel, pero si hay alguna, se le
 * puede escribir antes.
 *
 * Imprime solo conteos y la fecha del último acceso, sin correos ni nombres.
 *
 * Uso (desde la carpeta del proyecto, con las credenciales de .env.local):
 *   npx ts-node scripts/cuentas-sin-verificar.ts
 */
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const DIAS_RECIENTE = 90;

async function main() {
  const { adminAuth, adminDb } = await import("../src/lib/firebaseAdmin");
  const ahora = Date.now();
  let total = 0;
  let conContrasena = 0;
  let sinConfirmar = 0;
  let sinConfirmarRecientes = 0;
  let sinConfirmarConOrganizacion = 0;
  let token: string | undefined;
  do {
    const pagina = await adminAuth().listUsers(1000, token);
    for (const u of pagina.users) {
      total++;
      const proveedores = u.providerData.map((p) => p.providerId);
      if (!proveedores.includes("password")) continue;
      conContrasena++;
      // Igual que la regla: Google ya viene confirmado.
      if (u.emailVerified || proveedores.includes("google.com")) continue;
      sinConfirmar++;
      const ultimo = Date.parse(u.metadata.lastSignInTime ?? u.metadata.creationTime ?? "");
      if (!Number.isNaN(ultimo) && ahora - ultimo <= DIAS_RECIENTE * 86_400_000) sinConfirmarRecientes++;
      const perfil = await adminDb().collection("usuarios").doc(u.uid).get();
      if (perfil.exists && perfil.data()?.organizationId) sinConfirmarConOrganizacion++;
    }
    token = pagina.pageToken;
  } while (token);

  console.log(`Cuentas en total: ${total}`);
  console.log(`Con correo y contraseña: ${conContrasena}`);
  console.log(`Sin correo confirmado: ${sinConfirmar}`);
  console.log(`  …que entraron en los últimos ${DIAS_RECIENTE} días: ${sinConfirmarRecientes}`);
  console.log(`  …con una organización asignada: ${sinConfirmarConOrganizacion}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
