"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Save, FileText, AlertCircle, DollarSign, Calculator, User } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  getTasaAFP,
  TASA_SALUD_LEGAL,
  getTasaCesantiaTrabajador,
  aplicarTopeImponible,
  TOPE_IMPONIBLE_UF,
  calcularGratificacionLegal,
  calcularImpuestoUnico,
  type TipoContratoCesantia,
  type TasaAFP,
} from "@/lib/domain/hr/previredIndicadores";
import type { EstadoLiquidacion } from "@/lib/domain/hr/remuneracionesTypes";

const inputSt: React.CSSProperties = {
  width: "100%",
  padding: "10px 14px",
  background: "var(--bg-base)",
  border: "1px solid var(--border-subtle)",
  borderRadius: 10,
  color: "var(--text-primary)",
  fontSize: 13,
  outline: "none",
  boxSizing: "border-box",
};
const labelSt: React.CSSProperties = {
  display: "block",
  marginBottom: 5,
  fontSize: 11,
  fontWeight: 700,
  color: "var(--text-secondary)",
  textTransform: "uppercase",
  letterSpacing: "0.05em",
};
const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

export interface TrabajadorOption {
  id: string;
  nombre: string;
  rut: string;
  sueldoBase: number;
  afp: string;
  isapre: string;
  tipoContrato: TipoContratoCesantia;
}

export interface LiquidacionFormState {
  trabajadorId: string;
  trabajadorNombre: string;
  rut: string;
  afp: string;
  isapre: string;
  tipoContrato: TipoContratoCesantia;
  periodo: string;
  sueldoBase: number;
  horasExtra: number;
  asignacionMovilidad: number;
  viaticos: number;
  descOtros: number;
  estado: EstadoLiquidacion;
}

function calcularLiquidacion(
  sueldoBase: number,
  horasExtra: number,
  asignacionMovilidad: number,
  viaticos: number,
  descOtros: number,
  tasaAFP: number | null,
  tasaCesantiaTrabajador: number,
  valorUF: number | null,
) {
  const imponibleBruto = sueldoBase + horasExtra;
  const gratificacion = calcularGratificacionLegal(imponibleBruto);
  const totalImponible = imponibleBruto + gratificacion;
  const noImponibles = asignacionMovilidad + viaticos;
  const totalHaberes = totalImponible + noImponibles;

  const baseCotizable = valorUF
    ? aplicarTopeImponible(totalImponible, TOPE_IMPONIBLE_UF, valorUF)
    : totalImponible;

  const descAFP = tasaAFP !== null ? Math.round(baseCotizable * tasaAFP) : 0;
  const descSalud = Math.round(baseCotizable * TASA_SALUD_LEGAL);
  const descCesantia = Math.round(baseCotizable * tasaCesantiaTrabajador);
  
  const baseTributable = totalImponible - descAFP - descSalud - descCesantia;
  const impuestoUnico = calcularImpuestoUnico(baseTributable);

  const totalDescuentos = descAFP + descSalud + descCesantia + impuestoUnico + descOtros;
  const liquido = totalHaberes - totalDescuentos;
  return {
    totalImponible,
    gratificacion,
    totalHaberes,
    baseCotizable,
    descAFP,
    descSalud,
    descCesantia,
    impuestoUnico,
    totalDescuentos,
    liquido,
  };
}

export type CalcLiquidacion = ReturnType<typeof calcularLiquidacion>;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    form: LiquidacionFormState,
    calc: CalcLiquidacion,
    tasaAFPInfo: TasaAFP | null,
    tasaCesantiaTrabajador: number,
  ) => Promise<void>;
  trabajadores: TrabajadorOption[];
  valorUF: number | null;
  initialForm: LiquidacionFormState;
  saving: boolean;
}

