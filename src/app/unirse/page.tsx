"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { pedirCorreoVerificacion } from "@/lib/auth/correosCuentaCliente";
import { useAuth } from "@/contexts/AuthContext";
import { AccesoInvitacion } from "@/components/auth/AccesoInvitacion";
import { limpiarEmpresaAnterior, motivoParaNoCambiar } from "@/lib/org/cambiarEmpresaActiva";
import { toast } from "sonner";
import {
  Building2,
  UserPlus,
  Loader2,
  AlertTriangle,
  Shield,
  HardHat,
  Wrench,
  Calculator,
  BookOpen,
  Package,
  Eye,
  UserCheck,
  Building,
} from "lucide-react";

type Estado =
  | "cargando"
  | "invalida"
  | "expirada"
  | "usada"
  | "lista"
  | "uniendo"
  | "error";

interface InvitacionView {
  organizacionNombre: string;
  rol: string;
  email: string;
}

const ROL_INFO: Record<
  string,
  {
    label: string;
    descripcion: string;
    modulos: string[];
    icon: React.ReactNode;
    color: string;
  }
> = {
  SUPER_ADMIN: {
    label: "Super Administrador",
    descripcion: "Acceso total a todos los módulos y configuraciones.",
    modulos: [
      "Empresa",
      "CRM",
      "Legal",
      "Proyectos",
      "RRHH",
      "Finanzas",
      "Abastecimiento",
      "Activos",
      "Configuración",
    ],
    icon: <Shield size={20} />,
    color: "var(--primary)",
  },
  ADMIN: {
    label: "Administrador",
    descripcion: "Gestión completa excepto configuración de roles.",
    modulos: [
      "Empresa",
      "CRM",
      "Legal",
      "Proyectos",
      "RRHH",
      "Finanzas",
      "Abastecimiento",
      "Activos",
    ],
    icon: <Shield size={20} />,
    color: "var(--text-primary)",
  },
  GERENTE_PROYECTO: {
    label: "Gerente de Proyecto",
    descripcion: "Gestión de proyectos, CRM, finanzas y abastecimiento.",
    modulos: ["CRM", "Proyectos", "Finanzas", "Abastecimiento"],
    icon: <Building size={20} />,
    color: "var(--primary)",
  },
  JEFE_TERRENO: {
    label: "Jefe de Terreno",
    descripcion: "Operaciones en obra: proyectos y activos asignados.",
    modulos: ["Proyectos", "Activos"],
    icon: <HardHat size={20} />,
    color: "var(--primary)",
  },
  PRESUPUESTADOR: {
    label: "Presupuestador",
    descripcion: "APU, itemizados y cubicaciones de proyectos.",
    modulos: ["Proyectos"],
    icon: <Calculator size={20} />,
    color: "var(--accent)",
  },
  RRHH: {
    label: "Recursos Humanos",
    descripcion: "Gestión de personal, liquidaciones y asistencia.",
    modulos: ["RRHH"],
    icon: <UserCheck size={20} />,
    color: "var(--status-success)",
  },
  CONTADOR: {
    label: "Contador",
    descripcion: "Finanzas, facturas, F29 y costos.",
    modulos: ["Finanzas"],
    icon: <BookOpen size={20} />,
    color: "var(--status-info)",
  },
  BODEGUERO: {
    label: "Bodeguero",
    descripcion: "Inventario, órdenes de compra y materiales.",
    modulos: ["Abastecimiento"],
    icon: <Package size={20} />,
    color: "var(--status-warning)",
  },
  ITO: {
    label: "Inspector Técnico (ITO)",
    descripcion: "Solo lectura en proyectos y documentación.",
    modulos: ["Proyectos (solo lectura)", "Legal (solo lectura)"],
    icon: <Eye size={20} />,
    color: "var(--text-secondary)",
  },
  CLIENTE: {
    label: "Cliente",
    descripcion: "Portal de seguimiento de su proyecto asignado.",
    modulos: ["Portal Cliente (solo lectura)"],
    icon: <Wrench size={20} />,
    color: "var(--text-muted)",
  },
  // Fallback para roles legacy
  editor: {
    label: "Editor",
    descripcion: "Puede crear y modificar proyectos.",
    modulos: ["Proyectos"],
    icon: <Shield size={20} />,
    color: "var(--accent)",
  },
  lector: {
    label: "Lector",
    descripcion: "Solo visualización.",
    modulos: ["Proyectos (solo lectura)"],
    icon: <Eye size={20} />,
    color: "var(--text-secondary)",
  },
};

const DEFAULT_ROL_INFO = {
  label: "Miembro",
  descripcion: "Miembro del equipo.",
  modulos: ["Dashboard"],
  icon: <Shield size={20} />,
  color: "var(--accent)",
};

