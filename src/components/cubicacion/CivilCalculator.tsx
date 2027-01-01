"use client";

import React, { useState } from "react";
import {
  CALCULADORAS,
  compute,
  defaults,
  visible,
  fmtNum,
  type CivilCampo,
  type CivilComputeResult,
} from "@/lib/cubicaciones/CivilEngine";
import { Calculator, Check, Info, Settings2, Plus, Trash2 } from "lucide-react";

interface VanoDraft {
  ancho: string | number;
  alto: string | number;
  cant: string | number;
}

export function CivilCalculator({
  onInsert,
}: {
  onInsert?: (
    resultado: Extract<CivilComputeResult, { ok: true }>,
    inputs: Record<string, unknown>,
  ) => void;
}) {
  const [selectedCalcId, setSelectedCalcId] = useState<string>(
    CALCULADORAS[0].id,
  );

  // Initialize state using CivilEngine's default
  const [inputs, setInputs] = useState<Record<string, unknown>>(() =>
    defaults(selectedCalcId),
  );

  const calcDef =
    CALCULADORAS.find((c) => c.id === selectedCalcId) || CALCULADORAS[0];

  // Recalculate result reactively
  const resultado = compute(selectedCalcId, inputs);

  const handleCalcChange = (id: string) => {
    setSelectedCalcId(id);
    setInputs(defaults(id));
  };

  const handleInputChange = (k: string, value: unknown) => {
    setInputs((prev) => ({ ...prev, [k]: value }));
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-base)] overflow-y-auto custom-scrollbar @container">
      <div className="p-4 @3xl:p-6 grid grid-cols-1 @4xl:grid-cols-[300px_1fr_350px] gap-6 max-w-[1600px] mx-auto w-full">
        {/* LEFT COLUMN: Calculators List */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 mb-2 text-[var(--text-primary)] font-black tracking-tight text-titulo">
            <Calculator size={18} />
            <h2>Módulos NCh 353</h2>
          </div>
          <div className="flex flex-col gap-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-2 shadow-sm">
            {CALCULADORAS.map((c) => (
              <button
                key={c.id}
                onClick={() => handleCalcChange(c.id)}
                className={`flex items-center justify-between px-4 py-2 rounded-xl text-cuerpo font-bold transition-colors ${
                  selectedCalcId === c.id
                    ? "bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-md"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-base)]"
                }`}
              >
                <span>
                  {c.cap} · {c.nombre}
                </span>
                {selectedCalcId === c.id && <Check size={14} />}
              </button>
            ))}
          </div>
        </div>

        {/* MIDDLE COLUMN: Form Inputs */}
        <div className="flex flex-col">
          <div className="mb-4">
            <h1 className="text-titulo font-black text-[var(--text-primary)] font-sora tracking-tight">
              {calcDef.nombre}
            </h1>
            <p className="text-cuerpo text-[var(--text-muted)] font-medium">
              Calculadora estandarizada {calcDef.sub}
            </p>
          </div>

          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-sm rounded-2xl p-6 space-y-6">
            {/* Render fields grouped */}
            {(() => {
              const groups = new Map<string, CivilCampo[]>();
              calcDef.campos.forEach((f) => {
                if (!visible(f, inputs)) return;
                const g = f.grupo || "General";
                if (!groups.has(g)) groups.set(g, []);
                groups.get(g)!.push(f);
              });

              return Array.from(groups.entries()).map(([gName, fields]) => (
                <div key={gName} className="space-y-4">
                  <h3 className="text-caption font-black uppercase tracking-[0.15em] text-[var(--text-muted)] flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
                    <Settings2 size={13} />
                    {gName}
                  </h3>
                  <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
                    {fields.map((f) => (
                      <div
                        key={f.k}
                        className={`flex flex-col gap-2 ${f.tipo === "chk" || f.tipo === "txt" || f.tipo === "sel" ? "col-span-1 @md:col-span-2" : ""}`}
                      >
                        <label className="text-caption font-bold text-[var(--text-secondary)] flex justify-between">
                          <span>
                            {f.label}{" "}
                            {f.opcional && (
                              <span className="font-normal italic text-[var(--text-muted)]">
                                (Opcional)
                              </span>
                            )}
                          </span>
                        </label>

                        {f.tipo === "num" && (
                          <div className="relative flex items-center">
                            <input
                              type="number"
                              step="any"
                              value={String(inputs[f.k] ?? "")}
                              onChange={(e) =>
                                handleInputChange(f.k, e.target.value)
                              }
                              className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo focus:outline-none focus:border-[var(--primary)] font-mono"
                              placeholder={f.opcional ? "Auto" : "0"}
                            />
                            {f.unidad && (
                              <span className="absolute right-3 text-[var(--text-muted)] text-caption font-bold">
                                {f.unidad}
                              </span>
                            )}
                          </div>
                        )}

                        {f.tipo === "sel" && (
                          <select
                            value={String(inputs[f.k] ?? "")}
                            onChange={(e) =>
                              handleInputChange(f.k, e.target.value)
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo focus:outline-none focus:border-[var(--primary)] font-semibold text-[var(--text-primary)]"
                          >
                            {(f.opciones || []).map((o) => (
                              <option key={o.v} value={o.v}>
                                {o.l}
                              </option>
                            ))}
                          </select>
                        )}

                        {f.tipo === "txt" && (
                          <input
                            type="text"
                            value={String(inputs[f.k] ?? "")}
                            onChange={(e) =>
                              handleInputChange(f.k, e.target.value)
                            }
                            className="w-full bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo focus:outline-none focus:border-[var(--primary)]"
                          />
                        )}

                        {f.tipo === "chk" && (
                          <label className="flex items-center gap-2 cursor-pointer p-2 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg hover:border-[var(--primary)] transition-colors">
                            <input
                              type="checkbox"
                              checked={!!inputs[f.k]}
                              onChange={(e) =>
                                handleInputChange(f.k, e.target.checked)
                              }
                              className="w-4 h-4 accent-[var(--primary)]"
                            />
                            <span className="text-cuerpo font-semibold">
                              {f.label}
                            </span>
                          </label>
                        )}

                        {/* Vanos (simplified for prototype) */}
                        {f.tipo === "vanos" && (
                          <div className="bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded-lg p-4 space-y-2 col-span-1 @md:col-span-2">
                            {((inputs[f.k] as VanoDraft[] | undefined) || []).map((vano, i: number) => (
                              <div key={i} className="flex gap-2 items-center">
                                <input aria-label="Ancho"
                                  type="number"
                                  placeholder="Ancho"
                                  value={vano.ancho}
                                  onChange={(e) => {
                                    const n = [...((inputs[f.k] as VanoDraft[]) || [])];
                                    n[i] = { ...n[i], ancho: e.target.value };
                                    handleInputChange(f.k, n);
                                  }}
                                  className="w-16 px-2 py-1 text-caption border rounded"
                                />
                                <span className="text-caption">x</span>
                                <input aria-label="Alto"
                                  type="number"
                                  placeholder="Alto"
                                  value={vano.alto}
                                  onChange={(e) => {
                                    const n = [...((inputs[f.k] as VanoDraft[]) || [])];
                                    n[i] = { ...n[i], alto: e.target.value };
                                    handleInputChange(f.k, n);
                                  }}
                                  className="w-16 px-2 py-1 text-caption border rounded"
                                />
                                <span className="text-caption">x</span>
                                <input aria-label="Cant"
                                  type="number"
                                  placeholder="Cant"
                                  value={vano.cant}
                                  onChange={(e) => {
                                    const n = [...((inputs[f.k] as VanoDraft[]) || [])];
                                    n[i] = { ...n[i], cant: e.target.value };
                                    handleInputChange(f.k, n);
                                  }}
                                  className="w-16 px-2 py-1 text-caption border rounded"
                                />
                                <button
                                  onClick={() => {
                                    const n = [...((inputs[f.k] as VanoDraft[]) || [])];
                                    n.splice(i, 1);
                                    handleInputChange(f.k, n);
                                  }}
                                  className="text-[var(--status-error)] p-1 hover:bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] rounded"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => {
                                const n = [
                                  ...((inputs[f.k] as VanoDraft[]) || []),
                                  { ancho: "", alto: "", cant: "1" },
                                ];
                                handleInputChange(f.k, n);
                              }}
                              className="text-caption flex items-center gap-2 text-[var(--primary)] font-bold py-1"
                            >
                              <Plus size={14} /> Añadir vano a descontar
                            </button>
                          </div>
                        )}

                        {f.ayuda && (
                          <div className="text-caption text-[var(--text-muted)] leading-tight mt-2">
                            {f.ayuda}
                          </div>
                        )}
                        {resultado?.errores?.[f.k] && (
                          <div className="text-caption text-[var(--status-error)] font-bold mt-2">
                            {resultado.errores[f.k]}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ));
            })()}
          </div>
        </div>

        {/* RIGHT COLUMN: Results Output */}
        <div className="flex flex-col gap-4">
          <div className="bg-[var(--text-primary)] text-[var(--text-inverse)] rounded-2xl p-6 shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-[color-mix(in_srgb,var(--text-inverse)_5%,transparent)] rounded-bl-full pointer-events-none" />
            <h3 className="text-caption font-black uppercase tracking-widest text-[color-mix(in_srgb,var(--text-inverse)_60%,transparent)] mb-2">
              Cubicación Neta (NCh 353)
            </h3>

            {resultado.ok ? (
              <>
                <div className="text-titulo font-black font-sora tracking-tighter flex items-baseline gap-2">
                  {fmtNum(resultado.neto, 2)}{" "}
                  <span className="text-titulo font-bold text-[color-mix(in_srgb,var(--text-inverse)_60%,transparent)]">
                    {resultado.unidad}
                  </span>
                </div>

                {resultado.mermaPct > 0 && (
                  <div className="mt-4 pt-4 border-t border-[color-mix(in_srgb,var(--text-inverse)_10%,transparent)]">
                    <div className="text-caption uppercase tracking-wider text-[color-mix(in_srgb,var(--text-inverse)_50%,transparent)] font-bold mb-2">
                      Req. Bruto (con {resultado.mermaPct}% merma)
                    </div>
                    <div className="text-titulo font-bold font-mono text-[var(--status-warning)]">
                      {fmtNum(resultado.bruto, 2)} {resultado.unidad}
                    </div>
                  </div>
                )}

                {onInsert && (
                  <button
                    onClick={() => onInsert(resultado, inputs)}
                    className="w-full mt-4 bg-[var(--text-inverse)] hover:opacity-90 text-[var(--text-primary)] font-bold py-2 text-caption flex items-center justify-center gap-2 transition-opacity"
                  >
                    <Plus size={14} /> Insertar en Planilla
                  </button>
                )}
              </>
            ) : (
              <div className="text-cuerpo font-bold text-[var(--status-error)]">
                {(Object.values(resultado.errores || {})[0] as string) ||
                  "Revisa los campos de entrada."}
              </div>
            )}
          </div>

          {resultado.ok && resultado.extras && resultado.extras.length > 0 && (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 shadow-sm">
              <h4 className="text-caption font-black uppercase tracking-[0.1em] text-[var(--text-muted)] mb-4">
                Desglose Analítico
              </h4>
              <div className="flex flex-col gap-0">
                {resultado.extras.map((e, i: number) => (
                  <div
                    key={i}
                    className="flex justify-between items-center py-2 border-b border-[var(--border-subtle)] last:border-0 text-cuerpo"
                  >
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {e.label}
                    </span>
                    <div className="font-mono font-bold text-[var(--text-primary)]">
                      {fmtNum(e.valor, e.dec ?? 2)}{" "}
                      <span className="text-caption text-[var(--text-muted)]">
                        {e.unidad}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {resultado.ok && resultado.pasos && resultado.pasos.length > 0 && (
            <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-4">
              <div className="text-caption font-black uppercase tracking-widest text-[var(--text-muted)] mb-2 flex items-center gap-2">
                <Info size={12} /> Memoria de Cálculo
              </div>
              <div className="font-mono text-caption text-[var(--text-secondary)] leading-relaxed space-y-2">
                {resultado.pasos.map((p: string, i: number) => (
                  <div key={i}>{p}</div>
                ))}
              </div>
            </div>
          )}

          {resultado.ok && resultado.avisos && resultado.avisos.length > 0 && (
            <div className="bg-[color-mix(in_srgb,var(--status-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--status-warning)_20%,transparent)] rounded-xl p-4 text-[var(--status-warning)] text-caption font-bold flex flex-col gap-2">
              {resultado.avisos.map((a: string, i: number) => (
                <div key={i}>{a}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
