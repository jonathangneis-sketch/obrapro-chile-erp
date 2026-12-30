"use client";

/**
 * Seguridad de la cuenta (Parte C, punto 8).
 *
 * Muestra los últimos accesos AL PANEL del usuario: hora, IP, dispositivo y si
 * el equipo ya se conocía. Los datos salen de `/api/auth/accesos`, que solo
 * devuelve los del propio uid verificado.
 *
 * No usa Firebase directo: todo pasa por el API, para no exponer la colección
 * `accesos_panel` (solo Admin SDK) al navegador.
 */
import { useEffect, useState } from "react";
import { ShieldCheck, Monitor, Globe, Clock } from "lucide-react";
import { auth } from "@/lib/firebase";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { CrearContrasenaCard } from "@/components/perfil/CrearContrasenaCard";

interface Acceso {
  fecha: string;
  ip: string | null;
  userAgent: string | null;
  proveedor: string | null;
  dispositivoConocido: boolean;
}

/** Resumen legible del agente de usuario, sin librerías de parseo. */
function resumenDispositivo(ua: string | null): string {
  if (!ua) return "Dispositivo no identificado";
  const u = ua.toLowerCase();
  const so = u.includes("windows")
    ? "Windows"
    : u.includes("android")
      ? "Android"
      : u.includes("iphone") || u.includes("ipad")
        ? "iOS"
        : u.includes("mac os")
          ? "macOS"
          : u.includes("linux")
            ? "Linux"
            : "Sistema desconocido";
  const navegador = u.includes("edg/")
    ? "Edge"
    : u.includes("chrome")
      ? "Chrome"
      : u.includes("firefox")
        ? "Firefox"
        : u.includes("safari")
          ? "Safari"
          : "Navegador desconocido";
  return `${navegador} en ${so}`;
}

function fechaLegible(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Fecha desconocida";
  return d.toLocaleString("es-CL", { timeZone: "America/Santiago" });
}

export default function SeguridadPage() {
  const [accesos, setAccesos] = useState<Acceso[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const user = auth.currentUser;
        if (!user) {
          if (activo) setError("No hay una sesión activa.");
          return;
        }
        const token = await user.getIdToken();
        const res = await fetch("/api/auth/accesos", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json().catch(() => ({}))) as {
          accesos?: Acceso[];
          error?: string;
        };
        if (!activo) return;
        if (!res.ok) {
          setError(data.error ?? "No se pudo cargar el historial de accesos.");
          return;
        }
        setAccesos(data.accesos ?? []);
      } catch {
        if (activo) setError("No se pudo cargar el historial de accesos.");
      } finally {
        if (activo) setCargando(false);
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-surface)] min-h-full">
      <div className="max-w-[1100px] mx-auto w-full space-y-6">
        <EncabezadoPagina
          seccion="Seguridad"
          icono={ShieldCheck}
          titulo="Accesos a tu cuenta"
          descripcion="Revisa desde dónde y con qué dispositivo se ha entrado al panel con tu cuenta."
        />

        <CrearContrasenaCard />

        {cargando && (
          <p
            className="text-[0.9375rem]"
            style={{ color: "var(--text-secondary)" }}
          >
            Cargando tus accesos…
          </p>
        )}

        {!cargando && error && (
          <div
            className="rounded-lg border p-4 text-[0.9375rem]"
            style={{
              borderColor: "var(--border-default)",
              color: "var(--text-primary)",
            }}
            role="alert"
          >
            {error}
          </div>
        )}

        {!cargando && !error && accesos.length === 0 && (
          <p
            className="text-[0.9375rem]"
            style={{ color: "var(--text-secondary)" }}
          >
            Todavía no hay accesos registrados.
          </p>
        )}

        {!cargando && !error && accesos.length > 0 && (
          <ul className="flex flex-col gap-3">
            {accesos.map((a, i) => (
              <li
                key={`${a.fecha}-${i}`}
                className="rounded-lg border p-4 flex flex-col gap-2"
                style={{
                  borderColor: "var(--border-subtle)",
                  background: "var(--bg-surface)",
                }}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="text-[0.9375rem] font-medium"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {i === 0 ? "Acceso más reciente" : "Acceso anterior"}
                  </span>
                  <span
                    className="text-[0.8125rem] rounded-md px-2 py-0.5"
                    style={{
                      background: "var(--accent-muted)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {a.dispositivoConocido
                      ? "Dispositivo conocido"
                      : "Dispositivo nuevo"}
                  </span>
                </div>

                <div
                  className="flex flex-col sm:flex-row sm:items-center gap-x-5 gap-y-1.5 text-[0.875rem]"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} aria-hidden="true" />
                    {fechaLegible(a.fecha)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe size={14} aria-hidden="true" />
                    {a.ip ?? "IP no registrada"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Monitor size={14} aria-hidden="true" />
                    {resumenDispositivo(a.userAgent)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
