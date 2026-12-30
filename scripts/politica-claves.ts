/**
 * Política de contraseñas en Firebase Auth (30-dic-2026).
 *
 * Por qué: el largo mínimo de la clave del panel (10, con letra y número; ver
 * `src/lib/auth/clavePanel.ts`) solo se revisaba en el navegador. La cuenta se
 * crea con el SDK de Firebase desde el navegador, y el cambio de clave por
 * correo pasa por la página de Firebase, así que ninguna ruta propia ve la
 * clave. La única barrera real para TODOS los caminos (registro, recuperación,
 * cambio) es la política de contraseñas del propio proyecto de Firebase Auth.
 *
 * Qué aplica: mínimo 10 caracteres, al menos un número y una letra minúscula
 * (Firebase no tiene "letra cualquiera"; minúscula es lo más cercano y lo
 * cumplen casi todas las claves), en modo ENFORCE, SIN obligar a cambiarla a
 * quien ya tiene una clave más corta (`forceUpgradeOnSignin: false`): nadie
 * queda fuera; la regla rige para claves nuevas.
 *
 * Por omisión SOLO MUESTRA lo que haría. Para aplicarlo en producción hace
 * falta la autorización del dueño y:
 *   CONFIRMAR_PROYECTO=<id del proyecto> npx ts-node scripts/politica-claves.ts --apply
 */
import * as dotenv from "dotenv";
import * as path from "path";
import { modoEscritura } from "./_guardia";
import { LARGO_MINIMO_CLAVE_PANEL } from "../src/lib/auth/clavePanel";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

export const POLITICA_CLAVES = {
  passwordPolicyConfig: {
    enforcementState: "ENFORCE" as const,
    forceUpgradeOnSignin: false,
    constraints: {
      minLength: LARGO_MINIMO_CLAVE_PANEL,
      requireNumeric: true,
      requireLowercase: true,
    },
  },
};

async function main() {
  const { aplicar, proyecto } = modoEscritura("política de contraseñas de Firebase Auth");
  console.log(`Proyecto: ${proyecto}`);
  console.log("Política que se aplicaría:", JSON.stringify(POLITICA_CLAVES, null, 2));
  if (!aplicar) {
    console.log("Simulación: no se cambió nada. Usa --apply y CONFIRMAR_PROYECTO para aplicarla.");
    return;
  }
  const { adminAuth } = await import("../src/lib/firebaseAdmin");
  const resultado = await adminAuth().projectConfigManager().updateProjectConfig(POLITICA_CLAVES);
  console.log("Política aplicada:", JSON.stringify(resultado.passwordPolicyConfig ?? {}, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
