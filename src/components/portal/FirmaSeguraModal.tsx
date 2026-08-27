import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Delete, ShieldCheck, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";

interface FirmaSeguraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (pin: string) => Promise<void>;
  title?: string;
  subtitle?: string;
  actionText?: string;
}

export function FirmaSeguraModal({
  isOpen,
  onClose,
  onSuccess,
  title = "Firma Electrónica",
  subtitle = "Ingresa tu PIN de seguridad de 4 dígitos para firmar este documento.",
  actionText = "FIRMANDO...",
}: FirmaSeguraModalProps) {
  const [pin, setPin] = useState<string>("");
  const [cargando, setCargando] = useState(false);
  const [errorAnim, setErrorAnim] = useState(false);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setPin("");
      setCargando(false);
      setErrorAnim(false);
    }
  }, [isOpen]);

  const handleKeyPress = (num: string) => {
    if (pin.length < 4 && !cargando) {
      setPin((prev) => prev + num);
      setErrorAnim(false);
    }
  };

  const handleDelete = () => {
    if (pin.length > 0 && !cargando) {
      setPin((prev) => prev.slice(0, -1));
      setErrorAnim(false);
    }
  };

  // Auto-submit when 4 digits are entered
  useEffect(() => {
    if (pin.length === 4 && !cargando) {
      submitPin();
    }
  }, [pin]);

  const submitPin = async () => {
    try {
      setCargando(true);
      await onSuccess(pin);
      // Let the parent component handle closing to show success if needed
    } catch (e: any) {
      setPin(""); // Reset pin on error
      setErrorAnim(true); // Trigger shake animation
      // Error is usually handled by parent or toast here
    } finally {
      setCargando(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            onClick={!cargando ? onClose : undefined}
          />

          {/* Modal Container */}
          <div className="fixed inset-0 z-[101] flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
            <motion.div
              initial={{ y: "100%", opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: "100%", opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="w-full sm:max-w-md bg-[#18181b] sm:rounded-[32px] rounded-t-[32px] overflow-hidden shadow-2xl flex flex-col pointer-events-auto border-t sm:border border-zinc-800"
            >
              {/* Header */}
              <div className="flex justify-between items-start p-6 pb-2">
                <div className="w-12 h-12 rounded-full bg-orange-500/20 text-orange-500 flex items-center justify-center shrink-0 mb-4">
                  <Lock size={24} />
                </div>
                {!cargando && (
                  <button
                    onClick={onClose}
                    className="w-10 h-10 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 flex items-center justify-center transition-colors"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>

              <div className="px-6 pb-6 text-center">
                <h3 className="text-[22px] font-bold text-white font-sora mb-2">{title}</h3>
                <p className="text-[14px] text-zinc-400 font-medium leading-relaxed max-w-[280px] mx-auto">
                  {subtitle}
                </p>
              </div>

              {/* PIN Display */}
              <div className="px-6 py-4 flex justify-center gap-4">
                <motion.div
                  animate={errorAnim ? { x: [-10, 10, -10, 10, 0] } : {}}
                  transition={{ duration: 0.4 }}
                  className="flex gap-4"
                >
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`w-14 h-16 rounded-[16px] border-2 flex items-center justify-center transition-all duration-200 ${
                        pin.length > i
                          ? "bg-orange-500/10 border-orange-500 shadow-[0_0_15px_rgba(249,115,22,0.3)]"
                          : errorAnim
                          ? "border-rose-500 bg-rose-500/10"
                          : "bg-zinc-900 border-zinc-800"
                      }`}
                    >
                      {pin.length > i && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="w-4 h-4 bg-orange-500 rounded-full"
                        />
                      )}
                    </div>
                  ))}
                </motion.div>
              </div>

              {/* Loading State Overlay over Numpad */}
              <div className="relative bg-zinc-950 p-6 sm:pb-8 pt-6">
                <AnimatePresence>
                  {cargando && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 z-10 bg-zinc-950/90 backdrop-blur-sm flex flex-col items-center justify-center"
                    >
                      <Loader2 size={40} className="text-orange-500 animate-spin mb-4" />
                      <p className="text-white font-bold tracking-widest text-[13px]">{actionText}</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Numpad */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-[280px] mx-auto">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
                    <button
                      key={num}
                      onClick={() => handleKeyPress(num.toString())}
                      className="h-16 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-[24px] font-medium font-mono transition-all active:scale-95 active:bg-zinc-700 flex items-center justify-center shadow-sm"
                    >
                      {num}
                    </button>
                  ))}
                  <div className="h-16" /> {/* Empty spot */}
                  <button
                    onClick={() => handleKeyPress("0")}
                    className="h-16 rounded-full bg-zinc-900 hover:bg-zinc-800 text-white text-[24px] font-medium font-mono transition-all active:scale-95 active:bg-zinc-700 flex items-center justify-center shadow-sm"
                  >
                    0
                  </button>
                  <button
                    onClick={handleDelete}
                    disabled={pin.length === 0}
                    className="h-16 rounded-full bg-transparent text-zinc-500 hover:text-white transition-colors active:scale-95 flex items-center justify-center disabled:opacity-30 disabled:active:scale-100"
                  >
                    <Delete size={28} />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
