'use client';

import { neutralizarFormula } from "@/lib/export/celdaSegura";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import React, { useState, useEffect } from "react";
import {
  Clock, ShieldCheck, Globe, Palette, Lock, KeyRound, Save, LogOut,
  User, Bell, LayoutDashboard, Download, CheckCircle2, Trash2
} from "lucide-react";
import { ProfileUserCard } from "@/components/perfil/ProfileUserCard";
import { CrearContrasenaCard } from "@/components/perfil/CrearContrasenaCard";
import { ProfileActivityFeed, type ActividadItem } from "@/components/perfil/ProfileActivityFeed";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { ActiveSessionsPanel } from "@/components/perfil/ActiveSessionsPanel";
import { useAuth } from "@/contexts/AuthContext";
import { auth } from "@/lib/firebase";
import { rutParaPerfil } from "@/lib/perfil/rutPerfil";
import { perfilUsuarioService } from "@/lib/services/perfilUsuarioService";
import { toast } from "sonner";
import { useTheme } from "@/lib/theme/ThemeProvider";
import { updateUserProfileAction } from "@/app/actions/profileActions";
import type { ThemeId } from "@/lib/theme/_definitions";
import { PasswordFormModal } from "@/components/perfil/PasswordFormModal";
import { EmailChangeModal } from "@/components/perfil/EmailChangeModal";
import { cn } from "@/lib/utils";
import { formatFechaCL, fechaISOLocal } from "@/lib/utils/fechaChile";
import { ROL_APLICACION_LABEL, esRolAplicacion } from "@/lib/auth/rolesOrg";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import { B2BModal } from "@/components/b2b/B2BModal";
import { B2BButton } from "@/components/b2b/B2BButton";

// Valores por omisión: el idioma es solo Español (no hay otro catálogo de
// textos) y la zona horaria es la de Chile.
const PREFS_DEFAULT = {
  idioma: "Español",
  notificaciones: true,
  zonaHoraria: "GMT-4 (Santiago)",
};

