"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { X, CheckCircle2, AlertTriangle, Zap, Droplets, Cpu, MapPin, Save } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { DisciplinaIngenieria } from "@/lib/repositories/IngenieriaRepository";
import {
  IngenieriaElectrica,
  IngenieriaSanitaria,
  MecanicaSuelos,
  IngenieriaTopografia,
} from "@/types/engineering/especialidades";

interface EngineeringSlideOverProps {
  isOpen: boolean;
  onClose: () => void;
  disciplina: DisciplinaIngenieria | null;
  proyectoId: string;
}

/**
 * ⚠ COMPONENTE INALCANZABLE Y CON DATOS DE DEMOSTRACIÓN — leer antes de revivirlo.
 *
 * Estado verificado el 07-ago-2026:
 *
 * 1. NO SE PUEDE ABRIR. Se monta en `proyectos/[id]/ingenieria/page.tsx:559`,
 *    pero el único punto que llamaría a `setSlideOverOpen(true)` está detrás
 *    de `const isSlideOverReady = false` (línea 221 de esa página, valor
 *    hardcodeado). Las tarjetas de especialidad renderizan un `<Link>` a la
 *    página completa, no el botón que abre este panel.
 *
 * 2. TODOS LOS VALORES SON FIJOS. Los `useState` de abajo traen números de
 *    demostración (250,5 kW, 450 UEH, USCS "GW", 1.200 m³ de corte…) que no
 *    provienen de ningún proyecto ni de ningún motor de cálculo.
 *
 * 3. LOS VEREDICTOS DE CUMPLIMIENTO NO SON CÁLCULOS. `cumpleNormaRic` y
 *    `cumpleNch2485` arrancan en `true` y se editan con una casilla que marca
 *    el propio usuario. Antes del 07-ago-2026 la UI los presentaba como si
 *    fueran una verificación del sistema ("Los parámetros ingresados cumplen
 *    con la exigencia SEC"), cuando sólo reflejaban esa casilla.
 *
 * Si se decide revivir este panel: conectar los campos a
 * `IngenieriaRepository` y derivar el cumplimiento de los motores reales
 * (`lib/electrico/validators.ts` para RIC, `lib/domain/sanitary/validators.ts`
 * para NCh 2485), nunca de una casilla.
 */
