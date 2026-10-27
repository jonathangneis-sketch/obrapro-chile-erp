"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Users,
  Shield,
  Clock,
  Mail,
  X,
  Crown,
  Link as LinkIcon,
  Copy,
  Check,
  HardHat,
  Wrench,
  Calculator,
  BookOpen,
  Package,
  Eye,
  UserCheck,
  Building,
  ChevronDown,
  ChevronUp,
  UserPlus,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import {
  ROL_APLICACION_LABEL,
  ROLES_SOLO_LECTURA,
  esRolAplicacion,
} from "@/lib/auth/rolesOrg";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import type { RolObrasPro } from "@/types/core";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";

interface Miembro {
  uid: string;
  rolTenancy: "owner" | "editor" | "lector";
  rolAplicacion: string;
  displayName: string | null;
  email: string | null;
}

interface InvitacionPendiente {
  id: string;
  email: string;
  /** RolObrasPro real (la API lo normaliza aunque la invitación sea antigua). */
  rolAplicacion?: string;
  rol?: string;
  expiresAt?: string | null;
}

interface RolDef {
  id: RolObrasPro;
  label: string;
  descripcion: string;
  icon: React.ReactNode;
  /** Token de color (variable CSS), no un color fijo. */
  color: string;
}

/** Etiquetas de las claves del mapa PERMISSIONS (la misma fuente que usa el menú). */
const MODULO_LABEL: Record<string, string> = {
  empresa: "Empresa",
  crm: "CRM",
  legal: "Legal",
  proyectos: "Proyectos",
  control_obra: "Control de Obra",
  rrhh: "RRHH",
  finanzas: "Finanzas",
  abastecimiento: "Abastecimiento",
  activos: "Activos",
  ia: "Asistente IA",
  configuracion: "Configuración",
  licitaciones: "Licitaciones",
};

/**
 * Módulos que ve un rol, DERIVADOS de `PERMISSIONS` (src/lib/domain/rbac). Antes
 * esta pantalla tenía su propia lista escrita a mano ("ADMIN: gestión completa
 * excepto configuración") que no coincidía con lo que la app realmente aplica.
 */
function modulosDeRol(rol: RolObrasPro): string[] {
  const soloLectura = (ROLES_SOLO_LECTURA as readonly string[]).includes(rol);
  return Object.keys(PERMISSIONS)
    .filter((m) => PERMISSIONS[m].includes(rol))
    .map((m) => `${MODULO_LABEL[m] ?? m}${soloLectura ? " (solo lectura)" : ""}`);
}

/** Roles que se pueden asignar desde esta pantalla. SUPER_ADMIN es solo del dueño. */
const ROLES_DEF: RolDef[] = [
  {
    id: "ADMIN",
    label: "Administrador",
    descripcion: "Administra la empresa, el equipo y todos los módulos.",
    icon: <Shield size={18} />,
    color: "var(--primary)",
  },
  {
    id: "GERENTE_PROYECTO",
    label: "Gerente de Proyecto",
    descripcion: "Gestión de proyectos, CRM, finanzas y abastecimiento.",
    icon: <Building size={18} />,
    color: "var(--status-info)",
  },
  {
    id: "JEFE_TERRENO",
    label: "Jefe de Terreno",
    descripcion: "Operaciones en obra: proyectos y activos asignados.",
    icon: <HardHat size={18} />,
    color: "var(--status-warning)",
  },
  {
    id: "PRESUPUESTADOR",
    label: "Presupuestador",
    descripcion: "APU, itemizados y cubicaciones de proyectos.",
    icon: <Calculator size={18} />,
    color: "var(--accent)",
  },
  {
    id: "RRHH",
    label: "Recursos Humanos",
    descripcion: "Gestión completa de personal, liquidaciones y asistencia.",
    icon: <UserCheck size={18} />,
    color: "var(--status-success)",
  },
  {
    id: "CONTADOR",
    label: "Contador",
    descripcion: "Finanzas, facturas, F29 y costos.",
    icon: <BookOpen size={18} />,
    color: "var(--status-success)",
  },
  {
    id: "BODEGUERO",
    label: "Bodeguero",
    descripcion: "Inventario, órdenes de compra y control de materiales.",
    icon: <Package size={18} />,
    color: "var(--status-warning)",
  },
  {
    id: "ITO",
    label: "Inspector Técnico (ITO)",
    descripcion: "Solo lectura en proyectos y documentación de obra.",
    icon: <Eye size={18} />,
    color: "var(--text-secondary)",
  },
  {
    id: "CLIENTE",
    label: "Cliente",
    descripcion: "Seguimiento solo lectura (el portal externo aún no existe).",
    icon: <Wrench size={18} />,
    color: "var(--text-muted)",
  },
];