export default function LiquidacionFormModal({ isOpen, onClose, onSave, trabajadores, valorUF, initialForm, saving }: Props) {
  const [form, setForm] = useState(initialForm);
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (isOpen) setForm(initialForm);
  }, [isOpen, initialForm]);

  const handleTrabajadorSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const t = trabajadores.find((x) => x.id === e.target.value);
    if (t)
      setForm((p) => ({
        ...p,
        trabajadorId: t.id,
        trabajadorNombre: t.nombre,
        rut: t.rut,
        sueldoBase: t.sueldoBase,
        afp: t.afp,
        isapre: t.isapre,
        tipoContrato: t.tipoContrato,
      }));
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const { name, value } = e.target;
    const nums = [
      "sueldoBase",
      "horasExtra",
      "asignacionMovilidad",
      "viaticos",
      "descOtros",
    ];
    setForm((p) => ({
      ...p,
      [name]: nums.includes(name) ? Number(value) : value,
    }));
  };

  const tasaAFPInfo = getTasaAFP(form.afp);
  const tasaCesantiaTrabajador = getTasaCesantiaTrabajador(form.tipoContrato);

  const calc = calcularLiquidacion(
    form.sueldoBase,
    form.horasExtra,
    form.asignacionMovilidad,
    form.viaticos,
    form.descOtros,
    tasaAFPInfo?.tasaTotal ?? null,
    tasaCesantiaTrabajador,
    valorUF,
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form, calc, tasaAFPInfo, tasaCesantiaTrabajador);
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 30, stiffness: 400, mass: 0.8 }}
            className="relative w-full max-w-5xl max-h-[90vh] bg-[var(--bg-surface)] rounded-[2rem] shadow-2xl border border-[var(--border-subtle)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-8 py-6 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center shadow-inner border border-[var(--primary)]/20">
                  <Calculator size={22} strokeWidth={2.5} />
                </div>
                <div>
                  <h2 className="text-xl font-black font-sora tracking-tight text-[var(--text-primary)]">Emitir Liquidación</h2>
                  <p className="text-[13px] font-medium text-[var(--text-secondary)] mt-0.5">Cálculo automático de haberes y descuentos (Art 41-68 CT)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2.5 text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
              <div className="p-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
                
                {/* COL 1: CONFIG */}
                <div className="space-y-6">
                  
                  <div className="bg-[var(--bg-elevated)] p-5 rounded-2xl border border-[var(--border-subtle)] space-y-4">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--primary)] flex items-center gap-2">
                      <User size={14} /> 1. Trabajador y Periodo
                    </h3>
                    
                    <div>
                      <label style={labelSt}>Trabajador</label>
                      <select name="trabajadorId" value={form.trabajadorId} onChange={handleTrabajadorSelect} required style={inputSt}>
                        <option value="">— Selecciona —</option>
                        {trabajadores.map((t) => (
                          <option key={t.id} value={t.id}>{t.nombre} ({t.rut})</option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label style={labelSt}>Periodo</label>
                        <input type="month" name="periodo" value={form.periodo} onChange={handleChange} required style={inputSt} />
                      </div>
                      <div>
                        <label style={labelSt}>Estado</label>
                        <select name="estado" value={form.estado} onChange={handleChange} style={inputSt}>
                          <option value="borrador">Borrador</option>
                          <option value="emitida">Emitida</option>
                          <option value="pagada">Pagada</option>
                        </select>
                      </div>
                    </div>

                    {form.afp && (
                      <div className="flex gap-2">
                        <span className="text-[11px] font-medium px-2.5 py-1 bg-[var(--bg-base)] rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)]">AFP: {form.afp}</span>
                        <span className="text-[11px] font-medium px-2.5 py-1 bg-[var(--bg-base)] rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)]">{form.isapre}</span>
                      </div>
                    )}
                    {form.trabajadorId && !tasaAFPInfo && (
                      <div className="text-[11px] font-bold text-rose-500 bg-rose-500/10 border border-rose-500/25 rounded-lg p-3">
                        AFP “{form.afp || "(vacía)"}” no reconocida. Corrige en la ficha del trabajador.
                      </div>
                    )}
                  </div>

                  <div className="bg-[var(--bg-elevated)] p-5 rounded-2xl border border-[var(--border-subtle)] space-y-4">
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--primary)] flex items-center gap-2">
                      <DollarSign size={14} /> 2. Haberes y Descuentos
                    </h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label style={labelSt}>Sueldo base ($)</label>
                        <input type="number" name="sueldoBase" value={form.sueldoBase} onChange={handleChange} min={0} step={10000} required style={inputSt} />
                      </div>
                      <div>
                        <label style={labelSt}>Horas extras ($)</label>
                        <input type="number" name="horasExtra" value={form.horasExtra} onChange={handleChange} min={0} style={inputSt} />
                      </div>
                      <div>
                        <label style={labelSt}>Asign. mov. N.I. ($)</label>
                        <input type="number" name="asignacionMovilidad" value={form.asignacionMovilidad} onChange={handleChange} min={0} style={inputSt} />
                      </div>
                      <div>
                        <label style={labelSt}>Viáticos N.I. ($)</label>
                        <input type="number" name="viaticos" value={form.viaticos} onChange={handleChange} min={0} style={inputSt} />
                      </div>
                      <div className="col-span-2">
                        <label style={labelSt}>Otros descuentos ($)</label>
                        <input type="number" name="descOtros" value={form.descOtros} onChange={handleChange} min={0} style={inputSt} />
                      </div>
                    </div>
                  </div>

                </div>

                {/* COL 2: RESUMEN AUTOMÁTICO */}
                <div className="bg-[var(--bg-base)] rounded-2xl p-6 border border-[var(--border-subtle)] shadow-inner flex flex-col justify-between">
                  <div>
                    <h3 className="text-[12px] font-extrabold uppercase tracking-[0.1em] text-[var(--text-muted)] mb-6 flex items-center gap-2">
                      <FileText size={14} /> 3. Resumen Automático de Cálculo
                    </h3>
                    
                    <div className="space-y-3">
                      {[
                        { label: "Sueldo Imponible (Base + H.E.)", value: fmt(form.sueldoBase + form.horasExtra), color: "var(--text-primary)" },
                        { label: "Gratificación legal (Art. 50)", value: fmt(calc.gratificacion), color: "var(--text-primary)" },
                        { label: "Total Haberes (con N.I.)", value: fmt(calc.totalHaberes), color: "var(--text-primary)", bold: true },
                        { label: tasaAFPInfo ? `AFP ${form.afp} ${(tasaAFPInfo.tasaTotal * 100).toFixed(2)}%` : "AFP (no reconocida)", value: `−${fmt(calc.descAFP)}`, color: "var(--status-error)" },
                        { label: `Salud ${(TASA_SALUD_LEGAL * 100).toFixed(0)}%`, value: `−${fmt(calc.descSalud)}`, color: "var(--status-error)" },
                        { label: `Seg. Cesantía ${(tasaCesantiaTrabajador * 100).toFixed(1)}%`, value: `−${fmt(calc.descCesantia)}`, color: "var(--status-error)" },
                        { label: `Impuesto Único (2da Cat.)`, value: `−${fmt(calc.impuestoUnico)}`, color: "var(--status-error)" },
                      ].map(({ label, value, color, bold }) => (
                        <div key={label} className="flex justify-between items-center py-1">
                          <span className={`text-[13px] ${bold ? 'font-bold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{label}</span>
                          <span className={`text-[14px] font-mono ${bold ? 'font-bold text-[var(--text-primary)]' : ''}`} style={{ color: bold ? undefined : color }}>
                            {value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-8 pt-6 border-t border-[var(--border-subtle)] flex items-center justify-between">
                    <span className="text-[16px] font-black tracking-tight text-[var(--text-primary)]">LÍQUIDO A PAGAR</span>
                    <span className="text-[28px] font-black font-sora text-emerald-500 tracking-tight">{fmt(calc.liquido)}</span>
                  </div>
                </div>

              </div>

              <div className="bg-[var(--bg-elevated)] border-t border-[var(--border-subtle)] p-6 sticky bottom-0 flex items-center justify-end gap-3 mt-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 text-[13px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] rounded-xl transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || !form.trabajadorId || !tasaAFPInfo}
                  className="flex items-center justify-center gap-2 px-8 py-2.5 text-[13px] font-bold text-white bg-[var(--primary)] hover:bg-blue-600 rounded-xl shadow-[0_4px_12px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_16px_rgba(37,99,235,0.4)] transition-all disabled:opacity-50 min-w-[160px]"
                >
                  {saving ? (
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving ? "Procesando…" : "Emitir Liquidación"}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
