"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { organizacionRepository } from "@/lib/repositories/OrganizacionRepository";
import { getDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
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
} from "lucide-react";
import { toast } from "sonner";

interface Miembro {
  uid: string;
  rol: string;
  displayName?: string;
  email?: string;
}

interface InvitacionPendiente {
  id: string;
  email: string;
  rol: string;
  expiresAt?: string;
}

interface RolDef {
  id: string;
  label: string;
  descripcion: string;
  modulos: string[];
  icon: React.ReactNode;
  color: string;
}

const ROLES_DEF: RolDef[] = [
  {
    id: "ADMIN",
    label: "Administrador",
    descripcion: "Gestión completa excepto configuración de roles y seguridad.",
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
    icon: <Shield size={18} />,
    color: "#6366f1",
  },
  {
    id: "GERENTE_PROYECTO",
    label: "Gerente de Proyecto",
    descripcion: "Gestión de proyectos, CRM, finanzas y abastecimiento.",
    modulos: ["CRM", "Proyectos", "Finanzas", "Abastecimiento"],
    icon: <Building size={18} />,
    color: "#0ea5e9",
  },
  {
    id: "JEFE_TERRENO",
    label: "Jefe de Terreno",
    descripcion: "Operaciones en obra: proyectos y activos asignados.",
    modulos: ["Proyectos", "Activos"],
    icon: <HardHat size={18} />,
    color: "#f97316",
  },
  {
    id: "PRESUPUESTADOR",
    label: "Presupuestador",
    descripcion: "APU, itemizados y cubicaciones de proyectos.",
    modulos: ["Proyectos"],
    icon: <Calculator size={18} />,
    color: "#a855f7",
  },
  {
    id: "RRHH",
    label: "Recursos Humanos",
    descripcion: "Gestión completa de personal, liquidaciones y asistencia.",
    modulos: ["RRHH"],
    icon: <UserCheck size={18} />,
    color: "#10b981",
  },
  {
    id: "CONTADOR",
    label: "Contador",
    descripcion: "Finanzas, facturas, F29 y costos.",
    modulos: ["Finanzas"],
    icon: <BookOpen size={18} />,
    color: "#14b8a6",
  },
  {
    id: "BODEGUERO",
    label: "Bodeguero",
    descripcion: "Inventario, órdenes de compra y control de materiales.",
    modulos: ["Abastecimiento"],
    icon: <Package size={18} />,
    color: "#f59e0b",
  },
  {
    id: "ITO",
    label: "Inspector Técnico (ITO)",
    descripcion: "Solo lectura en proyectos y documentación de obra.",
    modulos: ["Proyectos (solo lectura)", "Legal (solo lectura)"],
    icon: <Eye size={18} />,
    color: "#64748b",
  },
  {
    id: "CLIENTE",
    label: "Cliente",
    descripcion: "Portal de seguimiento solo para su proyecto asignado.",
    modulos: ["Portal Cliente (solo lectura)"],
    icon: <Wrench size={18} />,
    color: "#94a3b8",
  },
];

const ROL_LABEL: Record<string, string> = {
  SUPER_ADMIN: "Super Administrador",
  ADMIN: "Administrador",
  GERENTE_PROYECTO: "Gerente de Proyecto",
  JEFE_TERRENO: "Jefe de Terreno",
  PRESUPUESTADOR: "Presupuestador",
  RRHH: "Recursos Humanos",
  CONTADOR: "Contador",
  BODEGUERO: "Bodeguero",
  ITO: "Inspector Técnico (ITO)",
  CLIENTE: "Cliente",
  SUBCONTRATISTA: "Subcontratista",
  // legacy
  owner: "Super Administrador",
  editor: "Editor",
  lector: "Lector",
};

const ROL_COLOR: Record<string, string> = {
  SUPER_ADMIN: "#FF6B00",
  ADMIN: "#6366f1",
  GERENTE_PROYECTO: "#0ea5e9",
  JEFE_TERRENO: "#f97316",
  PRESUPUESTADOR: "#a855f7",
  RRHH: "#10b981",
  CONTADOR: "#14b8a6",
  BODEGUERO: "#f59e0b",
  ITO: "#64748b",
  CLIENTE: "#94a3b8",
  owner: "#FF6B00",
};

