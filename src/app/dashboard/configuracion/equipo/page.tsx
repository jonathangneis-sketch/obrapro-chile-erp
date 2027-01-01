"use client";

import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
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
import { AvisoLimitePlan } from "@/components/billing/AvisoLimitePlan";
import { usePlanCompartido } from "@/contexts/SubscriptionContext";
import { planConfig } from "@/types/billing";
import { PERMISSIONS } from "@/lib/domain/rbac/permissions";
import {
  ROL_APLICACION_LABEL,
  ROLES_SOLO_LECTURA,
  esRolAplicacion,
  tenancyParaRolAplicacion,
} from "@/lib/auth/rolesOrg";
import { contarCupoOcupado } from "@/lib/auth/cupoEquipo";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import type { RolObrasPro } from "@/types/core";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";

interface Miembro {
  uid: string;
  rolTenancy: "owner" | "editor" | "lector";
  rolAplicacion: string;
  displayName: string | null;
  email: string | null;
}

/** Acciones de `/api/org/invitations/[id]/reenviar`. */
type AccionInvitacion = "reenviar" | "enlace";

interface InvitacionPendiente {
  id: string;
  email: string;
  /** RolObrasPro real (la API lo normaliza aunque la invitación sea antigua). */
  rolAplicacion?: string;
  rol?: string;
  expiresAt?: string | null;
  /** Ya pasó su fecha: no se puede canjear ni ocupa cupo (lo calcula la API). */
  vencida?: boolean;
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

/**
 * Roles que se pueden asignar desde esta pantalla. SUPER_ADMIN es solo del dueño.
 * Cliente y Subcontratista no están: todavía no tienen portal (ver `ROLES_SIN_PORTAL`).
 */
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
];

