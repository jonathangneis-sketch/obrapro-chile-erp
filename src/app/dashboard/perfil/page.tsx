'use client';

import React, { useState, useEffect } from "react";
import { 
  Clock, ShieldCheck, Globe, Palette, Lock, ShieldAlert, KeyRound, Save, LogOut, CheckSquare,
  User, Mail, Calendar, Briefcase, Bell, LayoutDashboard, Download, Trash2, CheckCircle2
} from "lucide-react";
import { ProfileUserCard } from "@/components/perfil/ProfileUserCard";
import { ProfileActivityFeed } from "@/components/perfil/ProfileActivityFeed";
import { PremiumModuleCard } from "@/components/ui/PremiumModuleCard";
import { ActiveSessionsPanel } from "@/components/perfil/ActiveSessionsPanel";
import { useAuth } from "@/contexts/AuthContext";
import { doc, getDoc, updateDoc, collection, query, where, getDocs, setDoc } from "firebase/firestore";
import { db, auth } from "@/lib/firebase";
import { toast } from "sonner";
import { useTheme } from "@/lib/theme/ThemeProvider";
import { updateUserProfileAction } from "@/app/actions/profileActions";
import type { ThemeId } from "@/lib/theme/_definitions";
import { PasswordFormModal } from "@/components/perfil/PasswordFormModal";
import { EmailChangeModal } from "@/components/perfil/EmailChangeModal";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export default function PerfilPage() {
  const { user, sesion, signOut } = useAuth();
  const { theme, themes, setTheme } = useTheme();
  
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  
  const [prefs, setPrefs] = useState({
    idioma: "Español",
    notificaciones: true,
    zonaHoraria: "GMT-4 (Santiago)"
  });
  
  const [personal, setPersonal] = useState({
    displayName: user?.displayName || "",
    cargo: "Jefe de Operaciones",
    fechaIngreso: "15 de Marzo, 2020",
    biography: "",
  });
  
  const [actividades, setActividades] = useState<any[]>([]);
  
  const [isSaving, setIsSaving] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    
    // Cargar datos personales y preferencias
    getDoc(doc(db, "usuarios", user.uid)).then((snap) => {
      if (snap.exists()) {
        const data = snap.data();
        if (data.preferencias) setPrefs(data.preferencias);
        if (data.cargo || data.jobTitle) setPersonal(prev => ({ ...prev, cargo: data.cargo || data.jobTitle }));
        if (data.biography) setPersonal(prev => ({ ...prev, biography: data.biography }));
        if (data.fechaIngreso) setPersonal(prev => ({ ...prev, fechaIngreso: data.fechaIngreso }));
      }
    });

    // Cargar historial de actividad real desde audit_log
    if (sesion?.organizationId) {
      const q = query(
        collection(db, `organizaciones/${sesion.organizationId}/audit_log`),
        where("realizadoPor", "==", user.uid)
      );
      
      getDocs(q).then((snap) => {
        const logs = snap.docs.map(doc => {
          const d = doc.data();
          return {
            id: doc.id,
            timestamp: d.timestamp?.toDate() || new Date(),
            action: d.accion || "Desconocida",
            detail: d.entidad ? `${d.entidad} ${d.entidadId ? `(${d.entidadId})` : ""}` : "",
            icon: d.entidad === "sesion" ? "Clock" : "ShieldCheck",
            color: "blue"
          };
        });

        // Ordenar en memoria (más reciente primero) para evitar requerir un composite index en Firestore
        logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

        const mappedActividades = logs.slice(0, 10).map((log, idx) => ({
          id: idx,
          action: log.action.replace(/_/g, " ").toUpperCase(),
          detail: log.detail,
          date: log.timestamp.toLocaleString("es-CL", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
          icon: log.icon,
          color: log.color
        }));

        if (mappedActividades.length > 0) {
          setActividades(mappedActividades);
        }
      }).catch(console.error);
    }
  }, [user, sesion?.organizationId]);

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
      ...rows.map(e => e.map(f => `"${f}"`).join(","))
    ].join("\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `actividad_perfil_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV descargado exitosamente");
  };

  const handleSave = async () => {
    if (!user) return;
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

      // 3. Update Firestore preferences
      await setDoc(doc(db, "usuarios", user.uid), {
        preferencias: prefs,
        cargo: personal.cargo,
        jobTitle: personal.cargo,
        biography: personal.biography,
        fechaIngreso: personal.fechaIngreso,
      }, { merge: true });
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
        body: JSON.stringify({ idToken }),
      });
      const responseData = await res.json();
      if (!res.ok) {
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
        error instanceof Error
          ? error.message
          : "Hubo un problema al eliminar la cuenta. Contáctanos para asistencia manual."
      );
    } finally {
      setDeleting(false);
      setShowDeleteModal(false);
    }
  };
  
  const formatLastLogin = () => {
    if (!user?.metadata?.lastSignInTime) return "Hoy, 10:24 AM";
    try {
      const date = new Date(user.metadata.lastSignInTime);
      return date.toLocaleDateString("es-CL", { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch {
      return "Hoy, 10:24 AM";
    }
  };
  
  return (
    <div className="flex flex-col p-4 md:p-6 lg:p-8 bg-[var(--bg-surface)] min-h-[100dvh]">
      <div className="max-w-[1400px] mx-auto w-full space-y-8">
        
        {/* ── ROW 1: Header ── */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[var(--text-primary)] pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--bg-base)] border border-[var(--text-primary)] mb-4">
              <span className="w-2 h-2 bg-[var(--primary)]" />
              <p className="text-[10px] font-mono font-bold uppercase tracking-widest text-[var(--text-primary)]">
                Configuración de Cuenta
              </p>
            </div>
            <h1 className="text-4xl md:text-5xl font-mono font-black text-[var(--text-primary)] uppercase tracking-tight">
              Mi Perfil
            </h1>
          </div>

          <div className="flex flex-wrap gap-4 md:justify-end shrink-0 max-w-lg mb-2">
            <div className="flex items-center gap-2 bg-[var(--bg-surface)] border border-[var(--text-primary)] px-4 py-2">
              <Clock size={14} className="text-[var(--text-primary)]" />
              <div className="text-[10px] font-mono font-bold text-[var(--text-muted)] uppercase tracking-widest">
                Último acceso: <span className="text-[var(--text-primary)]">{formatLastLogin()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── ROW 2: Grid Principal ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">

          {/* ── Columna Izquierda (Identidad y Seguridad) ── */}
          <div className="lg:col-span-1 flex flex-col gap-8">
            <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)]">
              <div className="p-8 flex flex-col items-center text-center justify-center">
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
                  onClick: () => setIsPasswordModalOpen(true)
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
                { label: `Nivel: ${sesion?.rolAplicacion === "SUPER_ADMIN" ? "Administrador Global" : sesion?.rolAplicacion === "ADMIN" ? "Administrador" : "Cliente"}`, href: "#", badge: "Activo", icon: <ShieldCheck size={16} /> },
              ]}
            />
          </div>

          {/* ── Columna Derecha (Datos, Entorno, Actividad) ── */}
          <div className="lg:col-span-2 flex flex-col gap-8">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
              {/* Datos Personales */}
              <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <div className="p-6 md:p-8 flex flex-col h-full">
                  <div className="text-[10px] font-mono font-black text-[var(--text-primary)] uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-[var(--text-primary)] pb-4">
                    <User size={16} /> Información Personal
                  </div>
                  
                  <div className="space-y-6 flex-1">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Nombre Completo</label>
                      <input 
                        type="text" 
                        value={personal.displayName} 
                        onChange={(e) => setPersonal({...personal, displayName: e.target.value})}
                        className="text-sm font-mono font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full" 
                        placeholder="Ej. Juan Pérez"
                      />
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <label className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Correo Electrónico</label>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                          <span className="text-sm font-mono font-bold text-[var(--text-primary)] truncate max-w-full">{user?.email || "Sin correo"}</span>
                          <span className="bg-[color-mix(in_srgb,var(--status-success)_12%,transparent)] text-[var(--status-success)] text-[10px] font-mono font-bold px-2 py-0.5 border border-[var(--status-success)] flex items-center gap-1 uppercase tracking-widest whitespace-nowrap shrink-0">
                            <CheckCircle2 size={10} /> Verificado
                          </span>
                        </div>
                        <button onClick={() => setIsEmailModalOpen(true)} className="text-[10px] font-mono font-bold text-[var(--primary)] hover:text-[var(--primary)] transition-colors uppercase tracking-widest underline underline-offset-4 shrink-0 whitespace-nowrap">
                          Cambiar
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Cargo</label>
                      <input 
                        type="text" 
                        value={personal.cargo} 
                        onChange={(e) => setPersonal({...personal, cargo: e.target.value})}
                        className="text-sm font-mono font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full" 
                        placeholder="Ej. Jefe de Operaciones"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Biografía</label>
                      <textarea 
                        value={personal.biography} 
                        onChange={(e) => setPersonal({...personal, biography: e.target.value})}
                        className="text-xs font-mono text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full resize-none min-h-[60px]" 
                        placeholder="Breve descripción sobre tu rol..."
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-mono font-black text-[var(--text-muted)] uppercase tracking-widest">Fecha Ingreso</label>
                      <input 
                        type="text" 
                        value={personal.fechaIngreso} 
                        onChange={(e) => setPersonal({...personal, fechaIngreso: e.target.value})}
                        className="text-sm font-mono font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--text-primary)] hover:border-[var(--border-strong)] focus:border-[var(--text-primary)] outline-none transition-colors py-2 w-full" 
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Preferencias de Entorno */}
              <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <div className="p-6 md:p-8 flex flex-col h-full">
                  <div className="text-[10px] font-mono font-black text-[var(--text-primary)] uppercase tracking-widest mb-6 flex items-center gap-2 border-b border-[var(--text-primary)] pb-4">
                    <LayoutDashboard size={16} /> Entorno de Trabajo
                  </div>
                  
                  <div className="space-y-6 flex-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          <Globe size={18} />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-[var(--text-primary)] uppercase">Idioma</div>
                          <div className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">Interfaz global</div>
                        </div>
                      </div>
                      <select 
                        value={prefs.idioma} 
                        onChange={(e) => {
                          setPrefs({...prefs, idioma: e.target.value});
                          toast.info("Por el momento solo la interfaz en Español está disponible.");
                        }}
                        className="bg-[var(--bg-surface)] border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] px-4 py-2 outline-none cursor-pointer max-w-[140px] uppercase"
                      >
                        <option>Español</option>
                        <option>Inglés</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          <Palette size={18} />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-[var(--text-primary)] uppercase">Tema Visual</div>
                          <div className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">Paleta de colores</div>
                        </div>
                      </div>
                      <select 
                        value={theme} 
                        onChange={(e) => setTheme(e.target.value as ThemeId)}
                        className="bg-[var(--bg-surface)] border border-[var(--text-primary)] text-xs font-mono font-bold text-[var(--text-primary)] px-4 py-2 outline-none cursor-pointer max-w-[140px] uppercase"
                      >
                        {themes.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-[var(--bg-base)] border border-[var(--text-primary)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                          <Bell size={18} />
                        </div>
                        <div>
                          <div className="text-xs font-mono font-bold text-[var(--text-primary)] uppercase">Notificaciones</div>
                          <div className="text-[10px] font-mono text-[var(--text-muted)] uppercase tracking-widest">Alertas del sistema</div>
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
              {/* Registro de Actividad */}
              <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <div className="p-6 md:p-8 flex flex-col h-full">
                  <div className="flex items-center justify-between mb-6 border-b border-[var(--text-primary)] pb-4">
                    <div className="text-[10px] font-mono font-black text-[var(--text-primary)] uppercase tracking-widest flex items-center gap-2">
                      <Clock size={16} /> Registro de Actividad
                    </div>
                    <button onClick={handleDownloadCSV} className="text-[10px] font-mono font-bold text-[var(--text-primary)] hover:bg-[var(--bg-base)] transition-colors border border-[var(--text-primary)] px-3 py-1 flex items-center gap-1.5 cursor-pointer uppercase">
                      <Download size={12} /> CSV
                    </button>
                  </div>
                  <div className="overflow-hidden flex-1">
                    <ProfileActivityFeed actividades={actividades} />
                  </div>
                </div>
              </div>

              {/* Sesiones Activas */}
              <div className="border border-[var(--text-primary)] bg-[var(--bg-surface)] h-full">
                <ActiveSessionsPanel />
              </div>
            </div>

          </div>
        </div>

        {/* Action Footer */}
        <div className="flex flex-col md:flex-row justify-between items-center mt-8 pt-8 border-t border-[var(--text-primary)] gap-4">
          <div className="flex gap-4 w-full md:w-auto flex-col md:flex-row">
            <button 
              onClick={() => signOut()}
              className="flex items-center gap-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-base)] text-[var(--text-primary)] px-6 py-3 font-mono font-bold text-sm transition-colors w-full md:w-auto justify-center border border-[var(--text-primary)] uppercase"
            >
              <LogOut size={16} /> Cerrar Sesión
            </button>
            <button
              disabled
              title="Todavía no está disponible. Escríbenos y preparamos tu exportación a mano."
              className="flex items-center gap-2 bg-[var(--bg-base)] text-[var(--text-muted)] px-6 py-3 font-mono font-bold text-sm w-full md:w-auto justify-center border border-[var(--text-primary)] cursor-not-allowed uppercase"
            >
              <Download size={16} /> Exportar mis datos
            </button>
          </div>
          
          <div className="flex gap-4 w-full md:w-auto flex-col md:flex-row items-center">
            <button 
              onClick={() => {
                setDeleteConfirmText("");
                setShowDeleteModal(true);
              }}
              className="text-xs font-mono font-bold text-[var(--text-muted)] hover:text-[var(--status-error)] transition-colors px-4 py-2 uppercase underline underline-offset-4"
            >
              Solicitar Eliminación
            </button>
            <button 
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-3 bg-[var(--ink)] hover:bg-[var(--text-primary)] text-[var(--bg-surface)] px-8 py-3 font-mono font-bold text-sm transition-all disabled:opacity-50 w-full md:w-auto justify-center border border-[var(--text-primary)] uppercase"
            >
              <Save size={18} /> {isSaving ? "Guardando..." : "Guardar Cambios"}
            </button>
          </div>
        </div>

      </div>
      
      {isPasswordModalOpen && <PasswordFormModal isOpen={isPasswordModalOpen} onClose={() => setIsPasswordModalOpen(false)} />}
      {isEmailModalOpen && <EmailChangeModal onClose={() => setIsEmailModalOpen(false)} currentEmail={user?.email || ""} />}

      {/* Modal Confirmar Eliminación de Cuenta */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--text-primary)] w-full max-w-[400px] p-6 shadow-[8px_8px_0_0_var(--ink)]">
            <h3 className="text-lg font-mono font-black text-[var(--text-primary)] mb-2 uppercase">
              ¿Estás completamente seguro?
            </h3>
            <p className="text-xs font-mono text-[var(--text-secondary)] mb-5 leading-relaxed">
              Esta acción borrará tu acceso al sistema. Para confirmar que
              entiendes, escribe la palabra <strong className="text-[var(--status-error)]">ELIMINAR</strong> a continuación:
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="ELIMINAR"
              className="w-full px-3 py-2 border border-[var(--text-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm font-mono font-bold outline-none mb-6 focus:ring-1 focus:ring-[var(--text-primary)]"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 border border-[var(--text-primary)] bg-[var(--bg-base)] text-[var(--text-primary)] text-xs font-mono font-bold uppercase hover:bg-[var(--border-subtle)] transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== "ELIMINAR" || deleting}
                className={cn(
                  "px-4 py-2 border border-[var(--text-primary)] text-[var(--bg-surface)] text-xs font-mono font-bold uppercase transition-colors",
                  deleteConfirmText === "ELIMINAR" && !deleting ? "bg-[var(--status-error)] hover:brightness-110" : "bg-[var(--border-strong)] cursor-not-allowed"
                )}
              >
                {deleting ? "Eliminando..." : "Sí, borrar cuenta"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
