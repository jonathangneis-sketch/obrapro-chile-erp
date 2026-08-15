"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MapPin, Clock, CheckCircle2, AlertTriangle, Fingerprint } from "lucide-react";

// Mock Geocerca (Ejemplo: Plaza de Armas, Santiago)
const GEOCERCA = { lat: -33.4372, lng: -70.6506, radioMetros: 200 };

export default function AsistenciaPortal() {
  const router = useRouter();
  const [rut, setRut] = useState<string | null>(null);
  const [location, setLocation] = useState<{lat: number, lng: number} | null>(null);
  const [status, setStatus] = useState<"idle" | "locating" | "validating" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [marcas, setMarcas] = useState<{tipo: string, time: string}[]>([]);

  useEffect(() => {
    const storedRut = localStorage.getItem("portal_rut");
    if (!storedRut) {
      router.replace("/portal/login");
      return;
    }
    setRut(storedRut);
  }, [router]);

  // Haversine formula to calculate distance
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // metres
    const p1 = lat1 * Math.PI/180;
    const p2 = lat2 * Math.PI/180;
    const dp = (lat2-lat1) * Math.PI/180;
    const dl = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(dp/2) * Math.sin(dp/2) +
              Math.cos(p1) * Math.cos(p2) *
              Math.sin(dl/2) * Math.sin(dl/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  const handleMarcar = (tipo: "ENTRADA" | "SALIDA") => {
    setStatus("locating");
    if (!navigator.geolocation) {
      setErrorMsg("Geolocalización no soportada por el navegador.");
      setStatus("error");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setLocation(current);
        setStatus("validating");

        // Validar contra geocerca
        const dist = getDistance(current.lat, current.lng, GEOCERCA.lat, GEOCERCA.lng);
        
        setTimeout(() => {
          if (dist <= GEOCERCA.radioMetros) {
            setMarcas(prev => [...prev, { tipo, time: new Date().toLocaleTimeString("es-CL") }]);
            setStatus("success");
            setTimeout(() => setStatus("idle"), 3000);
          } else {
            setErrorMsg(`Estás a ${Math.round(dist)} metros de la obra. Debes estar a menos de ${GEOCERCA.radioMetros}m para marcar.`);
            setStatus("error");
          }
        }, 1500); // Emular latencia de red
      },
      (err) => {
        setErrorMsg("Permiso de ubicación denegado o error de GPS.");
        setStatus("error");
      }
    );
  };

  return (
    <div className="flex-1 p-6 md:p-8 max-w-md mx-auto w-full space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center mb-8">
        <h2 className="text-2xl font-black font-sora text-[var(--text-primary)] tracking-tight">Mi Asistencia</h2>
        <p className="text-[14px] text-[var(--text-secondary)] mt-1 font-medium">Marcaje con georreferenciación inteligente.</p>
      </div>

      <div className="bg-[var(--bg-surface)] p-6 rounded-3xl border border-[var(--border-subtle)] shadow-xl text-center relative overflow-hidden">
        {status === "idle" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            <div className="w-24 h-24 mx-auto bg-[var(--primary)]/10 text-[var(--primary)] rounded-full flex items-center justify-center border border-[var(--primary)]/20 shadow-inner">
              <Fingerprint size={40} />
            </div>
            <div className="flex gap-4">
              <button 
                onClick={() => handleMarcar("ENTRADA")}
                className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-emerald-500/30 transition-all flex items-center justify-center gap-2"
              >
                ENTRADA
              </button>
              <button 
                onClick={() => handleMarcar("SALIDA")}
                className="flex-1 bg-rose-500 hover:bg-rose-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-rose-500/30 transition-all flex items-center justify-center gap-2"
              >
                SALIDA
              </button>
            </div>
          </motion.div>
        )}

        {(status === "locating" || status === "validating") && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-8 space-y-4">
            <div className="w-16 h-16 mx-auto border-4 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
            <p className="text-sm font-bold text-blue-500 uppercase tracking-widest">
              {status === "locating" ? "Obteniendo GPS..." : "Validando Geocerca..."}
            </p>
          </motion.div>
        )}

        {status === "success" && (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-8 space-y-4">
            <div className="w-20 h-20 mx-auto bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-500/30">
              <CheckCircle2 size={40} />
            </div>
            <p className="text-lg font-black text-emerald-500 uppercase tracking-wide">Marca Registrada</p>
          </motion.div>
        )}

        {status === "error" && (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-6 space-y-4">
            <div className="w-16 h-16 mx-auto bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center">
              <AlertTriangle size={32} />
            </div>
            <p className="text-sm font-bold text-rose-500">{errorMsg}</p>
            <button 
              onClick={() => setStatus("idle")}
              className="mt-4 px-6 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl text-sm font-bold hover:bg-[var(--bg-base)] transition-colors"
            >
              Reintentar
            </button>
          </motion.div>
        )}
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-2">
          <Clock size={16} className="text-blue-500"/> Marcas de Hoy
        </h3>
        {marcas.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)] text-center py-4">No hay marcas registradas hoy.</p>
        ) : (
          marcas.map((m, i) => (
            <div key={i} className="flex justify-between items-center p-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl shadow-sm">
              <span className={`text-xs font-black uppercase tracking-wider ${m.tipo === 'ENTRADA' ? 'text-emerald-500' : 'text-rose-500'}`}>{m.tipo}</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">{m.time}</span>
            </div>
          ))
        )}
      </div>

    </div>
  );
}
