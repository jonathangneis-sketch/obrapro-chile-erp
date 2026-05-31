"use client";

import { 
  User, 
  Award, 
  Clock, 
  History, 
  Settings, 
  ChevronRight, 
  Zap, 
  Droplets, 
  FileCheck,
  ShieldCheck,
  LayoutDashboard,
  LogOut,
  Fingerprint,
  Key,
  ShieldAlert,
  Activity,
  Lock,
  Cpu,
  RefreshCw,
  Mail,
  Shield
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { motion } from "framer-motion";
import Link from "next/link";
import { EngineeringCard, TechnicalGlass, StatusBadge, DataMetric, TelemetryCard } from "@/components/kernel/BaseElements";
import { cn } from "@/lib/utils";

export default function PerfilPage() {
  const { user, signOut } = useAuth();

  return (
    <div className="space-y-10 pb-20">
      
      {/* Identity HUD Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <TelemetryCard label="Seguridad" value="Sesión Local" icon={ShieldCheck} color="navy" />
        <TelemetryCard label="Integridad Auth" value="Sin verificar" icon={Fingerprint} color="navy" />
        <TelemetryCard label="Estado Sesión" value="Activa" icon={Activity} color="navy" />
        <TelemetryCard label="Encriptación" value="Sin encriptación" icon={Lock} color="navy" />
      </div>

      {/* Header / Profile Hero */}
      <div className="relative overflow-hidden rounded-[3rem] border border-slate-100 bg-white p-10 md:p-16 shadow-premium">
        <div className="absolute top-0 right-0 p-16 opacity-[0.03] pointer-events-none">
          <User size={300} className="text-engineering-navy" />
        </div>
        
        <div className="flex flex-col md:flex-row items-center gap-12 relative z-10">
          <div className="relative group">
            <div className="w-40 h-40 md:w-56 md:h-56 rounded-[3.5rem] bg-slate-50 border-[6px] border-slate-100 flex items-center justify-center overflow-hidden shadow-xl group-hover:border-engineering-red transition-all duration-700 p-2">
              <div className="w-full h-full rounded-[2.8rem] overflow-hidden bg-white border border-slate-100 flex items-center justify-center">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <User size={80} className="text-slate-100" />
                )}
              </div>
            </div>
            <div className="absolute -bottom-3 -right-3 p-4 bg-engineering-red text-white rounded-[1.8rem] shadow-lg border-[6px] border-white">
              <ShieldCheck size={24} />
            </div>
          </div>
          
          <div className="text-center md:text-left space-y-4">
            <div className="inline-flex items-center gap-3 px-6 py-2 bg-slate-50 text-engineering-navy rounded-full text-[11px] font-black uppercase tracking-[0.3em] border border-slate-100 shadow-inner">
               <StatusBadge status="PERFIL_VERIFICADO" variant="navy" />
               Acceso Institucional
            </div>
            <h1 className="text-4xl md:text-6xl font-black text-engineering-navy tracking-tighter uppercase">{user?.displayName || "Estudiante INACAP"}</h1>
            <div className="flex items-center justify-center md:justify-start gap-3 text-slate-400 font-black text-sm uppercase tracking-widest">
               <Mail size={16} />
               {user?.email || "usuario@inacap.cl"}
            </div>
            
            <div className="flex flex-wrap justify-center md:justify-start gap-5 pt-8">
              <button className="px-10 py-4 bg-engineering-navy text-white rounded-[1.8rem] font-black text-[11px] uppercase tracking-widest shadow-lg hover:bg-engineering-red transition-all">
                Configurar Cuenta
              </button>
              <button className="px-10 py-4 bg-white text-slate-400 rounded-[1.8rem] font-black text-[11px] uppercase tracking-widest border border-slate-100 hover:text-engineering-navy transition-all flex items-center gap-3 shadow-sm">
                <Settings size={18} />
                Preferencias
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        
        {/* Security & Access Management */}
        <div className="lg:col-span-8 space-y-10">
           <EngineeringCard title="Protocolos de Seguridad" subtitle="Capas de Identidad Institucional" variant="navy">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {[
                   { label: "Autenticación 2FA", value: "Habilitada", icon: Key, status: "secure" },
                   { label: "Llave de Hardware", value: "Sincronizada", icon: Fingerprint, status: "secure" },
                   { label: "Último Acceso", value: "hace 2m", icon: Clock, status: "neutral" },
                   { label: "Fuente de Auth", value: "Microsoft 365", icon: Shield, status: "secure" }
                 ].map((item, i) => (
                   <div key={i} className="p-8 bg-slate-50/50 rounded-[2rem] border border-slate-100 flex items-center justify-between group hover:bg-white hover:border-engineering-red transition-all shadow-inner">
                      <div className="flex items-center gap-5">
                         <div className="w-12 h-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-200 group-hover:text-engineering-red transition-colors shadow-sm">
                            <item.icon size={22} />
                         </div>
                         <div>
                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mb-1">{item.label}</p>
                            <p className="text-[14px] font-black text-engineering-navy tracking-tighter uppercase">{item.value}</p>
                         </div>
                      </div>
                      <ChevronRight size={18} className="text-slate-200" />
                   </div>
                 ))}
              </div>
           </EngineeringCard>

           <TechnicalGlass className="p-10 bg-white border-slate-100 shadow-premium">
              <div className="flex justify-between items-center mb-10">
                 <div>
                    <h3 className="text-[14px] font-black text-engineering-navy uppercase tracking-[0.3em]">Registro de Actividad</h3>
                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest mt-1">Rastro de Auditoría Interna // Protocolo V6.0</p>
                 </div>
                 <button className="p-3 bg-slate-50 border border-slate-100 rounded-2xl text-slate-300 hover:text-engineering-navy transition-all shadow-sm">
                    <RefreshCw size={18} />
                 </button>
              </div>

              <div className="space-y-4">
                 {[
                   { action: "Acceso Exitoso", system: "Terminal Web", time: "14:22:10", ip: "190.160.2.3" },
                   { action: "Consulta Normativa", system: "Motor RIC/RIDDA", time: "12:05:42", ip: "190.160.2.3" },
                   { action: "Evaluación Unidad", system: "Portal Estudio", time: "09:45:12", ip: "190.160.2.3" }
                 ].map((log, i) => (
                   <div key={i} className="flex items-center justify-between p-6 bg-slate-50/50 border border-slate-100 rounded-[2rem] group hover:bg-white hover:border-engineering-red transition-all shadow-sm">
                      <div className="flex items-center gap-6">
                         <div className="w-2.5 h-2.5 rounded-full bg-engineering-red shadow-sm" />
                         <div>
                            <h4 className="text-[12px] font-black text-slate-400 uppercase tracking-widest group-hover:text-engineering-navy transition-colors">{log.action}</h4>
                            <p className="text-[10px] font-black text-slate-300 uppercase tracking-tighter mt-1">{log.system} • {log.ip}</p>
                         </div>
                      </div>
                      <span className="text-[10px] font-black text-slate-300 uppercase">{log.time}</span>
                   </div>
                 ))}
              </div>
           </TechnicalGlass>
        </div>

        {/* Side Panel: System Status & Auth */}
        <div className="lg:col-span-4 space-y-10">
           <EngineeringCard title="Estado de Cuenta" subtitle="Monitor de Acceso Institucional" variant="navy">
              <div className="space-y-8">
                 <DataMetric label="Latencia de Auth" value="42" unit="ms" trend={-4} />
                 <DataMetric label="Seguridad Datos" value="100" unit="%" trend={0} />
                 
                 <div className="pt-8 border-t border-slate-50 space-y-6">
                    <button 
                      onClick={signOut}
                      className="w-full flex items-center justify-between p-8 bg-slate-50 rounded-[2.5rem] border border-slate-100 text-slate-300 hover:text-engineering-red hover:bg-white transition-all shadow-inner group"
                    >
                      <div className="flex items-center gap-4">
                         <LogOut size={22} />
                         <span className="text-[11px] font-black uppercase tracking-widest">Cerrar Sesión</span>
                      </div>
                      <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                    </button>
                 </div>
              </div>
           </EngineeringCard>

           <TechnicalGlass className="p-10 bg-white border-slate-100 shadow-premium">
              <div className="flex items-center gap-5 mb-8">
                 <div className="p-4 bg-slate-50 rounded-3xl border border-slate-100 shadow-sm">
                    <Cpu className="text-engineering-navy" size={28} />
                 </div>
                 <div>
                    <h4 className="text-[12px] font-black text-engineering-navy uppercase tracking-widest">Kernel V6.0</h4>
                    <p className="text-[9px] font-black text-slate-300 uppercase tracking-[0.4em]">Industrial-Grade Auth</p>
                 </div>
              </div>
              
              <div className="p-8 bg-slate-50 rounded-[2rem] border border-slate-100 space-y-4 shadow-inner">
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Token Auth</span>
                    <StatusBadge status="VALIDADO" variant="navy" />
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sesión Cloud</span>
                    <StatusBadge status="ESTABLE" variant="navy" />
                 </div>
                 <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Sync Perfil</span>
                    <StatusBadge status="SINC" variant="navy" />
                 </div>
              </div>
           </TechnicalGlass>

           <div className="text-center px-10">
              <p className="text-[10px] text-slate-300 font-black uppercase tracking-[0.5em] mb-4">Terminal Académica Estudios MVP</p>
              <div className="inline-flex items-center gap-4 px-6 py-3 bg-white border border-slate-100 rounded-full shadow-sm">
                 <div className="w-2 h-2 rounded-full bg-engineering-red animate-pulse" />
                 <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Producción Institucional</span>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}
