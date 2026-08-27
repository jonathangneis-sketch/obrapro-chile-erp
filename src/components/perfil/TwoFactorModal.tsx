"use client";

import React, { useState } from "react";
import { X, QrCode, Smartphone, KeyRound, Download, CheckCircle2, ShieldAlert, Copy } from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

interface TwoFactorModalProps {
  onClose: () => void;
}

const mockRecoveryCodes = [
  "A1B2-C3D4", "E5F6-G7H8", "I9J0-K1L2", "M3N4-O5P6", "Q7R8-S9T0",
  "U1V2-W3X4", "Y5Z6-A7B8", "C9D0-E1F2", "G3H4-I5J6", "K7L8-M9N0"
];

export function TwoFactorModal({ onClose }: TwoFactorModalProps) {
  const [step, setStep] = useState(1);
  const [method, setMethod] = useState<"totp" | "sms" | "webauthn">("totp");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasSavedCodes, setHasSavedCodes] = useState(false);

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) return;
    
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setStep(3); // Go to Recovery Codes
      toast.success("Código verificado correctamente.");
    }, 1200);
  };

  const handleFinish = () => {
    if (!hasSavedCodes) {
      toast.error("Debes confirmar que guardaste los códigos de recuperación.");
      return;
    }
    toast.success("Autenticación en Dos Pasos (2FA) activada.");
    onClose();
  };

  const copyCodes = () => {
    navigator.clipboard.writeText(mockRecoveryCodes.join("\n"));
    toast.success("Códigos copiados al portapapeles");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-lg bg-white dark:bg-zinc-900 rounded-3xl shadow-2xl overflow-hidden border border-[var(--border-subtle)]"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)]">
          <h2 className="text-[14px] font-black uppercase tracking-widest text-[var(--text-primary)]">
            Configuración 2FA
          </h2>
          <button 
            onClick={onClose}
            className="p-2 rounded-full hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[var(--text-secondary)] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
                <h3 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">Elige un método</h3>
                <p className="text-[13px] text-[var(--text-secondary)] mb-6">Añade una capa extra de seguridad a tu cuenta ObraPro.</p>
                
                <div className="space-y-3 mb-8">
                  <label className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${method === "totp" ? "border-indigo-500 bg-indigo-500/5" : "border-[var(--border-subtle)] hover:bg-zinc-50 dark:hover:bg-zinc-800/50"}`}>
                    <input type="radio" checked={method === "totp"} onChange={() => setMethod("totp")} className="sr-only" />
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                      <QrCode size={20} />
                    </div>
                    <div>
                      <div className="text-[14px] font-bold text-[var(--text-primary)]">App Autenticadora</div>
                      <div className="text-[11px] text-[var(--text-muted)]">Google Authenticator, Authy, etc.</div>
                    </div>
                    {method === "totp" && <CheckCircle2 size={18} className="text-indigo-500 ml-auto" />}
                  </label>

                  <label className={`flex items-center gap-4 p-4 rounded-2xl border cursor-pointer transition-all ${method === "sms" ? "border-indigo-500 bg-indigo-500/5" : "border-[var(--border-subtle)] hover:bg-zinc-50 dark:hover:bg-zinc-800/50"}`}>
                    <input type="radio" checked={method === "sms"} onChange={() => setMethod("sms")} className="sr-only" />
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
                      <Smartphone size={20} />
                    </div>
                    <div>
                      <div className="text-[14px] font-bold text-[var(--text-primary)]">Mensaje SMS</div>
                      <div className="text-[11px] text-[var(--text-muted)]">Recibe un código en tu teléfono.</div>
                    </div>
                    {method === "sms" && <CheckCircle2 size={18} className="text-indigo-500 ml-auto" />}
                  </label>
                </div>
                
                <div className="flex justify-end gap-3">
                  <button onClick={onClose} className="px-6 py-3 rounded-xl font-bold text-[13px] text-[var(--text-secondary)] hover:bg-zinc-100 dark:hover:bg-zinc-800">Cancelar</button>
                  <button onClick={() => setStep(2)} className="px-6 py-3 rounded-xl font-bold text-[13px] text-white bg-indigo-500 hover:bg-indigo-600 shadow-[0_4px_14px_rgba(99,102,241,0.3)]">Continuar</button>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}>
                <h3 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">Escanea el código QR</h3>
                <p className="text-[13px] text-[var(--text-secondary)] mb-6">Abre tu app autenticadora y escanea este código para vincular tu cuenta.</p>
                
                <div className="flex flex-col items-center justify-center mb-8">
                  <div className="w-48 h-48 bg-white p-2 rounded-2xl shadow-sm border border-gray-200 flex items-center justify-center mb-4">
                    {/* Fake QR for UI Demo */}
                    <img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=otpauth://totp/ObraPro:usuario@empresa.com?secret=JBSWY3DPEHPK3PXP&issuer=ObraPro" alt="QR Code" className="w-full h-full" />
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] font-mono bg-zinc-100 dark:bg-zinc-800 px-3 py-1.5 rounded-lg">
                    JBSWY3DPEHPK3PXP
                  </div>
                </div>

                <form onSubmit={handleVerify}>
                  <label className="block text-[11px] font-black text-[var(--text-muted)] uppercase tracking-wider mb-2 text-center">
                    Ingresa el código de 6 dígitos
                  </label>
                  <input 
                    type="text" 
                    maxLength={6}
                    value={otp}
                    onChange={e => setOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full max-w-[200px] mx-auto block bg-transparent border border-[var(--border-default)] focus:border-indigo-500 rounded-xl px-4 py-3 text-[24px] tracking-widest font-mono font-bold text-center text-[var(--text-primary)] outline-none transition-colors mb-8"
                    placeholder="000000"
                  />
                  
                  <div className="flex justify-end gap-3">
                    <button type="button" onClick={() => setStep(1)} className="px-6 py-3 rounded-xl font-bold text-[13px] text-[var(--text-secondary)] hover:bg-zinc-100 dark:hover:bg-zinc-800">Atrás</button>
                    <button type="submit" disabled={isLoading || otp.length < 6} className="px-6 py-3 rounded-xl font-bold text-[13px] text-white bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50">
                      {isLoading ? "Verificando..." : "Verificar y Continuar"}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
                <h3 className="text-[18px] font-bold text-[var(--text-primary)] mb-2">Códigos de Recuperación</h3>
                <p className="text-[13px] text-[var(--text-secondary)] mb-4">
                  Guarda estos códigos en un lugar seguro. Son la <strong>única forma</strong> de acceder a tu cuenta si pierdes tu dispositivo 2FA.
                </p>
                
                <div className="bg-zinc-50 dark:bg-zinc-800/50 border border-[var(--border-subtle)] rounded-2xl p-6 mb-6">
                  <div className="grid grid-cols-2 gap-4">
                    {mockRecoveryCodes.map((code, idx) => (
                      <div key={idx} className="text-[13px] font-mono font-bold text-[var(--text-primary)] tracking-widest text-center">
                        {code}
                      </div>
                    ))}
                  </div>
                  <div className="mt-6 flex justify-center gap-4">
                    <button onClick={copyCodes} className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-500 hover:text-indigo-600 px-3 py-1.5 rounded-full bg-indigo-500/10 transition-colors">
                      <Copy size={14} /> Copiar
                    </button>
                    <button className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-500 hover:text-indigo-600 px-3 py-1.5 rounded-full bg-indigo-500/10 transition-colors">
                      <Download size={14} /> Descargar .txt
                    </button>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl mb-6">
                  <ShieldAlert size={16} className="text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                    No podrás volver a ver estos códigos. Asegúrate de haberlos guardado antes de continuar.
                  </p>
                </div>

                <label className="flex items-center gap-3 cursor-pointer mb-8 select-none">
                  <input type="checkbox" checked={hasSavedCodes} onChange={e => setHasSavedCodes(e.target.checked)} className="w-4 h-4 rounded text-indigo-500 focus:ring-indigo-500 focus:ring-offset-zinc-900 border-zinc-700 bg-zinc-800" />
                  <span className="text-[13px] font-bold text-[var(--text-primary)]">
                    He guardado los códigos de recuperación de forma segura.
                  </span>
                </label>
                
                <div className="flex justify-end gap-3">
                  <button onClick={handleFinish} disabled={!hasSavedCodes} className="px-6 py-3 rounded-xl font-bold text-[13px] text-white bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50">
                    Finalizar Configuración
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
