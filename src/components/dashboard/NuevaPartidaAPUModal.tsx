"use client";
import { formatCLP as formatCLPCanonical } from "@/lib/formato";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  Save,
  X,
  Settings,
  Database,
  Calculator,
  FileText,
  Printer,
  Bot,
  AlertTriangle,
  Lightbulb,
} from "lucide-react";
import { toast } from "sonner";
import {
  getResourcesAction,
  createApuAction,
} from "@/lib/services/apuClientService";
import { Resource, APU, APUDetail } from "@/types/apu";
import {
  APUEngine,
  APUDetallado,
  MaterialAPU,
  ManoObraAPU,
  HerramientaAPU,
  SubcontratoAPU,
  LEYES_SOCIALES_PCT,
} from "@/lib/engines/apuEngine";
import { PDFService } from "@/lib/services/pdfService";
import LeyesSocialesWidget from "./LeyesSocialesWidget";
import { APUAuditorService, AuditResult } from "@/lib/engines/apuAuditor";

interface Props {
  proyectoId: string;
  onClose: () => void;
  onSave: (apu: APU, precioUnitario: number) => void;
}

const DecimalInput = ({
  value,
  onChange,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  className?: string;
}) => {
  const [local, setLocal] = useState(value.toString());

  useEffect(() => {
    if (
      parseFloat(local) !== value &&
      local !== value.toString() + "." &&
      local !== value.toString() + ","
    ) {
      setLocal(value.toString());
    }
  }, [value]);

  return (
    <input
      type="text"
      value={local}
      onChange={(e) => {
        const val = e.target.value.replace(/,/g, ".").replace(/[^0-9.]/g, "");
        // prevent multiple dots
        const parts = val.split(".");
        const cleanVal =
          parts.length > 2 ? parts[0] + "." + parts.slice(1).join("") : val;

        setLocal(cleanVal);

        const parsed = parseFloat(cleanVal);
        if (!isNaN(parsed)) {
          onChange(parsed);
        } else if (cleanVal === "") {
          onChange(0);
        }
      }}
      onBlur={() => {
        const parsed = parseFloat(local);
        setLocal(isNaN(parsed) ? "0" : parsed.toString());
      }}
      className={className}
    />
  );
};

