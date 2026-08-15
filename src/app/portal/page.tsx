"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Download, CheckCircle2, AlertCircle, Calendar } from "lucide-react";
import { motion } from "framer-motion";
import { HRRepository } from "@/lib/repositories/HRRepository";
import type { LiquidacionSueldo } from "@/lib/domain/hr/remuneracionesTypes";

const hrRepo = new HRRepository();

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

export default function PortalDashboard() {
  const router = useRouter();
  const [rut, setRut] = useState<string | null>(null);
  const [liquidaciones, setLiquidaciones] = useState<LiquidacionSueldo[]>([]);
  const [loading, setLoading] = useState(true);
  const [signingId, setSigningId] = useState<string | null>(null);

  useEffect(() => {
    const storedRut = localStorage.getItem("portal_rut");
    if (!storedRut) {
      router.replace("/portal/login");
      return;
    }
    setRut(storedRut);

    // Fetch from demo org (MVP purposes)
    hrRepo.listLiquidaciones("demo").then((allDocs) => {
      // Filter by this worker's RUT
      const myDocs = allDocs.filter(d => d.trabajadorRut === storedRut);
      setLiquidaciones(myDocs.sort((a, b) => b.periodo.localeCompare(a.periodo)));
      setLoading(false);
    }).catch(e => {
      console.error(e);
      setLoading(false);
    });
  }, [router]);

  const handleSign = async (liq: LiquidacionSueldo) => {
    setSigningId(liq.id);
    try {
      // Simular guardado de firma (en un ERP real se llamaría a la API)
      const mockIp = "192.168.1.104";
      const now = new Date().toISOString();
      
      // We need a proper user object for the signature, since the repo requires it, 
      // but we will bypass and update directly or simulate.
      // For MVP demo, we will just update local state to show it works
      setTimeout(() => {
        setLiquidaciones(prev => prev.map(item => 
          item.id === liq.id 
            ? { ...item, estado: "pagada", firmadaEn: now, firmaIp: mockIp } 
            : item
        ));
        setSigningId(null);
      }, 1500);

    } catch (e) {
      console.error(e);
      setSigningId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-[var(--primary)]/30 border-t-[var(--primary)] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 p-6 md:p-8 max-w-5xl mx-auto w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      <div className="mb-8">
        <h2 className="text-2xl font-black font-sora text-[var(--text-primary)] tracking-tight">Mis Documentos</h2>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Revisa y firma tus liquidaciones mensuales.</p>
      </div>

      <div className="space-y-4">
        {liquidaciones.length === 0 ? (
          <div className="bg-[var(--bg-surface)] p-12 text-center border border-dashed border-[var(--border-default)] rounded-2xl">
            <FileText size={32} className="text-[var(--text-muted)] mx-auto mb-3" />
            <p className="text-[var(--text-muted)] text-[14px] font-medium m-0">
              No tienes liquidaciones emitidas aún.
            </p>
          </div>
        ) : (
          liquidaciones.map((liq, i) => (
            <motion.div 
              key={liq.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-start gap-4 sm:gap-6">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${liq.estado === "borrador" || liq.estado === "emitida" ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
                  <FileText size={24} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[var(--text-primary)]">Liquidación {liq.periodo}</h3>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] font-medium">
                      <Calendar size={14} /> {liq.periodo}
                    </div>
                    <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] font-medium">
                      <DollarSign size={14} /> Líquido: {fmt(liq.alcanceLiquido)}
                    </div>
                  </div>
                  {liq.firmadaEn && (
                    <p className="text-[11px] text-emerald-600 font-bold mt-2 flex items-center gap-1">
                      <CheckCircle2 size={12} /> Firmada el {new Date(liq.firmadaEn).toLocaleDateString()} (IP: {liq.firmaIp})
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto">
                <button className="flex-1 sm:flex-none flex justify-center items-center gap-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] px-4 py-2.5 rounded-xl text-[13px] font-bold transition-colors">
                  <Download size={16} /> Descargar
                </button>
                
                {(liq.estado === "borrador" || liq.estado === "emitida") ? (
                  <button 
                    onClick={() => handleSign(liq)}
                    disabled={signingId === liq.id}
                    className="flex-1 sm:flex-none flex justify-center items-center gap-2 bg-[var(--primary)] hover:bg-blue-600 text-white px-5 py-2.5 rounded-xl text-[13px] font-bold shadow-[0_4px_12px_rgba(37,99,235,0.3)] transition-colors disabled:opacity-50"
                  >
                    {signingId === liq.id ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <><AlertCircle size={16} /> Firmar Conforme</>
                    )}
                  </button>
                ) : (
                  <div className="flex-1 sm:flex-none flex justify-center items-center gap-2 bg-emerald-50 text-emerald-600 px-5 py-2.5 rounded-xl text-[13px] font-bold border border-emerald-200">
                    <CheckCircle2 size={16} /> Firmada
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>

    </div>
  );
}

// Pequeño componente inline para que no chille eslint
function DollarSign({ size }: { size: number }) {
  return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>;
}