/** Color (token) por rol de aplicación para avatares y badges. */
const ROL_COLOR: Record<string, string> = {
  SUPER_ADMIN: "var(--accent)",
  // Sin portal: no se pueden invitar, pero pueden existir cuentas antiguas con estos roles.
  CLIENTE: "var(--text-muted)",
  SUBCONTRATISTA: "var(--text-muted)",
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
  /** Acción en curso sobre una invitación pendiente (reenviar correo / copiar enlace). */
  const [accionInv, setAccionInv] = useState<{ id: string; accion: AccionInvitacion } | null>(null);
  /** Enlace que no se pudo copiar solo: se muestra para copiarlo a mano. */
  const [enlaceManual, setEnlaceManual] = useState<string | null>(null);
  const [removiendo, setRemoviendo] = useState<string | null>(null);
  const [cambiandoRol, setCambiandoRol] = useState<string | null>(null);
  const [confirmandoUid, setConfirmandoUid] = useState<string | null>(null);

  // Invitación
  const [showModal, setShowModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RolDef>(ROLES_DEF[2]);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  /** Invitación pendiente sin correo que esta nueva invitación reemplaza. */
  const [reemplazaId, setReemplazaId] = useState<string | null>(null);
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
      setErrorCarga(mensajeErrorUsuario(error, "No se pudo cargar el equipo."));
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
      toast.error(mensajeErrorUsuario(error, "No se pudo revocar la invitación."));
    } finally {
      setRevocando(null);
    }
  };

  /**
   * Reenvía el correo o trae el enlace de una invitación pendiente
   * (`/api/org/invitations/[id]/reenviar`). En ambos casos el servidor la deja
   * vigente 7 días más; la fila se actualiza con la nueva fecha.
   */
  const accionInvitacion = async (inv: InvitacionPendiente, accion: AccionInvitacion) => {
    if (!user) return;
    setAccionInv({ id: inv.id, accion });
    const respaldo =
      accion === "reenviar" ? "No se pudo reenviar la invitación." : "No se pudo obtener el enlace.";
    try {
      const idToken = await user.getIdToken();
      const res = await fetch(`/api/org/invitations/${encodeURIComponent(inv.id)}/reenviar`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ accion }),
      });
      if (!res.ok) throw new Error(await mensajeDeError(res, respaldo));
      const data = (await res.json()) as {
        expiresAt?: string;
        inviteUrl?: string;
        emailEnviado?: boolean;
      };
      if (data.expiresAt) {
        setPendientes((prev) =>
          prev.map((p) => (p.id === inv.id ? { ...p, expiresAt: data.expiresAt, vencida: false } : p)),
        );
      }

      if (accion === "reenviar") {
        if (data.emailEnviado) {
          toast.success(`Invitación reenviada a ${inv.email}. Vale por 7 días más.`);
        } else {
          toast.warning(
            "No se pudo enviar el correo. La invitación quedó vigente 7 días más: usa «Copiar enlace» y compártelo por otro medio.",
          );
        }
        return;
      }

      const link = data.inviteUrl ?? "";
      if (!link) throw new Error(respaldo);
      try {
        if (!navigator.clipboard?.writeText) throw new Error("sin portapapeles");
        await navigator.clipboard.writeText(link);
        toast.success(`Enlace copiado. Solo funciona con el correo ${inv.email} y vale por 7 días.`);
      } catch {
        // Sin permiso de portapapeles (o navegador sin la API): se muestra el
        // enlace para copiarlo a mano.
        setEnlaceManual(link);
      }
    } catch (error) {
      console.error("Error en acción de invitación", error);
      toast.error(mensajeErrorUsuario(error, respaldo));
    } finally {
      setAccionInv(null);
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
      toast.error(mensajeErrorUsuario(error, "No se pudo remover al miembro."));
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
      toast.error(mensajeErrorUsuario(error, "No se pudo cambiar el rol."));
    } finally {
      setCambiandoRol(null);
    }
  };

  const handleGenerateInvite = async () => {
    if (!user) return;
    const email = inviteEmail.trim();
    // El correo es obligatorio: la invitación solo la puede canjear quien tenga
    // ese correo verificado (SEC-02).
    if (!email) {
      toast.error("Escribe el correo de la persona que vas a invitar.");
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      toast.error("El correo no tiene un formato válido.");
      return;
    }
    if (sinCupo && tenancyParaRolAplicacion(selectedRole.id) !== "lector") {
      toast.error(
        `Tu plan ${nombrePlan} ya no tiene cupo para usuarios internos. Puedes invitar a un ITO de solo lectura, o mejorar el plan para sumar a esta persona.`,
      );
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
      // "Reenviar con correo": la invitación antigua sin correo ya no sirve.
      if (reemplazaId) {
        const viejaId = reemplazaId;
        setReemplazaId(null);
        void fetch("/api/org/invitations/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken, invId: viejaId }),
        })
          .then((r) => {
            if (r.ok) setPendientes((prev) => prev.filter((p) => p.id !== viejaId));
          })
          .catch(() => undefined);
      }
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
      toast.error(mensajeErrorUsuario(error, "Error al generar enlace."));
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

  /**
   * Abre el modal de invitación. Con `reemplaza`, es el "reenviar con correo" de
   * una invitación pendiente SIN correo: arranca con su mismo rol y, al generar
   * la nueva, la antigua se revoca (ya no se puede canjear: SEC-02).
   */
  const openModal = (reemplaza?: InvitacionPendiente) => {
    setGeneratedLink("");
    setCopied(false);
    setInviteEmail("");
    setReemplazaId(reemplaza?.id ?? null);
    const rolPrevio = reemplaza?.rolAplicacion ?? reemplaza?.rol;
    setSelectedRole(ROLES_DEF.find((r) => r.id === rolPrevio) ?? ROLES_DEF[2]);
    setShowRolePicker(false);
    setEmailSentStatus(null);
    setShowModal(true);
  };

  // Mismo conteo que el servidor (`contarCupoOcupado`): los invitados de solo
  // lectura y las invitaciones vencidas no ocupan cupo. `sinCupo` ya no bloquea
  // el botón: con el cupo lleno se puede seguir invitando a un ITO o mandante.
  const { plan, loading: cargandoPlan } = usePlanCompartido();
  const { nombre: nombrePlan, limits } = planConfig(plan);
  const sinCupo =
    !cargandoPlan &&
    !loading &&
    contarCupoOcupado(
      miembros.map((m) => m.rolTenancy),
      pendientes,
    ) >= limits.maxUsuarios;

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
            onClick={() => openModal()}
            className="disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center gap-2 bg-[var(--text-primary)] hover:opacity-90 text-[var(--bg-surface)] px-4 py-2 text-cuerpo font-semibold transition-opacity "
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
          className="border border-[var(--border-default)] bg-[var(--bg-surface)] p-6"
        >
          <p className="text-cuerpo text-[var(--text-secondary)] animate-pulse">
            Cargando equipo y permisos…
          </p>
          <div className="mt-4 space-y-4" aria-hidden>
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
          <Users size={28} className="mx-auto mb-4 text-[var(--text-muted)]" />
          <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
            El equipo no está disponible en una sesión de invitado.
          </p>
          <p className="text-caption text-[var(--text-secondary)] mt-2">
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
          <AlertTriangle size={28} className="mx-auto mb-4 text-[var(--status-error)]" />
          <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
            No se pudo cargar el equipo
          </p>
          <p className="text-caption text-[var(--text-secondary)] mt-2">{errorCarga}</p>
          <button
            onClick={() => void cargar()}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-default)] text-caption font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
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
      {sinCupo && puedeGestionar && (
        <AvisoLimitePlan
          mensaje={`Tu plan ${nombrePlan} permite ${limits.maxUsuarios} ${limits.maxUsuarios === 1 ? "usuario interno" : "usuarios internos"} y ya no queda lugar. Puedes seguir invitando sin costo a un ITO de solo lectura.`}
        />
      )}

      {/* Tabla de miembros activos */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-6 py-4 border-b border-[var(--border-default)]">
          <Users size={16} className="text-[var(--primary)]" aria-hidden />
          <span className="text-cuerpo font-semibold text-[var(--text-primary)]">
            Miembros activos ({miembros.length})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left px-6 py-4 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                  Usuario
                </th>
                <th className="text-left px-6 py-4 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                  Rol
                </th>
                <th className="px-6 py-4" />
              </tr>
            </thead>
            <tbody>
              {miembros.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-6 py-10 text-center text-cuerpo text-[var(--text-muted)]">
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
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-caption font-bold text-[var(--bg-surface)] shrink-0"
                          style={{ background: color }}
                        >
                          {esOwner ? (
                            <Crown size={14} />
                          ) : (
                            nombre.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-cuerpo font-medium text-[var(--text-primary)] truncate">
                            {nombre}
                            {isMe && (
                              <span className="ml-2 text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
                                Tú
                              </span>
                            )}
                          </p>
                          <p className="text-caption text-[var(--text-muted)] font-mono truncate">
                            {m.email || `${m.uid.slice(0, 16)}…`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {puedeTocar ? (
                        <select
                          aria-label={`Rol de ${nombre}`}
                          value={m.rolAplicacion}
                          disabled={cambiandoRol === m.uid}
                          onChange={(e) => void cambiarRol(m.uid, e.target.value)}
                          className="bg-[var(--bg-base)] border border-[var(--border-default)] rounded-lg px-2 py-2 text-caption font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--primary)] disabled:opacity-50 max-w-[210px]"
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
                          className="inline-flex items-center gap-2 px-4 py-1 rounded-full text-caption font-semibold"
                          style={{ background: bgSuave(color), color }}
                        >
                          <Shield size={11} />
                          {rolLabel(m.rolAplicacion)}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {puedeTocar && (
                        <button
                          onClick={() => void removerMiembro(m.uid)}
                          disabled={removiendo === m.uid}
                          title={
                            confirmandoUid === m.uid
                              ? "Perderá acceso inmediatamente — click de nuevo para confirmar"
                              : undefined
                          }
                          className={`inline-flex items-center gap-2 text-caption font-semibold border px-4 py-2 rounded-lg transition-colors disabled:opacity-50 ${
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
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-6 py-4 border-b border-[var(--border-default)]">
          <Clock size={16} className="text-[var(--text-muted)]" aria-hidden />
          <span className="text-cuerpo font-semibold text-[var(--text-primary)]">
            Invitaciones pendientes ({pendientes.length})
          </span>
        </div>
        {pendientes.length === 0 ? (
          <div className="py-12 px-4 text-center text-cuerpo text-[var(--text-muted)]">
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
                  <th className="text-left px-6 py-4 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Correo
                  </th>
                  <th className="text-left px-6 py-4 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Rol Asignado
                  </th>
                  <th className="text-left px-6 py-4 font-mono text-caption font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Expira
                  </th>
                  <th className="px-6 py-4" />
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
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-cuerpo text-[var(--text-primary)]">
                          <Mail size={13} className="shrink-0 text-[var(--text-muted)]" aria-hidden />
                          {p.email ? (
                            <span className="min-w-0 break-all">{p.email}</span>
                          ) : (
                            <span className="min-w-0 text-[var(--status-warning)]">
                              Sin correo — inválida
                              <span className="block text-caption font-normal text-[var(--text-muted)]">
                                Ya no se puede usar. Reenvíala con el correo de la persona.
                              </span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className="inline-flex items-center gap-2 px-4 py-1 rounded-full text-caption font-semibold"
                          style={{ background: bgSuave(color), color }}
                        >
                          {rolLabel(rol)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-caption text-[var(--text-secondary)]">
                        {p.vencida ? (
                          <span className="font-semibold text-[var(--status-warning)]">
                            Vencida el {formatFechaCL(p.expiresAt)}
                            <span className="block font-normal text-[var(--text-muted)]">
                              No ocupa cupo. Reenvíala o copia su enlace para renovarla 7 días.
                            </span>
                          </span>
                        ) : (
                          formatFechaCL(p.expiresAt)
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {puedeGestionar && !p.email && (
                            <B2BButton
                              type="button"
                              variant="outline"
                              tamano="sm"
                              icon={Mail}
                              onClick={() => openModal(p)}
                            >
                              Reenviar con correo
                            </B2BButton>
                          )}
                          {puedeGestionar && Boolean(p.email) && (
                            <>
                              <B2BButton
                                type="button"
                                variant="outline"
                                tamano="sm"
                                icon={Mail}
                                cargando={accionInv?.id === p.id && accionInv?.accion === "reenviar"}
                                disabled={accionInv?.id === p.id}
                                onClick={() => void accionInvitacion(p, "reenviar")}
                                aria-label={`Reenviar correo de invitación a ${p.email}`}
                              >
                                Reenviar correo
                              </B2BButton>
                              <B2BButton
                                type="button"
                                variant="outline"
                                tamano="sm"
                                icon={Copy}
                                cargando={accionInv?.id === p.id && accionInv?.accion === "enlace"}
                                disabled={accionInv?.id === p.id}
                                onClick={() => void accionInvitacion(p, "enlace")}
                                aria-label={`Copiar enlace de invitación de ${p.email}`}
                              >
                                Copiar enlace
                              </B2BButton>
                            </>
                          )}
                          {puedeGestionar && (
                            <button
                              onClick={() => void revocar(p.id)}
                              disabled={revocando === p.id}
                              className="inline-flex items-center gap-2 text-caption font-semibold text-[var(--status-error)] hover:text-[var(--status-error)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] hover:border-[color-mix(in_srgb,var(--status-error)_60%,transparent)] px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <X size={12} />
                              {revocando === p.id ? "Revocando…" : "Revocar"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Enlace para copiar a mano (sin permiso de portapapeles) ─────── */}
      {enlaceManual && (
        <B2BModal
          abierto={true}
          onCerrar={() => setEnlaceManual(null)}
          titulo="Copia el enlace de invitación"
          descripcion="Tu navegador no dejó copiarlo automáticamente. Selecciónalo y cópialo a mano."
          icono={LinkIcon}
          tamano="sm"
          pie={
            <B2BButton type="button" variant="primary" onClick={() => setEnlaceManual(null)}>
              Listo
            </B2BButton>
          }
        >
          <div className="space-y-2">
            <input
              readOnly
              value={enlaceManual}
              aria-label="Enlace de invitación"
              onFocus={(e) => e.currentTarget.select()}
              className="w-full min-w-0 bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-secondary)] font-mono outline-none foco-visible"
            />
            <p className="text-caption text-[var(--text-muted)]">
              Solo funciona con el correo invitado y vale por 7 días.
            </p>
          </div>
        </B2BModal>
      )}

      {/* ── Modal de Invitación ────────────────────────────────────────── */}
      {showModal && (
        <B2BModal
          abierto={true}
          onCerrar={() => setShowModal(false)}
          titulo="Invitar Miembro"
          descripcion="Se generará un enlace único válido por 7 días."
          icono={UserPlus}
          tamano="md"
          cerrarAlClicFuera={false}
          pie={
            !generatedLink ? (
              <>
                <B2BButton type="button" variant="outline" onClick={() => setShowModal(false)}>
                  Cancelar
                </B2BButton>
                <B2BButton
                  type="button"
                  variant="primary"
                  icon={LinkIcon}
                  onClick={() => void handleGenerateInvite()}
                  cargando={generatingInvite}
                  disabled={!inviteEmail.trim()}
                >
                  {generatingInvite ? "Generando…" : "Generar Enlace de Invitación"}
                </B2BButton>
              </>
            ) : (
              <>
                <B2BButton type="button" variant="ghost" onClick={() => openModal()}>
                  Generar otra invitación →
                </B2BButton>
                <B2BButton type="button" variant="outline" onClick={() => setShowModal(false)}>
                  Cerrar
                </B2BButton>
              </>
            )
          }
        >
          <div className="space-y-6">
            {/* Selector de rol */}
            <div>
              <label className="block text-caption font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-widest">
                Rol del nuevo miembro
              </label>

              {/* Rol seleccionado (trigger) */}
              <button
                onClick={() => setShowRolePicker(!showRolePicker)}
                className="w-full flex items-center justify-between p-4 bg-[var(--bg-base)] border border-[var(--border-default)] hover:border-[var(--primary)] transition-colors text-left"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className="w-9 h-9 flex items-center justify-center text-[var(--bg-surface)] shrink-0"
                    style={{ background: selectedRole.color }}
                  >
                    {selectedRole.icon}
                  </div>
                  <div className="min-w-0">
                    <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
                      {selectedRole.label}
                    </p>
                    <p className="text-caption text-[var(--text-secondary)] truncate">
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
                <div className="mt-2 border border-[var(--border-default)] bg-[var(--bg-base)] overflow-hidden divide-y divide-[var(--border-subtle)]">
                  {ROLES_DEF.map((rol) => (
                    <button
                      key={rol.id}
                      onClick={() => {
                        setSelectedRole(rol);
                        setShowRolePicker(false);
                      }}
                      className={`w-full flex items-center gap-4 px-4 py-4 text-left hover:bg-[var(--bg-surface)] transition-colors ${
                        selectedRole.id === rol.id
                          ? "bg-[var(--bg-surface)]"
                          : ""
                      }`}
                    >
                      <div
                        className="w-8 h-8 flex-shrink-0 flex items-center justify-center text-[var(--bg-surface)]"
                        style={{ background: rol.color }}
                      >
                        {rol.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-cuerpo font-semibold text-[var(--text-primary)]">
                          {rol.label}
                        </p>
                        <p className="text-caption text-[var(--text-secondary)] truncate">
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
                <div className="mt-2 flex flex-wrap gap-2">
                  {modulosSeleccionado.length === 0 && (
                    <span className="text-caption text-[var(--text-muted)]">
                      Este rol no tiene módulos habilitados todavía.
                    </span>
                  )}
                  {modulosSeleccionado.map((m) => (
                    <span
                      key={m}
                      className="text-caption px-2 py-0.5 font-medium"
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
              <label htmlFor="equipo-correo-electronico-opcional" className="block text-caption font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-widest">
                Correo Electrónico{" "}
                <span className="normal-case font-normal">(obligatorio)</span>
              </label>
              <input id="equipo-correo-electronico-opcional"
                type="email"
                required
                placeholder="juan@constructora.cl"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                className="w-full bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-4 text-cuerpo text-[var(--text-primary)] outline-none focus:border-[var(--primary)] transition-colors placeholder:text-[var(--text-muted)]"
              />
            </div>

            {/* Enlace generado */}
            {generatedLink && (
              <div className="space-y-4">
                {emailSentStatus ? (
                  <div className="bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)] p-4 flex gap-4 items-start">
                    <Mail size={16} className="mt-2 shrink-0" />
                    <div>
                      <p className="text-cuerpo font-semibold">
                        Invitación enviada por correo
                      </p>
                      <p className="text-caption opacity-90 mt-2">
                        Se envió un correo a {inviteEmail.trim()}. El enlace es válido por 7 días.
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="text-caption text-[var(--text-secondary)]">
                    Enlace generado — válido por <strong>7 días</strong>.{" "}
                    No se pudo enviar el correo automático, pero puedes compartir este
                    enlace: solo funciona con el correo {inviteEmail.trim()}.
                  </p>
                )}

                <div className="flex gap-2 mt-2">
                  <input
                    readOnly
                    value={generatedLink}
                    aria-label="Enlace de invitación"
                    className="flex-1 min-w-0 bg-[var(--bg-base)] border border-[var(--border-default)] px-4 py-2 text-caption text-[var(--text-secondary)] font-mono outline-none foco-visible"
                  />
                  <B2BButton
                    type="button"
                    variant="primary"
                    icon={copied ? Check : Copy}
                    onClick={() => void copyToClipboard()}
                  >
                    {copied ? "¡Copiado!" : "Copiar"}
                  </B2BButton>
                </div>
              </div>
            )}
          </div>
        </B2BModal>
      )}
    </div>
  );
}
