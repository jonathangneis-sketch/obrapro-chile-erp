"use client";
import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { 
  Smartphone, 
  FileText, 
  FileSignature, 
  Clock, 
  CheckCircle2, 
  ShieldCheck 
} from "lucide-react";

const D = {
  bg: "transparent",
  surface: "rgba(10, 10, 10, 0.85)",
  elevated: "rgba(17, 17, 17, 0.90)",
  border: "rgba(255,255,255,0.15)",
  borderSubtle: "rgba(255,255,255,0.06)",
  textPri: "#FFFFFF",
  textSec: "#E4E4E7",
  textMut: "#A1A1AA",
  accent: "#FF6B00",
  ok: "#10B981",
  info: "#3B82F6",
};

const EASE_CUSTOM = [0.32, 0.72, 0, 1] as const;
const FADE_UP = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-40px" },
  transition: { duration: 0.6, ease: EASE_CUSTOM },
};

const FEATURES = [
  {
    title: "Liquidaciones y Certificados",
    desc: "Visualización y descarga inmediata de liquidaciones de sueldo, certificados de antigüedad y comprobantes de vacaciones.",
    icon: <FileText size={20} strokeWidth={1.5} />,
  },
  {
    title: "Firma Electrónica Avanzada",
    desc: "Firma de contratos, anexos y finiquitos desde el dispositivo móvil con validez legal completa ante la Dirección del Trabajo.",
    icon: <FileSignature size={20} strokeWidth={1.5} />,
  },
  {
    title: "Control de Asistencia Móvil",
    desc: "Marcaje de asistencia por geolocalización o código QR. Revisión del historial de horas extras y atrasos en tiempo real.",
    icon: <Clock size={20} strokeWidth={1.5} />,
  },
  {
    // ⚠ CORREGIDO 18-sep-2026: decía "canal de denuncias" y "solicitudes
    // directas a RRHH" para Ley Karin, pero la pantalla real
    // (portal/ley-karin) declara textualmente que ObraPro NO recibe ni
    // almacena esas denuncias — deriva al canal oficial de la Dirección del
    // Trabajo. Vender lo contrario de lo que el producto hace es el tipo de
    // promesa que revienta en la primera demo.
    title: "Ley Karín, por el canal que corresponde",
    desc: "El portal informa al trabajador sus derechos bajo la Ley 21.643 y lo deriva al canal oficial de la Dirección del Trabajo — sin simular una recepción que ObraPro no hace.",
    icon: <ShieldCheck size={20} strokeWidth={1.5} />,
  },
];

