"use client";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Banknote,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  FileText,
  Plus,
  CreditCard,
} from "lucide-react";
import {
  useLicitacionesStore,
  calcularDiasPago,
  comisionRecuperacionPago,
  type PagoTracking,
} from "@/lib/stores/useLicitacionesStore";
import { formatCLP } from "@/lib/utils/formatoMoneda";
import { formatFechaCL } from "@/lib/utils/fechaChile";
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";

interface TrackerPagoProps {
  oportunidadId: string;
  montoContrato: number;
}

const fmtM = (n: number) => formatCLP(n);

function SemaforoPago({ dias }: { dias: number }) {
  if (dias < 0) return null;
  const pct = Math.min(100, (dias / 30) * 100);
  let color = "bg-[var(--status-success)]";
  let label = "En plazo";
  let textColor = "text-[var(--status-success)]";

  if (dias >= 30) {
    color = "bg-[var(--status-error)]";
    label = "Vencido — Reclamo disponible";
    textColor = "text-[var(--status-error)]";
  } else if (dias >= 22) {
    color = "bg-[var(--status-warning)]";
    label = "Próximo a vencer";
    textColor = "text-[var(--status-warning)]";
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap justify-between items-center gap-x-4 gap-y-2">
        <span className={`text-caption font-black ${textColor}`}>{label}</span>
        <span className="text-caption font-mono text-[var(--text-muted)]">
          Día {dias} / 30
        </span>
      </div>
      <div className="h-3 bg-[var(--bg-base)] rounded-full overflow-hidden">
        <motion.div
          className={`h-full ${color} rounded-full transition-colors`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8 }}
        />
      </div>
    </div>
  );
}