export function EngineeringSlideOver({
  isOpen,
  onClose,
  disciplina,
  proyectoId,
}: EngineeringSlideOverProps) {
  // Valores de demostración — ver punto 2 de la cabecera. No son datos reales.
  const [electrica, setElectrica] = useState<Partial<IngenieriaElectrica>>({
    potenciaTotalKw: 250.5,
    factorDemandaAplicado: 0.8,
    cantidadTableros: 4,
    cumpleNormaRic: true,
    requiereEmpalmeTrifasico: true,
    observacionesSec: "Pendiente certificación TE1 para el tablero general.",
  });

  const [sanitaria, setSanitaria] = useState<Partial<IngenieriaSanitaria>>({
    totalUehAlcantarillado: 450,
    caudalMaximoProbableLps: 15.2,
    diametroMatrizPrincipalMm: 110,
    presionRedMca: 25,
    cumpleNch2485: true,
  });

  const [suelos, setSuelos] = useState<Partial<MecanicaSuelos>>({
    clasificacionUscs: "GW",
    limiteLiquido: 25,
    limitePlasticoValido3mm: true,
    indicePlasticidad: 10,
    capacidadSoporteEstaticaKgcm2: 3.5,
    selloFundacionMetros: -2.5,
  });

  const [topografia, setTopografia] = useState<Partial<IngenieriaTopografia>>({
    volumenCorteM3: 1200.5,
    volumenRellenoM3: 450.0,
    porcentajeEsponjamiento: 25,
    distanciaBotaderoKm: 15.5,
    requiereEntibacion: true
  });

  if (!disciplina) return null;

  const renderContent = () => {
    switch (disciplina) {
      case "electrico":
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-3 text-[var(--status-warning)] mb-6">
              <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] flex items-center justify-center">
                <Zap size={20} />
              </div>
              <div>
                <h3 className="font-sora font-black text-lg text-[var(--text-primary)]">Parámetros Eléctricos</h3>
                <p className="text-xs text-[var(--text-secondary)] font-mono">Pliegos RIC SEC N°01 al N°19</p>
              </div>
            </div>

            <div className={`p-4 border rounded-xl flex gap-3 ${electrica.cumpleNormaRic ? 'bg-[color-mix(in_srgb,var(--status-success)_10%,transparent)] border-[color-mix(in_srgb,var(--status-success)_20%,transparent)] text-[var(--status-success)]' : 'bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)]'}`}>
              {electrica.cumpleNormaRic ? <CheckCircle2 className="shrink-0" /> : <AlertTriangle className="shrink-0" />}
              <div>
                {/*
                  TEXTO CORREGIDO 07-ago-2026: decía "Cumple Norma RIC" y
                  "Los parámetros ingresados cumplen con la exigencia SEC",
                  como si el sistema hubiera verificado algo. El valor sale de
                  la casilla que el propio usuario marca más abajo, y arranca
                  en `true`. Ahora el texto dice de dónde viene el dato.
                */}
                <p className="text-sm font-bold">
                  {electrica.cumpleNormaRic
                    ? "Declarado como conforme a RIC"
                    : "Declarado como no conforme a RIC"}
                </p>
                <p className="text-xs mt-1 opacity-80">
                  {electrica.cumpleNormaRic
                    ? "Declaración manual del proyectista — el sistema no ha verificado estos parámetros contra los pliegos RIC."
                    : "Marcado como no conforme por el proyectista. Revisar materiales y configuración antes de comprar."}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Potencia Total (kW)</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-warning)] focus:outline-none"
                  value={electrica.potenciaTotalKw}
                  onChange={(e) => setElectrica({ ...electrica, potenciaTotalKw: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Factor de Demanda</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-warning)] focus:outline-none"
                  value={electrica.factorDemandaAplicado}
                  onChange={(e) => setElectrica({ ...electrica, factorDemandaAplicado: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Cantidad Tableros</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-warning)] focus:outline-none"
                  value={electrica.cantidadTableros}
                  onChange={(e) => setElectrica({ ...electrica, cantidadTableros: parseInt(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5 flex items-end">
                <label className="flex items-center gap-2 cursor-pointer p-2 border border-[var(--border-subtle)] rounded-lg w-full bg-[var(--bg-elevated)]">
                  <input
                    type="checkbox"
                    className="accent-[var(--status-warning)] w-4 h-4"
                    checked={electrica.cumpleNormaRic}
                    onChange={(e) => setElectrica({ ...electrica, cumpleNormaRic: e.target.checked })}
                  />
                  <span className="text-xs font-bold text-[var(--text-primary)]">Cumple RIC</span>
                </label>
              </div>
            </div>
            
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Observaciones SEC</label>
              <textarea
                className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-warning)] focus:outline-none min-h-[80px]"
                value={electrica.observacionesSec || ""}
                onChange={(e) => setElectrica({ ...electrica, observacionesSec: e.target.value })}
              />
            </div>
          </div>
        );
      
      case "sanitario":
        const subdimensionado = (sanitaria.totalUehAlcantarillado ?? 0) > 400 && (sanitaria.diametroMatrizPrincipalMm ?? 0) < 110;
        
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-3 text-[var(--status-info)] mb-6">
              <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] flex items-center justify-center">
                <Droplets size={20} />
              </div>
              <div>
                <h3 className="font-sora font-black text-lg text-[var(--text-primary)]">Parámetros Sanitarios</h3>
                <p className="text-xs text-[var(--text-secondary)] font-mono">NCh 2485 · RIDAA</p>
              </div>
            </div>

            <AnimatePresence>
              {subdimensionado && (
                <motion.div 
                  initial={{ opacity: 0, height: 0, marginBottom: 0 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 24 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                  className="p-4 border rounded-xl bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] text-[var(--status-warning)] flex gap-3 overflow-hidden"
                >
                  <AlertTriangle className="shrink-0" />
                  <div>
                    <p className="text-sm font-bold">Matriz Subdimensionada</p>
                    <p className="text-xs mt-1">Con {sanitaria.totalUehAlcantarillado} UEH, una matriz de {sanitaria.diametroMatrizPrincipalMm}mm causará problemas de presión. Se recomienda aumentar a 110mm mínimo.</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Total UEH</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-info)] focus:outline-none"
                  value={sanitaria.totalUehAlcantarillado}
                  onChange={(e) => setSanitaria({ ...sanitaria, totalUehAlcantarillado: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Caudal Máx. Probable (L/s)</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-info)] focus:outline-none"
                  value={sanitaria.caudalMaximoProbableLps}
                  onChange={(e) => setSanitaria({ ...sanitaria, caudalMaximoProbableLps: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Diámetro Matriz (mm)</label>
                <input
                  type="number"
                  className={`w-full bg-[var(--bg-elevated)] border rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none ${subdimensionado ? 'border-[var(--status-warning)] focus:border-[var(--status-warning)]' : 'border-[var(--border-subtle)] focus:border-[var(--status-info)]'}`}
                  value={sanitaria.diametroMatrizPrincipalMm}
                  onChange={(e) => setSanitaria({ ...sanitaria, diametroMatrizPrincipalMm: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5 flex items-end">
                <label className="flex items-center gap-2 cursor-pointer p-2 border border-[var(--border-subtle)] rounded-lg w-full bg-[var(--bg-elevated)]">
                  <input
                    type="checkbox"
                    className="accent-[var(--status-info)] w-4 h-4"
                    checked={sanitaria.cumpleNch2485}
                    onChange={(e) => setSanitaria({ ...sanitaria, cumpleNch2485: e.target.checked })}
                  />
                  <span className="text-xs font-bold text-[var(--text-primary)]">Cumple NCh2485</span>
                </label>
              </div>
            </div>
          </div>
        );

      case "mecanica_suelos":
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-3 text-[var(--primary)] mb-6">
              <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] flex items-center justify-center">
                <Cpu size={20} />
              </div>
              <div>
                <h3 className="font-sora font-black text-lg text-[var(--text-primary)]">Suelos & Fundaciones</h3>
                <p className="text-xs text-[var(--text-secondary)] font-mono">Ensayo de Laboratorio · USCS</p>
              </div>
            </div>

            <div className={`p-4 border rounded-xl mb-6 ${suelos.limitePlasticoValido3mm ? 'bg-[color-mix(in_srgb,var(--primary)_5%,transparent)] border-[color-mix(in_srgb,var(--primary)_20%,transparent)]' : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)]'}`}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  <input
                    type="checkbox"
                    id="rotura3mm"
                    className="accent-[var(--primary)] w-5 h-5 cursor-pointer"
                    checked={suelos.limitePlasticoValido3mm}
                    onChange={(e) => setSuelos({ ...suelos, limitePlasticoValido3mm: e.target.checked })}
                  />
                </div>
                <div>
                  <label htmlFor="rotura3mm" className="text-sm font-bold text-[var(--text-primary)] cursor-pointer">
                    Validación Límite Plástico (Rotura 3mm)
                  </label>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Certifica que la prueba del cilindro se amasó hasta el límite exacto de rotura a los 3mm. Crítico para la clasificación USCS y costos de entibación.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Clasificación USCS</label>
                <select
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  value={suelos.clasificacionUscs}
                  onChange={(e) => setSuelos({ ...suelos, clasificacionUscs: e.target.value })}
                >
                  <option value="GW">GW (Grava bien graduada)</option>
                  <option value="GP">GP (Grava mal graduada)</option>
                  <option value="GM">GM (Grava limosa)</option>
                  <option value="SW">SW (Arena bien graduada)</option>
                  <option value="SP">SP (Arena mal graduada)</option>
                  <option value="SM">SM (Arena limosa)</option>
                  <option value="ML">ML (Limo inorgánico)</option>
                  <option value="CL">CL (Arcilla inorgánica)</option>
                  <option value="CH">CH (Arcilla de alta plasticidad)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Límite Líquido (LL)</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  value={suelos.limiteLiquido}
                  onChange={(e) => setSuelos({ ...suelos, limiteLiquido: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Índice Plasticidad (IP)</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none bg-opacity-50"
                  value={suelos.indicePlasticidad}
                  readOnly
                  disabled
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Sello Fund. (m)</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--primary)] focus:outline-none"
                  value={suelos.selloFundacionMetros}
                  onChange={(e) => setSuelos({ ...suelos, selloFundacionMetros: parseFloat(e.target.value) })}
                />
              </div>
            </div>
          </div>
        );

      case "topografia":
        return (
          <div className="space-y-6">
            <div className="flex items-center gap-3 text-[var(--status-info)] mb-6">
              <div className="w-10 h-10 rounded-xl bg-[color-mix(in_srgb,var(--status-info)_10%,transparent)] flex items-center justify-center">
                <MapPin size={20} />
              </div>
              <div>
                <h3 className="font-sora font-black text-lg text-[var(--text-primary)]">Movimiento de Tierras</h3>
                <p className="text-xs text-[var(--text-secondary)] font-mono">Topografía y Cubicaciones</p>
              </div>
            </div>

            <div className={`p-4 border rounded-xl mb-6 ${topografia.requiereEntibacion || (topografia.volumenCorteM3 ?? 0) > 1000 ? 'bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] border-[color-mix(in_srgb,var(--status-error)_20%,transparent)] text-[var(--status-error)]' : 'bg-[color-mix(in_srgb,var(--status-info)_5%,transparent)] border-[color-mix(in_srgb,var(--status-info)_20%,transparent)]'}`}>
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  <input
                    type="checkbox"
                    id="reqEntibacion"
                    className="accent-[var(--status-info)] w-5 h-5 cursor-pointer"
                    checked={topografia.requiereEntibacion}
                    onChange={(e) => setTopografia({ ...topografia, requiereEntibacion: e.target.checked })}
                  />
                </div>
                <div>
                  <label htmlFor="reqEntibacion" className="text-sm font-bold cursor-pointer">
                    Requiere Entibación
                  </label>
                  <p className="text-xs mt-1 opacity-80">
                    Condición crítica que dispara costos significativos de maquinaria pesada y seguridad de excavaciones.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Volumen Corte (m³)</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-info)] focus:outline-none"
                  value={topografia.volumenCorteM3}
                  onChange={(e) => setTopografia({ ...topografia, volumenCorteM3: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Vol. Relleno (m³)</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-info)] focus:outline-none"
                  value={topografia.volumenRellenoM3}
                  onChange={(e) => setTopografia({ ...topografia, volumenRellenoM3: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Esponjamiento (%)</label>
                <input
                  type="number"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-info)] focus:outline-none"
                  value={topografia.porcentajeEsponjamiento}
                  onChange={(e) => setTopografia({ ...topografia, porcentajeEsponjamiento: parseFloat(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Dist. Botadero (km)</label>
                <input
                  type="number"
                  step="0.1"
                  className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--status-info)] focus:outline-none"
                  value={topografia.distanciaBotaderoKm}
                  onChange={(e) => setTopografia({ ...topografia, distanciaBotaderoKm: parseFloat(e.target.value) })}
                />
              </div>
            </div>
          </div>
        );
        
      default:
        return (
          <div className="flex flex-col items-center justify-center h-40 text-[var(--text-muted)] text-center">
            <AlertTriangle className="mb-2 opacity-50" size={32} />
            <p className="text-sm">Parámetros técnicos aún no disponibles para {disciplina}.</p>
            <p className="text-xs opacity-60 mt-1">Este módulo estará conectado en la siguiente fase.</p>
          </div>
        );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-[color-mix(in_srgb,var(--ink)_20%,transparent)] backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed top-0 right-0 bottom-0 w-full max-w-md bg-[var(--bg-surface)] border-l border-[var(--border-subtle)] shadow-2xl z-50 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 p-4 sm:p-6 border-b border-[var(--border-subtle)]">
              <h2 className="font-sora font-black text-xl text-[var(--text-primary)]">Configuración Técnica</h2>
              <button 
                onClick={onClose}
                className="p-2 rounded-full hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {renderContent()}
            </div>

            {/* Footer / Actions */}
            <div className="p-4 sm:p-6 border-t border-[var(--border-subtle)] bg-[var(--bg-base)]">
              <button
                className="w-full flex items-center justify-center gap-2 bg-[var(--text-primary)] text-[var(--bg-base)] py-3 px-4 rounded-xl font-bold hover:opacity-90 transition-opacity disabled:opacity-50"
                onClick={async () => {
                  try {
                    let isCriticalAlert = false;
                    let alertMessage = "";
                    let impactLevel: "ALTO" | "MEDIO" | "BAJO" | "DESCONOCIDO" = "BAJO";

                    // Evaluar reglas de negocio antes de guardar
                    if (disciplina === "electrico" && !electrica.cumpleNormaRic) {
                      isCriticalAlert = true;
                      alertMessage = "El proyecto eléctrico no cumple con la norma RIC. Materiales y cubicaciones podrían ser rechazados por la SEC.";
                      impactLevel = "ALTO";
                    }
                    if (disciplina === "sanitario") {
                      const subdimensionado = (sanitaria.totalUehAlcantarillado ?? 0) > 400 && (sanitaria.diametroMatrizPrincipalMm ?? 0) < 110;
                      if (subdimensionado) {
                        isCriticalAlert = true;
                        alertMessage = `Matriz subdimensionada: ${sanitaria.totalUehAlcantarillado} UEH para matriz de ${sanitaria.diametroMatrizPrincipalMm}mm. Requiere redimensionamiento de compras.`;
                        impactLevel = "MEDIO";
                      }
                    }
                    if (disciplina === "mecanica_suelos" && !suelos.limitePlasticoValido3mm) {
                      isCriticalAlert = true;
                      alertMessage = "El ensayo de Límite Plástico no cuenta con validación de rotura a 3mm. Clasificación USCS riesgosa para presupuesto de excavaciones.";
                      impactLevel = "ALTO";
                    }
                    if (disciplina === "topografia") {
                      if (topografia.requiereEntibacion || (topografia.volumenCorteM3 ?? 0) > 1000) {
                        isCriticalAlert = true;
                        alertMessage = `Revisar costos de maquinaria pesada y entibación en presupuesto (Corte: ${topografia.volumenCorteM3}m³).`;
                        impactLevel = "ALTO";
                      }
                    }

                    // Validación local: si el cálculo detecta un impacto crítico
                    // en presupuesto, se avisa al usuario. (Antes esto pasaba por
                    // /api/engineering/webhook, un stub que solo guardaba la alerta
                    // en un array en memoria y devolvía el mismo mensaje — no
                    // persistía nada. Se eliminó ese endpoint falso.)
                    void impactLevel;
                    if (isCriticalAlert && alertMessage) {
                      toast.warning(alertMessage);
                    }
                  } catch (error) {
                    console.error("Error al validar parámetros técnicos:", error);
                  } finally {
                    onClose();
                  }
                }}
              >
                <Save size={18} />
                Guardar Parámetros y Validar
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