function UnirseContenido() {
  const params = useSearchParams();
  const token = params.get("token");
  const { user, signOut, sincronizarSesionServidor } = useAuth();

  const [estado, setEstado] = useState<Estado>("cargando");
  const [inv, setInv] = useState<InvitacionView | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargar() {
      if (!token) {
        if (activo) setEstado("invalida");
        return;
      }
      try {
        const res = await fetch(
          `/api/org/invite/preview?token=${encodeURIComponent(token)}`,
        );
        if (!activo) return;
        // Servidor caído o demasiados intentos: la invitación puede estar bien.
        if (res.status === 429 || res.status >= 500) {
          setEstado("error");
          return;
        }
        const json = (await res.json()) as {
          error?: string;
          organizacionNombre?: string;
          rol?: string;
          email?: string;
        };
        if (!res.ok) {
          const motivo = json?.error ?? "";
          if (motivo === "usada" || res.status === 409) {
            setEstado("usada");
            return;
          }
          if (motivo === "expirada" || res.status === 410) {
            setEstado("expirada");
            return;
          }
          setEstado("invalida");
          return;
        }
        setInv({
          organizacionNombre: json.organizacionNombre ?? "la organización",
          rol: json.rol ?? "GERENTE_PROYECTO",
          email: json.email ?? "",
        });
        setEstado("lista");
      } catch {
        if (activo) setEstado("error");
      }
    }

    cargar();
    return () => {
      activo = false;
    };
  }, [token]);

  const handleUnirse = async () => {
    if (!user || !token) return;
    // Unirse también cambia la empresa activa: mismo cuidado que el selector.
    const motivo = await motivoParaNoCambiar();
    if (motivo) {
      toast.error(motivo);
      return;
    }
    try {
      setEstado("uniendo");
      // El servidor exige el correo VERIFICADO en el token (SEC-02). Quien acaba
      // de confirmar su correo tiene un token viejo con `email_verified: false`:
      // se recarga el usuario y se fuerza un token nuevo antes de canjear.
      await user.reload().catch(() => undefined);
      const idToken = await user.getIdToken(true);
      const res = await fetch("/api/org/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, token }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error ?? "No se pudo aceptar la invitación");
      }
      // Refrescar el ID token para que el claim RolObrasPro esté disponible al instante.
      await user.getIdToken(true);
      // La cookie del servidor aún es la de antes de unirse (o de confirmar el correo).
      await sincronizarSesionServidor();
      await limpiarEmpresaAnterior();
      toast.success("¡Te uniste a la organización!");
      window.location.href = "/dashboard";
    } catch (e) {
      toast.error(mensajeErrorUsuario(e, "No se pudo aceptar la invitación."));
      setEstado("lista");
    }
  };

  // Cerrar sesión descarta lo que no se alcanzó a enviar: aquí no se permite.
  const usarOtraCuenta = async () => {
    const motivo = await motivoParaNoCambiar();
    if (motivo) toast.error(motivo);
    else await signOut();
  };

  const reenviarConfirmacion = async () => {
    if (!user) return;
    try {
      await pedirCorreoVerificacion(user);
      toast.success("Te reenviamos el correo.");
    } catch {
      toast.error("No se pudo reenviar. Espera unos minutos e inténtalo de nuevo.");
    }
  };

  const rolInfo = inv
    ? (ROL_INFO[inv.rol] ?? DEFAULT_ROL_INFO)
    : DEFAULT_ROL_INFO;

  return (
    <div className="relative min-h-dvh w-full flex flex-col items-center justify-center overflow-hidden bg-[var(--bg-base)] px-4 py-8">

      <div className="relative z-10 w-full max-w-[480px] animate-in fade-in slide-in-from-bottom-4 duration-700">
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <span className="text-[32px] font-extrabold tracking-tight text-[var(--text-primary)]">
            Obra
          </span>
          <span className="text-[32px] font-extrabold tracking-tight text-[var(--primary)]">
            PRO
          </span>
        </div>

        <div
          className="w-full p-8 sm:p-10"
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border-default)",
          }}
        >
          {/* Cargando */}
          {estado === "cargando" && (
            <div className="py-8 flex flex-col items-center gap-4 text-[var(--text-muted)]">
              <Loader2 className="animate-spin text-[var(--accent)]" size={32} />
              <p className="text-sm">Verificando invitación…</p>
            </div>
          )}

          {/* Error states */}
          {(estado === "invalida" ||
            estado === "expirada" ||
            estado === "usada" ||
            estado === "error") && (
            <div className="py-6 flex flex-col items-center gap-4 text-center">
              <div className="w-14 h-14 bg-[var(--bg-elevated)] border border-[var(--status-error)] text-[var(--status-error)] flex items-center justify-center">
                <AlertTriangle size={28} strokeWidth={1.5} />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                  {estado === "invalida" && "Invitación no válida"}
                  {estado === "expirada" && "Invitación expirada"}
                  {estado === "usada" && "Invitación ya utilizada"}
                  {estado === "error" && "Algo salió mal"}
                </h1>
                <p className="text-[13px] text-[var(--text-muted)] mt-2">
                  {estado === "invalida" &&
                    "El link no corresponde a ninguna invitación activa."}
                  {estado === "expirada" &&
                    "Pide a tu administrador que te envíe una nueva."}
                  {estado === "usada" &&
                    "Esta invitación ya fue aceptada o cancelada."}
                  {estado === "error" &&
                    "No pudimos cargar la invitación. Intenta nuevamente."}
                </p>
              </div>
              {estado === "error" && (
                <button type="button" onClick={() => window.location.reload()} className="min-h-11 border border-[var(--text-primary)] px-4 text-[13px] font-medium text-[var(--text-primary)]">
                  Reintentar
                </button>
              )}
              <a
                href="/dashboard"
                className="mt-2 inline-flex min-h-11 items-center px-2 text-[13px] text-[var(--accent)] hover:underline"
              >
                Ir al dashboard →
              </a>
            </div>
          )}

          {/* Lista / Uniendo */}
          {(estado === "lista" || estado === "uniendo") && inv && (
            <div className="flex flex-col items-center gap-6 text-center">
              {/* Icono de la empresa */}
              <div className="w-16 h-16 bg-[var(--accent)]/10 border border-[var(--accent)]/20 text-[var(--accent)] flex items-center justify-center">
                <Building2 size={32} strokeWidth={1.5} />
              </div>

              {/* Org + Rol */}
              <div>
                <p className="text-[13px] text-[var(--text-muted)] mb-1">
                  Fuiste invitado a unirte a
                </p>
                <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                  {inv.organizacionNombre}
                </h1>
              </div>

              {/* Tarjeta del rol */}
              <div
                className="w-full p-4 border text-left"
                style={{
                  background: `color-mix(in srgb, ${rolInfo.color} 10%, transparent)`,
                  borderColor: `color-mix(in srgb, ${rolInfo.color} 30%, transparent)`,
                }}
              >
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 flex items-center justify-center text-[var(--text-inverse)] flex-shrink-0"
                    style={{ background: rolInfo.color }}
                  >
                    {rolInfo.icon}
                  </div>
                  <div>
                    <p className="text-xs text-[var(--text-muted)] uppercase tracking-widest font-semibold">
                      Tu rol
                    </p>
                    <p
                      className="text-base font-bold"
                      style={{ color: rolInfo.color }}
                    >
                      {rolInfo.label}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mb-3">
                  {rolInfo.descripcion}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {rolInfo.modulos.map((m) => (
                    <span
                      key={m}
                      className="text-xs px-2 py-0.5 font-medium"
                      style={{
                        background: `color-mix(in srgb, ${rolInfo.color} 16%, transparent)`,
                        color: rolInfo.color,
                      }}
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              {/* CTA */}
              {!user || user.isAnonymous ? (
                <AccesoInvitacion correoInvitado={inv.email} />
              ) : (
                <>
                  {!user.emailVerified && (
                    <p role="status" className="w-full border border-[var(--border-default)] p-3 text-left text-[13px] text-[var(--text-secondary)]">
                      Te enviamos un correo para confirmar tu dirección. Ábrelo, pulsa el enlace y vuelve aquí para unirte. Si no lo ves, revisa el spam o{" "}
                      <button type="button" onClick={() => void reenviarConfirmacion()} className="min-h-11 underline">
                        pide otro
                      </button>
                      .
                    </p>
                  )}
                  <button
                    onClick={() => void handleUnirse()}
                    disabled={estado === "uniendo"}
                    className="w-full h-[52px] bg-[var(--accent)] hover:opacity-90 text-[var(--bg-surface)] font-bold uppercase tracking-wide flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-70 disabled:pointer-events-none text-sm"
                  >
                    {estado === "uniendo" ? (
                      <Loader2 className="animate-spin" size={20} />
                    ) : (
                      <>
                        <UserPlus size={18} />
                        Unirme como {rolInfo.label}
                    </>
                  )}
                </button>
                <p className="text-[13px] text-[var(--text-muted)]">
                  Entraste como {user.email}.{" "}
                  <button type="button" onClick={() => void usarOtraCuenta()} className="min-h-11 underline">
                    Usar otra cuenta
                  </button>
                </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function UnirsePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh w-full flex items-center justify-center bg-[var(--bg-base)]">
          <Loader2 className="animate-spin text-[var(--accent)]" size={32} />
        </div>
      }
    >
      <UnirseContenido />
    </Suspense>
  );
}
