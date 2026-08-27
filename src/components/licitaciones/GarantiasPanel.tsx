"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck, Copy, AlertTriangle, CheckCircle,
  Clock, Plus, FileText, Banknote, Shield, ArrowRight,
} from "lucide-react";
import {
  useLicitacionesStore,
  calcularGarantiaParticipacion,
  calcularGarantiaFielCumplimiento,
  type GarantiaLicitacion,
} from "@/lib/stores/useLicitacionesStore";

interface GarantiasPanelProps {
  oportunidadId: string;
  monto: number;
  etapa: string;
}

const fmtM = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

const ESTADOS_LABEL: Record<GarantiaLicitacion["estado"], { label: string; color: string }> = {
  pendiente: { label: "Pendiente", color: "text-zinc-500 bg-zinc-100 dark:bg-zinc-800" },
  emitida: { label: "Emitida", color: "text-amber-600 bg-amber-50 dark:bg-amber-950/30" },
  presentada: { label: "Presentada", color: "text-blue-600 bg-blue-50 dark:bg-blue-950/30" },
  liberada: { label: "Liberada", color: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30" },
  ejecutada: { label: "Ejecutada", color: "text-rose-600 bg-rose-50 dark:bg-rose-950/30" },
};

function GarantiaCard({
  garantia,
  opId,
  copiado,
  onCopiar,
}: {
  garantia: GarantiaLicitacion;
  opId: string;
  copiado: boolean;
  onCopiar: () => void;
}) {
  const { updateGarantia } = useLicitacionesStore();
  const est = ESTADOS_LABEL[garantia.estado];

  return (
    <div className="bg-zinc-900 dark:bg-zinc-950 rounded-2xl p-5 space-y-4 relative overflow-hidden border border-zinc-800">
      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl" />
      
      <div className="flex items-start justify-between relative z-10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Shield size={14} className="text-amber-400" />
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
              {garantia.tipo === "participacion"
                ? `Boleta de Seriedad (${garantia.porcentaje}%)`
                : `Fiel Cumplimiento (${garantia.porcentaje}%)`}
            </span>
          </div>
          <p className="text-2xl font-black text-white font-mono">
            {fmtM(garantia.monto)}
          </p>
        </div>
        <span className={`text-[10px] font-black px-2.5 py-1 rounded-full ${est.color}`}>
          {est.label}
        </span>
      </div>

      {/* Glosa */}
      <div className="bg-white/5 border border-white/10 rounded-xl p-3 relative group">
        <p className="text-[10px] font-bold text-zinc-500 uppercase mb-1.5">
          Glosa Exacta (Copiable)
        </p>
        <p className="text-xs text-zinc-300 leading-relaxed pr-8">{garantia.glosa}</p>
        <button
          onClick={onCopiar}
          className="absolute right-3 top-3 p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
        >
          {copiado ? (
            <CheckCircle size={14} className="text-emerald-400" />
          ) : (
            <Copy size={14} className="text-zinc-400" />
          )}
        </button>
        <p className="text-[10px] text-rose-400 mt-2 flex items-center gap-1">
          <AlertTriangle size={10} />
          Cualquier error en la glosa descalifica la oferta (art. 22 DS 250)
        </p>
      </div>

      {/* Metadatos */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Instrumento", value: garantia.instrumento || "Por definir" },
          { label: "Banco/Aseg.", value: garantia.banco || "—" },
          {
            label: "Vencimiento",
            value: garantia.vencimiento
              ? new Date(garantia.vencimiento).toLocaleDateString("es-CL")
              : "—",
          },
        ].map((f) => (
          <div key={f.label}>
            <p className="text-[9px] text-zinc-600 uppercase font-bold mb-0.5">{f.label}</p>
            <p className="text-xs font-bold text-zinc-300">{f.value}</p>
          </div>
        ))}
      </div>

      {/* Cambiar estado */}
      <div className="flex gap-2 flex-wrap">
        {(["pendiente", "emitida", "presentada", "liberada"] as GarantiaLicitacion["estado"][])
          .filter((s) => s !== garantia.estado)
          .map((s) => (
            <button
              key={s}
              onClick={() => updateGarantia(opId, { ...garantia, estado: s })}
              className="text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/10 transition-colors capitalize"
            >
              → {ESTADOS_LABEL[s].label}
            </button>
          ))}
      </div>
    </div>
  );
}

