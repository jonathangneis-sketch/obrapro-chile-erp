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
    <div className="min-h-screen bg-zinc-50 dark:bg-[#050505] pb-24 pt-10">
      <div className="max-w-[1400px] mx-auto px-6 md:px-12 flex flex-col gap-8">
        
        {/* ── Header Ethereal ──────────────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="relative mb-8"
        >
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-indigo-500/5 blur-[120px] pointer-events-none rounded-full" />
          
          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="relative flex items-center justify-center w-8 h-8 rounded-xl border bg-indigo-500/10 border-indigo-500/20">
                  <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-[0_0_12px_rgba(99,102,241,0.8)] animate-pulse" />
                </div>
                <span className="text-[11px] font-black uppercase tracking-[0.25em] text-[var(--text-muted)]">
                  Configuración de Cuenta
                </span>
              </div>
              <h1 className="text-5xl md:text-6xl lg:text-[72px] font-black tracking-tighter leading-[1.05] text-[var(--text-primary)] mb-2 font-sora">
                Mi <span className="italic font-serif font-normal text-indigo-500">Perfil</span>
              </h1>
            </div>

            <div className="flex flex-wrap gap-4 md:justify-end shrink-0 max-w-lg mb-2">
              <div className="flex items-center gap-2 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] px-4 py-2 rounded-xl">
                <Clock size={14} className="text-indigo-500" />
                <div className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                  Último acceso: <span className="text-[var(--text-primary)]">{formatLastLogin()}</span>
                </div>
              </div>

            </div>
          </div>
        </motion.div>

        {/* ── Grid Principal ───────────────────────────────────────────────── */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start"
        >

          {/* ── Columna Izquierda (Identidad y Seguridad) ── */}
          <div className="lg:col-span-1 flex flex-col gap-8">
            <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2.5rem] shadow-sm">
              <div className="bg-white dark:bg-zinc-900 rounded-[calc(2.5rem-0.375rem)] border border-black/[0.03] dark:border-white/[0.02] overflow-hidden flex flex-col items-center text-center justify-center relative">
                <div className="absolute top-0 inset-x-0 h-32 bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none"></div>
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
              <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm h-full">
                <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] border border-black/[0.03] dark:border-white/[0.02] p-8 flex flex-col h-full">
                  <div className="text-[11px] font-black text-indigo-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                    <User size={16} /> Información Personal
                  </div>
                  
                  <div className="space-y-6 flex-1">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider">Nombre Completo</label>
                      <input 
                        type="text" 
                        value={personal.displayName} 
                        onChange={(e) => setPersonal({...personal, displayName: e.target.value})}
                        className="text-[15px] font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--border-subtle)] hover:border-indigo-300 focus:border-indigo-500 outline-none transition-colors py-1 w-full" 
                        placeholder="Ej. Juan Pérez"
                      />
                    </div>
                    
                    <div className="flex flex-col gap-2">
                      <label className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider">Correo Electrónico</label>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[15px] font-bold text-[var(--text-primary)] truncate max-w-[200px] sm:max-w-xs">{user?.email || "Sin correo"}</span>
                          <span className="bg-emerald-500/10 text-emerald-500 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border border-emerald-500/20">
                            <CheckCircle2 size={10} /> Verificado
                          </span>
                        </div>
                        <button onClick={() => setIsEmailModalOpen(true)} className="text-[11px] font-bold text-indigo-500 hover:text-indigo-600 transition-colors uppercase tracking-widest">
                          Cambiar
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider">Cargo</label>
                      <input 
                        type="text" 
                        value={personal.cargo} 
                        onChange={(e) => setPersonal({...personal, cargo: e.target.value})}
                        className="text-[15px] font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--border-subtle)] hover:border-indigo-300 focus:border-indigo-500 outline-none transition-colors py-1 w-full" 
                        placeholder="Ej. Jefe de Operaciones"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider">Biografía</label>
                      <textarea 
                        value={personal.biography} 
                        onChange={(e) => setPersonal({...personal, biography: e.target.value})}
                        className="text-[13px] font-medium text-[var(--text-primary)] bg-transparent border-b border-[var(--border-subtle)] hover:border-indigo-300 focus:border-indigo-500 outline-none transition-colors py-1 w-full resize-none min-h-[60px]" 
                        placeholder="Breve descripción sobre tu rol..."
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider">Fecha Ingreso</label>
                      <input 
                        type="text" 
                        value={personal.fechaIngreso} 
                        onChange={(e) => setPersonal({...personal, fechaIngreso: e.target.value})}
                        className="text-[15px] font-bold text-[var(--text-primary)] bg-transparent border-b border-[var(--border-subtle)] hover:border-indigo-300 focus:border-indigo-500 outline-none transition-colors py-1 w-full" 
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Preferencias de Entorno */}
              <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm h-full">
                <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] border border-black/[0.03] dark:border-white/[0.02] p-8 flex flex-col h-full">
                  <div className="text-[11px] font-black text-orange-500 uppercase tracking-widest mb-6 flex items-center gap-2">
                    <LayoutDashboard size={16} /> Entorno de Trabajo
                  </div>
                  
                  <div className="space-y-6 flex-1">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-500 shrink-0">
                          <Globe size={18} />
                        </div>
                        <div>
                          <div className="text-[13px] font-bold text-[var(--text-primary)]">Idioma</div>
                          <div className="text-[11px] font-medium text-[var(--text-secondary)]">Interfaz global</div>
                        </div>
                      </div>
                      <select 
                        value={prefs.idioma} 
                        onChange={(e) => {
                          setPrefs({...prefs, idioma: e.target.value});
                          toast.info("Por el momento solo la interfaz en Español está disponible.");
                        }}
                        className="bg-zinc-50 dark:bg-zinc-800/50 border border-[var(--border-subtle)] text-[13px] font-bold text-[var(--text-primary)] rounded-xl px-4 py-2.5 outline-none cursor-pointer max-w-[140px] shadow-sm"
                      >
                        <option>Español</option>
                        <option>Inglés</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-500 shrink-0">
                          <Palette size={18} />
                        </div>
                        <div>
                          <div className="text-[13px] font-bold text-[var(--text-primary)]">Tema Visual</div>
                          <div className="text-[11px] font-medium text-[var(--text-secondary)]">Paleta de colores</div>
                        </div>
                      </div>
                      <select 
                        value={theme} 
                        onChange={(e) => setTheme(e.target.value as ThemeId)}
                        className="bg-zinc-50 dark:bg-zinc-800/50 border border-[var(--border-subtle)] text-[13px] font-bold text-[var(--text-primary)] rounded-xl px-4 py-2.5 outline-none cursor-pointer max-w-[140px] shadow-sm"
                      >
                        {themes.map(t => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-500 shrink-0">
                          <Bell size={18} />
                        </div>
                        <div>
                          <div className="text-[13px] font-bold text-[var(--text-primary)]">Notificaciones</div>
                          <div className="text-[11px] font-medium text-[var(--text-secondary)]">Alertas del sistema</div>
                        </div>
                      </div>
                      <button 
                        onClick={() => setPrefs({...prefs, notificaciones: !prefs.notificaciones})}
                        className={cn(
                          "relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-transparent focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors duration-200 ease-in-out shadow-sm",
                          prefs.notificaciones ? "bg-indigo-500" : "bg-zinc-300 dark:bg-zinc-700"
                        )}
                      >
                        <span className="sr-only">Toggle Notificaciones</span>
                        <span 
                          aria-hidden="true" 
                          className={cn(
                            "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out",
                            prefs.notificaciones ? "translate-x-5" : "translate-x-0"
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
              <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm h-full">
                <div className="bg-white dark:bg-zinc-900 rounded-[calc(2rem-0.375rem)] border border-black/[0.03] dark:border-white/[0.02] p-8 flex flex-col h-full">
                  <div className="flex items-center justify-between mb-6">
                    <div className="text-[11px] font-black text-blue-500 uppercase tracking-widest flex items-center gap-2">
                      <Clock size={16} /> Registro de Actividad
                    </div>
                    <button onClick={handleDownloadCSV} className="text-[10px] font-bold text-blue-500 hover:text-blue-600 transition-colors bg-blue-500/10 px-3 py-1.5 rounded-full flex items-center gap-1.5 cursor-pointer">
                      <Download size={12} /> CSV
                    </button>
                  </div>
                  <div className="overflow-hidden flex-1">
                    <ProfileActivityFeed actividades={actividades} />
                  </div>
                </div>
              </div>

              {/* Sesiones Activas */}
              <div className="p-1.5 bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.05] rounded-[2rem] shadow-sm h-full">
                <ActiveSessionsPanel />
              </div>
            </div>

          </div>
        </motion.div>

        {/* Action Footer */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="flex flex-col md:flex-row justify-between items-center mt-12 pt-8 border-t border-[var(--border-subtle)] gap-4"
        >
          <div className="flex gap-4 w-full md:w-auto flex-col md:flex-row">
            <button 
              onClick={() => signOut()}
              className="flex items-center gap-2 bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[var(--text-secondary)] px-6 py-3 rounded-2xl font-bold text-[14px] transition-colors w-full md:w-auto justify-center border border-[var(--border-subtle)]"
            >
              <LogOut size={16} /> Cerrar Sesión
            </button>
            {/*
              Este botón decía "Exportación iniciada. Recibirás un correo en
              breve." sin generar nada ni enviar nada. La portabilidad es un
              derecho del titular (Ley 21.719): ofrecerla y no cumplirla deja
              constancia de que se ejerció y de que el sistema dijo que sí.
              Queda deshabilitado con el motivo a la vista hasta que exista.
            */}
            <button
              disabled
              title="Todavía no está disponible. Escríbenos y preparamos tu exportación a mano."
              className="flex items-center gap-2 bg-transparent text-[var(--text-muted)] px-6 py-3 rounded-2xl font-bold text-[14px] w-full md:w-auto justify-center border border-[var(--border-subtle)] opacity-60 cursor-not-allowed"
            >
              <Download size={16} /> Exportar mis datos (próximamente)
            </button>
          </div>
          
          <div className="flex gap-4 w-full md:w-auto flex-col md:flex-row items-center">
            <button 
              onClick={() => {
                setDeleteConfirmText("");
                setShowDeleteModal(true);
              }}
              className="text-[12px] font-bold text-[var(--text-muted)] hover:text-rose-500 transition-colors px-4 py-2"
            >
              Solicitar Eliminación
            </button>
            <button 
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-8 py-3.5 rounded-2xl font-bold text-[14px] shadow-[0_4px_20px_rgba(255,107,0,0.4)] transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 w-full md:w-auto justify-center"
            >
              <Save size={18} /> {isSaving ? "Guardando..." : "Guardar Cambios"}
            </button>
          </div>
        </motion.div>

      </div>
      
      {isPasswordModalOpen && <PasswordFormModal isOpen={isPasswordModalOpen} onClose={() => setIsPasswordModalOpen(false)} />}
      {isEmailModalOpen && <EmailChangeModal onClose={() => setIsEmailModalOpen(false)} currentEmail={user?.email || ""} />}

      {/* Modal Confirmar Eliminación de Cuenta */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[var(--bg-base)] w-full max-w-[400px] rounded-2xl p-6 shadow-2xl">
            <h3 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">
              ¿Estás completamente seguro?
            </h3>
            <p className="text-[13px] text-[var(--text-secondary)] mb-5 leading-relaxed">
              Esta acción borrará tu acceso al sistema. Para confirmar que
              entiendes, escribe la palabra <strong className="text-rose-500">ELIMINAR</strong> a continuación:
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="ELIMINAR"
              className="w-full px-3 py-2.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[14px] outline-none mb-6"
            />
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-xl border border-[var(--border-default)] bg-transparent text-[var(--text-primary)] text-[13px] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleDeleteAccount}
                disabled={deleteConfirmText !== "ELIMINAR" || deleting}
                className={cn(
                  "px-4 py-2 rounded-xl border-none text-white text-[13px] font-semibold",
                  deleteConfirmText === "ELIMINAR" && !deleting ? "bg-rose-500 cursor-pointer opacity-100" : "bg-rose-500 cursor-not-allowed opacity-50"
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
