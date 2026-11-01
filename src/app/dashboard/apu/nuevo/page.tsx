"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { BackLink } from "@/components/kernel/BackLink";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Save,
  Plus,
  Trash2,
  Database,
  Calculator,
  Settings,
} from "lucide-react";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/ui/EncabezadoPagina";
import {
  getResourcesAction,
  createApuAction,
} from "@/lib/services/apuClientService";
import { Resource, APU, APUDetail, ResourceSnapshot } from "@/types/apu";
import {
  APUEngine,
  APUDetallado,
  MaterialAPU,
  ManoObraAPU,
  HerramientaAPU,
  LEYES_SOCIALES_PCT,
} from "@/lib/engines/apuEngine";

export default function NuevoApuEditorPage() {
  const router = useRouter();
  const [recursosDisponibles, setRecursosDisponibles] = useState<Resource[]>(
    [],
  );
  const [saving, setSaving] = useState(false);

  // ESTADO CORE DEL MOTOR APUEngine
  const [apuCore, setApuCore] = useState<APUDetallado>({
    id: crypto.randomUUID(),
    codigo: "",
    descripcion: "",
    unidad: "un",
    cantidad: 1,
    materiales: [],
    manoObra: [],
    herramientas: [],
    subcontratos: [],
  });

  const [rendimientoDiario, setRendimientoDiario] = useState(1);
  const [leyesSociales, setLeyesSociales] = useState(LEYES_SOCIALES_PCT); // Default 65%

  // CARGAR RECURSOS DESDE LA BD
  useEffect(() => {
    async function load() {
      const res = await getResourcesAction();
      if (res.success && res.data) {
        setRecursosDisponibles(res.data);
      }
    }
    load();
  }, []);

  // RECALCULO REACTIVO CADA VEZ QUE CAMBIAN LOS INSUMOS
  useEffect(() => {
    const calculado = APUEngine.calcularAPUDetallado(apuCore, leyesSociales);
    // Solo actualizamos si hay cambios reales en los costos calculados para evitar infinite loop
    if (calculado.precioUnitario !== apuCore.precioUnitario) {
      setApuCore(calculado);
    }
  }, [
    apuCore.materiales,
    apuCore.manoObra,
    apuCore.herramientas,
    leyesSociales,
  ]);

  // MANEJO DE ADICIÓN DE RECURSOS AL APU
  const agregarRecurso = (resourceId: string) => {
    const recurso = recursosDisponibles.find((r) => r.id === resourceId);
    if (!recurso) return;

    if (recurso.categoria === "MATERIAL") {
      setApuCore((prev) => ({
        ...prev,
        materiales: [
          ...prev.materiales,
          {
            id: recurso.id,
            descripcion: recurso.descripcion,
            unidad: recurso.unidad,
            precioComercial: recurso.precioBase,
            consumo: 1, // Default: 1 unidad (sin merma)
          },
        ],
      }));
    } else if (recurso.categoria === "MANO_OBRA") {
      setApuCore((prev) => ({
        ...prev,
        manoObra: [
          ...prev.manoObra,
          {
            id: recurso.id,
            cargo: recurso.descripcion,
            sueldoDiarioCLP: recurso.precioBase,
            rendimientoHD: 1 / rendimientoDiario, // Inversamente proporcional al rendimiento del APU
          },
        ],
      }));
    } else if (recurso.categoria === "EQUIPO") {
      setApuCore((prev) => ({
        ...prev,
        herramientas: [
          ...prev.herramientas,
          {
            id: recurso.id,
            descripcion: recurso.descripcion,
            precioHerramienta: recurso.precioBase,
            factorDesgaste: 0.03, // 3% default
          },
        ],
      }));
    }
  };

  const eliminarMaterial = (idx: number) => {
    const nuevo = [...apuCore.materiales];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, materiales: nuevo }));
  };

  const actualizarMaterial = (
    idx: number,
    campo: keyof MaterialAPU,
    valor: number,
  ) => {
    const nuevo = [...apuCore.materiales];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor };
    setApuCore((prev) => ({ ...prev, materiales: nuevo }));
  };

  const eliminarManoObra = (idx: number) => {
    const nuevo = [...apuCore.manoObra];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, manoObra: nuevo }));
  };

  const guardarAPU = async () => {
    setSaving(true);
    try {
      // Mapear APUDetallado (Engine) a APU (DB Model)
      const detallesDB: APUDetail[] = [
        ...apuCore.materiales.map((m) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: m.id,
            codigo: "",
            descripcion: m.descripcion,
            categoria: "MATERIAL",
            unidad: m.unidad,
            precioSnapshot: m.precioComercial,
          } as ResourceSnapshot,
          rendimiento: m.consumo,
          factorAjuste: 1,
          subtotal: m.costoUnitario || 0,
        })),
        ...apuCore.manoObra.map((mo) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: mo.id,
            codigo: "",
            descripcion: mo.cargo,
            categoria: "MANO_OBRA",
            unidad: "día",
            precioSnapshot: mo.sueldoDiarioCLP || 0,
          } as ResourceSnapshot,
          rendimiento: mo.rendimientoHD || 0,
          factorAjuste: 1 + leyesSociales,
          subtotal: mo.costoUnitario || 0,
        })),
      ];

      const nuevoApuDB: Omit<
        APU,
        "organizationId" | "creadoEn" | "actualizadoEn"
      > = {
        id: apuCore.id,
        codigo: apuCore.codigo || `APU-${Date.now().toString().slice(-4)}`,
        version: 1,
        estado: "VIGENTE",
        descripcion: apuCore.descripcion || "Nuevo APU",
        unidad: apuCore.unidad,
        rendimientoDiario: rendimientoDiario,
        leyesSocialesPct: leyesSociales,
        detalles: detallesDB,
        recursosIds: [
          ...apuCore.materiales.map((m) => m.id),
          ...apuCore.manoObra.map((m) => m.id),
        ],
        costoDirecto: apuCore.precioUnitario || 0,
      };

      const res = await createApuAction(nuevoApuDB);
      if (!res.success) throw new Error(res.error);

      toast.success("Análisis de Precio Unitario homologado guardado.");
      router.push("/dashboard/apu");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const formatMoney = (amount: number) => formatCLPCanonical(amount);

  return (
    <div className="min-h-full bg-[var(--bg-elevated)] pb-24">
      <div className="mx-auto w-full max-w-7xl p-4 @md:p-6 @3xl:p-8">
        <BackLink href="/dashboard/apu" label="Volver al Maestro de APU" />

        <EncabezadoPagina
          seccion="Motor normativo NCh 1156"
          icono={Calculator}
          titulo="Editor avanzado de APU"
          descripcion="Arma el análisis de precio unitario con materiales, mano de obra y herramientas."
          acciones={
            <>
              <div className="hidden @md:block text-right">
                <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                  Costo Directo Unitario
                </p>
                <p className="text-2xl font-black text-[var(--status-info)] font-mono">
                  {formatMoney(apuCore.precioUnitario || 0)}
                </p>
              </div>
              <button
                onClick={guardarAPU}
                disabled={saving || !apuCore.descripcion}
                className="flex items-center justify-center gap-2 bg-[var(--primary)] hover:brightness-110 disabled:bg-[var(--border-strong)] text-[var(--bg-surface)] font-bold px-6 py-3 rounded-xl transition-all shadow-lg shadow-[color:color-mix(in_srgb,var(--status-info)_20%,transparent)] text-sm"
              >
                {saving ? (
                  <div
                    className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-[var(--bg-surface)] rounded-full animate-spin"
                    aria-hidden
                  />
                ) : (
                  <Save size={16} aria-hidden />
                )}
                ENSAMBLAR APU
              </button>
            </>
          }
        />

        <div className="grid grid-cols-1 @4xl:grid-cols-3 gap-8">
          {/* COLUMNA IZQUIERDA: CONFIGURACIÓN GENERAL */}
          <div className="@4xl:col-span-1 min-w-0 space-y-6">
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @xl:p-6 shadow-sm">
              <h2 className="text-sm font-bold flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-4">
                <Settings
                  size={16}
                  className="text-[var(--status-info)]"
                  aria-hidden
                />{" "}
                Configuración General
              </h2>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">
                    Nombre de la Partida
                  </label>
                  <input
                    type="text"
                    value={apuCore.descripcion}
                    onChange={(e) =>
                      setApuCore({ ...apuCore, descripcion: e.target.value })
                    }
                    placeholder="Ej: Instalación Medidor Eléctrico"
                    className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-sm font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">
                      Unidad Medida
                    </label>
                    <input
                      type="text"
                      value={apuCore.unidad}
                      onChange={(e) =>
                        setApuCore({ ...apuCore, unidad: e.target.value })
                      }
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-sm text-center font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-muted)] mb-1.5 uppercase">
                      Rendimiento Diario
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      value={rendimientoDiario}
                      onChange={(e) =>
                        setRendimientoDiario(Number(e.target.value))
                      }
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-sm text-center font-mono"
                    />
                  </div>
                </div>

                <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
                  <label className="block text-xs font-bold text-[var(--status-info)] mb-1.5 uppercase">
                    Factor de Leyes Sociales (MO)
                  </label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="range"
                      min="40"
                      max="85"
                      step="1"
                      value={leyesSociales * 100}
                      onChange={(e) =>
                        setLeyesSociales(Number(e.target.value) / 100)
                      }
                      className="flex-1 accent-[var(--status-info)]"
                    />
                    <span className="text-sm font-bold text-[var(--status-info)] font-mono">
                      {(leyesSociales * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-[10px] text-[color-mix(in_srgb,var(--status-info)_70%,transparent)] mt-2 leading-tight">
                    Este porcentaje de carga asume AFP, Salud, Mutual,
                    Vacaciones, Gratificación, etc.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 @xl:p-6 shadow-sm">
              <h2 className="text-sm font-bold flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-4">
                <Database
                  size={16}
                  className="text-[var(--text-muted)]"
                  aria-hidden
                />{" "}
                Catálogo de Materiales
              </h2>
              <div className="max-h-[300px] overflow-y-auto pr-2 space-y-2">
                {recursosDisponibles.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => agregarRecurso(r.id)}
                    className="w-full text-left p-3 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors flex justify-between items-center group"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--text-primary)] line-clamp-1">
                        {r.descripcion}
                      </p>
                      <div className="flex flex-wrap gap-x-2 text-[10px] text-[var(--text-muted)] mt-1 uppercase">
                        <span>{r.categoria}</span> •{" "}
                        <span>
                          {formatMoney(r.precioBase)} / {r.unidad}
                        </span>
                      </div>
                    </div>
                    <Plus
                      size={14}
                      aria-hidden
                      className="shrink-0 text-[var(--text-muted)] group-hover:text-[var(--status-info)]"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: ENSAMBLAJE DEL APU */}
          <div className="@4xl:col-span-2 min-w-0 space-y-6">
            {/* MATERIALES */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
              <div className="p-4 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-b border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] flex flex-wrap justify-between items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--status-warning)] uppercase tracking-wider">
                  A. Materiales
                </h2>
                <span className="text-sm font-mono font-black text-[var(--status-warning)]">
                  {formatMoney(apuCore.costoMateriales || 0)}
                </span>
              </div>
              {apuCore.materiales.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                  Haz clic en un material del catálogo para agregarlo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm text-left">
                    <thead className="text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)]">
                      <tr>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium">
                          Insumo
                        </th>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium text-center">
                          Consumo (inc. Merma)
                        </th>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium text-right">
                          Precio Un.
                        </th>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium text-right">
                          Total
                        </th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {apuCore.materiales.map((m, idx) => (
                        <tr key={idx} className="hover:bg-[var(--bg-elevated)]">
                          <td className="px-4 py-3 break-words">
                            <p className="font-bold text-xs">{m.descripcion}</p>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="number"
                              step="any"
                              value={m.consumo}
                              onChange={(e) =>
                                actualizarMaterial(
                                  idx,
                                  "consumo",
                                  Number(e.target.value),
                                )
                              }
                              className="w-20 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-2 py-1 text-xs text-center font-mono mx-auto block"
                            />
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                            {formatMoney(m.precioComercial)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums font-bold text-[var(--status-warning)]">
                            {formatMoney(m.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => eliminarMaterial(idx)}
                              aria-label={`Quitar ${m.descripcion}`}
                              className="text-[var(--status-error)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* MANO DE OBRA */}
            <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl overflow-hidden shadow-sm">
              <div className="p-4 bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] border-b border-[color-mix(in_srgb,var(--primary)_30%,transparent)] flex flex-wrap justify-between items-center gap-2">
                <h2 className="text-sm font-bold text-[var(--primary)] uppercase tracking-wider">
                  B. Mano de Obra (Inc. {leyesSociales * 100}% LS)
                </h2>
                <span className="text-sm font-mono font-black text-[var(--primary)]">
                  {formatMoney(apuCore.costoManoObra || 0)}
                </span>
              </div>
              {apuCore.manoObra.length === 0 ? (
                <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                  Agrega Jornales o Maestros del catálogo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-sm text-left">
                    <thead className="text-xs text-[var(--text-muted)] bg-[var(--bg-elevated)]">
                      <tr>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium">
                          Cargo
                        </th>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium text-center">
                          Rendimiento (HD)
                        </th>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium text-right">
                          Día Bruto
                        </th>
                        <th className="px-4 py-2 font-mono text-[10px] uppercase tracking-wider font-medium text-right">
                          Total (+LS)
                        </th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {apuCore.manoObra.map((mo, idx) => (
                        <tr key={idx} className="hover:bg-[var(--bg-elevated)]">
                          <td className="px-4 py-3 break-words">
                            <p className="font-bold text-xs">{mo.cargo}</p>
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-xs">
                            {Number(mo.rendimientoHD).toFixed(4)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums">
                            {formatMoney(mo.sueldoDiarioCLP || 0)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs whitespace-nowrap tabular-nums font-bold text-[var(--primary)]">
                            {formatMoney(mo.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => eliminarManoObra(idx)}
                              aria-label={`Quitar ${mo.cargo}`}
                              className="text-[var(--status-error)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} aria-hidden />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* TOTALIZADOR */}
            <div className="bg-[var(--primary)] rounded-2xl p-6 text-[var(--bg-surface)] shadow-xl shadow-[color:color-mix(in_srgb,var(--status-info)_20%,transparent)] flex flex-col @2xl:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4 opacity-80 min-w-0">
                <Calculator size={32} className="shrink-0" aria-hidden />
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest mb-1">
                    Costo Directo por {apuCore.unidad.toUpperCase()}
                  </p>
                  <p className="text-sm">Suma normativa NCh 1156</p>
                </div>
              </div>
              <div className="text-right min-w-0 max-w-full">
                <p className="text-3xl @md:text-4xl font-black font-mono tracking-tighter break-all">
                  {formatMoney(apuCore.precioUnitario || 0)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