export function WorkerPortal() {
  const reduce = useReducedMotion();

  return (
    <section className="py-24 px-4 overflow-hidden relative bg-[var(--text-primary)]">
      {/* Fondo global del portal: Imagen arquitectónica a opacidad media */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat opacity-50" style={{
        backgroundImage: `url('/login-bg.jpg')`
      }} />

      {/* Grid secundario fijo */}
      <div className="absolute inset-0 z-0 opacity-10 pointer-events-none mix-blend-overlay" style={{
        backgroundImage: `
          linear-gradient(to right, #ffffff 1px, transparent 1px),
          linear-gradient(to bottom, #ffffff 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px'
      }} />

      {/* Oscurecedor base leve */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-black/10" />

      <div className="mx-auto max-w-7xl relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-8 items-center">
          
          {/* Text Content */}
          <motion.div {...(reduce ? {} : FADE_UP)} className="max-w-2xl">
            <div
              className="mb-6 inline-flex items-center px-4 py-1.5 rounded-full border"
              style={{ borderColor: D.border, background: "transparent" }}
            >
              <span
                className="text-[10.5px] uppercase tracking-[0.2em] font-bold font-mono"
                style={{ color: D.textMut }}
              >
                [ APP COLABORADORES ]
              </span>
            </div>

            <h2
              className="text-4xl md:text-5xl font-black tracking-tight mb-6 leading-none font-sora uppercase"
              style={{ color: D.textPri }}
            >
              PORTAL DEL TRABAJADOR
              <br />
              <span style={{ color: D.accent }}>AUTOGESTIÓN TOTAL.</span>
            </h2>

            <p className="text-[16px] md:text-[18px] mb-12 leading-relaxed" style={{ color: D.textMut }}>
              Empodera a tus equipos en obra y oficina. Un portal móvil centralizado donde cada trabajador puede firmar documentos, descargar sus liquidaciones y consultar su información contractual sin pasar por RRHH.
            </p>

            <div className="flex flex-col gap-8">
              {FEATURES.map((feat, i) => (
                <motion.div 
                  key={i} 
                  initial={reduce ? { opacity: 1 } : { opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.1, ease: EASE_CUSTOM }}
                  className="flex items-start gap-5"
                >
                  <div 
                    className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border"
                    style={{ background: D.surface, borderColor: D.border, color: D.accent, backdropFilter: "blur(20px)" }}
                  >
                    {feat.icon}
                  </div>
                  <div>
                    <h4 className="text-[14px] font-bold mb-1.5 font-mono uppercase tracking-widest" style={{ color: D.textPri }}>{feat.title}</h4>
                    <p className="text-[14.5px] leading-relaxed font-medium" style={{ color: D.textMut }}>{feat.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Visual Showcase */}
          <motion.div 
            initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, ease: EASE_CUSTOM }}
            className="relative flex justify-center lg:justify-end"
          >
            <div className="relative w-full max-w-[380px] aspect-[9/19] p-3 shadow-2xl rounded-none"
                 style={{ background: "rgba(10,10,10,0.5)", border: `1px solid rgba(255,255,255,0.1)`, backdropFilter: "blur(40px)" }}>
              
              <div className="absolute top-0 inset-x-0 h-10 flex justify-center items-start pt-3 z-20">
                <div className="w-24 h-6 rounded-full bg-black/40 backdrop-blur-md border border-white/10" />
              </div>

              {/* Pantalla del teléfono */}
              <div className="w-full h-full overflow-hidden relative rounded-none"
                   style={{ background: D.surface, backdropFilter: "blur(20px)" }}>
                
                <div className="p-6 pt-16 flex flex-col h-full">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 rounded-2xl border flex items-center justify-center text-white font-bold text-lg" style={{ background: D.elevated, borderColor: D.border }}>
                      JD
                    </div>
                    <div>
                      <div className="text-[10px] font-mono uppercase tracking-widest" style={{ color: D.textMut }}>HOLA,</div>
                      <div className="text-[18px] font-black uppercase tracking-tight font-sora" style={{ color: D.textPri }}>JUAN DÍAZ</div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="p-4 flex items-center justify-between border" style={{ background: D.elevated, borderColor: D.border }}>
                      <div className="flex items-center gap-4">
                        <div className="text-[var(--pt-accent)]"><FileSignature size={18} /></div>
                        <div>
                          <div className="text-[12px] font-bold font-mono uppercase tracking-widest" style={{ color: D.textPri }}>Anexo de Contrato</div>
                          <div className="text-[10px] font-mono uppercase tracking-widest mt-1" style={{ color: D.accent }}>Pendiente de firma</div>
                        </div>
                      </div>
                      <div className="w-2 h-2 bg-[var(--pt-accent)] animate-pulse" />
                    </div>

                    <div className="p-4 flex items-center justify-between border" style={{ background: D.elevated, borderColor: D.border }}>
                      <div className="flex items-center gap-4">
                        <div className="text-[var(--status-success)]"><FileText size={18} /></div>
                        <div>
                          <div className="text-[12px] font-bold font-mono uppercase tracking-widest" style={{ color: D.textPri }}>Liquidación Jul 2026</div>
                          <div className="text-[10px] font-mono uppercase tracking-widest mt-1" style={{ color: D.textMut }}>Lista para descargar</div>
                        </div>
                      </div>
                      <CheckCircle2 size={16} className="text-[var(--status-success)]" />
                    </div>
                    
                    <div className="p-4 flex items-center justify-between border" style={{ background: D.elevated, borderColor: D.border }}>
                      <div className="flex items-center gap-4">
                        <div className="text-[var(--status-info)]"><Smartphone size={18} /></div>
                        <div>
                          <div className="text-[12px] font-bold font-mono uppercase tracking-widest" style={{ color: D.textPri }}>Marca Asistencia</div>
                          <div className="text-[10px] font-mono uppercase tracking-widest mt-1" style={{ color: D.textMut }}>En Faena (GPS OK)</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-auto pt-6">
                    <div className="w-full h-12 flex items-center justify-center font-mono font-bold text-[12px] uppercase tracking-widest transition-colors cursor-pointer border"
                         style={{ background: "rgba(255,107,0,0.15)", color: D.accent, borderColor: "rgba(255,107,0,0.3)" }}>
                      Marcar Salida
                    </div>
                  </div>
                </div>

              </div>
            </div>
            
            {/* Background decorative glow */}
            <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] blur-[100px] pointer-events-none -z-10 transform scale-75" />
          </motion.div>
          
        </div>
      </div>
    </section>
  );
}