export default function EquipoPage() {
  const { user, sesion } = useAuth();
  const [orgNombre, setOrgNombre] = useState("");
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  const [pendientes, setPendientes] = useState<InvitacionPendiente[]>([]);
  const [loading, setLoading] = useState(true);
  const [revocando, setRevocando] = useState<string | null>(null);
  const [removiendo, setRemoviendo] = useState<string | null>(null);
  const [confirmandoUid, setConfirmandoUid] = useState<string | null>(null);

  // Invitación
  const [showModal, setShowModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<RolDef>(ROLES_DEF[0]);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [generatedLink, setGeneratedLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [emailSentStatus, setEmailSentStatus] = useState<boolean | null>(null);

  const esAdmin =
    sesion?.rol === "SUPER_ADMIN" ||
    sesion?.rol === "ADMIN" ||
    sesion?.rol === "owner";

  useEffect(() => {
    const isGuest = user?.isAnonymous || user?.uid?.startsWith("demo-");
    const orgId = sesion?.organizationId;

    if (isGuest || !orgId) {
      setLoading(false);
      return;
    }

    const cargar = async () => {
      try {
        const data = await organizacionRepository.getPerfil(orgId);
        if (data) {
          setOrgNombre((data.nombre as string) ?? "Organización");
          const membersMap = (data.members ?? {}) as Record<string, string>;
          const membersList = Object.entries(membersMap).map(([uid, rol]) => ({ uid, rol }));
          
          const miembrosConDatos = await Promise.all(
            membersList.map(async (m) => {
              try {
                const userDoc = await getDoc(doc(db, "usuarios", m.uid));
                if (userDoc.exists()) {
                  const userData = userDoc.data();
                  return { ...m, displayName: userData.displayName, email: userData.email };
                }
              } catch (e) {
                console.error("Error al cargar datos del usuario", m.uid, e);
              }
              return m;
            })
          );

          setMiembros(
            miembrosConDatos.sort((a, b) =>
              a.rol === "owner" || a.rol === "SUPER_ADMIN"
                ? -1
                : b.rol === "owner" || b.rol === "SUPER_ADMIN"
                  ? 1
                  : 0,
            ),
          );
        }

        if (user) {
          const idToken = await user.getIdToken();
          const res = await fetch("/api/org/invitations", {
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (res.ok) {
            const json = (await res.json()) as {
              invitaciones?: InvitacionPendiente[];
            };
            setPendientes(json.invitaciones ?? []);
          }
        }
      } catch (error) {
        console.error("Error cargando equipo", error);
      } finally {
        setLoading(false);
      }
    };
    void cargar();
  }, [user, sesion]);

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
      if (!res.ok) throw new Error("No se pudo revocar");
      setPendientes((prev) => prev.filter((p) => p.id !== invId));
      toast.success("Invitación revocada");
    } catch (error) {
      console.error("Error revocando invitación", error);
      toast.error("No se pudo revocar la invitación.");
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
        const data = await res.json();
        throw new Error(data.error || "No se pudo remover al usuario");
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

  const handleGenerateInvite = async () => {
    if (!user) return;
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
        body: JSON.stringify({ rol: selectedRole.id, email: inviteEmail }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo generar");

      setGeneratedLink(data.inviteUrl);
      setEmailSentStatus(data.emailSent || false);
      setPendientes((prev) => [
        {
          id: data.id,
          email: data.email || "(Enlace genérico)",
          rol: data.rol,
          expiresAt: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000,
          ).toISOString(),
        },
        ...prev,
      ]);
    } catch (error) {
      console.error(error);
      toast.error("Error al generar enlace.");
    } finally {
      setGeneratingInvite(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedLink);
    setCopied(true);
    toast.success("Enlace copiado al portapapeles");
    setTimeout(() => setCopied(false), 2000);
  };

  const openModal = () => {
    setGeneratedLink("");
    setCopied(false);
    setInviteEmail("");
    setSelectedRole(ROLES_DEF[0]);
    setShowRolePicker(false);
    setShowModal(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-[var(--text-muted)] text-sm animate-pulse">
          Cargando equipo…
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="font-sora text-2xl font-bold text-[var(--text-primary)]">
            Equipo
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Miembros de{" "}
            <strong className="text-[var(--text-primary)]">{orgNombre}</strong>{" "}
            e invitaciones activas.
          </p>
        </div>
        {esAdmin && (
          <button
            onClick={openModal}
            className="flex items-center gap-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--bg-surface)] px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-[var(--shadow-lifted)]"
          >
            <UserPlus size={16} /> Invitar Miembro
          </button>
        )}
      </div>

      {/* Tabla de miembros activos */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-[var(--border-default)]">
          <Users size={16} className="text-[var(--primary)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            Miembros activos ({miembros.length})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-subtle)]">
                <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                  Usuario
                </th>
                <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                  Rol
                </th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody>
              {miembros.map((m) => {
                const isMe = m.uid === user?.uid;
                const color = ROL_COLOR[m.rol] ?? "var(--text-muted)";
                return (
                  <tr
                    key={m.uid}
                    className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-base)]/40 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-[var(--bg-surface)]"
                          style={{ background: color }}
                        >
                          {m.rol === "owner" || m.rol === "SUPER_ADMIN" ? (
                            <Crown size={14} />
                          ) : (
                            m.uid.slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[var(--text-primary)]">
                            {isMe
                              ? "Tú (esta cuenta)"
                              : (m.displayName || `Usuario ${m.uid.slice(0, 8)}…`)}
                          </p>
                          <p className="text-xs text-[var(--text-muted)] font-mono">
                            {m.email || `${m.uid.slice(0, 16)}…`}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                        style={{ background: `${color}18`, color }}
                      >
                        <Shield size={11} />
                        {ROL_LABEL[m.rol] ?? m.rol}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      {esAdmin && !isMe && m.rol !== "owner" && (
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
          <Clock size={16} className="text-[var(--text-muted)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">
            Invitaciones pendientes ({pendientes.length})
          </span>
        </div>
        {pendientes.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--text-muted)]">
            No hay invitaciones activas. Usa el botón{" "}
            <strong>“Invitar Miembro”</strong> para generar un enlace.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border-subtle)]">
                  <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Email / Token
                  </th>
                  <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Rol Asignado
                  </th>
                  <th className="text-left px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Expira
                  </th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {pendientes.map((p) => {
                  const color = ROL_COLOR[p.rol] ?? "var(--text-muted)";
                  return (
                    <tr
                      key={p.id}
                      className="border-t border-[var(--border-subtle)] hover:bg-[var(--bg-base)]/40 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                          <Mail size={13} className="text-[var(--text-muted)]" />
                          {p.email || "(Enlace genérico)"}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
                          style={{ background: `${color}18`, color }}
                        >
                          {ROL_LABEL[p.rol] ?? p.rol}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-xs text-[var(--text-secondary)]">
                        {p.expiresAt
                          ? new Date(p.expiresAt).toLocaleDateString("es-CL")
                          : "—"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {esAdmin && (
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(0,0,0,0.6)", backdropFilter: "blur(8px)" }}
        >
          <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
            {/* Modal header */}
            <div className="flex items-center justify-between px-7 pt-7 pb-5 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-sora text-lg font-bold text-[var(--text-primary)]">
                  Invitar Miembro
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Se generará un enlace único válido por 7 días.
                </p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="px-7 py-6 space-y-5">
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
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--bg-surface)]"
                      style={{ background: selectedRole.color }}
                    >
                      {selectedRole.icon}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {selectedRole.label}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {selectedRole.modulos.slice(0, 3).join(", ")}
                        {selectedRole.modulos.length > 3 ? "…" : ""}
                      </p>
                    </div>
                  </div>
                  {showRolePicker ? (
                    <ChevronUp size={16} className="text-[var(--text-muted)]" />
                  ) : (
                    <ChevronDown
                      size={16}
                      className="text-[var(--text-muted)]"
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

                {/* Módulos del rol seleccionado */}
                {!showRolePicker && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedRole.modulos.map((m) => (
                      <span
                        key={m}
                        className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{
                          background: `${selectedRole.color}18`,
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
                          Se ha enviado un correo con diseño corporativo a{" "}
                          {inviteEmail}. El enlace es válido por 7 días.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-secondary)]">
                      ✅ Enlace generado — válido por <strong>7 días</strong>.{" "}
                      {inviteEmail
                        ? "No se pudo enviar el correo automático, pero puedes compartir este enlace"
                        : "Compártelo por WhatsApp o correo"}
                      .
                    </p>
                  )}

                  <div className="flex gap-2 mt-2">
                    <input
                      readOnly
                      value={generatedLink}
                      className="flex-1 bg-[var(--bg-base)] border border-[var(--border-default)] rounded-xl px-3 py-2.5 text-xs text-[var(--text-secondary)] font-mono outline-none"
                    />
                    <button
                      onClick={copyToClipboard}
                      className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--bg-surface)] rounded-xl text-xs font-semibold transition-all"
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
