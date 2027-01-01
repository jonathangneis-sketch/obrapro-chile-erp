"use client";
import {
  formatFechaConOpciones,
  formatCLP as formatCLPCanonical,
} from "@/lib/formato";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  Copy,
  AlertTriangle,
  CheckCircle,
  Plus,
  FileText,
  Banknote,
  Shield,
} from "lucide-react";
import {
  useLicitacionesStore,
  calcularGarantiaParticipacion,
  calcularGarantiaFielCumplimiento,
  type GarantiaLicitacion,
} from "@/lib/stores/useLicitacionesStore";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";

interface GarantiasPanelProps {
  oportunidadId: string;
  monto: number;
  etapa: string;
}

const fmtM = (n: number) => formatCLPCanonical(n);

const ESTADOS_LABEL: Record<
  GarantiaLicitacion["estado"],
  { label: string; color: string }
> = {
  pendiente: {
    label: "Pendiente",
    color: "text-[var(--text-muted)] bg-[var(--bg-base)]",
  },
  emitida: {
    label: "Emitida",
    color:
      "text-[var(--status-warning)] bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)]",
  },
  presentada: {
    label: "Presentada",
    color:
      "text-[var(--status-info)] bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)]",
  },
  liberada: {
    label: "Liberada",
    color:
      "text-[var(--status-success)] bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)]",
  },
  ejecutada: {
    label: "Ejecutada",
    color:
      "text-[var(--status-error)] bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)]",
  },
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
    <div className="bg-[var(--text-primary)] rounded-2xl p-6 space-y-4 relative overflow-hidden border border-[var(--border-strong)]">
      <div className="absolute top-0 right-0 w-32 h-32 bg-[color-mix(in_srgb,var(--status-warning)_5%,transparent)] rounded-full blur-3xl" />

      <div className="flex items-start justify-between relative z-10">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Shield size={14} className="text-[var(--status-warning)]" />
            <span className="text-caption font-black text-[var(--status-warning)] uppercase tracking-widest">
              {garantia.tipo === "participacion"
                ? `Boleta de Seriedad (${garantia.porcentaje}%)`
                : `Fiel Cumplimiento (${garantia.porcentaje}%)`}
            </span>
          </div>
          <p className="text-titulo font-black text-[var(--bg-surface)] font-mono">
            {fmtM(garantia.monto)}
          </p>
        </div>
        <span
          className={`text-caption font-black px-2 py-1 rounded-full ${est.color}`}
        >
          {est.label}
        </span>
      </div>

      {/* Glosa */}
      <div className="bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] rounded-xl p-4 relative group">
        <p className="text-caption font-bold text-[var(--text-muted)] uppercase mb-2">
          Glosa Exacta (Copiable)
        </p>
        <p className="text-caption text-[var(--text-muted)] leading-relaxed pr-8">
          {garantia.glosa}
        </p>
        <button
          onClick={onCopiar}
          className="absolute right-3 top-3 p-2 bg-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--bg-surface)_20%,transparent)] rounded-lg transition-colors"
        >
          {copiado ? (
            <CheckCircle size={14} className="text-[var(--status-success)]" />
          ) : (
            <Copy size={14} className="text-[var(--text-muted)]" />
          )}
        </button>
        <p className="text-caption text-[var(--status-error)] mt-2 flex items-center gap-2">
          <AlertTriangle size={10} />
          Copia la glosa exactamente como la piden las bases: un error puede dejar la oferta fuera
        </p>
      </div>

      {/* Metadatos */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-4">
        {[
          {
            label: "Instrumento",
            value: garantia.instrumento || "Por definir",
          },
          { label: "Banco/Aseg.", value: garantia.banco || "—" },
          {
            label: "Vencimiento",
            value: garantia.vencimiento
              ? formatFechaConOpciones(new Date(garantia.vencimiento))
              : "—",
          },
        ].map((f) => (
          <div key={f.label} className="min-w-0">
            <p className="text-caption text-[var(--text-secondary)] uppercase font-bold mb-2">
              {f.label}
            </p>
            <p className="break-words text-caption font-bold text-[var(--text-muted)]">
              {f.value}
            </p>
          </div>
        ))}
      </div>

      {/* Cambiar estado */}
      <div className="flex gap-2 flex-wrap">
        {(
          [
            "pendiente",
            "emitida",
            "presentada",
            "liberada",
          ] as GarantiaLicitacion["estado"][]
        )
          .filter((s) => s !== garantia.estado)
          .map((s) => (
            <button
              key={s}
              onClick={() => updateGarantia(opId, { ...garantia, estado: s })}
              className="text-caption font-bold px-2 py-2 rounded-lg bg-[color-mix(in_srgb,var(--bg-surface)_5%,transparent)] hover:bg-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] text-[var(--text-muted)] hover:text-[var(--bg-surface)] border border-[color-mix(in_srgb,var(--bg-surface)_10%,transparent)] transition-colors capitalize"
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

  const montoParticipacion = calcularGarantiaParticipacion(
    monto,
    pctParticipacion,
  );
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
        <div className="bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] rounded-xl p-4 flex items-center gap-4">
          <Banknote
            size={20}
            className="text-[var(--status-warning)] shrink-0"
          />
          <div className="min-w-0">
            <p className="text-caption font-black text-[var(--status-warning)] uppercase">
              Capital Inmovilizado Activo
            </p>
            <p className="text-titulo font-black text-[var(--status-warning)] font-mono">
              {fmtM(totalInmovilizado)}
            </p>
          </div>
        </div>
      )}

      {/* Calculadora */}
      <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-6 space-y-4">
        <h4 className="text-caption font-black text-[var(--text-muted)] uppercase tracking-widest flex items-center gap-2">
          <ShieldCheck size={14} className="text-[var(--status-warning)]" />{" "}
          Calculadora de Garantías
        </h4>

        <div>
          <label htmlFor="garantias-panel-boleta-de-seriedad" className="text-caption font-bold text-[var(--text-secondary)] uppercase mb-2 flex justify-between">
            <span>% Boleta de Seriedad</span>
            <span className="text-[var(--status-warning)] font-black">
              {pctParticipacion}%
            </span>
          </label>
          <input id="garantias-panel-boleta-de-seriedad"
            type="range"
            min={1}
            max={10}
            step={1}
            value={pctParticipacion}
            onChange={(e) => setPctParticipacion(Number(e.target.value))}
            className="w-full accent-[var(--status-warning)] cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-4">
          <B2BPanel relleno="normal" className="min-w-0">
            <p className="text-caption font-black text-[var(--text-muted)] uppercase mb-2">
              Participación ({pctParticipacion}%)
            </p>
            <p className="break-words text-titulo font-black text-[var(--text-primary)] font-mono">
              {fmtM(montoParticipacion)}
            </p>
            <button
              onClick={() => crearGarantia("participacion")}
              className="mt-4 w-full flex items-center justify-center gap-2 text-caption font-bold bg-[var(--status-warning)] hover:brightness-110 text-[var(--bg-surface)] px-4 py-2 rounded-lg transition-colors"
            >
              <Plus size={12} /> Crear Garantía
            </button>
          </B2BPanel>
          <B2BPanel relleno="normal" className="min-w-0">
            <p className="text-caption font-black text-[var(--text-muted)] uppercase mb-2">
              Fiel Cumplimiento (10%)
            </p>
            <p className="break-words text-titulo font-black text-[var(--text-primary)] font-mono">
              {fmtM(montoFiel)}
            </p>
            <B2BButton
              onClick={() => crearGarantia("fiel_cumplimiento")}
              disabled={!["Adjudicadas"].includes(etapa)}
              className="mt-4 w-full flex"
            >
              <Plus size={12} /> Crear (Post-Adj.)
            </B2BButton>
          </B2BPanel>
        </div>

        {/* Nota normativa */}
        <div className="flex items-start gap-2 text-caption text-[var(--text-muted)] bg-[var(--bg-base)] p-4 rounded-lg">
          <FileText
            size={12}
            className="shrink-0 mt-2 text-[var(--text-muted)]"
          />
          <p>
            Montos, vigencias e instrumentos válidos los fijan las bases y el
            reglamento vigente (DS 661/2024): confirma cada uno en las bases
            antes de emitir la garantía.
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
        <div className="border-2 border-dashed border-[var(--border-subtle)] rounded-xl p-8 text-center">
          <Shield size={32} className="text-[var(--text-muted)] mx-auto mb-4" />
          <p className="text-cuerpo font-bold text-[var(--text-muted)]">
            Sin garantías registradas
          </p>
          <p className="text-caption text-[var(--text-muted)] mt-2">
            Usa la calculadora para crear la boleta de seriedad
          </p>
        </div>
      )}
    </div>
  );
}