export default function PerfilPage() {
  const { user, sesion, signOut } = useAuth();
  const { theme, themes, setTheme } = useTheme();
  
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  
  const [prefs, setPrefs] = useState(PREFS_DEFAULT);

  // Sin datos inventados: antes el cargo arrancaba como "Jefe de Operaciones" y la
  // fecha de ingreso como "15 de Marzo, 2020" para TODA cuenta nueva, y al
  // guardar quedaban escritos en el perfil como si fueran reales.
  const [personal, setPersonal] = useState({
    displayName: user?.displayName || "",
    cargo: "",
    biography: "",
    rut: "",
  });

  const [actividades, setActividades] = useState<ActividadItem[]>([]);
  const [cargandoActividad, setCargandoActividad] = useState(true);
  const [errorActividad, setErrorActividad] = useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    
    // Cargar datos personales y preferencias
    // El nombre viene de Firebase Auth; puede llegar después del primer render.
    setPersonal(prev => ({ ...prev, displayName: prev.displayName || user.displayName || "" }));

    perfilUsuarioService.obtenerPerfil(user.uid).then((perfil) => {
      if (!perfil) return;
      // Se fusiona con los valores por omisión: un documento con solo parte de
      // las preferencias dejaba `prefs.idioma` en undefined y el <select> roto.
      if (perfil.preferencias) {
        setPrefs(prev => ({ ...PREFS_DEFAULT, ...prev, ...perfil.preferencias }));
      }
      if (perfil.cargo !== undefined) {
        setPersonal(prev => ({ ...prev, cargo: perfil.cargo ?? "" }));
      }
      if (perfil.biography !== undefined) {
        setPersonal(prev => ({ ...prev, biography: perfil.biography ?? "" }));
      }
      if (perfil.rut !== undefined) {
        setPersonal(prev => ({ ...prev, rut: perfil.rut ?? "" }));
      }
    }).catch((err) => {
      console.error("Error cargando perfil:", err);
      toast.error("No se pudieron cargar tus datos de perfil.");
    });

    // Historial de actividad propio, vía API (las reglas de Firestore restringen
    // audit_log a owner/editor: para un lector la consulta directa salía vacía).
    let cancelado = false;
    setCargandoActividad(true);
    setErrorActividad(null);
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch("/api/auth/actividad", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data: {
          actividades?: Array<{
            id: string;
            accion?: string;
            entidad?: string;
            entidadId?: string;
            fecha?: string | null;
          }>;
          error?: string;
        } = await res.json().catch(() => ({}));
        if (cancelado) return;
        if (!res.ok) {
          // Una cuenta sin organización activa (403) no tiene bitácora: no es un error.
          if (res.status === 403) {
            setActividades([]);
            return;
          }
          setErrorActividad(data.error ?? "No se pudo cargar la actividad.");
          return;
        }
        setActividades(
          (data.actividades ?? []).map((a) => ({
            id: a.id,
            action: (a.accion || "Desconocida").replace(/_/g, " ").toUpperCase(),
            detail: a.entidad ? `${a.entidad}${a.entidadId ? ` (${a.entidadId})` : ""}` : "",
            date: a.fecha
              ? new Date(a.fecha).toLocaleString("es-CL", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—",
            icon: a.entidad === "sesion" ? "Clock" : "ShieldCheck",
            color: "info" as const,
          })),
        );
      } catch (err) {
        console.error("Error cargando actividad:", err);
        if (!cancelado) setErrorActividad("No se pudo cargar la actividad. Revisa tu conexión.");
      } finally {
        if (!cancelado) setCargandoActividad(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [user]);

  const handleDownloadCSV = () => {
    if (actividades.length === 0) {
      toast.info("No hay actividad para exportar");
      return;
    }
    
    const headers = ["Fecha", "Acción", "Detalle"];
    const rows = actividades.map(a => [
      a.date,
      a.action,
      a.detail || "N/A"
    ]);
    
    const csvContent = [
      headers.join(","),
      ...rows.map(e => e.map(f => `"${String(neutralizarFormula(f)).replace(/"/g, '""')}"`).join(","))
    ].join("\n");

    // BOM para que Excel abra las tildes en UTF-8.
    const blob = new Blob([String.fromCharCode(0xfeff) + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `actividad_perfil_${fechaISOLocal()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV descargado exitosamente");
  };

  const handleSave = async () => {
    if (!user) return;
    // El RUT se valida ANTES de tocar nada: si está mal, no se guarda a medias.
    const rutPerfil = rutParaPerfil(personal.rut);
    if (!rutPerfil.ok) {
      toast.error(rutPerfil.error);
      return;
    }
    setIsSaving(true);
    try {
      // 1. Update Profile in Firebase Auth using the server action
      const token = await user.getIdToken();
      await updateUserProfileAction(token, {
        displayName: personal.displayName,
        jobTitle: personal.cargo,
        biography: personal.biography
      });
      
      // 2. Reload user to get new displayName locally
      await user.reload();

      // 3. Update Firestore preferences via service
      await perfilUsuarioService.guardarPerfil(user.uid, {
        preferencias: prefs,
        cargo: personal.cargo,
        jobTitle: personal.cargo,
        biography: personal.biography,
        ...(rutPerfil.rut ? { rut: rutPerfil.rut } : {}),
      });
      toast.success("Perfil guardado con éxito");
    } catch (error) {
      console.error("Error guardando perfil:", error);
      toast.error("Hubo un error al guardar tu perfil");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText !== "ELIMINAR") return;
    setDeleting(true);
    try {
      if (!auth.currentUser) throw new Error("No hay usuario activo.");

      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch("/api/auth/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // El servidor exige la palabra de confirmación (no basta el botón del modal).
        body: JSON.stringify({ idToken, confirmacion: "ELIMINAR" }),
      });
      const responseData = await res.json().catch(() => ({}));
      if (!res.ok) {
        // Incluye el 409 "eres el único propietario": el mensaje del servidor dice qué hacer.
        throw new Error(responseData.error || "No se pudo eliminar la cuenta.");
      }

      toast.success(
        responseData.datosOrganizacionEliminados
          ? "Cuenta y todos los datos de tu organización fueron eliminados. Se ha ejercido el Derecho al Olvido."
          : "Tu cuenta fue eliminada. Como tu organización tiene otros miembros, sus datos compartidos se mantienen intactos."
      );
      setTimeout(() => {
        window.location.href = "/";
      }, 1500);
    } catch (error) {
      console.error("Error al eliminar cuenta:", error);
      toast.error(
        mensajeErrorUsuario(
          error,
          "Hubo un problema al eliminar la cuenta. Contáctanos para asistencia manual.",
        )
      );
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };
  
  const formatLastLogin = () => {
    // Sin dato no se inventa uno: antes caía en "Hoy, 10:24 AM".
    if (!user?.metadata?.lastSignInTime) return "—";
    const date = new Date(user.metadata.lastSignInTime);
    if (isNaN(date.getTime())) return "—";
    return date.toLocaleString("es-CL", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };

  const miembroDesde = formatFechaCL(user?.metadata?.creationTime);
  const nivelAcceso =
    sesion?.rolAplicacion && esRolAplicacion(sesion.rolAplicacion)
      ? ROL_APLICACION_LABEL[sesion.rolAplicacion]
      : "Sin rol asignado";
  const tieneContrasena = user?.providerData.some((p) => p.providerId === "password") ?? false;
  
  return (
    <div className="flex flex-col p-4 @xl:p-6 @5xl:p-8 bg-[var(--bg-base)] min-h-full">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        
        <EncabezadoPagina seccion="Mi cuenta" icono={User} titulo="Mi perfil">
          <div className="mt-4 inline-flex max-w-full items-center gap-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] px-4 py-2">
            <Clock size={14} className="shrink-0 text-[var(--text-primary)]" aria-hidden />
            <div className="min-w-0 break-words font-mono text-caption font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Último acceso: <span className="text-[var(--text-primary)]">{formatLastLogin()}</span>
            </div>
          </div>
        </EncabezadoPagina>

        {/* ── ROW 2: Grid Principal ── */}
        <div className="grid grid-cols-1 @6xl:grid-cols-3 gap-6 @xl:gap-8 items-start">

          {/* ── Columna Izquierda (Identidad y Seguridad) ── */}
          <div className="min-w-0 @6xl:col-span-1 flex flex-col gap-8">
            <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)]">
              <div className="p-6 @md:p-8 flex flex-col items-center text-center justify-center">
                <ProfileUserCard 
                  name={user?.displayName || ""} 
                  email={user?.email || ""} 
                  onEdit={() => {}}
                />
              </div>
            </div>

            <PremiumModuleCard
              title="Seguridad de Cuenta"
              icon={<Lock size={20} />}
              themeColor="indigo"
              links={[
                {
                  label: "Cambiar Contraseña",
                  icon: <KeyRound size={16} />,
                  onClick: () => setIsPasswordModalOpen(true),
                  // Una cuenta de Google no tiene contraseña propia que cambiar:
                  // el modal fallaba con un error confuso al reautenticar.
                  disabled: !tieneContrasena,
                  disabledReason: "Tu cuenta inicia sesión con Google: la contraseña se administra en tu cuenta de Google.",
                },
                {
                  // El asistente de 2FA aceptaba cualquier código de 6 dígitos y
                  // anunciaba "2FA activada" sin activar nada. Se retira hasta
                  // que exista de verdad: Firebase ofrece TOTP, pero requiere
                  // habilitar Identity Platform en el proyecto.
                  label: "Autenticación 2FA",
                  icon: <ShieldCheck size={16} />,
                  disabled: true,
                  disabledReason:
                    "Todavía no está disponible. El asistente anterior no activaba nada, así que se retiró.",
                },
                // Antes: cualquier rol que no fuese SUPER_ADMIN/ADMIN se mostraba como "Cliente".
                { label: `Nivel: ${nivelAcceso}`, icon: <ShieldCheck size={16} />, disabled: true, disabledReason: "Es informativo: lo define quien administra tu empresa." },
              ]}
            />

            {/* Aquí y no solo en Configuración: esa sección es para administradores. */}
            <CrearContrasenaCard />
          </div>

          {/* ── Columna Derecha (Datos, Entorno, Actividad) ── */}
          <div className="min-w-0 @6xl:col-span-2 flex flex-col gap-6 @xl:gap-8">
            
            <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-6 @xl:gap-8 items-start">
              {/* Datos Personales */}
              <div className="min-w-0 border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <div className="p-6 @md:p-8 flex flex-col h-full">
                  <div className="text-caption font-mono font-black text-[var(--text-primary)] uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-[var(--text-primary)] pb-4">
                    <User size={16} aria-hidden /> Información Personal
                  </div>
                  
                  <div className="space-y-6 flex-1">
                    <div className="flex flex-col gap-2">
                      <label htmlFor="perfil-nombre-completo" className="text-caption font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Nombre Completo</label>
                      <input id="perfil-nombre-completo" 
                        type="text" 
                        value={personal.displayName} 
                        onChange={(e) => setPersonal({...personal, displayName: e.target.value})}
                        className="text-cuerpo font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full" 
                        placeholder="Ej. Juan Pérez"
                      />
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <label className="text-caption font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Correo Electrónico</label>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                          <span className="min-w-0 text-cuerpo font-mono font-bold text-[var(--text-primary)] truncate max-w-full">{user?.email || "Sin correo"}</span>
                          <span className="bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] text-caption font-mono font-bold px-2 py-0.5 border border-[var(--status-success)] flex items-center gap-2 uppercase tracking-widest whitespace-nowrap shrink-0">
                            <CheckCircle2 size={10} aria-hidden /> Verificado
                          </span>
                        </div>
                        <button onClick={() => setIsEmailModalOpen(true)} className="text-caption font-mono font-bold text-[var(--primary)] hover:text-[var(--primary)] transition-colors uppercase tracking-widest underline underline-offset-4 shrink-0 whitespace-nowrap">
                          Cambiar
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor="perfil-cargo" className="text-caption font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Cargo</label>
                      <input id="perfil-cargo" 
                        type="text" 
                        value={personal.cargo} 
                        onChange={(e) => setPersonal({...personal, cargo: e.target.value})}
                        className="text-cuerpo font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full" 
                        placeholder="Ej. Jefe de Operaciones"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor="perfil-rut" className="text-caption font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">RUT</label>
                      <input id="perfil-rut"
                        type="text"
                        inputMode="text"
                        autoComplete="off"
                        value={personal.rut}
                        onChange={(e) => setPersonal({...personal, rut: e.target.value})}
                        className="text-cuerpo font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none py-1 transition-colors"
                        placeholder="Ej. 12.345.678-5"
                        aria-describedby="perfil-rut-ayuda"
                      />
                      <p id="perfil-rut-ayuda" className="text-caption text-[var(--text-muted)]">
                        Se usa para firmar el cierre del parte diario y las anotaciones del libro de obra.
                      </p>
                    </div>

                    <div className="flex flex-col gap-2">
                      <label htmlFor="perfil-biografia" className="text-caption font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Biografía</label>
                      <textarea id="perfil-biografia" 
                        value={personal.biography} 
                        onChange={(e) => setPersonal({...personal, biography: e.target.value})}
                        className="text-caption text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full resize-none min-h-[60px]" 
                        placeholder="Breve descripción sobre tu rol..."
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-caption font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Miembro desde</span>
                      <span className="text-cuerpo font-mono font-bold text-[var(--text-primary)] py-2">{miembroDesde}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Preferencias de Entorno */}
              <div className="min-w-0 border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <div className="p-6 @md:p-8 flex flex-col h-full">
                  <div className="text-caption font-mono font-black text-[var(--text-primary)] uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-[var(--text-primary)] pb-4">
                    <LayoutDashboard size={16} aria-hidden /> Entorno de Trabajo
                  </div>
                  
                  <div className="space-y-6 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-10 h-10 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          <Globe size={18} aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <div className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase">Idioma</div>
                          <div className="text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">Interfaz global</div>
                        </div>
                      </div>
                      {/* Solo hay catálogo en español: la opción "Inglés" guardaba una
                          preferencia que nada leía y avisaba que no estaba disponible. */}
                      <span className="border border-[var(--text-primary)] bg-[var(--bg-base)] text-caption font-mono font-bold text-[var(--text-primary)] px-4 py-2 uppercase">
                        Español
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-10 h-10 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          <Palette size={18} aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <div className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase">Tema Visual</div>
                          <div className="text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">Paleta de colores</div>
                        </div>
                      </div>
                      <select
                        aria-label="Tema visual"
                        value={theme}
                        onChange={(e) => setTheme(e.target.value as ThemeId)}
                        className="bg-[var(--bg-surface)] border border-[var(--text-primary)] text-caption font-mono font-bold text-[var(--text-primary)] px-4 py-2 outline-none foco-visible cursor-pointer max-w-[140px] uppercase"
                      >
                        {themes.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="w-10 h-10 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          <Bell size={18} aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <div className="text-caption font-mono font-bold text-[var(--text-primary)] uppercase">Notificaciones</div>
                          <div className="text-caption font-mono text-[var(--text-muted)] uppercase tracking-widest">Se guarda tu preferencia</div>
                        </div>
                      </div>
                      <button 
                        onClick={() => setPrefs({...prefs, notificaciones: !prefs.notificaciones})}
                        className={cn(
                          "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center justify-center border-2 border-[var(--text-primary)] focus:outline-none transition-colors duration-200 ease-in-out",
                          prefs.notificaciones ? "bg-[var(--ink)]" : "bg-[var(--bg-surface)]"
                        )}
                      >
                        <span className="sr-only">Toggle Notificaciones</span>
                        <span 
                          aria-hidden="true" 
                          className={cn(
                            "pointer-events-none inline-block h-4 w-4 transform bg-[var(--bg-surface)] border border-[var(--text-primary)] transition duration-200 ease-in-out",
                            prefs.notificaciones ? "translate-x-3 bg-[var(--bg-surface)]" : "-translate-x-3 bg-[var(--ink)]"
                          )} 
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 @3xl:grid-cols-2 gap-6 @xl:gap-8 items-start">
              {/* Registro de Actividad */}
              <div className="min-w-0 border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <div className="p-6 @md:p-8 flex flex-col h-full">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-6 border-b border-[var(--text-primary)] pb-4">
                    <div className="text-caption font-mono font-black text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
                      <Clock size={16} aria-hidden /> Registro de Actividad
                    </div>
                    <button onClick={handleDownloadCSV} className="text-caption font-mono font-bold text-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors border border-[var(--text-primary)] px-4 py-1 flex items-center gap-2 cursor-pointer uppercase">
                      <Download size={12} aria-hidden /> CSV
                    </button>
                  </div>
                  <div className="overflow-hidden flex-1">
                    <ProfileActivityFeed
                      actividades={actividades}
                      cargando={cargandoActividad}
                      error={errorActividad}
                    />
                  </div>
                </div>
              </div>

              {/* Sesiones Activas */}
              <div className="min-w-0 border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <ActiveSessionsPanel />
              </div>
            </div>

          </div>
        </div>

        {/* Action Footer */}
        <div className="flex flex-col @5xl:flex-row justify-between items-center mt-8 pt-8 border-t border-[var(--text-primary)] gap-4">
          <div className="flex gap-4 w-full @5xl:w-auto flex-col @xl:flex-row">
            <button 
              onClick={() => signOut()}
              className="flex items-center gap-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] px-6 py-4 font-mono font-bold text-cuerpo transition-colors w-full @xl:w-auto justify-center border border-[var(--text-primary)] uppercase"
            >
              <LogOut size={16} aria-hidden /> Cerrar Sesión
            </button>
            <button
              disabled
              title="Todavía no está disponible. Escríbenos y preparamos tu exportación a mano."
              className="flex items-center gap-2 bg-[var(--bg-base)] text-[var(--text-muted)] px-6 py-4 font-mono font-bold text-cuerpo w-full @xl:w-auto justify-center border border-[var(--text-primary)] cursor-not-allowed uppercase"
            >
              <Download size={16} aria-hidden /> Exportar mis datos
            </button>
          </div>
          
          <div className="flex gap-4 w-full @5xl:w-auto flex-col @xl:flex-row items-center @xl:justify-end">
            <button 
              onClick={() => {
                setDeleteConfirmText("");
                setShowDeleteModal(true);
              }}
              className="text-caption font-mono font-bold text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors px-4 py-2 uppercase underline underline-offset-4"
            >
              Solicitar Eliminación
            </button>
            <button 
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-4 bg-[var(--ink)] hover:bg-[var(--text-primary)] text-[var(--bg-surface)] px-8 py-4 font-mono font-bold text-cuerpo transition-colors disabled:opacity-50 w-full @xl:w-auto justify-center border border-[var(--text-primary)] uppercase"
            >
              <Save size={18} aria-hidden /> {isSaving ? "Guardando..." : "Guardar Cambios"}
            </button>
          </div>
        </div>

      </div>
      
      {isPasswordModalOpen && <PasswordFormModal isOpen={isPasswordModalOpen} onClose={() => setIsPasswordModalOpen(false)} />}
      {isEmailModalOpen && <EmailChangeModal onClose={() => setIsEmailModalOpen(false)} currentEmail={user?.email || ""} />}

      {/* Modal Confirmar Eliminación de Cuenta */}
      {showDeleteModal && (
        <B2BModal
          abierto={true}
          onCerrar={() => {
            if (!deleting) setShowDeleteModal(false);
          }}
          titulo="¿Estás completamente seguro?"
          icono={Trash2}
          tamano="sm"
          cerrarAlClicFuera={false}
          pie={
            <>
              <B2BButton type="button" variant="outline" onClick={() => setShowDeleteModal(false)}>
                Cancelar
              </B2BButton>
              <B2BButton
                type="button"
                variant="peligro"
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== "ELIMINAR"}
                cargando={deleting}
              >
                {deleting ? "Eliminando..." : "Sí, borrar cuenta"}
              </B2BButton>
            </>
          }
        >
          <p className="text-caption text-[var(--text-secondary)] mb-6 leading-relaxed">
            Se eliminará tu cuenta de forma permanente. Si eres la única persona de tu
            organización, también se borrarán todos los datos de la organización
            (proyectos, finanzas, RRHH). Si hay más miembros, sus datos se conservan; y si
            eres el único propietario, primero debes traspasar la propiedad. Para
            confirmar, escribe la palabra <strong className="text-[var(--status-error)]">ELIMINAR</strong>:
          </p>
          <input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="ELIMINAR"
            aria-label="Escribe ELIMINAR para confirmar"
            className="w-full px-4 py-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-cuerpo font-mono font-bold outline-none focus:ring-1 focus:ring-[var(--text-primary)]"
          />
        </B2BModal>
      )}
    </div>
  );
}
