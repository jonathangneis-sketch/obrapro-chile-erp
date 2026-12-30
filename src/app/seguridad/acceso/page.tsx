/**
 * /seguridad/acceso — destino de los botones del correo «¿Fuiste tú?» (dic-2026).
 *
 * Página pública (el proxy solo protege `/dashboard`): quien no reconoce un
 * acceso puede haber perdido la sesión, y aun así tiene que poder protegerse.
 *
 *  - `?respuesta=si` → «Sí, fui yo»: solo agradece. No cambia nada.
 *  - `?t=…` → «No fui yo»: comprueba la firma y la vigencia del enlace y
 *    muestra qué va a pasar. La acción ocurre al apretar el botón (POST a
 *    `/api/auth/no-fui-yo`), nunca al abrir el enlace: los antivirus del
 *    correo abren los enlaces para revisarlos.
 *  - `?t=…&accion=avisar` → «Avisar al administrador», igual pero sin tocar la cuenta.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, ShieldAlert, ShieldCheck } from "lucide-react";
import { B2BPanel } from "@/components/b2b";
import { verificarTokenSeguridad } from "@/lib/auth/enlaceSeguridad";
import { AccionesNoFuiYo } from "./AccionesNoFuiYo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seguridad de tu cuenta · OBRA PRO",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

interface Props {
  searchParams: Promise<{ t?: string | string[]; respuesta?: string | string[]; accion?: string | string[] }>;
}

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[var(--bg-base)] p-4 text-[var(--text-primary)]">
      <B2BPanel marcas relleno="amplio" className="w-full max-w-[520px] text-center">
        <p className="mb-5 font-display text-lg font-extrabold tracking-tight">OBRA PRO</p>
        {children}
      </B2BPanel>
    </main>
  );
}

const claseEnlace =
  "inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--border-default)] px-5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]";

export default async function PaginaSeguridadAcceso({ searchParams }: Props) {
  const params = await searchParams;
  const token = uno(params.t);
  const respuesta = uno(params.respuesta);
  const accion = uno(params.accion) === "avisar" ? "avisar" : "proteger";

  if (respuesta === "si" && !token) {
    return (
      <Marco>
        <CheckCircle2 aria-hidden size={32} className="mx-auto mb-4 text-[var(--status-success)]" />
        <h1 className="mb-3 text-2xl">Gracias por confirmarlo</h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          Fuiste tú, así que no tienes que hacer nada más. Tu cuenta sigue igual.
        </p>
        <Link href="/dashboard" prefetch={false} className={claseEnlace}>
          Ir a OBRA PRO
        </Link>
      </Marco>
    );
  }

  if (!token) {
    return (
      <Marco>
        <ShieldCheck aria-hidden size={32} className="mx-auto mb-4" />
        <h1 className="mb-3 text-2xl">Seguridad de tu cuenta</h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          Desde tu cuenta puedes revisar los últimos accesos, cambiar tu contraseña y cerrar las sesiones abiertas.
        </p>
        <Link href="/dashboard/configuracion/seguridad" prefetch={false} className={claseEnlace}>
          Revisar mi seguridad
        </Link>
      </Marco>
    );
  }

  const verificado = verificarTokenSeguridad(token);
  if (!verificado.ok) {
    const vencido = verificado.motivo === "vencido";
    return (
      <Marco>
        <ShieldAlert aria-hidden size={32} className="mx-auto mb-4 text-[var(--status-warning)]" />
        <h1 className="mb-3 text-2xl">{vencido ? "Este enlace venció" : "Este enlace no es válido"}</h1>
        <p className="mb-6 text-sm leading-relaxed text-[var(--text-secondary)]">
          {vencido
            ? "Los enlaces de seguridad duran 72 horas."
            : "Puede que esté incompleto o que se haya copiado mal."}{" "}
          Si no reconoces un acceso, entra a OBRA PRO y cambia tu contraseña, o usa «¿Olvidaste tu contraseña?» en la
          pantalla de ingreso.
        </p>
        <Link href="/login" prefetch={false} className={claseEnlace}>
          Ir al ingreso
        </Link>
      </Marco>
    );
  }

  return (
    <Marco>
      <AccionesNoFuiYo token={token} accionInicial={accion} />
    </Marco>
  );
}