export default function GarantiasPanel({
  oportunidadId,
  monto,
  etapa,
}: GarantiasPanelProps) {
  const { oportunidades, updateGarantia } = useLicitacionesStore();
  const op = oportunidades.find((o) => o.id === oportunidadId);
  const garantias = op?.garantias || [];

  const [pctParticipacion, setPctParticipacion] = useState(5);
  const [copiado, setCopiado] = useState<string | null>(null);

  const montoParticipacion = calcularGarantiaParticipacion(monto, pctParticipacion);
  const montoFiel = calcularGarantiaFielCumplimiento(monto);
  const totalInmovilizado = garantias
    .filter((g) => ["emitida", "presentada"].includes(g.estado))
    .reduce((s, g) => s + g.monto, 0);

  const handleCopiar = (texto: string, id: string) => {
    navigator.clipboard.writeText(texto);
    setCopiado(id);
    setTimeout(() => setCopiado(null), 2000);
  };

  const crearGarantia = (tipo: "participacion" | "fiel_cumplimiento") => {
    const esParticipacion = tipo === "participacion";
    const g: GarantiaLicitacion = {
      tipo,
      porcentaje: esParticipacion ? pctParticipacion : 10,
      monto: esParticipacion ? montoParticipacion : montoFiel,
      glosa: esParticipacion
        ? `Para garantizar la seriedad de la oferta de la Licitación Pública N° ${oportunidadId}`
        : `Para garantizar el fiel y oportuno cumplimiento del contrato de la Licitación N° ${oportunidadId}`,
      estado: "pendiente",
    };
    updateGarantia(oportunidadId, g);
  };

  return (
    <div className="space-y-6">
      {/* Resumen de capital inmovilizado */}
      {totalInmovilizado > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl p-4 flex items-center gap-4">
          <Banknote size={20} className="text-amber-500 shrink-0" />
          <div>
            <p className="text-xs font-black text-amber-700 dark:text-amber-400 uppercase">
              Capital Inmovilizado Activo
            </p>
            <p className="text-xl font-black text-amber-900 dark:text-amber-200 font-mono">
              {fmtM(totalInmovilizado)}
            </p>
          </div>
        </div>
      )}

      {/* Calculadora */}
      <div className="bg-zinc-50 dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
        <h4 className="text-xs font-black text-zinc-500 uppercase tracking-widest flex items-center gap-2">
          <ShieldCheck size={14} className="text-amber-500" /> Calculadora de Garantías
        </h4>

        <div>
          <label className="text-xs font-bold text-zinc-600 dark:text-zinc-400 uppercase mb-2 flex justify-between">
            <span>% Boleta de Seriedad</span>
            <span className="text-amber-600 font-black">{pctParticipacion}%</span>
          </label>
          <input
            type="range" min={1} max={10} step={1}
            value={pctParticipacion}
            onChange={(e) => setPctParticipacion(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4">
            <p className="text-[10px] font-black text-zinc-400 uppercase mb-1">
              Participación ({pctParticipacion}%)
            </p>
            <p className="text-xl font-black text-zinc-900 dark:text-white font-mono">
              {fmtM(montoParticipacion)}
            </p>
            <button
              onClick={() => crearGarantia("participacion")}
              className="mt-3 w-full flex items-center justify-center gap-1.5 text-[11px] font-bold bg-amber-500 hover:bg-amber-600 text-white px-3 py-2 rounded-lg transition-colors"
            >
              <Plus size={12} /> Crear Garantía
            </button>
          </div>
          <div className="bg-white dark:bg-[#0A0A0A] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4">
            <p className="text-[10px] font-black text-zinc-400 uppercase mb-1">
              Fiel Cumplimiento (10%)
            </p>
            <p className="text-xl font-black text-zinc-900 dark:text-white font-mono">
              {fmtM(montoFiel)}
            </p>
            <button
              onClick={() => crearGarantia("fiel_cumplimiento")}
              disabled={!["Adjudicadas"].includes(etapa)}
              className="mt-3 w-full flex items-center justify-center gap-1.5 text-[11px] font-bold bg-zinc-900 hover:bg-black dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black px-3 py-2 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus size={12} /> Crear (Post-Adj.)
            </button>
          </div>
        </div>

        {/* Nota normativa */}
        <div className="flex items-start gap-2 text-[10px] text-zinc-400 bg-zinc-100 dark:bg-zinc-800/50 p-3 rounded-lg">
          <FileText size={12} className="shrink-0 mt-0.5 text-zinc-500" />
          <p>
            DS 250 art. 68: Garantía de participación hasta cierre + 60 días.
            Fiel cumplimiento: mínimo hasta recepción definitiva de la obra.
            Instrumentos válidos: Boleta bancaria, Póliza de seguro, Depósito a plazo endosado.
          </p>
        </div>
      </div>

      {/* Cards de garantías creadas */}
      <AnimatePresence>
        {garantias.map((g, i) => (
          <motion.div
            key={`${g.tipo}-${i}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <GarantiaCard
              garantia={g}
              opId={oportunidadId}
              copiado={copiado === `${g.tipo}-${i}`}
              onCopiar={() => handleCopiar(g.glosa, `${g.tipo}-${i}`)}
            />
          </motion.div>
        ))}
      </AnimatePresence>

      {garantias.length === 0 && (
        <div className="border-2 border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl p-8 text-center">
          <Shield size={32} className="text-zinc-300 dark:text-zinc-700 mx-auto mb-3" />
          <p className="text-sm font-bold text-zinc-500">Sin garantías registradas</p>
          <p className="text-xs text-zinc-400 mt-1">
            Usa la calculadora para crear la boleta de seriedad
          </p>
        </div>
      )}
    </div>
  );
}