export default function NuevaPartidaAPUModal({
  proyectoId,
  onClose,
  onSave,
}: Props) {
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
  const [leyesSociales, setLeyesSociales] = useState(LEYES_SOCIALES_PCT);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);

  useEffect(() => {
    async function load() {
      const res = await getResourcesAction();
      if (res.success && res.data) {
        setRecursosDisponibles(res.data);
      }
    }
    load();
  }, []);

  useEffect(() => {
    const calculado = APUEngine.calcularAPUDetallado(apuCore, leyesSociales);
    if (calculado.precioUnitario !== apuCore.precioUnitario) {
      setApuCore(calculado);
    }
  }, [
    apuCore.materiales,
    apuCore.manoObra,
    apuCore.herramientas,
    leyesSociales,
  ]);

  // Si cambia el rendimiento diario, actualizar toda la mano de obra
  useEffect(() => {
    if (apuCore.manoObra.length > 0 && rendimientoDiario > 0) {
      setApuCore((prev) => ({
        ...prev,
        manoObra: prev.manoObra.map((mo) => ({
          ...mo,
          rendimientoHD: 1 / rendimientoDiario,
        })),
      }));
    }
  }, [rendimientoDiario]);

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
            consumo: 1,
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
            rendimientoHD: 1 / rendimientoDiario,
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
            factorDesgaste: 0.03,
          },
        ],
      }));
    }
  };

  const cargarEjemploMoldaje = () => {
    setApuCore({
      id: crypto.randomUUID(),
      codigo: "1.1.1.-",
      descripcion: "Moldaje de cimientos",
      unidad: "M2",
      cantidad: 88,
      materiales: [
        {
          id: crypto.randomUUID(),
          descripcion: "Terciado moldaje 12 mm 1,22 x 2,44",
          unidad: "Pl",
          precioComercial: 18100,
          consumo: 0.42045455,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino bruto 2 x 2 x 3.20 m",
          unidad: "Pz",
          precioComercial: 2050,
          consumo: 1.89772727,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino Bruto 2 x 3 x 3.20 m.",
          unidad: "Pz",
          precioComercial: 2450,
          consumo: 0.90909091,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino cuartón 4x4x3.2m",
          unidad: "Pz",
          precioComercial: 3245,
          consumo: 0.30681818,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Pino bruto 1 x 2 x 3.20 m.",
          unidad: "Pz",
          precioComercial: 850,
          consumo: 0.13636364,
        },
        {
          id: crypto.randomUUID(),
          descripcion: 'Clavo corriente 4"',
          unidad: "Kg",
          precioComercial: 2050,
          consumo: 0.09090909,
        },
        {
          id: crypto.randomUUID(),
          descripcion: 'Clavo corriente 2.1/2"',
          unidad: "Kg",
          precioComercial: 2000,
          consumo: 0.03409091,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Alambre recocido Nº 14",
          unidad: "Kg",
          precioComercial: 1600,
          consumo: 0.09090909,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Mascarillas desechables",
          unidad: "C/U",
          precioComercial: 60,
          consumo: 0.56818182,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Guante de policotón PVC pigmentado",
          unidad: "Par",
          precioComercial: 700,
          consumo: 0.06818182,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Lente de seguridad",
          unidad: "C/U",
          precioComercial: 1420,
          consumo: 0.06818182,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Antirruido desechable",
          unidad: "C/U",
          precioComercial: 850,
          consumo: 0.13636364,
        },
      ],
      manoObra: [
        {
          id: crypto.randomUUID(),
          cargo: "Carpintero",
          unidad: "Días",
          sueldoDiarioCLP: 27300,
          rendimientoHD: 0.15909091,
        },
        {
          id: crypto.randomUUID(),
          cargo: "Ayudante de carpintero",
          unidad: "Días",
          sueldoDiarioCLP: 23200,
          rendimientoHD: 0.18181818,
        },
        {
          id: crypto.randomUUID(),
          cargo: "Jornalero",
          unidad: "Días",
          sueldoDiarioCLP: 18600,
          rendimientoHD: 0.18181818,
        },
      ],
      herramientas: [
        {
          id: crypto.randomUUID(),
          descripcion: "Transporte menor (flete)",
          unidad: "C/U",
          precioHerramienta: 10000,
          factorDesgaste: 0.03409091,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Sierra Circular",
          unidad: "Día",
          precioHerramienta: 3500,
          factorDesgaste: 0.05681818,
        },
        {
          id: crypto.randomUUID(),
          descripcion: "Desgaste de Herramientas",
          unidad: "C/U",
          precioHerramienta: 15000,
          factorDesgaste: 0.01136364,
        },
      ],
      subcontratos: [],
    });
    setLeyesSociales(0.45); // 45% del PDF
    setRendimientoDiario(1); // Rendimiento fijo para que use el factor directo
  };

  const agregarMaterialManual = () => {
    setApuCore((prev) => ({
      ...prev,
      materiales: [
        ...prev.materiales,
        {
          id: crypto.randomUUID(),
          descripcion: "Nuevo Insumo",
          unidad: "un",
          precioComercial: 0,
          consumo: 1,
        },
      ],
    }));
  };

  const agregarManoObraManual = () => {
    setApuCore((prev) => ({
      ...prev,
      manoObra: [
        ...prev.manoObra,
        {
          id: crypto.randomUUID(),
          cargo: "Nuevo Cargo",
          sueldoDiarioCLP: 0,
          rendimientoHD: 1 / rendimientoDiario,
        },
      ],
    }));
  };

  const eliminarMaterial = (idx: number) => {
    const nuevo = [...apuCore.materiales];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, materiales: nuevo }));
  };

  const actualizarMaterial = (
    idx: number,
    campo: keyof MaterialAPU,
    valor: any,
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

  const actualizarManoObra = (
    idx: number,
    campo: keyof ManoObraAPU,
    valor: any,
  ) => {
    const nuevo = [...apuCore.manoObra];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor };
    setApuCore((prev) => ({ ...prev, manoObra: nuevo }));
  };

  const agregarHerramientaManual = () => {
    setApuCore((prev) => ({
      ...prev,
      herramientas: [
        ...prev.herramientas,
        {
          id: crypto.randomUUID(),
          descripcion: "Nuevo Equipo",
          precioHerramienta: 0,
          factorDesgaste: 0.03,
        },
      ],
    }));
  };

  const eliminarHerramienta = (idx: number) => {
    const nuevo = [...apuCore.herramientas];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, herramientas: nuevo }));
  };

  const actualizarHerramienta = (
    idx: number,
    campo: keyof HerramientaAPU,
    valor: any,
  ) => {
    const nuevo = [...apuCore.herramientas];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor };
    setApuCore((prev) => ({ ...prev, herramientas: nuevo }));
  };

  const agregarSubcontratoManual = () => {
    setApuCore((prev) => ({
      ...prev,
      subcontratos: [
        ...(prev.subcontratos || []),
        {
          id: crypto.randomUUID(),
          descripcion: "Nuevo Subcontrato",
          unidad: "gl",
          cantidad: 1,
          precioUnitario: 0,
        },
      ],
    }));
  };

  const eliminarSubcontrato = (idx: number) => {
    const nuevo = [...(apuCore.subcontratos || [])];
    nuevo.splice(idx, 1);
    setApuCore((prev) => ({ ...prev, subcontratos: nuevo }));
  };

  const actualizarSubcontrato = (
    idx: number,
    campo: keyof SubcontratoAPU,
    valor: any,
  ) => {
    const nuevo = [...(apuCore.subcontratos || [])];
    nuevo[idx] = { ...nuevo[idx], [campo]: valor };
    setApuCore((prev) => ({ ...prev, subcontratos: nuevo }));
  };

  const guardarAPU = async () => {
    setSaving(true);
    try {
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
          } as any,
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
          } as any,
          rendimiento: mo.rendimientoHD || 0,
          factorAjuste: 1 + leyesSociales,
          subtotal: mo.costoUnitario || 0,
        })),
        ...apuCore.herramientas.map((h) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: h.id,
            codigo: "",
            descripcion: h.descripcion,
            categoria: "EQUIPO",
            unidad: "un",
            precioSnapshot: h.precioHerramienta || 0,
          } as any,
          rendimiento: h.factorDesgaste || 0,
          factorAjuste: 1,
          subtotal: h.costoUnitario || 0,
        })),
        ...(apuCore.subcontratos || []).map((s) => ({
          id: crypto.randomUUID(),
          recurso: {
            recursoId: s.id,
            codigo: "",
            descripcion: s.descripcion,
            categoria: "SUBCONTRATO",
            unidad: s.unidad || "gl",
            precioSnapshot: s.precioUnitario || 0,
          } as any,
          rendimiento: s.cantidad || 0,
          factorAjuste: 1,
          subtotal: s.costoUnitario || 0,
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
          ...apuCore.herramientas.map((h) => h.id),
          ...(apuCore.subcontratos || []).map((s) => s.id),
        ],
        costoDirecto: apuCore.precioUnitario || 0,
      };

      const res = await createApuAction(nuevoApuDB);
      if (!res.success) throw new Error(res.error);

      toast.success("APU Guardado Exitosamente");
      onSave(nuevoApuDB as unknown as APU, apuCore.precioUnitario || 0);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Error al guardar");
    } finally {
      setSaving(false);
    }
  };

  const formatMoney = (amount: number) => formatCLPCanonical(amount);

  return (
    <div className="fixed inset-0 z-[100] bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] flex items-center justify-center p-4 md:p-8 overflow-hidden backdrop-blur-sm">
      <div className="bg-[var(--bg-surface)] border-4 border-[var(--text-primary)] w-full max-w-6xl max-h-[90dvh] flex flex-col shadow-2xl relative shadow-[color:color-mix(in_srgb,var(--ink)_50%,transparent)]">
        {/* Header Modal */}
        <div className="shrink-0 p-4 bg-[var(--bg-base)] border-b-4 border-[var(--text-primary)] flex justify-between items-start sm:items-center gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div className="w-8 h-8 shrink-0 bg-[var(--text-primary)] text-[var(--bg-surface)] flex items-center justify-center font-bold font-mono">
              APU
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                Constructor de Partida
              </h2>
              <p className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-widest font-mono">
                Análisis de Precio Unitario Directo
              </p>
            </div>
            <button
              onClick={cargarEjemploMoldaje}
              className="sm:ml-4 px-3 py-1 bg-[color-mix(in_srgb,var(--status-warning)_40%,transparent)] text-[var(--text-primary)] text-[10px] font-bold font-mono uppercase border-2 border-[var(--text-primary)] hover:bg-[color-mix(in_srgb,var(--status-warning)_30%,transparent)]"
            >
              Cargar Ejemplo (Moldaje PDF)
            </button>
          </div>
          <button
            onClick={onClose}
            className="shrink-0 p-2 hover:bg-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Audit Panel */}
        {auditResult && (
          <div className="shrink-0 max-h-[30dvh] overflow-y-auto bg-[var(--bg-base)] border-b-4 border-[var(--text-primary)] p-4">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <Bot size={16} className="text-[var(--primary)]" />
              <h3 className="text-[11px] font-bold uppercase tracking-widest font-mono">
                Auditoría IA (Heurística)
              </h3>
              <span
                className={`ml-auto font-mono text-[11px] font-black px-2 py-0.5 ${auditResult.score === 100 ? "bg-[var(--status-success)] text-[var(--text-primary)]" : "bg-[var(--status-warning)] text-[var(--text-primary)]"}`}
              >
                SCORE: {auditResult.score}/100
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
              {auditResult.warnings.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-[9.5px] font-bold uppercase text-[var(--status-error)] flex items-center gap-1">
                    <AlertTriangle size={10} /> Advertencias
                  </h4>
                  {auditResult.warnings.map((w, i) => (
                    <p
                      key={i}
                      className="text-[10px] font-mono text-[var(--text-secondary)]"
                    >
                      • {w}
                    </p>
                  ))}
                </div>
              )}
              {auditResult.tips.length > 0 && (
                <div className="space-y-1">
                  <h4 className="text-[9.5px] font-bold uppercase text-[var(--status-info)] flex items-center gap-1">
                    <Lightbulb size={10} /> Recomendaciones
                  </h4>
                  {auditResult.tips.map((t, i) => (
                    <p
                      key={i}
                      className="text-[10px] font-mono text-[var(--text-secondary)]"
                    >
                      • {t}
                    </p>
                  ))}
                </div>
              )}
              {auditResult.warnings.length === 0 &&
                auditResult.tips.length === 0 && (
                  <p className="text-[10px] font-mono text-[var(--status-success)]">
                    APU estructurado correctamente según parámetros estándar.
                  </p>
                )}
            </div>
          </div>
        )}

        {/* Contenido scrolleable */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* COLUMNA IZQUIERDA: CONFIGURACIÓN GENERAL */}
          <div className="min-w-0 lg:col-span-1 space-y-6">
            <div className="border-2 border-[var(--text-primary)] p-5 bg-[var(--bg-surface)] dark:bg-transparent">
              <h2 className="text-[11px] font-bold font-mono uppercase tracking-widest border-b-2 border-[var(--text-primary)] pb-3 mb-4 flex items-center gap-2">
                <Settings size={14} /> Configuración General
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--text-muted)] mb-1.5 uppercase tracking-widest font-mono">
                    Nombre de la Partida
                  </label>
                  <input
                    type="text"
                    value={apuCore.descripcion}
                    onChange={(e) =>
                      setApuCore({ ...apuCore, descripcion: e.target.value })
                    }
                    placeholder="Ej: Moldaje de Cimientos"
                    className="w-full bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-3 py-2 text-xs font-bold font-mono text-[var(--text-primary)] uppercase transition-colors"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--text-muted)] mb-1.5 uppercase tracking-widest font-mono">
                      Unidad
                    </label>
                    <input
                      type="text"
                      value={apuCore.unidad}
                      onChange={(e) =>
                        setApuCore({ ...apuCore, unidad: e.target.value })
                      }
                      className="w-full bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-3 py-2 text-xs font-bold font-mono text-[var(--text-primary)] uppercase text-center transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-[var(--text-muted)] mb-1.5 uppercase tracking-widest font-mono">
                      Rend. Diario
                    </label>
                    <DecimalInput
                      value={rendimientoDiario}
                      onChange={(v) => setRendimientoDiario(v)}
                      className="w-full bg-transparent border-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none px-3 py-2 text-xs font-bold font-mono text-[var(--text-primary)] uppercase text-center transition-colors"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <LeyesSocialesWidget
                    value={leyesSociales}
                    onChange={setLeyesSociales}
                  />
                </div>
              </div>
            </div>

            <div className="border-2 border-[var(--text-primary)] p-5 bg-[var(--bg-surface)] dark:bg-transparent">
              <h2 className="text-[11px] font-bold font-mono uppercase tracking-widest border-b-2 border-[var(--text-primary)] pb-3 mb-4 flex items-center gap-2">
                <Database size={14} /> Catálogo Insumos
              </h2>
              <div className="max-h-[250px] overflow-y-auto pr-2 space-y-2">
                {recursosDisponibles.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => agregarRecurso(r.id)}
                    className="w-full text-left p-3 border-2 border-[var(--border-subtle)] hover:border-[var(--text-primary)] transition-colors group flex justify-between items-center gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold text-[var(--text-primary)] uppercase font-mono line-clamp-1">
                        {r.descripcion}
                      </p>
                      <div className="flex flex-wrap gap-x-2 text-[9.5px] font-bold text-[var(--text-muted)] mt-1 uppercase font-mono tracking-widest">
                        <span>{r.categoria.substring(0, 3)}</span> •{" "}
                        <span>
                          {formatMoney(r.precioBase)}/{r.unidad}
                        </span>
                      </div>
                    </div>
                    <Plus
                      size={14}
                      className="shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] transition-colors"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* COLUMNA DERECHA: ENSAMBLAJE DEL APU */}
          <div className="min-w-0 lg:col-span-2 space-y-6">
            {/* MATERIALES */}
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
              <div className="px-4 py-3 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                  <h2 className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                    1. Materiales
                  </h2>
                  <button
                    onClick={agregarMaterialManual}
                    className="text-[9.5px] font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-1 uppercase hover:opacity-80"
                  >
                    + Manual
                  </button>
                </div>
                <span className="text-[11px] font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                  {formatMoney(apuCore.costoMateriales || 0)}
                </span>
              </div>
              {apuCore.materiales.length === 0 ? (
                <div className="p-6 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                  Selecciona un material del catálogo
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left font-mono">
                    <thead className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                      <tr>
                        <th className="px-4 py-3">Insumo</th>
                        <th className="px-4 py-3 text-center">Unidad</th>
                        <th className="px-4 py-3 text-center">C. Neto</th>
                        <th className="px-4 py-3 text-center">Pérdida %</th>
                        <th className="px-4 py-3 text-right">P. Unit.</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                      {apuCore.materiales.map((m, idx) => (
                        <tr key={idx} className="text-[10px] font-bold">
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={m.descripcion}
                              onChange={(e) =>
                                actualizarMaterial(
                                  idx,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={m.unidad || ""}
                              onChange={(e) =>
                                actualizarMaterial(
                                  idx,
                                  "unidad",
                                  e.target.value,
                                )
                              }
                              className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <DecimalInput
                              value={m.consumo}
                              onChange={(v) =>
                                actualizarMaterial(idx, "consumo", v)
                              }
                              className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <DecimalInput
                              value={m.mermaPct || 0}
                              onChange={(v) =>
                                actualizarMaterial(idx, "mermaPct", v)
                              }
                              className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <DecimalInput
                              value={m.precioComercial}
                              onChange={(v) =>
                                actualizarMaterial(idx, "precioComercial", v)
                              }
                              className="w-20 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                            />
                          </td>
                          <td className="px-4 py-3 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                            {formatMoney(m.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => eliminarMaterial(idx)}
                              className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* MAQUINARIAS Y EQUIPOS */}
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
              <div className="px-4 py-3 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                  <h2 className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                    2. Maquinarias y Equipos
                  </h2>
                  <button
                    onClick={agregarHerramientaManual}
                    className="text-[9.5px] font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-1 uppercase hover:opacity-80"
                  >
                    + Manual
                  </button>
                </div>
                <span className="text-[11px] font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                  {formatMoney(apuCore.costoHerramientas || 0)}
                </span>
              </div>
              {apuCore.herramientas.length === 0 ? (
                <div className="p-6 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                  No hay equipos asignados
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left font-mono">
                    <thead className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                      <tr>
                        <th className="px-4 py-3">Equipo</th>
                        <th className="px-4 py-3 text-center">Unidad</th>
                        <th className="px-4 py-3 text-center">F. Desgaste</th>
                        <th className="px-4 py-3 text-right">P. Unit.</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                      {apuCore.herramientas.map((h, idx) => (
                        <tr key={idx} className="text-[10px] font-bold">
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={h.descripcion}
                              onChange={(e) =>
                                actualizarHerramienta(
                                  idx,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={h.unidad || ""}
                              onChange={(e) =>
                                actualizarHerramienta(
                                  idx,
                                  "unidad",
                                  e.target.value,
                                )
                              }
                              className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                              placeholder="%"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <DecimalInput
                              value={h.factorDesgaste}
                              onChange={(v) =>
                                actualizarHerramienta(idx, "factorDesgaste", v)
                              }
                              className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <DecimalInput
                              value={h.precioHerramienta}
                              onChange={(v) =>
                                actualizarHerramienta(
                                  idx,
                                  "precioHerramienta",
                                  v,
                                )
                              }
                              className="w-20 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                            />
                          </td>
                          <td className="px-4 py-3 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                            {formatMoney(h.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => eliminarHerramienta(idx)}
                              className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} />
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
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
              <div className="px-4 py-3 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                  <h2 className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                    3. Mano de Obra (+{leyesSociales * 100}% LS)
                  </h2>
                  <button
                    onClick={agregarManoObraManual}
                    className="text-[9.5px] font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-1 uppercase hover:opacity-80"
                  >
                    + Manual
                  </button>
                </div>
                <span className="text-[11px] font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                  {formatMoney(apuCore.costoManoObra || 0)}
                </span>
              </div>
              {apuCore.manoObra.length === 0 ? (
                <div className="p-6 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                  Selecciona mano de obra del catálogo
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left font-mono">
                    <thead className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                      <tr>
                        <th className="px-4 py-3">Cargo</th>
                        <th className="px-4 py-3 text-center">Unidad</th>
                        <th className="px-4 py-3 text-center">Rend. HD</th>
                        <th className="px-4 py-3 text-right">Día Bruto</th>
                        <th className="px-4 py-3 text-right">Total (+LS)</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                      {apuCore.manoObra.map((mo, idx) => (
                        <tr key={idx} className="text-[10px] font-bold">
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={mo.cargo}
                              onChange={(e) =>
                                actualizarManoObra(idx, "cargo", e.target.value)
                              }
                              className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={mo.unidad || ""}
                              onChange={(e) =>
                                actualizarManoObra(
                                  idx,
                                  "unidad",
                                  e.target.value,
                                )
                              }
                              className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                              placeholder="HD"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <DecimalInput
                              value={mo.rendimientoHD || 0}
                              onChange={(v) =>
                                actualizarManoObra(idx, "rendimientoHD", v)
                              }
                              className="w-20 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <DecimalInput
                              value={mo.sueldoDiarioCLP || 0}
                              onChange={(v) =>
                                actualizarManoObra(idx, "sueldoDiarioCLP", v)
                              }
                              className="w-24 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                            />
                          </td>
                          <td className="px-4 py-3 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                            {formatMoney(mo.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => eliminarManoObra(idx)}
                              className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SUB-CONTRATOS */}
            <div className="border-2 border-[var(--text-primary)] bg-[var(--bg-surface)] dark:bg-transparent">
              <div className="px-4 py-3 bg-[var(--bg-base)] border-b-2 border-[var(--text-primary)] flex flex-wrap justify-between items-center gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0">
                  <h2 className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)] font-mono">
                    4. Sub-Contratos
                  </h2>
                  <button
                    onClick={agregarSubcontratoManual}
                    className="text-[9.5px] font-bold bg-[var(--text-primary)] text-[var(--bg-surface)] px-2 py-1 uppercase hover:opacity-80"
                  >
                    + Manual
                  </button>
                </div>
                <span className="text-[11px] font-black font-mono tracking-widest text-[var(--primary)] tabular-nums whitespace-nowrap">
                  {formatMoney(apuCore.costoSubcontratos || 0)}
                </span>
              </div>
              {!apuCore.subcontratos || apuCore.subcontratos.length === 0 ? (
                <div className="p-6 text-center text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                  No hay subcontratos asignados
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[600px] text-left font-mono">
                    <thead className="text-[9.5px] font-bold uppercase tracking-widest text-[var(--text-muted)] border-b-2 border-[var(--border-subtle)]">
                      <tr>
                        <th className="px-4 py-3">Descripción</th>
                        <th className="px-4 py-3 text-center">Unidad</th>
                        <th className="px-4 py-3 text-center">Rendimiento</th>
                        <th className="px-4 py-3 text-right">P. Unit.</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y-2 divide-[var(--border-subtle)]">
                      {apuCore.subcontratos.map((s, idx) => (
                        <tr key={idx} className="text-[10px] font-bold">
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={s.descripcion}
                              onChange={(e) =>
                                actualizarSubcontrato(
                                  idx,
                                  "descripcion",
                                  e.target.value,
                                )
                              }
                              className="w-full bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none uppercase"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={s.unidad || ""}
                              onChange={(e) =>
                                actualizarSubcontrato(
                                  idx,
                                  "unidad",
                                  e.target.value,
                                )
                              }
                              className="w-12 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center uppercase"
                            />
                          </td>
                          <td className="px-4 py-3">
                            <DecimalInput
                              value={s.cantidad}
                              onChange={(v) =>
                                actualizarSubcontrato(idx, "cantidad", v)
                              }
                              className="w-16 mx-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-center"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <DecimalInput
                              value={s.precioUnitario}
                              onChange={(v) =>
                                actualizarSubcontrato(idx, "precioUnitario", v)
                              }
                              className="w-20 ml-auto block bg-transparent border-b-2 border-[var(--border-default)] focus:border-[var(--text-primary)] outline-none text-right"
                            />
                          </td>
                          <td className="px-4 py-3 text-right text-[var(--primary)] whitespace-nowrap tabular-nums">
                            {formatMoney(s.costoUnitario || 0)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => eliminarSubcontrato(idx)}
                              className="inline-flex h-9 w-9 items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-error)]"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Total */}
        <div className="shrink-0 p-4 bg-[var(--bg-base)] border-t-4 border-[var(--text-primary)] flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Calculator
              size={24}
              className="shrink-0 text-[var(--text-primary)]"
            />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)] font-mono">
                Costo Directo Unitario Neto
              </p>
              <p className="text-xl font-black font-mono tracking-tighter text-[var(--text-primary)]">
                {formatMoney(apuCore.precioUnitario || 0)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button
              onClick={() => setAuditResult(APUAuditorService.audit(apuCore))}
              className="flex items-center gap-2 bg-[var(--primary)] text-[var(--text-primary)] border-2 border-[var(--primary)] px-4 py-3 text-[11px] font-bold uppercase tracking-widest hover:bg-[var(--bg-surface)] transition-colors font-mono"
            >
              <Bot size={16} />
              AUDITAR
            </button>
            <button
              onClick={() => {
                // Generar PDF usando el core actual y un nombre de proyecto dummy o sacarlo de las props
                PDFService.generateApuPDF(apuCore, "PROYECTO EN CURSO");
              }}
              className="flex items-center gap-2 bg-[var(--bg-surface)] text-[var(--text-primary)] border-2 border-[var(--text-primary)] px-4 py-3 text-[11px] font-bold uppercase tracking-widest hover:bg-[var(--bg-base)] transition-colors font-mono"
            >
              <Printer size={16} />
              IMPRIMIR APU
            </button>
            <button
              onClick={guardarAPU}
              disabled={saving || !apuCore.descripcion}
              className="flex items-center gap-2 bg-[var(--text-primary)] text-[var(--bg-surface)] border-2 border-[var(--text-primary)] px-4 sm:px-8 py-3 text-[11px] font-bold uppercase tracking-widest hover:brightness-110 transition-colors font-mono disabled:opacity-50"
            >
              {saving ? (
                <div className="w-4 h-4 border-2 border-[var(--border-strong)] border-t-white dark:border-t-black rounded-full animate-spin" />
              ) : (
                <Save size={16} />
              )}
              GUARDAR Y AGREGAR APU
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
