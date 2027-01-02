"use client";
import { mensajeErrorUsuario } from "@/lib/utils/mensajeError";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import { BackLink } from "@/components/kernel/BackLink";

import React, { useState, useEffect, useMemo } from "react";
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
import { B2BPanel } from "@/components/b2b/B2BPanel";
import { B2BButton } from "@/components/b2b/B2BButton";
import {
  getResourcesAction,
  createApuAction,
} from "@/lib/services/apuClientService";
import { Resource, APU, APUDetail, ResourceSnapshot } from "@/types/apu";
import {
  APUEngine,
  APUDetallado,
  MaterialAPU,
  LEYES_SOCIALES_PCT,
} from "@/lib/engines/apuEngine";
import { aplicarRendimientoDiario, detallesEquipoDeHerramientas } from "@/lib/apu/apuNuevoDetalles";

export default function NuevoApuEditorPage() {
  const router = useRouter();
  const [recursosDisponibles, setRecursosDisponibles] = useState<Resource[]>(
    [],
  );
  const [saving, setSaving] = useState(false);

  // ESTADO CORE DEL MOTOR APUEngine
  const [apuDraft, setApuCore] = useState<APUDetallado>({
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

  // RECALCULO REACTIVO DERIVADO DE LOS INSUMOS
  const apuCore = useMemo(
    () => APUEngine.calcularAPUDetallado(apuDraft, leyesSociales),
    [apuDraft, leyesSociales],
  );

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
            precioSnapshot: m.precioComercial || 0,
          } as ResourceSnapshot,
          rendimiento: m.consumo || 0,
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
          // Las leyes sociales van solo en `leyesSocialesPct`: ponerlas también
          // aquí las cobraba dos veces al reabrir o reutilizar el APU.
          factorAjuste: 1,
          subtotal: mo.costoUnitario || 0,
        })),
        // El precio unitario incluye herramientas/equipos: se guardan también,
        // para que lo guardado cuadre con lo cobrado.
        ...detallesEquipoDeHerramientas(apuCore.herramientas),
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
          ...apuCore.herramientas.map((h) => h.id),
        ],
        costoDirecto: apuCore.precioUnitario || 0,
      };

      const res = await createApuAction(nuevoApuDB);
      if (!res.success) throw new Error(res.error);

      toast.success("Análisis de Precio Unitario homologado guardado.");
      router.push("/dashboard/apu");
    } catch (error) {
      toast.error(mensajeErrorUsuario(error, "Error al guardar"));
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
          seccion="Motor de cálculo"
          icono={Calculator}
          titulo="Editor avanzado de APU"
          descripcion="Arma el análisis de precio unitario con materiales, mano de obra y herramientas."
          acciones={
            <>
              <div className="hidden @md:block text-right">
                <p className="text-caption font-bold text-[var(--text-muted)] uppercase tracking-wider">
                  Costo Directo Unitario
                </p>
                <p className="text-titulo font-black text-[var(--status-info)] font-mono">
                  {formatMoney(apuCore.precioUnitario || 0)}
                </p>
              </div>
              <B2BButton
                onClick={guardarAPU}
                disabled={saving || !apuCore.descripcion}
                className="flex items-center justify-center gap-2 bg-[var(--text-primary)] hover:opacity-90 disabled:bg-[var(--border-strong)] text-[var(--bg-surface)] font-bold px-6 py-4 transition-colors text-cuerpo"
              >
                {saving ? (
                  <div
                    className="w-4 h-4 border-2 border-[color-mix(in_srgb,var(--bg-surface)_30%,transparent)] border-t-[var(--bg-surface)] rounded-full animate-spin"
                    aria-hidden
                  />
                ) : (
                  <Save size={16} aria-hidden />
                )}
                Ensamblar APU
              </B2BButton>
            </>
          }
        />

        <div className="grid grid-cols-1 @4xl:grid-cols-3 gap-8">
          {/* COLUMNA IZQUIERDA: CONFIGURACIÓN GENERAL */}
          <div className="@4xl:col-span-1 min-w-0 space-y-6">
            <B2BPanel relleno="amplio">
              <h2 className="text-cuerpo font-bold flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-4">
                <Settings
                  size={16}
                  className="text-[var(--status-info)]"
                  aria-hidden
                />{" "}
                Configuración General
              </h2>

              <div className="space-y-4">
                <div>
                  <label htmlFor="nuevo-nombre-de-la-partida" className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                    Nombre de la Partida
                  </label>
                  <input id="nuevo-nombre-de-la-partida"
                    type="text"
                    value={apuCore.descripcion}
                    onChange={(e) =>
                      setApuCore({ ...apuCore, descripcion: e.target.value })
                    }
                    placeholder="Ej: Instalación Medidor Eléctrico"
                    className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo font-bold"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                      Unidad Medida
                    </label>
                    <input
                      type="text"
                      aria-label="Unidad de medida"
                      value={apuCore.unidad}
                      onChange={(e) =>
                        setApuCore({ ...apuCore, unidad: e.target.value })
                      }
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo text-center font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-caption font-bold text-[var(--text-muted)] mb-2 uppercase">
                      Rendimiento Diario
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.1"
                      aria-label="Rendimiento diario"
                      value={rendimientoDiario}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        // ≤ 0 daría rendimiento infinito: se mantiene el anterior.
                        const manoObra = aplicarRendimientoDiario(apuDraft.manoObra, v);
                        if (manoObra === null) return;
                        setRendimientoDiario(v);
                        setApuCore((prev) => ({ ...prev, manoObra: aplicarRendimientoDiario(prev.manoObra, v) ?? prev.manoObra }));
                      }}
                      className="w-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-lg px-4 py-2 text-cuerpo text-center font-mono"
                    />
                  </div>
                </div>

                <div className="bg-[color-mix(in_srgb,var(--status-info)_8%,transparent)] p-4 rounded-xl border border-[color-mix(in_srgb,var(--status-info)_30%,transparent)]">
                  <label className="block text-caption font-bold text-[var(--status-info)] mb-2 uppercase">
                    Factor de Leyes Sociales (MO)
                  </label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="range"
                      min="40"
                      max="85"
                      step="1"
                      aria-label="Factor de leyes sociales (%)"
                      value={leyesSociales * 100}
                      onChange={(e) =>
                        setLeyesSociales(Number(e.target.value) / 100)
                      }
                      className="flex-1 accent-[var(--status-info)]"
                    />
                    <span className="text-cuerpo font-bold text-[var(--status-info)] font-mono">
                      {(leyesSociales * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-caption text-[color-mix(in_srgb,var(--status-info)_70%,transparent)] mt-2 leading-tight">
                    Incluye gratificación, cotizaciones del empleador, feriado e
                    indemnización, más lo que decida tu empresa.
                  </p>
                </div>
              </div>
            </B2BPanel>

            <B2BPanel relleno="amplio">
              <h2 className="text-cuerpo font-bold flex items-center gap-2 border-b border-[var(--border-subtle)] pb-4 mb-4">
                <Database
                  size={16}
                  className="text-[var(--text-muted)]"
                  aria-hidden
                />{" "}
                Catálogo de Materiales
              </h2>
              <div className="max-h-[300px] overflow-y-auto pr-2 space-y-2">
                {recursosDisponibles.map((r) => (
                  <B2BButton
                    key={r.id}
                    onClick={() => agregarRecurso(r.id)}
                    className="w-full text-left p-4 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)] transition-colors flex justify-between items-center group"
                  >
                    <div className="min-w-0">
                      <p className="text-caption font-bold text-[var(--text-primary)] line-clamp-1">
                        {r.descripcion}
                      </p>
                      <div className="flex flex-wrap gap-x-2 text-caption text-[var(--text-muted)] mt-2 uppercase">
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
                  </B2BButton>
                ))}
              </div>
            </B2BPanel>
          </div>

          {/* COLUMNA DERECHA: ENSAMBLAJE DEL APU */}
          <div className="@4xl:col-span-2 min-w-0 space-y-6">
            {/* MATERIALES */}
            <B2BPanel className="overflow-hidden">
              <div className="p-4 bg-[color-mix(in_srgb,var(--status-warning)_8%,transparent)] border-b border-[color-mix(in_srgb,var(--status-warning)_30%,transparent)] flex flex-wrap justify-between items-center gap-2">
                <h2 className="text-cuerpo font-bold text-[var(--status-warning)] uppercase tracking-wider">
                  A. Materiales
                </h2>
                <span className="text-cuerpo font-mono font-black text-[var(--status-warning)]">
                  {formatMoney(apuCore.costoMateriales || 0)}
                </span>
              </div>
              {apuCore.materiales.length === 0 ? (
                <div className="p-6 text-center text-caption text-[var(--text-muted)]">
                  Haz clic en un material del catálogo para agregarlo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-cuerpo text-left">
                    <thead className="text-caption text-[var(--text-muted)] bg-[var(--bg-elevated)]">
                      <tr>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium">
                          Insumo
                        </th>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium text-center">
                          Consumo (inc. Merma)
                        </th>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium text-right">
                          Precio Un.
                        </th>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium text-right">
                          Total
                        </th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {apuCore.materiales.map((m, idx) => (
                        <tr key={idx} className="hover:bg-[var(--bg-elevated)]">
                          <td className="px-4 py-4 break-words">
                            <p className="font-bold text-caption">{m.descripcion}</p>
                          </td>
                          <td className="px-4 py-4">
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
                              className="w-20 bg-[var(--bg-base)] border border-[var(--border-subtle)] rounded px-2 py-1 text-caption text-center font-mono mx-auto block"
                            />
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-caption whitespace-nowrap tabular-nums">
                            {formatMoney(m.precioComercial)}
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-caption whitespace-nowrap tabular-nums font-bold text-[var(--status-warning)]">
                            {formatMoney(m.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <B2BButton
                              onClick={() => eliminarMaterial(idx)}
                              aria-label={`Quitar ${m.descripcion}`}
                              className="text-[var(--status-error)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} aria-hidden />
                            </B2BButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </B2BPanel>

            {/* MANO DE OBRA */}
            <B2BPanel className="overflow-hidden">
              <div className="p-4 bg-[color-mix(in_srgb,var(--primary)_8%,transparent)] border-b border-[color-mix(in_srgb,var(--primary)_30%,transparent)] flex flex-wrap justify-between items-center gap-2">
                <h2 className="text-cuerpo font-bold text-[var(--primary)] uppercase tracking-wider">
                  B. Mano de Obra (Inc. {Math.round(leyesSociales * 100)}% LS)
                </h2>
                <span className="text-cuerpo font-mono font-black text-[var(--primary)]">
                  {formatMoney(apuCore.costoManoObra || 0)}
                </span>
              </div>
              {apuCore.manoObra.length === 0 ? (
                <div className="p-6 text-center text-caption text-[var(--text-muted)]">
                  Agrega Jornales o Maestros del catálogo.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-cuerpo text-left">
                    <thead className="text-caption text-[var(--text-muted)] bg-[var(--bg-elevated)]">
                      <tr>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium">
                          Cargo
                        </th>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium text-center">
                          Rendimiento (HD)
                        </th>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium text-right">
                          Día Bruto
                        </th>
                        <th className="px-4 py-2 font-mono text-caption uppercase tracking-wider font-medium text-right">
                          Total (+LS)
                        </th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {apuCore.manoObra.map((mo, idx) => (
                        <tr key={idx} className="hover:bg-[var(--bg-elevated)]">
                          <td className="px-4 py-4 break-words">
                            <p className="font-bold text-caption">{mo.cargo}</p>
                          </td>
                          <td className="px-4 py-4 text-center font-mono text-caption">
                            {Number(mo.rendimientoHD).toFixed(4)}
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-caption whitespace-nowrap tabular-nums">
                            {formatMoney(mo.sueldoDiarioCLP || 0)}
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-caption whitespace-nowrap tabular-nums font-bold text-[var(--primary)]">
                            {formatMoney(mo.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <B2BButton
                              onClick={() => eliminarManoObra(idx)}
                              aria-label={`Quitar ${mo.cargo}`}
                              className="text-[var(--status-error)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} aria-hidden />
                            </B2BButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </B2BPanel>

            {/* TOTALIZADOR */}
            <div className="bg-[var(--text-primary)] p-6 text-[var(--bg-surface)] flex flex-col @2xl:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4 opacity-80 min-w-0">
                <Calculator size={32} className="shrink-0" aria-hidden />
                <div className="min-w-0">
                  <p className="text-caption font-bold uppercase tracking-widest mb-2">
                    Costo Directo por {apuCore.unidad.toUpperCase()}
                  </p>
                  <p className="text-cuerpo">Suma de partidas</p>
                </div>
              </div>
              <div className="text-right min-w-0 max-w-full">
                <p className="text-titulo @md:text-titulo font-black font-mono tracking-tighter break-all">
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