function PagoCard({
  pago,
  opId,
}: {
  pago: PagoTracking;
  opId: string;
}) {
  const { updatePago } = useLicitacionesStore();
  const [showReclamo, setShowReclamo] = useState(false);

  const diasInfo = pago.fechaRecepcionConforme
    ? calcularDiasPago(pago.fechaRecepcionConforme, pago.monto)
    : null;

  const interesesCalc = diasInfo ? diasInfo.intereses : 0;
  const comision = diasInfo ? comisionRecuperacionPago(pago.monto, diasInfo.dias) : 0;
  const totalReclamar = interesesCalc + comision;

  const textoReclamo = `Estimados señores:
Por medio del presente escrito, en virtud de lo dispuesto en la Ley N° 19.983, artículos 2 bis, 2 ter y 2 quáter (Ley N° 21.131, pago a treinta días), y en el artículo 133 del Reglamento de la Ley N° 19.886, vengo en formalizar reclamo por mora en el pago de la Factura N° ${pago.facturaNumero || "[N°]"}.

ANTECEDENTES:
- Contrato / OC origen licitación: ${opId}
- Monto adeudado: ${fmtM(pago.monto)}
- Fecha Recepción Conforme: ${pago.fechaRecepcionConforme || "[fecha]"}
- Fecha límite de pago (30 días corridos): ${pago.fechaLimitePago || "[fecha]"}
- Días de mora a la fecha: ${diasInfo ? Math.max(0, diasInfo.dias - 30) : 0} días

COBROS ADICIONALES (Ley 19.983, arts. 2 bis y 2 ter):
- Interés corriente por mora (estimado; se ajusta a la tasa que publica la CMF): ${fmtM(interesesCalc)}
- Comisión fija por recuperación de pagos (1 % del saldo): ${fmtM(comision)}
- TOTAL A COBRAR ADICIONAL: ${fmtM(totalReclamar)}

Se solicita al organismo regularizar el pago en un plazo de 5 días hábiles, caso contrario se procederá a interponer el reclamo formal ante ChileCompra (www.mercadopublico.cl).`;

  return (
    <B2BPanel className="overflow-hidden">
      {/* Header */}
      <div className="p-6 flex items-start justify-between">
        <div>
          <p className="text-caption font-black text-[var(--text-muted)] uppercase mb-2">
            Factura N° {pago.facturaNumero || "Sin número"}
          </p>
          <p className="text-titulo font-black text-[var(--text-primary)] font-mono">
            {fmtM(pago.monto)}
          </p>
        </div>
        <span
          className={`text-caption font-black px-2 py-2 rounded-full border ${
            pago.estado === "pagada"
              ? "bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] text-[var(--status-success)] border-[color-mix(in_srgb,var(--status-success)_30%,transparent)]"
              : pago.estado === "vencida"
              ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] text-[var(--status-error)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] "
              : pago.estado === "en_plazo"
              ? "bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] text-[var(--status-info)] border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] "
              : "bg-[var(--bg-base)] text-[var(--text-muted)] border-[var(--border-subtle)] "
          }`}
        >
          {pago.estado === "pagada"
            ? "✓ Pagada"
            : pago.estado === "vencida"
            ? "Vencida"
            : pago.estado === "en_plazo"
            ? "En plazo"
            : "Pendiente"}
        </span>
      </div>

      {/* Semáforo 30 días */}
      {diasInfo && pago.estado !== "pagada" && (
        <div className="px-6 pb-4">
          <SemaforoPago dias={diasInfo.dias} />
        </div>
      )}

      {/* Fechas */}
      <div className="px-6 pb-4 grid grid-cols-1 min-[420px]:grid-cols-3 gap-4 sm:gap-4">
        {[
          { label: "Emisión", value: pago.fechaEmision },
          { label: "Recepción Conforme", value: pago.fechaRecepcionConforme },
          { label: "Límite Pago (30d)", value: pago.fechaLimitePago },
        ].map((f) => (
          <div key={f.label} className="min-w-0">
            <p className="text-caption font-black text-[var(--text-muted)] uppercase mb-2">{f.label}</p>
            <p className="text-caption font-bold text-[var(--text-secondary)] font-mono">
              {formatFechaCL(f.value)}
            </p>
          </div>
        ))}
      </div>

      {/* Intereses y reclamo si vencida */}
      {diasInfo && diasInfo.dias > 30 && pago.estado !== "pagada" && (
        <div className="border-t border-[var(--border-subtle)] p-6 space-y-4">
          <div className="bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] rounded-xl p-4 space-y-4">
            <p className="text-caption font-black text-[var(--status-error)] uppercase flex items-center gap-2">
              <AlertTriangle size={14} /> Pago vencido — Ley 19.983 (pago a 30 días)
            </p>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-4 text-center">
              {[
                { label: "Mora", value: `${diasInfo.dias - 30} días`, color: "text-[var(--status-error)]" },
                { label: "Interés estimado", value: fmtM(interesesCalc), color: "text-[var(--status-error)]" },
                { label: "Comisión 1 %", value: fmtM(comision), color: "text-[var(--status-error)]" },
              ].map((f) => (
                <div key={f.label} className="min-w-0">
                  <p className="text-caption text-[var(--text-muted)] uppercase font-bold">{f.label}</p>
                  <p className={`break-words text-cuerpo font-black font-mono ${f.color}`}>{f.value}</p>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] flex flex-wrap justify-between items-center gap-2">
              <p className="text-caption font-black text-[var(--status-error)]">
                Total a Reclamar: {fmtM(totalReclamar)}
              </p>
              <button
                onClick={() => setShowReclamo(!showReclamo)}
                className="text-caption font-bold bg-[var(--status-error)] hover:brightness-110 text-[var(--bg-surface)] px-4 py-2 rounded-lg transition-colors"
              >
                {showReclamo ? "Ocultar" : "Ver Reclamo"}
              </button>
            </div>
          </div>

          {/* Texto de reclamo */}
          <AnimatePresence>
            {showReclamo && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-4">
                  <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
                    <p className="text-caption font-black text-[var(--text-muted)] uppercase">
                      Texto de Reclamo (Copiable)
                    </p>
                    <button
                      onClick={() => navigator.clipboard.writeText(textoReclamo)}
                      className="text-caption font-bold text-[var(--primary)] hover:text-[var(--primary)] flex items-center gap-2"
                    >
                      Copiar
                    </button>
                  </div>
                  <pre className="text-caption text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed font-mono max-h-48 overflow-y-auto">
                    {textoReclamo}
                  </pre>
                  <a
                    href="https://www.mercadopublico.cl"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 flex items-center gap-2 text-caption font-bold text-[var(--primary)] hover:text-[var(--primary)]"
                  >
                    <ExternalLink size={12} /> Ir al Gestor de Reclamos — Mercado Público
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Acciones */}
      {pago.estado !== "pagada" && (
        <div className="p-6 border-t border-[var(--border-subtle)] flex gap-2">
          {!pago.fechaRecepcionConforme && (
            <B2BButton
              onClick={() =>
                updatePago(opId, {
                  ...pago,
                  fechaRecepcionConforme: new Date().toISOString(),
                  fechaLimitePago: new Date(
                    Date.now() + 30 * 24 * 60 * 60 * 1000
                  ).toISOString(),
                  estado: "en_plazo",
                })
              }
              className="flex-1 flex"
            >
              <CheckCircle size={14} /> Registrar Recepción Conforme
            </B2BButton>
          )}
          <button
            onClick={() =>
              updatePago(opId, { ...pago, estado: "pagada", fechaPago: new Date().toISOString() })
            }
            className="flex items-center gap-2 py-2 px-4 text-cuerpo font-bold bg-[var(--status-success)] hover:brightness-110 text-[var(--bg-surface)] rounded-xl transition-colors"
          >
            <CreditCard size={14} /> Marcar Pagado
          </button>
        </div>
      )}
    </B2BPanel>
  );
}

export default function TrackerPago({ oportunidadId, montoContrato }: TrackerPagoProps) {
  const { oportunidades, updatePago } = useLicitacionesStore();
  const op = oportunidades.find((o) => o.id === oportunidadId);
  const pagos = op?.pagos || [];

  const [showForm, setShowForm] = useState(false);
  const [nuevoPago, setNuevoPago] = useState<Partial<PagoTracking>>({
    monto: montoContrato,
    estado: "pendiente_factura",
  });

  const totalPendiente = pagos
    .filter((p) => p.estado !== "pagada")
    .reduce((s, p) => s + p.monto, 0);

  const totalPagado = pagos
    .filter((p) => p.estado === "pagada")
    .reduce((s, p) => s + p.monto, 0);

  const pagosVencidos = pagos.filter((p) => p.estado === "vencida").length;

  const handleCrearPago = () => {
    if (!nuevoPago.monto) return;
    const pago: PagoTracking = {
      facturaNumero: nuevoPago.facturaNumero,
      fechaEmision: nuevoPago.fechaEmision,
      monto: nuevoPago.monto || montoContrato,
      estado: "pendiente_factura",
    };
    updatePago(oportunidadId, pago);
    setShowForm(false);
    setNuevoPago({ monto: montoContrato, estado: "pendiente_factura" });
  };

  return (
    <div className="space-y-6">
      {/* Resumen */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-4">
        <B2BPanel relleno="normal">
          <p className="text-caption font-black text-[var(--text-muted)] uppercase mb-2">
            Monto Contrato
          </p>
          <p className="break-words text-titulo font-black text-[var(--text-primary)] font-mono">
            {fmtM(montoContrato)}
          </p>
        </B2BPanel>
        <div
          className={`rounded-2xl p-4 border ${
            pagosVencidos > 0
              ? "bg-[color-mix(in_srgb,var(--status-error)_8%,transparent)] border-[color-mix(in_srgb,var(--status-error)_30%,transparent)] "
              : "bg-[var(--bg-surface)] border-[var(--border-subtle)] "
          }`}
        >
          <p className="text-caption font-black text-[var(--text-muted)] uppercase mb-2">
            En Cobranza
          </p>
          <p
            className={`text-titulo font-black font-mono ${
              pagosVencidos > 0
                ? "text-[var(--status-error)] "
                : "text-[var(--text-primary)] "
            }`}
          >
            {fmtM(totalPendiente)}
          </p>
          {pagosVencidos > 0 && (
            <p className="text-caption font-bold text-[var(--status-error)] mt-2 flex items-center gap-2">
              <AlertTriangle size={10} /> {pagosVencidos} pago(s) vencido(s) — Ley 19.983
            </p>
          )}
        </div>
      </div>

      {/* Nota legal */}
      <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)] rounded-xl p-4 flex gap-4">
        <FileText size={16} className="text-[var(--status-info)] shrink-0 mt-2" />
        <div>
          <p className="text-caption font-black text-[var(--status-info)]">
            Ley 19.983 (Ley 21.131) — Pago a 30 días corridos
          </p>
          <p className="text-caption text-[var(--status-info)] mt-2 leading-relaxed">
            El Estado debe pagar dentro de 30 días corridos desde que recibe la factura, previa recepción conforme.
            Si las bases lo fundan, el plazo puede llegar a 60 días. La mora genera interés corriente y una comisión
            del 1 % del saldo. Aquí los días se cuentan desde la fecha que ingresas: si la factura llegó después
            de la recepción conforme, usa la fecha de la factura.
          </p>
        </div>
      </div>

      {/* Botón agregar */}
      <button
        onClick={() => setShowForm(!showForm)}
        className="w-full flex items-center justify-center gap-2 py-4 border-2 border-dashed border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--primary)] hover:border-[color-mix(in_srgb,var(--primary)_50%,transparent)] rounded-xl font-bold text-cuerpo transition-colors"
      >
        <Plus size={16} /> Registrar Factura / Estado de Pago
      </button>

      {/* Form nueva factura */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-6 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="tracker-pago-n-factura" className="text-caption font-black text-[var(--text-muted)] uppercase mb-2 block">
                  N° Factura
                </label>
                <input id="tracker-pago-n-factura"
                  type="text"
                  placeholder="Ej: 1234"
                  value={nuevoPago.facturaNumero || ""}
                  onChange={(e) =>
                    setNuevoPago({ ...nuevoPago, facturaNumero: e.target.value })
                  }
                  className="w-full px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-cuerpo focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_50%,transparent)]"
                />
              </div>
              <div>
                <label htmlFor="tracker-pago-monto-factura" className="text-caption font-black text-[var(--text-muted)] uppercase mb-2 block">
                  Monto Factura
                </label>
                <input id="tracker-pago-monto-factura"
                  type="number"
                  value={nuevoPago.monto || ""}
                  onChange={(e) =>
                    setNuevoPago({ ...nuevoPago, monto: Number(e.target.value) })
                  }
                  className="w-full px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-cuerpo font-mono focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--primary)_50%,transparent)]"
                />
              </div>
            </div>
            <div>
              <label htmlFor="tracker-pago-fecha-de-emision" className="text-caption font-black text-[var(--text-muted)] uppercase mb-2 block">
                Fecha de Emisión
              </label>
              <input id="tracker-pago-fecha-de-emision"
                type="date"
                value={nuevoPago.fechaEmision || ""}
                onChange={(e) =>
                  setNuevoPago({ ...nuevoPago, fechaEmision: e.target.value })
                }
                className="w-full px-4 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-cuerpo focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <B2BButton
                onClick={handleCrearPago}
                className="flex-1"
              >
                Registrar
              </B2BButton>
              <button
                onClick={() => setShowForm(false)}
                className="py-2 px-4 text-[var(--text-muted)] font-bold text-cuerpo"
              >
                Cancelar
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lista de pagos */}
      <div className="space-y-4">
        {pagos.map((pago, i) => (
          <PagoCard key={i} pago={pago} opId={oportunidadId} />
        ))}
      </div>

      {pagos.length === 0 && (
        <div className="border-2 border-dashed border-[var(--border-subtle)] rounded-xl p-8 text-center">
          <Banknote size={32} className="text-[var(--text-muted)] mx-auto mb-4" />
          <p className="text-cuerpo font-bold text-[var(--text-muted)]">Sin facturas registradas</p>
          <p className="text-caption text-[var(--text-muted)] mt-2">
            Registra la factura emitida para comenzar el tracking de pago
          </p>
        </div>
      )}

      {totalPagado > 0 && (
        <div className="bg-[color-mix(in_srgb,var(--status-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--status-success)_30%,transparent)] rounded-xl p-4 flex items-center gap-4">
          <CheckCircle size={18} className="text-[var(--status-success)] shrink-0" />
          <div>
            <p className="text-caption font-black text-[var(--status-success)]">
              Total Cobrado
            </p>
            <p className="text-titulo font-black text-[var(--status-success)] font-mono">
              {fmtM(totalPagado)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