/** Color (token) por rol de aplicación para avatares y badges. */
const ROL_COLOR: Record<string, string> = {
  SUPER_ADMIN: "var(--accent)",
  ...Object.fromEntries(ROLES_DEF.map((r) => [r.id, r.color])),
};

const EMAIL_REGEX = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{1,63}$/;

const rolLabel = (rol: string | undefined) =>
  rol && esRolAplicacion(rol) ? ROL_APLICACION_LABEL[rol] : (rol ?? "—");

const bgSuave = (color: string) => `color-mix(in srgb, ${color} 14%, transparent)`;

/** Mensaje del servidor si lo hay; si no, el de respaldo. */
async function mensajeDeError(res: Response, respaldo: string): Promise<string> {
  try {
    const d = (await res.json()) as { error?: string };
    return d.error || respaldo;
  } catch {
    return respaldo;
  }
}

export default function EquipoPage() {
  const { user, sesion, isAnonymous } = useAuth();
  const [orgNombre, setOrgNombre] = useState("");
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  const [pendientes, setPendientes] = useState<InvitacionPendiente[]>([]);
  const [puedeGestionar, setPuedeGestionar] = useState(false);
  const [yoEsOwner, setYoEsOwner] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [revocando, setRevocando] = useState<string | null>(null);
  const [removiendo, setRemoviendo] = useState<string | null>(null);
  const [cambiandoRol, setCambiandoRol] = useState<string | null>(null);
  const [confirmandoUid, setConfirmandoUid] = useState<string | null>(null);

  // Invitación
  const [showModal, setShowModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RolDef>(ROLES_DEF[2]);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [emailSentStatus, setEmailSentStatus] = useState<boolean | null>(null);

  const cargar = useCallback(async () => {
    if (!user || isAnonymous || !sesion?.organizationId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorCarga(null);
    try {
      const idToken = await user.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };

      // Miembros e invitaciones son independientes: se piden en paralelo para
      // que la pantalla no espere dos viajes secuenciales (antes tardaba >5 s).
      const [resM, resI] = await Promise.all([
        fetch("/api/org/members", { headers }),
        fetch("/api/org/invitations", { headers }).catch(() => null),
      ]);
      if (!resM.ok) {
        throw new Error(await mensajeDeError(resM, "No se pudo cargar el equipo."));
      }
      const dataM = (await resM.json()) as {
        organizacion: { nombre: string };
        miembros: Miembro[];
        yo: { rolTenancy: string };
        puedeGestionar: boolean;
      };
      setOrgNombre(dataM.organizacion.nombre);
      setMiembros(dataM.miembros);
      setPuedeGestionar(dataM.puedeGestionar);
      setYoEsOwner(dataM.yo.rolTenancy === "owner");

      // Las invitaciones las puede ver cualquier miembro, pero un fallo aquí no
      // debe esconder a los miembros: se avisa y se sigue.
      if (resI?.ok) {
        const json = (await resI.json()) as { invitaciones?: InvitacionPendiente[] };
        setPendientes(json.invitaciones ?? []);
      } else {
        setPendientes([]);
        toast.error(
          resI
            ? await mensajeDeError(
                resI,
                "No se pudieron cargar las invitaciones pendientes.",
              )
            : "No se pudieron cargar las invitaciones pendientes.",
        );
      }
    } catch (error) {
      console.error("Error cargando equipo", error);
      setErrorCarga(error instanceof Error ? error.message : "No se pudo cargar el equipo.");
    } finally {
      setLoading(false);
    }
  }, [user, isAnonymous, sesion?.organizationId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const revocar = async (invId: string) => {
    if (!user) return;
    setRevocando(invId);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/invitations/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, invId }),
      });
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo revocar la invitación."));
      setPendientes((prev) => prev.filter((p) => p.id !== invId));
      toast.success("Invitación revocada");
    } catch (error) {
      console.error("Error revocando invitación", error);
      toast.error(error instanceof Error ? error.message : "No se pudo revocar la invitación.");
    } finally {
      setRevocando(null);
    }
  };

  const removerMiembro = async (targetUid: string) => {
    if (!user) return;
    // Confirmación en dos pasos dentro de la propia UI — sin confirm() nativo
    // del navegador (bloquea el hilo de render, no se puede estilizar y
    // rompe la automatización de la app). Primer click arma, segundo ejecuta.
    if (confirmandoUid !== targetUid) {
      setConfirmandoUid(targetUid);
      setTimeout(() => {
        setConfirmandoUid((cur) => (cur === targetUid ? null : cur));
      }, 4000);
      return;
    }
    setConfirmandoUid(null);
    setRemoviendo(targetUid);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/remove", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ targetUid }),
      });
      if (!res.ok) {
        throw new Error(await mensajeDeError(res, "No se pudo remover al usuario"));
      }
      setMiembros((prev) => prev.filter((m) => m.uid !== targetUid));
      toast.success("Usuario removido exitosamente");
    } catch (error) {
      console.error("Error removiendo miembro", error);
      toast.error(error instanceof Error ? error.message : "No se pudo remover al miembro.");
    } finally {
      setRemoviendo(null);
    }
  };

  const cambiarRol = async (targetUid: string, rolAplicacion: string) => {
    if (!user) return;
    setCambiandoRol(targetUid);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/members/role", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ targetUid, rolAplicacion }),
      });
      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo cambiar el rol."));
      const data = (await res.json()) as {
        rolAplicacion: string;
        rolTenancy?: Miembro["rolTenancy"];
        sinCambios?: boolean;
      };
      setMiembros((prev) =>
        prev.map((m) =>
          m.uid === targetUid
            ? { ...m, rolAplicacion: data.rolAplicacion, rolTenancy: data.rolTenancy ?? m.rolTenancy }
            : m,
        ),
      );
      toast.success(
        data.sinCambios
          ? "El rol ya era ese."
          : "Rol actualizado. La persona deberá volver a iniciar sesión.",
      );
    } catch (error) {
      console.error("Error cambiando rol", error);
      toast.error(error instanceof Error ? error.message : "No se pudo cambiar el rol.");
    } finally {
      setCambiandoRol(null);
    }
  };

  const handleGenerateInvite = async () => {
    if (!user) return;
    const email = inviteEmail.trim();
    if (email && !EMAIL_REGEX.test(email)) {
      toast.error("El correo no tiene un formato válido.");
      return;
    }
    setGeneratingInvite(true);
    setGeneratedLink("");
    setCopied(false);
    setEmailSentStatus(null);

    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/org/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ rol: selectedRole.id, email }),
      });

      if (!res.ok) throw new Error(await mensajeDeError(res, "No se pudo generar la invitación."));
      const data = (await res.json()) as {
        id: string;
        inviteUrl: string;
        email?: string;
        rolAplicacion?: string;
        rol?: string;
        expiresAt?: string;
        emailSent?: boolean;
      };

      setGeneratedLink(data.inviteUrl);
      setEmailSentStatus(data.emailSent || false);
      setPendientes((prev) => [
        {
          id: data.id,
          email: data.email ?? "",
          rolAplicacion: data.rolAplicacion ?? data.rol,
          expiresAt:
            data.expiresAt ?? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
        ...prev,
      ]);
    } catch (error) {
      console.error(error);
      toast.error(error instanceof Error ? error.message : "Error al generar enlace.");
    } finally {
      setGeneratingInvite(false);
    }
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(generatedLink);
      setCopied(true);
      toast.success("Enlace copiado al portapapeles");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No se pudo copiar automáticamente. Selecciona el enlace y cópialo a mano.");
    }
  };

  const openModal = () => {
    setGeneratedLink("");
    setCopied(false);
    setInviteEmail("");
    setSelectedRole(ROLES_DEF[2]);
    setShowRolePicker(false);
    setEmailSentStatus(null);
    setShowModal(true);
  };

  const modulosSeleccionado = useMemo(() => modulosDeRol(selectedRole.id), [selectedRole]);

  // El encabezado se dibuja en todos los estados. Antes, mientras cargaba, la
  // pantalla no tenía ni título ni contexto: en una red lenta parecía vacía.
  const encabezadoEquipo = (
    <EncabezadoPagina
      seccion="Configuración"
      icono={Users}
      titulo="Equipo"
      descripcion={
        orgNombre ? (
          <>
            Miembros de{" "}
            <strong className="text-[var(--text-primary)]">{orgNombre}</strong>{" "}
            e invitaciones activas.
          </>
        ) : (
          "Miembros e invitaciones de tu organización."
        )
      }
      acciones={
        puedeGestionar ? (
          <button
            onClick={openModal}
            className="flex items-center justify-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--bg-surface)] px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-[var(--shadow-lifted)]"
          >
            <UserPlus size={16} aria-hidden /> Invitar Miembro
          </button>
        ) : undefined
      }
    />
  );

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 space-y-8">
        {encabezadoEquipo}
        <div
          role="status"
          aria-live="polite"
          className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
        >
          <p className="text-sm text-[var(--text-secondary)] animate-pulse">
            Cargando equipo y permisos…
          </p>
          <div className="mt-4 space-y-3" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-12 animate-pulse bg-[var(--bg-elevated)]"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isAnonymous) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="border border-[var(--border-default)] bg-[var(--bg-surface)] rounded-2xl p-8 text-center">
          <Users size={28} className="mx-auto mb-3 text-[var(--text-muted)]" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            El equipo no está disponible en una sesión de invitado.
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Inicia sesión con tu cuenta para ver e invitar miembros.
          </p>
        </div>
      </div>
    );
  }

  if (errorCarga) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="border border-[color-mix(in_srgb,var(--status-error)_40%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] rounded-2xl p-8 text-center">
          <AlertTriangle size={28} className="mx-auto mb-3 text-[var(--status-error)]" />
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            No se pudo cargar el equipo
          </p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{errorCarga}</p>
          <button
            onClick={() => void cargar()}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <RefreshCw size={13} aria-hidden /> Reintentar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8 space-y-8">
      {encabezadoEquipo}

      {/* Tabla de miembros activos */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-[var(--border-default)]">
          <Users size={16} className="text-[var(--primary)]" aria-hidden />
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            Miembros activos ({miembros.length})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left px-5 py-3 font-mono text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                  Usuario
                </th>
                <th className="text-left px-5 py-3 font-mono text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                  Rol
                </th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {miembros.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-5 py-10 text-center text-sm text-[var(--text-muted)]">
                    No hay miembros para mostrar.
                  </td>
                </tr>
              )}
              {miembros.map((m) => {
                const isMe = m.uid === user?.uid;
                const esOwner = m.rolTenancy === "owner";
                const color = ROL_COLOR[m.rolAplicacion] ?? "var(--text-muted)";
                // Mismas reglas que aplica el servidor: nadie cambia su propio rol
                // y solo el dueño toca a otro dueño.
                const puedeTocar = puedeGestionar && !isMe && (!esOwner || yoEsOwner);
                const nombre = m.displayName || m.email || `Usuario ${m.uid.slice(0, 8)}…`;
                return (
                  <tr
                    key={m.uid}
                    className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-[var(--bg-surface)] shrink-0"
                          style={{ background: color }}
                        >
                          {esOwner ? (
                            <Crown size={14} />
                          ) : (
                            nombre.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {nombre}
                            {isMe && (
                              <span className="ml-2 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                                Tú
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] font-mono truncate">
                            {m.email || `${m.uid.slice(0, 16)}…`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      {puedeTocar ? (
                        <select
                          aria-label={`Rol de ${nombre}`}
                          value={m.rolAplicacion}
                          disabled={cambiandoRol === m.uid}
                          onChange={(e) => void cambiarRol(m.uid, e.target.value)}
                          className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--primary)] disabled:opacity-50 max-w-[210px]"
                        >
                          {!ROLES_DEF.some((r) => r.id === m.rolAplicacion) &&
                            m.rolAplicacion !== "SUPER_ADMIN" && (
                              <option value={m.rolAplicacion}>{rolLabel(m.rolAplicacion)}</option>
                            )}
                          {yoEsOwner && (
                            <option value="SUPER_ADMIN">{ROL_APLICACION_LABEL.SUPER_ADMIN}</option>
                          )}
                          {!yoEsOwner && m.rolAplicacion === "SUPER_ADMIN" && (
                            <option value="SUPER_ADMIN">{ROL_APLICACION_LABEL.SUPER_ADMIN}</option>
                          )}
                          {ROLES_DEF.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                          style={{ background: bgSuave(color), color }}
                        >
                          <Shield size={11} />
                          {rolLabel(m.rolAplicacion)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {puedeTocar && (
                        <button
                          onClick={() => void removerMiembro(m.uid)}
                          disabled={removiendo === m.uid}
                          title={
                            confirmandoUid === m.uid
                              ? "Perderá acceso inmediatamente — click de nuevo para confirmar"
                              : undefined
                          }
                          className={`inline-flex items-center gap-1 text-xs font-semibold border px-3 py-1.5 rounded-lg transition-all disabled:opacity-50 ${
                            confirmandoUid === m.uid
                              ? "text-[var(--bg-surface)] bg-[var(--status-error)] border-[var(--status-error)] hover:brightness-110"
                              : "text-[var(--status-error)] hover:text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] hover:border-[color-mix(in_srgb,var(--status-error)_60%,transparent)]"
                          }`}
                        >
                          <X size={12} />
                          {removiendo === m.uid
                            ? "Removiendo…"
                            : confirmandoUid === m.uid
                              ? "¿Confirmar?"
                              : "Remover"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invitaciones pendientes */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-[var(--border-default)]">
          <Clock size={16} className="text-[var(--text-muted)]" aria-hidden />
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            Invitaciones pendientes ({pendientes.length})
          </span>
        </div>
        {pendientes.length === 0 ? (
          <div className="py-12 px-4 text-center text-sm text-[var(--text-muted)]">
            No hay invitaciones activas.
            {puedeGestionar && (
              <>
                {" "}Usa el botón <strong>“Invitar Miembro”</strong> para generar un enlace.
              </>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="text-left px-5 py-3 font-mono text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Correo
                  </th>
                  <th className="text-left px-5 py-3 font-mono text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Rol Asignado
                  </th>
                  <th className="text-left px-5 py-3 font-mono text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Expira
                  </th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {pendientes.map((p) => {
                  const rol = p.rolAplicacion ?? p.rol ?? "";
                  const color = ROL_COLOR[rol] ?? "var(--text-muted)";
                  return (
                    <tr
                      key={p.id}
                      className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                          <Mail size={13} className="shrink-0 text-[var(--text-muted)]" aria-hidden />
                          <span className="min-w-0 break-all">{p.email || "(Enlace genérico)"}</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                          style={{ background: bgSuave(color), color }}
                        >
                          {rolLabel(rol)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-[var(--text-secondary)]">
                        {formatFechaCL(p.expiresAt)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {puedeGestionar && (
                          <button
                            onClick={() => void revocar(p.id)}
                            disabled={revocando === p.id}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--status-error)] hover:text-[var(--status-error)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] hover:border-[color-mix(in_srgb,var(--status-error)_60%,transparent)] px-3 py-1.5 rounded-lg transition-all disabled:opacity-50"
                          >
                            <X size={12} />
                            {revocando === p.id ? "Revocando…" : "Revocar"}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Modal de Invitación ────────────────────────────────────────── */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm bg-[color-mix(in_srgb,var(--ink)_60%,transparent)]"
        >
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92dvh] overflow-y-auto">
            {/* Modal header */}
            <div className="flex items-center justify-between gap-3 px-5 sm:px-7 pt-6 sm:pt-7 pb-5 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <h2 className="font-sora text-lg font-bold text-[var(--text-primary)]">
                  Invitar Miembro
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Se generará un enlace único válido por 7 días.
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                aria-label="Cerrar"
                className="flex h-9 w-9 shrink-0 items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="px-5 sm:px-7 py-6 space-y-5">
              {/* Selector de rol */}
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-widest">
                  Rol del nuevo miembro
                </label>

                {/* Rol seleccionado (trigger) */}
                <button
                  onClick={() => setShowRolePicker(!showRolePicker)}
                  className="w-full flex items-center justify-between p-4 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl hover:border-[var(--primary)] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--bg-surface)] shrink-0"
                      style={{ background: selectedRole.color }}
                    >
                      {selectedRole.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {selectedRole.label}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">
                        {modulosSeleccionado.slice(0, 3).join(", ") || "Sin módulos habilitados"}
                        {modulosSeleccionado.length > 3 ? "…" : ""}
                      </p>
                    </div>
                  </div>
                  {showRolePicker ? (
                    <ChevronUp size={16} className="text-[var(--text-muted)] shrink-0" />
                  ) : (
                    <ChevronDown
                      size={16}
                      className="text-[var(--text-muted)] shrink-0"
                    />
                  )}
                </button>

                {/* Lista de roles */}
                {showRolePicker && (
                  <div className="mt-2 border border-[var(--border-default)] rounded-xl bg-[var(--bg-base)] overflow-hidden divide-y divide-[var(--border-subtle)]">
                    {ROLES_DEF.map((rol) => (
                      <button
                        key={rol.id}
                        onClick={() => {
                          setSelectedRole(rol);
                          setShowRolePicker(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[var(--bg-surface)] transition-colors ${
                          selectedRole.id === rol.id
                            ? "bg-[var(--bg-surface)]"
                            : ""
                        }`}
                      >
                        <div
                          className="w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center text-[var(--bg-surface)]"
                          style={{ background: rol.color }}
                        >
                          {rol.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {rol.label}
                          </p>
                          <p className="text-xs text-[var(--text-secondary)] truncate">
                            {rol.descripcion}
                          </p>
                        </div>
                        {selectedRole.id === rol.id && (
                          <Check
                            size={14}
                            className="text-[var(--primary)] flex-shrink-0"
                          />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {/* Módulos del rol seleccionado (derivados de PERMISSIONS) */}
                {!showRolePicker && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {modulosSeleccionado.length === 0 && (
                      <span className="text-xs text-[var(--text-muted)]">
                        Este rol no tiene módulos habilitados todavía.
                      </span>
                    )}
                    {modulosSeleccionado.map((m) => (
                      <span
                        key={m}
                        className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{
                          background: bgSuave(selectedRole.color),
                          color: selectedRole.color,
                        }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-widest">
                  Correo Electrónico{" "}
                  <span className="normal-case font-normal">(opcional)</span>
                </label>
                <input
                  type="email"
                  placeholder="juan@constructora.cl"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl px-4 py-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] transition-colors placeholder:text-[var(--text-muted)]"
                />
              </div>

              {/* Link generado o botón */}
              {!generatedLink ? (
                <button
                  onClick={() => void handleGenerateInvite()}
                  disabled={generatingInvite}
                  className="w-full flex items-center justify-center gap-2 py-3.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--bg-surface)] rounded-xl text-sm font-bold uppercase tracking-widest transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <LinkIcon size={15} />
                  {generatingInvite
                    ? "Generando…"
                    : "Generar Enlace de Invitación"}
                </button>
              ) : (
                <div className="space-y-3">
                  {emailSentStatus ? (
                    <div className="bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)] rounded-xl p-3 flex gap-3 items-start">
                      <Mail size={16} className="mt-0.5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">
                          Invitación enviada por correo
                        </p>
                        <p className="text-xs opacity-90 mt-0.5">
                          Se envió un correo a {inviteEmail.trim()}. El enlace es válido por 7 días.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      Enlace generado — válido por <strong>7 días</strong>.{" "}
                      {inviteEmail.trim()
                        ? "No se pudo enviar el correo automático, pero puedes compartir este enlace"
                        : "Compártelo por WhatsApp o correo"}
                      .
                    </p>
                  )}

                  <div className="flex gap-2 mt-2">
                    <input
                      readOnly
                      value={generatedLink}
                      aria-label="Enlace de invitación"
                      className="flex-1 min-w-0 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl px-3 py-2.5 text-xs text-[var(--text-secondary)] font-mono outline-none"
                    />
                    <button
                      onClick={() => void copyToClipboard()}
                      className="flex shrink-0 items-center gap-1.5 px-4 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--bg-surface)] rounded-xl text-xs font-semibold transition-all"
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? "¡Copiado!" : "Copiar"}
                    </button>
                  </div>
                  <button
                    onClick={openModal}
                    className="w-full text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors py-1 mt-2 block text-center"
                  >
                    Generar otra invitación →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
